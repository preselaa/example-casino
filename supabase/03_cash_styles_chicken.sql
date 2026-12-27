-- Points become cash, packs get four pull styles, and the chicken road game arrives. Run after 02_packs.sql.
-- Helper: edit one line inside an existing function, and stop if the line isn't there.
create function app.patch(f regprocedure, a text, b text) returns void language plpgsql as $$
declare d text := pg_get_functiondef(f); begin if position(a in d) = 0 then raise exception 'patch text not found in %: %', f, a; end if; execute replace(d, a, b); end $$;

/* ---------- cash in place of points ---------- */
alter table settings add column chicken_edge numeric not null default 0.02 check (chicken_edge between 0 and 0.2);
update settings set points_per_usd = 0, start_points = 0;
insert into transactions(user_id,type,usd,coin,note) select id,'Bonus',round(points/1000.0,2),coin,'Points turned into cash' from profiles where points >= 10;
select app.credit(id, coin, round(points/1000.0,2)) from profiles where points >= 10;
update profiles set points = 0;
update daily_rewards set usd = points/1000.0, points = null where points is not null;
update promos set usd = 10, points = null where code = 'WELCOME';
alter table prizes rename column points to price; alter table prizes alter column price type numeric(12,2) using price/100.0;
alter table cases alter column cost type numeric(12,2);
update cases set cost = case id when 'starter' then 10 when 'tech' then 90 else 140 end;
delete from case_items;
insert into case_items(case_id,pos,weight,usd,prize) values ('starter',0,45,3,null),('starter',1,30,7,null),('starter',2,14,12,null),('starter',3,9.5,25,null),('starter',4,1.5,null,'sealed'),
 ('tech',0,50,40,null),('tech',1,30,80,null),('tech',2,13.5,null,'buds'),('tech',3,4.5,null,'headset'),('tech',4,1.6,null,'console'),('tech',5,0.4,null,'phone'),
 ('style',0,52,65,null),('style',1,30,120,null),('style',2,14,null,'shoe'),('style',3,3.2,null,'watch'),('style',4,0.8,null,'bag');
update vault set usd = round(worth/100.0,2), worth = 0 where usd is null;
create or replace function app.keep(uid uuid, pid text) returns void language sql as $$ insert into vault(user_id,kind,ref,name,worth,usd) select uid,'prize',id,name,0,round(price*0.8,2) from prizes where id = pid $$;
create function app.charge(p profiles, a numeric, kind text, why text) returns void language plpgsql as $$
declare r numeric; h numeric; begin
  if p.break_until > now() then raise exception 'You''re on a break until % UTC.', to_char(p.break_until at time zone 'utc','Mon DD, HH24:MI'); end if;
  select rate into r from coins where id = p.coin; select amount into h from balances where user_id = p.id and coin = p.coin;
  if a / r > coalesce(h,0) then raise exception 'Not enough %. Deposit or switch coins.', p.coin; end if;
  update balances set amount = amount - a / r where user_id = p.id and coin = p.coin;
  update profiles set xp = xp + a where id = p.id;
  insert into transactions(user_id,type,usd,coin,note) values (p.id,kind,-a,p.coin,why);
end $$;
create function app.record(p profiles, g text, stake numeric, pay numeric, info jsonb) returns void language sql as $$
  insert into bets(user_id,game,stake,pay,coin,nonce,seed_hash,client_seed,detail) values (p.id,g,stake,pay,p.coin,p.nonce,app.sha(p.server_seed),p.client_seed,info) $$;
create or replace function open_case(cid text) returns int language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); c cases; f float8[]; x float8; i case_items; begin
  select * into c from cases where id = cid; if not found then raise exception 'Pick a case.'; end if;
  perform app.charge(p, c.cost, 'Case', c.name); f := app.draw(p.id, 1); x := f[1] * (select sum(weight) from case_items where case_id = cid);
  for i in select * from case_items where case_id = cid and weight > 0 order by pos loop x := x - i.weight; exit when x < 0; end loop;
  if i.prize is not null then perform app.keep(p.id, i.prize); else perform app.reward(p.id, null, i.usd, i.packs, c.name); end if;
  perform app.record(p, 'case', c.cost, coalesce(i.usd, (select round(price*0.8,2) from prizes where id = i.prize), 0), jsonb_build_object('case',cid,'item',i.pos));
  return (select count(*) from case_items where case_id = cid and pos < i.pos);
end $$;
create or replace function redeem(pid text) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); r prizes; begin select * into r from prizes where id = pid; if not found then raise exception 'Pick a prize.'; end if;
  perform app.charge(p, r.price, 'Prize', r.name); perform app.keep(p.id, pid); end $$;
select app.patch('play_withdraw(text,text,numeric)', '''Pending''', '''Complete''');

/* ---------- packs: names, lowest and highest pull, and four styles ---------- */
drop table pack_odds; alter table owned_packs drop constraint owned_packs_tier_fkey;
alter table owned_packs add column style text not null default 'normal', add column paid numeric(12,2) not null default 0;
create temp table m as select * from (values ('pocket','starter','Starter',0.10,20),('street','select','Select',0.50,50),('wild','basic','Basic',1,100),('neon','signature','Signature',3,200),('storm','bronze','Bronze',8,500),('inferno','silver','Silver',15,1000),('royal','gold','Gold',30,2000),('eclipse','sapphire','Sapphire',75,5000),('crown','amethyst','Amethyst',150,10000),('apex','ruby','Ruby',300,40000)) v(old,id,name,lo,hi);
alter table pack_tiers add column min_usd numeric(12,2), add column max_usd numeric(12,2);
update pack_tiers t set id = m.id, name = m.name, min_usd = m.lo, max_usd = m.hi from m where t.id = m.old;
update owned_packs o set tier = m.id from m where o.tier = m.old; update vault v set tier = m.id from m where v.tier = m.old; drop table m;
alter table pack_tiers alter column min_usd set not null, alter column max_usd set not null, add check (min_usd < price and max_usd > price * 5);
alter table owned_packs add foreign key (tier) references pack_tiers;
-- payback is the average share of the price that comes back. Values inside a range lean low so the average lands on it.
create table pack_styles (pos int not null, id text primary key, name text not null, about text not null, payback numeric not null check (payback between 0.5 and 1));
insert into pack_styles values (1,'normal','Normal','Steady pulls that stay close to the pack price.',0.93),(2,'high','High','Bigger swings, with more weight on the top tier.',0.93),(3,'max','Max','Mostly small pulls, with a 1 in 10 shot at the top tier.',0.93),(4,'fifty','50/50','Half the time you hit the top. Half the time you don''t.',0.95);
-- lo and hi are multiples of the pack price. Empty lo means the pack's lowest pull, empty hi its highest.
create table pack_bands (style text references pack_styles, band int check (band between 1 and 5), weight numeric not null check (weight >= 0), lo numeric, hi numeric, primary key (style, band));
insert into pack_bands values ('normal',1,60,null,1),('normal',2,27.9,1,2),('normal',3,8.5,2,3),('normal',4,2.5,3,4),('normal',5,1.1,4,null),
 ('high',1,80,null,1),('high',2,7.8,1,2),('high',3,4.8,2,3),('high',4,2.8,3,4),('high',5,4.6,4,null),
 ('max',1,90,null,0.4),('max',2,0,1,2),('max',3,0,2,3),('max',4,0,3,4),('max',5,10,5,null),
 ('fifty',1,50,0.05,0.05),('fifty',2,0,1,2),('fifty',3,0,2,3),('fifty',4,0,3,4),('fifty',5,50,1.8,2.2);
alter table owned_packs add foreign key (style) references pack_styles;
alter table pack_styles enable row level security; alter table pack_bands enable row level security; revoke all on pack_styles, pack_bands from anon, authenticated;
create or replace function pack_catalog() returns jsonb language sql stable security definer set search_path = public as $$ select jsonb_build_object(
  'packs',(select jsonb_agg(jsonb_build_object('id',id,'name',name,'price',price,'min',min_usd,'max',max_usd) order by pos) from pack_tiers),
  'styles',(select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'about',s.about,'payback',s.payback,'bands',(select jsonb_agg(jsonb_build_object('w',b.weight,'lo',b.lo,'hi',b.hi) order by b.band) from pack_bands b where b.style = s.id)) order by s.pos) from pack_styles s)) $$;
create or replace function my_packs() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('unopened',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'tier',tier,'style',style) order by created_at),'[]') from owned_packs where user_id = auth.uid()),
    'cards',(select coalesce(jsonb_object_agg(id,jsonb_build_object('usd',usd,'tier',tier)),'{}') from vault where user_id = auth.uid() and usd is not null)) $$;
-- Dollar value for one spot (f, 0 to 1) inside a range.
create function app.pack_value(t pack_tiers, st text, bd int, f float8) returns numeric language plpgsql stable as $$
declare w float8; l float8; r float8; k float8; lo float8; hi float8; begin
  select sum(weight), sum(weight * coalesce(b.lo * t.price, t.min_usd)), sum(weight * (coalesce(b.hi * t.price, t.max_usd) - coalesce(b.lo * t.price, t.min_usd))) into w, l, r from pack_bands b where style = st;
  k := (select payback from pack_styles where id = st)::float8 * t.price - l / w; k := case when k <= 0 then 60 else least(60, greatest(0, r / w / k - 1)) end;
  select coalesce(b.lo * t.price, t.min_usd), coalesce(b.hi * t.price, t.max_usd) into lo, hi from pack_bands b where style = st and band = bd;
  return round((lo + (hi - lo) * power(f, k))::numeric, 2);
end $$;
drop function buy_pack(text, boolean);
create function buy_pack(tid text, use_free boolean default false, pull text default 'normal') returns uuid language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); t pack_tiers; o uuid; begin
  select * into t from pack_tiers where id = tid; if not found or not exists (select 1 from pack_styles where id = pull) then raise exception 'Pick a pack.'; end if;
  if (select count(*) from owned_packs where user_id = p.id) >= 50 then raise exception 'Open some of your waiting packs first.'; end if;
  if use_free then
    if p.packs < 1 or t.pos <> (select min(pos) from pack_tiers) then raise exception 'You have no free pack for this one.'; end if;
    update profiles set packs = packs - 1 where id = p.id;
  else perform app.charge(p, t.price, 'Pack', t.name || ' pack'); end if;
  insert into owned_packs(user_id,tier,style,paid) values (p.id,t.id,pull,case when use_free then 0 else t.price end) returning id into o; return o;
end $$;
create or replace function open_pack(pack uuid, slot int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); q owned_packs; t pack_tiers; f float8[]; x float8; b pack_bands; ra text; c creatures; n int; u numeric; v vault; begin
  if slot is null or slot not between 0 and 9 then raise exception 'Pick one of the ten packs.'; end if;
  delete from owned_packs where id = pack and user_id = p.id returning * into q; if not found then raise exception 'That pack is already open.'; end if;
  select * into t from pack_tiers where id = q.tier; f := app.draw(p.id, 30); x := f[slot*3+1] * (select sum(weight) from pack_bands where style = q.style);
  for b in select * from pack_bands where style = q.style and weight > 0 order by band loop x := x - b.weight; exit when x < 0; end loop;
  u := app.pack_value(t, q.style, b.band, f[slot*3+3]); select rarity into ra from card_odds order by pos offset b.band - 1 limit 1;
  select count(*) into n from creatures where rarity = ra; select * into c from creatures where rarity = ra order by pos offset floor(f[slot*3+2] * n)::int limit 1;
  insert into vault(user_id,kind,ref,name,rarity,worth,usd,tier) values (p.id,'card',c.name,c.name,ra,0,u,t.id) returning * into v;
  perform app.record(p, 'pack', q.paid, u, jsonb_build_object('tier',t.id,'style',q.style,'slot',slot,'card',c.name));
  return jsonb_build_object('id',v.id,'kind','card','ref',v.ref,'name',v.name,'rarity',ra,'usd',u,'tier',t.id,'state',v.state);
end $$;

/* ---------- chicken: 20 lanes, and difficulty is how many of them have a car coming ---------- */
create function app.chicken_mult(k numeric, d int, n int) returns numeric language plpgsql immutable as $$
declare m numeric := k / 100; i int; begin if n = 0 then return 1; end if; for i in 0..n-1 loop m := m * (20 - i) / (20 - d - i); end loop; return round(m, 2); end $$;
select app.patch('play(text,numeric,jsonb)', '''plinko'',''mines'') then', '''plinko'',''mines'',''chicken'') then');
select app.patch('play(text,numeric,jsonb)', 'if game = ''mines'' then n :=', 'if game = ''chicken'' then k := round((1 - s.chicken_edge) * 100, 2); n := case opts->>''level'' when ''easy'' then 1 when ''medium'' then 3 when ''hard'' then 5 when ''expert'' then 10 end; if n is null then raise exception ''Pick a difficulty.''; end if; end if;
  if game = ''mines'' then n :=');
select app.patch('play(text,numeric,jsonb)', 'when ''mines'' then n else 1 end', 'when ''mines'' then n when ''chicken'' then n else 1 end');
select app.patch('play(text,numeric,jsonb)', 'elsif game = ''mines'' then', 'elsif game in (''mines'',''chicken'') then');
select app.patch('play(text,numeric,jsonb)', 'generate_series(0,24)', 'generate_series(0, case game when ''mines'' then 24 else 19 end)');
select app.patch('me()', '''mult'',app.mines_mult(r.k,coalesce(array_length(r.mines,1),1),coalesce(array_length(r.opened,1),0))', '''mult'',case when r.game = ''chicken'' then app.chicken_mult(r.k,array_length(r.mines,1),coalesce(array_length(r.opened,1),0)) else app.mines_mult(r.k,coalesce(array_length(r.mines,1),1),coalesce(array_length(r.opened,1),0)) end');
create function chicken_go() returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); r rounds; s numeric; d int; n int; m numeric; begin
  select * into r from rounds where user_id = p.id and game = 'chicken'; if not found then raise exception 'Place a bet first.'; end if;
  select stake into s from bets where id = r.bet_id; d := array_length(r.mines,1); n := coalesce(array_length(r.opened,1),0);
  if n = any(r.mines) then perform app.settle(r.bet_id, 0, jsonb_build_object('cars',r.mines,'crossed',n)); return jsonb_build_object('done',true,'hit',true,'lane',n,'mult',0,'pay',0); end if;
  update rounds set opened = opened || n where bet_id = r.bet_id; m := app.chicken_mult(r.k, d, n + 1);
  if n + 1 = 20 - d then return jsonb_build_object('done',true,'hit',false,'lane',n,'mult',m,'pay',app.settle(r.bet_id, s * m, jsonb_build_object('cars',r.mines,'crossed',n+1))); end if;
  return jsonb_build_object('done',false,'hit',false,'lane',n,'mult',m);
end $$;
create function chicken_cash() returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); r rounds; s numeric; m numeric; n int; begin
  select * into r from rounds where user_id = p.id and game = 'chicken'; n := array_length(r.opened,1); if n is null then raise exception 'Cross a lane first.'; end if;
  select stake into s from bets where id = r.bet_id; m := app.chicken_mult(r.k, array_length(r.mines,1), n);
  return jsonb_build_object('done',true,'mult',m,'pay',app.settle(r.bet_id, s * m, jsonb_build_object('cars',r.mines,'crossed',n)));
end $$;

/* ---------- plinko: 8 to 16 rows, four risk levels ---------- */
create table plinko_boards (rows int check (rows between 8 and 16), risk text check (risk in ('low','medium','high','expert')), mults numeric[] not null, primary key (rows, risk), check (array_length(mults,1) = rows + 1));
insert into plinko_boards values (8,'low','{5.6,2.1,1.1,1,0.5,1,1.1,2.1,5.6}'),
 (9,'low','{5.6,2,1.6,1,0.7,0.7,1,1.6,2,5.6}'),
 (10,'low','{8.9,3,1.4,1.1,1,0.5,1,1.1,1.4,3,8.9}'),
 (11,'low','{8.4,3,1.9,1.3,1,0.7,0.7,1,1.3,1.9,3,8.4}'),
 (12,'low','{10,3,1.6,1.4,1.1,1,0.5,1,1.1,1.4,1.6,3,10}'),
 (13,'low','{8.1,4,3,1.9,1.2,0.9,0.7,0.7,0.9,1.2,1.9,3,4,8.1}'),
 (14,'low','{7.1,4,1.9,1.4,1.3,1.1,1,0.5,1,1.1,1.3,1.4,1.9,4,7.1}'),
 (15,'low','{15,8,3,2,1.5,1.1,1,0.7,0.7,1,1.1,1.5,2,3,8,15}'),
 (16,'low','{16,9,2,1.4,1.4,1.2,1.1,1,0.5,1,1.1,1.2,1.4,1.4,2,9,16}'),
 (8,'medium','{13,3,1.3,0.7,0.4,0.7,1.3,3,13}'),
 (9,'medium','{18,4,1.7,0.9,0.5,0.5,0.9,1.7,4,18}'),
 (10,'medium','{22,5,2,1.4,0.6,0.4,0.6,1.4,2,5,22}'),
 (11,'medium','{24,6,3,1.8,0.7,0.5,0.5,0.7,1.8,3,6,24}'),
 (12,'medium','{33,11,4,2,1.1,0.6,0.3,0.6,1.1,2,4,11,33}'),
 (13,'medium','{43,13,6,3,1.3,0.7,0.4,0.4,0.7,1.3,3,6,13,43}'),
 (14,'medium','{58,15,7,4,1.9,1,0.5,0.2,0.5,1,1.9,4,7,15,58}'),
 (15,'medium','{88,18,11,5,3,1.3,0.5,0.3,0.3,0.5,1.3,3,5,11,18,88}'),
 (16,'medium','{110,41,10,5,3,1.5,1,0.5,0.3,0.5,1,1.5,3,5,10,41,110}'),
 (8,'high','{29,4,1.5,0.3,0.2,0.3,1.5,4,29}'),
 (9,'high','{43,7,2,0.6,0.2,0.2,0.6,2,7,43}'),
 (10,'high','{76,10,3,0.9,0.3,0.2,0.3,0.9,3,10,76}'),
 (11,'high','{120,14,5.2,1.4,0.4,0.2,0.2,0.4,1.4,5.2,14,120}'),
 (12,'high','{170,24,8.1,2,0.7,0.2,0.2,0.2,0.7,2,8.1,24,170}'),
 (13,'high','{260,37,11,4,1,0.2,0.2,0.2,0.2,1,4,11,37,260}'),
 (14,'high','{420,56,18,5,1.9,0.3,0.2,0.2,0.2,0.3,1.9,5,18,56,420}'),
 (15,'high','{620,83,27,8,3,0.5,0.2,0.2,0.2,0.2,0.5,3,8,27,83,620}'),
 (16,'high','{1000,130,26,9,4,2,0.2,0.2,0.2,0.2,0.2,2,4,9,26,130,1000}'),
 (8,'expert','{50,5,1,0.1,0.1,0.1,1,5,50}'),
 (9,'expert','{100,9.5,1.3,0.1,0.1,0.1,0.1,1.3,9.5,100}'),
 (10,'expert','{201,17.5,1.9,0.1,0.1,0.1,0.1,0.1,1.9,17.5,201}'),
 (11,'expert','{324,18,4.5,1,0.1,0.1,0.1,0.1,1,4.5,18,324}'),
 (12,'expert','{619,46,7,1,0.1,0.1,0.1,0.1,0.1,1,7,46,619}'),
 (13,'expert','{1012,12.5,6.5,3,1.7,0.1,0.1,0.1,0.1,1.7,3,6.5,12.5,1012}'),
 (14,'expert','{2369,73,17.5,4,1,0.1,0.1,0.1,0.1,0.1,1,4,17.5,73,2369}'),
 (15,'expert','{5000,177,31,5.5,1,0.1,0.1,0.1,0.1,0.1,0.1,1,5.5,31,177,5000}'),
 (16,'expert','{10000,216,26,7,2.5,1.1,0.1,0.1,0.1,0.1,0.1,1.1,2.5,7,26,216,10000}');
alter table plinko_boards enable row level security; revoke all on plinko_boards from anon, authenticated;
select app.patch('catalog()', '(select jsonb_agg(mult order by slot) from plinko_payouts)', '(select jsonb_object_agg(risk, b) from (select risk, jsonb_object_agg(rows, mults) b from plinko_boards group by risk) x)');
select app.patch('play(text,numeric,jsonb)', 'if game = ''chicken'' then k :=', 'if game = ''plinko'' then n := coalesce((opts->>''rows'')::int, 16); if not exists (select 1 from plinko_boards where rows = n and risk = coalesce(opts->>''risk'',''medium'')) then raise exception ''Pick 8 to 16 rows and a risk level.''; end if; end if;
  if game = ''chicken'' then k :=');
select app.patch('play(text,numeric,jsonb)', 'when ''plinko'' then 12', 'when ''plinko'' then n');
select app.patch('play(text,numeric,jsonb)', 'select mult into m from plinko_payouts where slot = i;', 'select mults[i+1] into m from plinko_boards where rows = n and risk = coalesce(opts->>''risk'',''medium'');');
drop table plinko_payouts;

/* ---------- real activity, with names partly hidden ---------- */
create function app.mask(n text) returns text language sql immutable as $$ select left(n,2) || '***' || right(n,1) $$;
create function recent_wins() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('game',b.game,'name',app.mask(p.username),'pay',b.pay,'mult',round(b.pay/b.stake,2),'coin',b.coin,'tier',b.detail->>'tier') order by b.created_at desc),'[]') from (select * from bets where stake > 0 and pay > stake and created_at > now() - interval '7 days' order by created_at desc limit 20) b join profiles p on p.id = b.user_id $$;
create function race() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('name',case when user_id = auth.uid() then username else app.mask(username) end,'usd',s,'me',user_id = auth.uid()) order by s desc),'[]') from (select b.user_id, p.username, sum(b.stake) s from bets b join profiles p on p.id = b.user_id where b.stake > 0 and b.created_at >= date_trunc('week', now() at time zone 'utc') at time zone 'utc' group by 1, 2 order by 3 desc limit 20) x $$;
create index on bets (created_at desc);
revoke all on function buy_pack(text,boolean,text), chicken_go(), chicken_cash(), recent_wins(), race() from public, anon, authenticated;
grant execute on function buy_pack(text,boolean,text), chicken_go(), chicken_cash(), recent_wins(), race() to authenticated;
grant execute on function recent_wins(), race() to anon;
revoke all on all functions in schema app from public, anon, authenticated;
