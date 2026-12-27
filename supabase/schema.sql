-- Casino backend for Supabase. Run once on a NEW project (SQL editor, or as a migration).
-- PLAY MONEY ONLY: play_deposit creates pretend balance. Nothing here touches a real wallet or blockchain.
--
-- How it stays fair and safe:
--   * The browser cannot read or write any table. It can only call the functions at the bottom.
--   * Every result is decided here, so a player who edits the page changes nothing.
--   * Each function locks the player's row first, so two clicks can't spend the same money.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema app;                      -- private helpers, not reachable from the browser

/* ================= SETTINGS AND ODDS (edit these in the Table Editor) ================= */
create table settings (
  id boolean primary key default true check (id),
  house_edge numeric not null default 0.01 check (house_edge between 0 and 0.2),   -- crash, dice and mines
  points_per_usd int not null default 10, start_points int not null default 5000, pack_cost int not null default 1500,
  max_bet numeric not null default 10000, max_deposit numeric not null default 10000,
  match_rate numeric not null default 1, match_max numeric not null default 500, match_playthrough int not null default 20,
  cashback numeric not null default 0.10
);
insert into settings default values;
create table coins (id text primary key, rate numeric not null check (rate > 0));
insert into coins values ('BTC',100000),('ETH',3500),('SOL',180),('XRP',2),('XMR',300),('USDT',1),('USDC',1),('LTC',100),('DOGE',0.2),('BNB',700),('TRX',0.25),('ADA',0.5);
create table plinko_payouts (slot int primary key check (slot between 0 and 12), mult numeric not null);
insert into plinko_payouts values (0,33),(1,11),(2,4),(3,2),(4,1.1),(5,0.6),(6,0.3),(7,0.6),(8,1.1),(9,2),(10,4),(11,11),(12,33);
create table card_odds (pos int primary key, rarity text unique not null, weight numeric not null check (weight >= 0), worth int not null);
insert into card_odds values (1,'common',60,120),(2,'uncommon',26,300),(3,'rare',10,1200),(4,'epic',3.4,4000),(5,'legendary',0.6,25000);
create table creatures (pos int primary key, name text unique not null, rarity text not null references card_odds(rarity));
insert into creatures values (0,'Mossling','common'),(1,'Puddlepup','common'),(2,'Dustbun','common'),(3,'Pebblit','common'),(4,'Emberfox','uncommon'),(5,'Thornhare','uncommon'),(6,'Tidewyrm','uncommon'),(7,'Voltgriff','rare'),(8,'Frostail','rare'),(9,'Nightowlet','epic'),(10,'Magmoth','epic'),(11,'Prismaurex','legendary');
create table prizes (pos int not null, id text primary key, name text not null, points int not null);
insert into prizes values (0,'buds','Wireless earbuds',18000),(1,'phone','Flagship phone',110000),(2,'console','Game console',50000),(3,'pc','Gaming PC',190000),(4,'headset','Studio headphones',32000),(5,'watch','Dive watch',85000),(6,'shoe','Limited sneakers',24000),(7,'bag','Designer bag',140000),(8,'slab','Graded card, mint 10',36000),(9,'sealed','Sealed card box',15000),(10,'trip','Beach trip for two',300000),(11,'car','Sports car',4500000);
create table cases (pos int not null, id text primary key, name text not null, cost int not null);
insert into cases values (1,'starter','Starter case',2000),(2,'tech','Tech case',9000),(3,'style','Style case',14000);
create table case_items (case_id text references cases, pos int, weight numeric not null check (weight >= 0), points int, usd numeric, packs int, prize text references prizes, primary key (case_id, pos));
insert into case_items values ('starter',0,45,800,null,null,null),('starter',1,30,1800,null,null,null),('starter',2,14,null,3,null,null),('starter',3,9.5,null,null,2,null),('starter',4,1.5,null,null,null,'sealed'),('tech',0,50,4000,null,null,null),('tech',1,30,8000,null,null,null),('tech',2,13.5,null,null,null,'buds'),('tech',3,4.5,null,null,null,'headset'),('tech',4,1.6,null,null,null,'console'),('tech',5,0.4,null,null,null,'phone'),('style',0,52,6500,null,null,null),('style',1,30,12000,null,null,null),('style',2,14,null,null,null,'shoe'),('style',3,3.2,null,null,null,'watch'),('style',4,0.8,null,null,null,'bag');
create table levels (pos int primary key, name text not null, at_usd numeric not null, reward_usd numeric not null);
insert into levels values (0,'Bronze',0,0),(1,'Silver',500,10),(2,'Gold',2500,50),(3,'Platinum',10000,200),(4,'Diamond',50000,1000);
create table daily_rewards (kind text check (kind in ('streak','wheel')), pos int, points int, usd numeric, packs int, primary key (kind, pos));
insert into daily_rewards values ('streak',0,250,null,null),('streak',1,500,null,null),('streak',2,null,2,null),('streak',3,1000,null,null),('streak',4,null,null,1),('streak',5,null,5,null),('streak',6,null,null,2),('wheel',0,100,null,null),('wheel',1,null,1,null),('wheel',2,500,null,null),('wheel',3,null,null,1),('wheel',4,250,null,null),('wheel',5,null,5,null),('wheel',6,100,null,null),('wheel',7,null,2,null),('wheel',8,1000,null,null),('wheel',9,null,null,1),('wheel',10,250,null,null),('wheel',11,null,25,null);
create table promos (code text primary key, points int, usd numeric, packs int, active boolean not null default true);
insert into promos values ('WELCOME',1000,null,null),('RIPIT',null,null,1),('HIGHROLL',null,25,null);

/* ================= PLAYER DATA ================= */
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_-]{3,16}$'),
  adult_confirmed_at timestamptz not null, created_at timestamptz not null default now(),
  coin text not null default 'BTC' references coins, points bigint not null default 0 check (points >= 0), packs int not null default 0 check (packs >= 0),
  xp numeric(18,2) not null default 0, loss numeric(18,2) not null default 0,
  first_deposit boolean not null default false, bonus_amount numeric(18,2), bonus_need numeric(18,2), bonus_done numeric(18,2),
  streak_n int not null default 0, streak_day date, wheel_day date, cash_at timestamptz,
  claimed int[] not null default '{0}', promos text[] not null default '{}',
  deposit_limit int, break_until timestamptz,
  server_seed text not null, client_seed text not null, nonce int not null default 0, last_seed jsonb
);
create unique index on profiles (lower(username));
create table balances (user_id uuid references profiles on delete cascade, coin text references coins, amount numeric(36,18) not null default 0 check (amount >= 0), primary key (user_id, coin));
create table transactions (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade, type text not null, usd numeric(18,2) not null, coin text not null, note text, status text not null default 'Complete', created_at timestamptz not null default clock_timestamp());
create table bets (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade, game text not null, stake numeric(18,2) not null check (stake >= 0), pay numeric(18,2), coin text not null, nonce int not null, seed_hash text not null, client_seed text not null, detail jsonb not null default '{}', created_at timestamptz not null default clock_timestamp());
create table rounds (bet_id uuid primary key references bets on delete cascade, user_id uuid not null references profiles on delete cascade, game text not null, k numeric not null, point numeric, auto numeric, mines int[], opened int[] not null default '{}', started_at timestamptz not null default clock_timestamp(), unique (user_id, game));
create table vault (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade, kind text not null, ref text not null, name text not null, rarity text, worth int not null, state text not null default 'Kept', created_at timestamptz not null default clock_timestamp());
create index on transactions (user_id, created_at desc); create index on bets (user_id, created_at desc); create index on vault (user_id, created_at desc);

/* ================= PRIVATE HELPERS ================= */
create function app.hex(n int) returns text language sql volatile as $$ select encode(extensions.gen_random_bytes(n), 'hex') $$;
create function app.sha(s text) returns text language sql immutable as $$ select encode(extensions.digest(s, 'sha256'), 'hex') $$;
-- Same maths as js/fair.js, so players can check any result themselves.
create function app.floats(server text, client text, nonce int, n int) returns float8[] language plpgsql immutable as $$
declare o float8[] := '{}'; b int := 0; d bytea; i int;
begin
  while coalesce(array_length(o,1),0) < n loop
    d := extensions.hmac(client || ':' || nonce || ':' || b, server, 'sha256');
    for i in 0..7 loop exit when coalesce(array_length(o,1),0) >= n;
      o := o || ((get_byte(d,i*4)::bigint*16777216 + get_byte(d,i*4+1)*65536 + get_byte(d,i*4+2)*256 + get_byte(d,i*4+3))::float8 / 4294967296::float8);
    end loop; b := b + 1;
  end loop; return o;
end $$;
create function app.lock() returns profiles language plpgsql as $$
declare p profiles; begin
  select * into p from profiles where id = auth.uid() for update;
  if not found then raise exception 'Log in first.'; end if; return p;
end $$;
create function app.draw(uid uuid, n int) returns float8[] language plpgsql as $$
declare p profiles; begin update profiles set nonce = nonce + 1 where id = uid returning * into p; return app.floats(p.server_seed, p.client_seed, p.nonce - 1, n); end $$;
create function app.credit(uid uuid, c text, usd numeric) returns void language sql as $$
  insert into balances values (uid, c, usd / (select rate from coins where id = c)) on conflict (user_id, coin) do update set amount = balances.amount + excluded.amount $$;
create function app.reward(uid uuid, pts int, usd numeric, pk int, why text) returns void language plpgsql as $$
declare c text; begin
  update profiles set points = points + coalesce(pts,0), packs = packs + coalesce(pk,0) where id = uid returning coin into c;
  if usd > 0 then perform app.credit(uid, c, usd); insert into transactions(user_id,type,usd,coin,note) values (uid,'Bonus',usd,c,why); end if;
end $$;
create function app.keep(uid uuid, pid text) returns void language sql as $$ insert into vault(user_id,kind,ref,name,worth) select uid,'prize',id,name,round(points*0.8) from prizes where id = pid $$;
create function app.settle(b uuid, amount numeric, info jsonb) returns numeric language plpgsql as $$
declare x bets; a numeric := round(amount,2); begin
  update bets set pay = a, detail = detail || info where id = b and pay is null returning * into x;
  if not found then raise exception 'That bet is already finished.'; end if;
  delete from rounds where bet_id = b;
  if a > 0 then perform app.credit(x.user_id, x.coin, a); end if;
  update profiles set loss = loss - a where id = x.user_id; return a;
end $$;
create function app.mines_mult(k numeric, mines int, opened int) returns numeric language plpgsql immutable as $$
declare m float8 := k / 100; i int; begin
  if opened = 0 then return 1; end if;
  for i in 0..opened-1 loop m := m * (25 - i)::float8 / (25 - mines - i)::float8; end loop; return floor(m * 100)::numeric / 100;
end $$;
-- Finish a crash round if time has passed its crash point or auto cash-out.
create function app.crash_sync(uid uuid) returns jsonb language plpgsql as $$
declare r rounds; s numeric; t float8; m float8; begin
  select * into r from rounds where user_id = uid and game = 'crash'; if not found then return null; end if;
  select stake into s from bets where id = r.bet_id;
  t := extract(epoch from clock_timestamp() - r.started_at); m := exp(least(t * 0.16, 100));
  if r.auto is not null and r.auto <= r.point and m >= r.auto then
    return jsonb_build_object('done',true,'id',r.bet_id,'point',r.point,'out',r.auto,'pay',app.settle(r.bet_id, s * r.auto, jsonb_build_object('point',r.point,'out',r.auto)));
  elsif m >= r.point then
    return jsonb_build_object('done',true,'id',r.bet_id,'point',r.point,'out',null,'pay',app.settle(r.bet_id, 0, jsonb_build_object('point',r.point)));
  end if;
  return jsonb_build_object('done',false,'id',r.bet_id,'elapsed',t);
end $$;
create function app.streak(p profiles) returns jsonb language sql stable as $$
  select case when p.streak_day = d then jsonb_build_object('n',p.streak_n,'ready',false) else jsonb_build_object('n',case when p.streak_day = d - 1 then p.streak_n % 7 else 0 end,'ready',true) end from (select (now() at time zone 'utc')::date d) x $$;
create function app.ms(t timestamptz) returns bigint language sql immutable as $$ select coalesce((extract(epoch from t)*1000)::bigint, 0) $$;

/* ================= SIGN-UP ================= */
create function app.new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.raw_user_meta_data->>'adult') is distinct from 'true' then raise exception 'Confirm your age to continue.'; end if;
  insert into profiles(id,username,adult_confirmed_at,points,packs,server_seed,client_seed) select new.id, new.raw_user_meta_data->>'username', now(), start_points, 1, app.hex(32), app.hex(6) from settings;
  return new;
end $$;
create trigger casino_new_user after insert on auth.users for each row execute function app.new_user();

/* ================= WHAT THE SITE CAN CALL ================= */
create function username_free(name text) returns boolean language sql stable security definer set search_path = public as $$ select not exists (select 1 from profiles where lower(username) = lower(name)) $$;
create function catalog() returns jsonb language sql stable security definer set search_path = public as $$ select jsonb_build_object(
  'settings', (select to_jsonb(s) - 'id' from settings s), 'coins', (select jsonb_object_agg(id, rate) from coins),
  'plinko', (select jsonb_agg(mult order by slot) from plinko_payouts), 'cards', (select jsonb_agg(to_jsonb(c) order by pos) from card_odds c), 'creatures', (select jsonb_agg(to_jsonb(c) order by pos) from creatures c),
  'prizes', (select jsonb_agg(to_jsonb(p) order by pos) from prizes p), 'levels', (select jsonb_agg(to_jsonb(l) order by pos) from levels l),
  'cases', (select jsonb_agg(to_jsonb(c) || jsonb_build_object('items', (select jsonb_agg(jsonb_strip_nulls(to_jsonb(i)) order by i.pos) from case_items i where i.case_id = c.id)) order by c.pos) from cases c),
  'streak', (select jsonb_agg(jsonb_strip_nulls(to_jsonb(d)) order by pos) from daily_rewards d where kind = 'streak'), 'wheel', (select jsonb_agg(jsonb_strip_nulls(to_jsonb(d)) order by pos) from daily_rewards d where kind = 'wheel')) $$;

create function me() returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); r rounds; o jsonb := '{}'; begin
  perform app.crash_sync(p.id); select * into p from profiles where id = p.id;
  for r in select * from rounds where user_id = p.id loop
    o := o || jsonb_build_object(r.game, jsonb_build_object('id',r.bet_id,'stake',(select stake from bets where id = r.bet_id),'auto',r.auto,'elapsed',extract(epoch from clock_timestamp()-r.started_at),'count',coalesce(array_length(r.mines,1),0),'opened',to_jsonb(r.opened),'mult',app.mines_mult(r.k,coalesce(array_length(r.mines,1),1),coalesce(array_length(r.opened,1),0))));
  end loop;
  return jsonb_build_object('id',p.id,'name',p.username,'coin',p.coin,'points',p.points,'packs',p.packs,'xp',p.xp,'loss',p.loss,'firstDeposit',p.first_deposit,
    'bonus',case when p.bonus_amount is null then null else jsonb_build_object('amount',p.bonus_amount,'need',p.bonus_need,'done',p.bonus_done) end,
    'claimed',p.claimed,'promos',p.promos,'limit',p.deposit_limit,'breakUntil',app.ms(p.break_until),'cashAt',app.ms(p.cash_at),'streak',app.streak(p),'wheelReady',p.wheel_day is distinct from (now() at time zone 'utc')::date,
    'fair',jsonb_build_object('hash',app.sha(p.server_seed),'client',p.client_seed,'nonce',p.nonce,'last',p.last_seed),'open',o,
    'week',(select coalesce(sum(stake),0) from bets where user_id = p.id and created_at > now() - interval '7 days'),
    'bal',(select coalesce(jsonb_object_agg(coin,amount),'{}') from balances where user_id = p.id),
    'bets',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'t',app.ms(created_at),'game',game,'stake',stake,'pay',coalesce(pay,0),'live',pay is null,'coin',coin,'nonce',nonce) order by created_at desc),'[]') from (select * from bets where user_id = p.id order by created_at desc limit 50) b),
    'tx',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'t',app.ms(created_at),'type',type,'usd',usd,'coin',coin,'note',note,'status',status) order by created_at desc),'[]') from (select * from transactions where user_id = p.id order by created_at desc limit 50) t),
    'vault',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'kind',kind,'ref',ref,'name',name,'rarity',rarity,'worth',worth,'state',state) order by created_at desc),'[]') from (select * from vault where user_id = p.id order by created_at desc limit 120) v));
end $$;

create function set_coin(c text) returns void language plpgsql security definer set search_path = public as $$ declare p profiles := app.lock(); begin update profiles set coin = c where id = p.id; end $$;
create function play_deposit(c text, net text, amount numeric) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); s settings; a numeric := round(amount,2); d numeric; b numeric := 0; begin
  select * into s from settings;
  if a is null or not a >= 5 or a = 'NaN' then raise exception 'The smallest deposit is $5.'; end if;
  if a > s.max_deposit then raise exception 'Example deposits stop at $%.', s.max_deposit; end if;
  if not exists (select 1 from coins where id = c) then raise exception 'Pick a coin.'; end if;
  if p.deposit_limit is not null then
    select coalesce(sum(usd),0) into d from transactions where user_id = p.id and type = 'Deposit' and (created_at at time zone 'utc')::date = (now() at time zone 'utc')::date;
    if d + a > p.deposit_limit then raise exception 'That goes over your daily deposit limit of $%. You have $% left today.', p.deposit_limit, greatest(0, p.deposit_limit - d); end if;
  end if;
  perform app.credit(p.id, c, a); insert into transactions(user_id,type,usd,coin,note) values (p.id,'Deposit',a,c,left(net,30));
  if not p.first_deposit then b := round(least(a * s.match_rate, s.match_max),2); end if;
  update profiles set coin = c, first_deposit = true, bonus_amount = case when b > 0 then b else bonus_amount end, bonus_need = case when b > 0 then b * s.match_playthrough else bonus_need end, bonus_done = case when b > 0 then 0 else bonus_done end where id = p.id;
  return jsonb_build_object('bonus', b);
end $$;
create function play_withdraw(c text, net text, amount numeric) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); a numeric := round(amount,2); r numeric; h numeric; begin
  if a is null or not a >= 10 or a = 'NaN' then raise exception 'The smallest withdrawal is $10.'; end if;
  select rate into r from coins where id = c; select b.amount into h from balances b where user_id = p.id and coin = c;
  if a / r > coalesce(h,0) then raise exception 'You have $% in %.', trunc(coalesce(h,0) * r, 2), c; end if;
  update balances b set amount = b.amount - a / r where user_id = p.id and coin = c;
  insert into transactions(user_id,type,usd,coin,note,status) values (p.id,'Withdrawal',-a,c,left(net,30),'Pending');
end $$;

create function play(game text, stake numeric, opts jsonb default '{}') returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); s settings; a numeric := round(stake,2); r numeric; h numeric; k numeric; f float8[]; b uuid; un numeric := 0; o jsonb; n int; m numeric; v numeric; path int[]; pool int[]; pick int[] := '{}'; i int; j int; begin
  select * into s from settings; k := round((1 - s.house_edge) * 100, 2);
  if p.break_until > now() then raise exception 'You''re on a break until % UTC.', to_char(p.break_until at time zone 'utc','Mon DD, HH24:MI'); end if;
  if game not in ('crash','dice','plinko','mines') then raise exception 'That game is a preview.'; end if;
  if a is null or not a >= 0 or a = 'NaN' then raise exception 'Enter a bet of $0 or more.'; end if;   -- $0 is a free bet: nothing to lose, nothing to win
  if a > s.max_bet then raise exception 'The biggest bet is $%.', s.max_bet; end if;
  if game = 'crash' then perform app.crash_sync(p.id); end if;
  if exists (select 1 from rounds x where x.user_id = p.id and x.game = play.game) then raise exception 'Finish your open round first.'; end if;
  if game = 'dice' then n := (opts->>'over')::int; if n is null or n not between 2 and 97 then raise exception 'Pick a number from 2 to 97.'; end if; end if;
  if game = 'mines' then n := (opts->>'count')::int; if n is null or n not between 1 and 24 then raise exception 'Pick 1 to 24 mines.'; end if; end if;
  if game = 'crash' and opts->>'auto' is not null then v := trunc((opts->>'auto')::numeric,2); if v = 'NaN' or v < 1.01 then raise exception 'Auto cash-out starts at 1.01×.'; end if; end if;
  select rate into r from coins where id = p.coin; select amount into h from balances where user_id = p.id and coin = p.coin;
  if a / r > coalesce(h,0) then raise exception 'Not enough %. Deposit or switch coins.', p.coin; end if;
  update balances set amount = amount - a / r where user_id = p.id and coin = p.coin;
  update profiles set xp = xp + a, loss = loss + a, points = points + round(a * s.points_per_usd), bonus_done = bonus_done + a where id = p.id;
  if p.bonus_amount is not null and p.bonus_done + a >= p.bonus_need then
    un := p.bonus_amount; update profiles set bonus_amount = null, bonus_need = null, bonus_done = null where id = p.id; perform app.reward(p.id, null, un, null, 'Welcome match'); end if;
  insert into bets(user_id,game,stake,coin,nonce,seed_hash,client_seed,detail) values (p.id,game,a,p.coin,p.nonce,app.sha(p.server_seed),p.client_seed,jsonb_build_object('edge',s.house_edge)) returning id into b;
  f := app.draw(p.id, case game when 'plinko' then 12 when 'mines' then n else 1 end); o := jsonb_build_object('id',b,'unlocked',un,'coin',p.coin);
  if game = 'dice' then
    v := floor(f[1] * 10000)::numeric / 100; m := floor(k * 100 / (100 - n)) / 100; if v < n then m := 0; end if;
    return o || jsonb_build_object('roll',v,'mult',m,'pay',app.settle(b, a * m, jsonb_build_object('roll',v,'over',n)));
  elsif game = 'plinko' then
    select array_agg(case when x < 0.5 then 0 else 1 end order by q) into path from unnest(f) with ordinality t(x,q); select sum(x) into i from unnest(path) x; select mult into m from plinko_payouts where slot = i;
    return o || jsonb_build_object('path',to_jsonb(path),'slot',i,'mult',m,'pay',app.settle(b, a * m, jsonb_build_object('slot',i)));
  elsif game = 'mines' then
    pool := array(select generate_series(0,24));
    for i in 1..n loop j := floor(f[i] * array_length(pool,1))::int + 1; pick := pick || pool[j]; pool := pool[1:j-1] || pool[j+1:]; end loop;
    insert into rounds(bet_id,user_id,game,k,mines) values (b,p.id,game,k,pick); return o;
  end if;
  insert into rounds(bet_id,user_id,game,k,point,auto) values (b,p.id,game,k,least(1000000, greatest(1, floor(k::float8 / (1 - f[1]))::numeric / 100)),v); return o;
end $$;
create function mines_open(cell int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); r rounds; s numeric; n int; c int; m numeric; begin
  select * into r from rounds where user_id = p.id and game = 'mines'; if not found then raise exception 'Place a bet first.'; end if;
  if cell is null or cell not between 0 and 24 or cell = any(r.opened) then raise exception 'Pick another tile.'; end if;
  select stake into s from bets where id = r.bet_id; c := array_length(r.mines,1);
  if cell = any(r.mines) then perform app.settle(r.bet_id, 0, jsonb_build_object('mines',r.mines,'opened',r.opened || cell)); return jsonb_build_object('done',true,'mine',true,'mines',to_jsonb(r.mines),'mult',0,'pay',0); end if;
  update rounds set opened = opened || cell where bet_id = r.bet_id; n := coalesce(array_length(r.opened,1),0) + 1; m := app.mines_mult(r.k, c, n);
  if n = 25 - c then return jsonb_build_object('done',true,'mine',false,'mines',to_jsonb(r.mines),'mult',m,'pay',app.settle(r.bet_id, s * m, jsonb_build_object('mines',r.mines))); end if;
  return jsonb_build_object('done',false,'mine',false,'mult',m,'next',app.mines_mult(r.k, c, n + 1));
end $$;
create function mines_cash() returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); r rounds; s numeric; m numeric; begin
  select * into r from rounds where user_id = p.id and game = 'mines'; if not found or r.opened = '{}' then raise exception 'Open a tile first.'; end if;
  select stake into s from bets where id = r.bet_id; m := app.mines_mult(r.k, array_length(r.mines,1), array_length(r.opened,1));
  return jsonb_build_object('done',true,'mines',to_jsonb(r.mines),'mult',m,'pay',app.settle(r.bet_id, s * m, jsonb_build_object('mines',r.mines,'opened',r.opened)));
end $$;
create function crash_poll() returns jsonb language plpgsql security definer set search_path = public as $$ declare p profiles := app.lock(); begin return coalesce(app.crash_sync(p.id), (select jsonb_build_object('done',true,'id',id,'point',detail->'point','out',detail->'out','pay',pay) from bets where user_id = p.id and game = 'crash' and pay is not null order by created_at desc limit 1)); end $$;
create function crash_cash() returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); r rounds; s numeric; m numeric; o jsonb; begin
  o := app.crash_sync(p.id); if o is null or (o->>'done')::boolean then return o; end if;
  select * into r from rounds where user_id = p.id and game = 'crash'; select stake into s from bets where id = r.bet_id;
  m := least(r.point, greatest(1, floor(exp(extract(epoch from clock_timestamp() - r.started_at)::float8 * 0.16) * 100)::numeric / 100));
  return jsonb_build_object('done',true,'id',r.bet_id,'point',r.point,'out',m,'pay',app.settle(r.bet_id, s * m, jsonb_build_object('point',r.point,'out',m)));
end $$;

create function open_pack() returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); cost int; f float8[]; tot numeric; x float8; i int; k card_odds; c creatures; ids uuid[] := '{}'; v uuid; n int; begin
  select pack_cost into cost from settings;
  if p.packs > 0 then update profiles set packs = packs - 1 where id = p.id; elsif p.points >= cost then update profiles set points = points - cost where id = p.id;
  else raise exception 'A pack costs % points. Play or claim a bonus to earn more.', to_char(cost,'FM999,999'); end if;
  f := app.draw(p.id, 10); select sum(weight) into tot from card_odds;
  for i in 0..4 loop
    x := f[i*2+1] * tot; for k in select * from card_odds where weight > 0 order by pos loop x := x - k.weight; exit when x < 0; end loop;
    select count(*) into n from creatures where rarity = k.rarity; select * into c from creatures where rarity = k.rarity order by pos offset floor(f[i*2+2] * n)::int limit 1;
    insert into vault(user_id,kind,ref,name,rarity,worth) values (p.id,'card',c.name,c.name,k.rarity,k.worth) returning id into v; ids := ids || v;
  end loop;
  return (select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'ref',ref,'name',name,'rarity',rarity,'worth',worth,'state',state) order by worth) from vault where id = any(ids));
end $$;
create function open_case(cid text) returns int language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); c cases; f float8[]; x float8; i case_items; begin
  select * into c from cases where id = cid; if not found then raise exception 'Pick a case.'; end if;
  if p.points < c.cost then raise exception 'This case costs % points. You have %.', to_char(c.cost,'FM999,999'), to_char(p.points,'FM999,999,999'); end if;
  update profiles set points = points - c.cost where id = p.id; f := app.draw(p.id, 1); x := f[1] * (select sum(weight) from case_items where case_id = cid);
  for i in select * from case_items where case_id = cid and weight > 0 order by pos loop x := x - i.weight; exit when x < 0; end loop;
  if i.prize is not null then perform app.keep(p.id, i.prize); else perform app.reward(p.id, i.points, i.usd, i.packs, c.name); end if;
  return (select count(*) from case_items where case_id = cid and pos < i.pos);
end $$;
create function redeem(pid text) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); c int; begin select points into c from prizes where id = pid; if not found then raise exception 'Pick a prize.'; end if;
  if p.points < c then raise exception 'You need % more points for this.', to_char(c - p.points,'FM999,999,999'); end if;
  update profiles set points = points - c where id = p.id; perform app.keep(p.id, pid); end $$;
create function swap_items(ids uuid[]) returns bigint language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); t bigint; begin with d as (delete from vault where user_id = p.id and id = any(ids) and state = 'Kept' returning worth) select coalesce(sum(worth),0) into t from d; update profiles set points = points + t where id = p.id; return t; end $$;
create function ship_item(item uuid) returns void language plpgsql security definer set search_path = public as $$ declare p profiles := app.lock(); begin update vault set state = 'Shipping requested' where id = item and user_id = p.id and kind = 'prize' and state = 'Kept'; end $$;

create function claim_streak() returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); s jsonb := app.streak(p); d daily_rewards; begin
  if not (s->>'ready')::boolean then raise exception 'You already opened today''s chest. Come back tomorrow.'; end if;
  select * into d from daily_rewards where kind = 'streak' and pos = (s->>'n')::int; update profiles set streak_n = (s->>'n')::int + 1, streak_day = (now() at time zone 'utc')::date where id = p.id;
  perform app.reward(p.id, d.points, d.usd, d.packs, 'Daily chest'); return jsonb_strip_nulls(to_jsonb(d)); end $$;
create function spin_wheel() returns int language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); d daily_rewards; i int; f float8[]; t date := (now() at time zone 'utc')::date; begin
  if p.wheel_day = t then raise exception 'You already spun today. The wheel resets at midnight UTC.'; end if;
  update profiles set wheel_day = t where id = p.id; f := app.draw(p.id, 1); i := floor(f[1] * (select count(*) from daily_rewards where kind = 'wheel'))::int;
  select * into d from daily_rewards where kind = 'wheel' and pos = i; perform app.reward(p.id, d.points, d.usd, d.packs, 'Daily wheel'); return i; end $$;
create function claim_cashback() returns numeric language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); a numeric; begin
  if p.cash_at > now() - interval '7 days' then raise exception 'Cashback pays once a week.'; end if;
  select round(greatest(0, p.loss) * cashback, 2) into a from settings; if a < 0.01 then raise exception 'No losses to pay back right now.'; end if;
  update profiles set loss = 0, cash_at = now() where id = p.id; perform app.reward(p.id, null, a, null, 'Weekly cashback'); return a; end $$;
create function claim_level(lv int) returns numeric language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); l levels; begin select * into l from levels where pos = lv; if not found or p.xp < l.at_usd or lv = any(p.claimed) then raise exception 'That level reward isn''t ready.'; end if;
  update profiles set claimed = claimed || lv where id = p.id; perform app.reward(p.id, null, l.reward_usd, null, l.name || ' level'); return l.reward_usd; end $$;
create function use_promo(promo_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); r promos; begin select * into r from promos where code = upper(trim(promo_code)) and active; if not found then raise exception 'That code isn''t valid. Check the spelling.'; end if;
  if r.code = any(p.promos) then raise exception 'You already used that code.'; end if;
  update profiles set promos = promos || r.code where id = p.id; perform app.reward(p.id, r.points, r.usd, r.packs, 'Code ' || r.code); return jsonb_strip_nulls(to_jsonb(r)); end $$;

create function set_client_seed(s text) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); begin if coalesce(trim(s),'') = '' then raise exception 'Enter a client seed.'; end if; update profiles set client_seed = left(trim(s),40) where id = p.id; end $$;
create function rotate_seed() returns void language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); begin perform app.crash_sync(p.id);
  if exists (select 1 from rounds where user_id = p.id) then raise exception 'Finish your open round before revealing the seed.'; end if;
  update profiles set last_seed = jsonb_build_object('server',server_seed,'hash',app.sha(server_seed),'client',client_seed,'bets',nonce), server_seed = app.hex(32), nonce = 0 where id = p.id; end $$;
create function set_limit(n int) returns void language plpgsql security definer set search_path = public as $$ declare p profiles := app.lock(); begin update profiles set deposit_limit = case when n > 0 then n end where id = p.id; end $$;
create function take_break(hours int) returns void language plpgsql security definer set search_path = public as $$ declare p profiles := app.lock(); begin
  if hours is null or hours not between 1 and 8760 then raise exception 'Pick a break length.'; end if; update profiles set break_until = greatest(break_until, now() + make_interval(hours => hours)) where id = p.id; end $$;
create function delete_me() returns void language plpgsql security definer set search_path = public as $$ begin if auth.uid() is null then raise exception 'Log in first.'; end if; delete from auth.users where id = auth.uid(); end $$;

/* ================= LOCK EVERYTHING DOWN ================= */
do $$ declare t record; begin
  for t in select c.oid::regclass r from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and c.relname = any(array['settings','coins','plinko_payouts','card_odds','creatures','prizes','cases','case_items','levels','daily_rewards','promos','profiles','balances','transactions','bets','rounds','vault']) loop
    execute format('alter table %s enable row level security', t.r); execute format('revoke all on %s from anon, authenticated', t.r); end loop;
  for t in select p.oid::regprocedure r, p.proname n from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef loop
    execute format('revoke all on function %s from public, anon, authenticated', t.r); execute format('grant execute on function %s to authenticated', t.r);
    if t.n in ('catalog','username_free') then execute format('grant execute on function %s to anon', t.r); end if; end loop;
  for t in select p.oid::regprocedure r from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'app' loop execute format('revoke all on function %s from public', t.r); end loop;
end $$;
revoke all on schema app from public, anon, authenticated;
