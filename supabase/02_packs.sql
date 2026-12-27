-- Card packs with prices. Run after schema.sql. Still play money only.
-- Change prices in pack_tiers, and chances and card values in pack_odds. The site shows whatever is set here.
create table pack_tiers (pos int not null, id text primary key, name text not null, price numeric(10,2) not null check (price > 0));
insert into pack_tiers values (1,'pocket','Pocket',1),(2,'street','Street',2.5),(3,'wild','Wild',5),(4,'neon','Neon',10),(5,'storm','Storm',25),(6,'inferno','Inferno',50),(7,'royal','Royal',100),(8,'eclipse','Eclipse',250),(9,'crown','Crown',500),(10,'apex','Apex',1000);
create table pack_odds (tier text references pack_tiers, rarity text references card_odds(rarity), weight numeric not null check (weight >= 0), usd numeric(12,2) not null check (usd >= 0), primary key (tier, rarity));
insert into pack_odds select t.id, m.r, m.w, round(t.price * m.x, 2) from pack_tiers t, (values ('common',55,0.3),('uncommon',27,0.7),('rare',13,1.6),('epic',4.2,5),('legendary',0.8,20)) m(r,w,x);
create table owned_packs (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade, tier text not null references pack_tiers, created_at timestamptz not null default clock_timestamp());
create index on owned_packs (user_id);
alter table vault add column usd numeric(12,2), add column tier text;
alter table pack_tiers enable row level security; alter table pack_odds enable row level security; alter table owned_packs enable row level security;
revoke all on pack_tiers, pack_odds, owned_packs from anon, authenticated;

create function pack_catalog() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'price',t.price,'odds',(select jsonb_agg(jsonb_build_object('rarity',o.rarity,'w',o.weight,'usd',o.usd) order by c.pos) from pack_odds o join card_odds c on c.rarity = o.rarity where o.tier = t.id)) order by t.pos) from pack_tiers t $$;
create function my_packs() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('unopened',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'tier',tier) order by created_at),'[]') from owned_packs where user_id = auth.uid()),
    'cards',(select coalesce(jsonb_object_agg(id,jsonb_build_object('usd',usd,'tier',tier)),'{}') from vault where user_id = auth.uid() and usd is not null)) $$;
-- Pay for a pack. It waits, unopened, until the player picks one of ten and opens it.
create function buy_pack(tid text, use_free boolean default false) returns uuid language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); t pack_tiers; r numeric; h numeric; o uuid; begin
  select * into t from pack_tiers where id = tid; if not found then raise exception 'Pick a pack.'; end if;
  if p.break_until > now() then raise exception 'You''re on a break until % UTC.', to_char(p.break_until at time zone 'utc','Mon DD, HH24:MI'); end if;
  if (select count(*) from owned_packs where user_id = p.id) >= 50 then raise exception 'Open some of your waiting packs first.'; end if;
  if use_free then
    if p.packs < 1 or t.pos <> (select min(pos) from pack_tiers) then raise exception 'You have no free pack for this one.'; end if;
    update profiles set packs = packs - 1 where id = p.id;
  else
    select rate into r from coins where id = p.coin; select amount into h from balances where user_id = p.id and coin = p.coin;
    if t.price / r > coalesce(h,0) then raise exception 'Not enough %. Deposit or switch coins.', p.coin; end if;
    update balances set amount = amount - t.price / r where user_id = p.id and coin = p.coin;
    update profiles set xp = xp + t.price, points = points + round(t.price * (select points_per_usd from settings)) where id = p.id;
    insert into transactions(user_id,type,usd,coin,note) values (p.id,'Pack',-t.price,p.coin,t.name || ' pack');
  end if;
  insert into owned_packs(user_id,tier) values (p.id,t.id) returning id into o; return o;
end $$;
drop function open_pack();
-- Ten packs are dealt from the player's seeds. The one they pick (slot 0 to 9) decides the card.
create function open_pack(pack uuid, slot int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); t text; f float8[]; x float8; k pack_odds; c creatures; n int; v vault; begin
  if slot is null or slot not between 0 and 9 then raise exception 'Pick one of the ten packs.'; end if;
  delete from owned_packs where id = pack and user_id = p.id returning tier into t; if not found then raise exception 'That pack is already open.'; end if;
  f := app.draw(p.id, 20); x := f[slot*2+1] * (select sum(weight) from pack_odds where tier = t);
  for k in select o.* from pack_odds o join card_odds d on d.rarity = o.rarity where o.tier = t and o.weight > 0 order by d.pos loop x := x - k.weight; exit when x < 0; end loop;
  select count(*) into n from creatures where rarity = k.rarity; select * into c from creatures where rarity = k.rarity order by pos offset floor(f[slot*2+2] * n)::int limit 1;
  insert into vault(user_id,kind,ref,name,rarity,worth,usd,tier) values (p.id,'card',c.name,c.name,k.rarity,0,k.usd,t) returning * into v;
  return jsonb_build_object('id',v.id,'kind','card','ref',v.ref,'name',v.name,'rarity',v.rarity,'usd',v.usd,'tier',t,'state',v.state);
end $$;
drop function swap_items(uuid[]);
-- Cards sell for money, prizes swap for points.
create function swap_items(ids uuid[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); t bigint; u numeric; begin
  with d as (delete from vault where user_id = p.id and id = any(ids) and state = 'Kept' returning worth, usd) select coalesce(sum(worth),0), coalesce(sum(usd),0) into t, u from d;
  update profiles set points = points + t where id = p.id;
  if u > 0 then perform app.credit(p.id, p.coin, u); insert into transactions(user_id,type,usd,coin,note) values (p.id,'Card sale',u,p.coin,'Sold from vault'); end if;
  return jsonb_build_object('points',t,'usd',u);
end $$;
revoke all on function pack_catalog(), my_packs(), buy_pack(text,boolean), open_pack(uuid,int), swap_items(uuid[]) from public, anon, authenticated;
grant execute on function pack_catalog(), my_packs(), buy_pack(text,boolean), open_pack(uuid,int), swap_items(uuid[]) to authenticated;
grant execute on function pack_catalog() to anon;
