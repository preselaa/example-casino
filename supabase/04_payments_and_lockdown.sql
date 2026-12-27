-- Closes every way to get balance for free, and adds the payment page. Run after 03_cash_styles_chicken.sql.
/* ---------- $0 bets can never pay, and no single bet can pay more than max_win ---------- */
alter table bets add constraint free_bets_pay_nothing check (stake > 0 or coalesce(pay, 0) = 0);
alter table settings add column max_win numeric not null default 100000, add column daily_unlock numeric not null default 50;
select app.patch('app.settle(uuid,numeric,jsonb)', 'update bets set pay = a,', 'a := least(a, (select max_win from settings)); if (select stake from bets where id = b) = 0 then a := 0; end if;
  update bets set pay = a,');
select app.patch('play(text,numeric,jsonb)', 'if game = ''crash'' then perform app.crash_sync(p.id); end if;', 'if (select count(*) from bets x where x.user_id = p.id and x.created_at > now() - interval ''10 seconds'') > 80 then raise exception ''Slow down a little and try again.''; end if;
  if game = ''crash'' then perform app.crash_sync(p.id); end if;');

/* ---------- no free money: sign-up packs, codes and daily rewards ---------- */
select app.patch('app.new_user()', 'start_points, 1, app.hex(32)', 'start_points, 0, app.hex(32)');
update profiles set packs = 0; update promos set active = false;
delete from daily_rewards;
insert into daily_rewards(kind,pos,usd) values ('streak',0,0.05),('streak',1,0.05),('streak',2,0.10),('streak',3,0.10),('streak',4,0.15),('streak',5,0.20),('streak',6,0.25),
 ('wheel',0,0.05),('wheel',1,0.10),('wheel',2,0.25),('wheel',3,0.05),('wheel',4,0.10),('wheel',5,0.50),('wheel',6,0.05),('wheel',7,0.15),('wheel',8,0.25),('wheel',9,0.05),('wheel',10,0.10),('wheel',11,1);
update levels set reward_usd = case pos when 1 then 1 when 2 then 5 when 3 then 20 when 4 then 100 else 0 end;
create function app.bet_today(uid uuid) returns numeric language sql stable as $$ select coalesce(sum(stake),0) from bets where user_id = uid and created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc' $$;
create function app.unlock(uid uuid) returns void language plpgsql as $$ declare n numeric := (select daily_unlock from settings); begin if app.bet_today(uid) < n then raise exception 'Bet $% today to unlock this.', trunc(n); end if; end $$;
select app.patch('claim_streak()', 'if not (s->>''ready'')::boolean then', 'perform app.unlock(p.id); if not (s->>''ready'')::boolean then');
select app.patch('spin_wheel()', 'if p.wheel_day = t then', 'perform app.unlock(p.id); if p.wheel_day = t then');

/* ---------- buy and open up to 10 packs together ---------- */
drop function buy_pack(text, boolean, text);
create function buy_packs(tid text, pull text default 'normal', qty int default 1) returns uuid[] language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); t pack_tiers; o uuid[]; begin
  select * into t from pack_tiers where id = tid; if not found or not exists (select 1 from pack_styles where id = pull) then raise exception 'Pick a pack.'; end if;
  if qty is null or qty not between 1 and 10 then raise exception 'Buy 1 to 10 packs at a time.'; end if;
  if (select count(*) from owned_packs where user_id = p.id) + qty > 50 then raise exception 'Open some of your waiting packs first.'; end if;
  perform app.charge(p, t.price * qty, 'Pack', case when qty > 1 then qty || ' ' || t.name || ' packs' else t.name || ' pack' end);
  with n as (insert into owned_packs(user_id,tier,style,paid) select p.id, t.id, pull, t.price from generate_series(1, qty) returning id) select array_agg(id) into o from n; return o;
end $$;
create function open_packs(ids uuid[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); o jsonb := '[]'; i int; begin
  if coalesce(array_length(ids,1),0) not between 1 and 10 then raise exception 'Open 1 to 10 packs at a time.'; end if;
  for i in 1..array_length(ids,1) loop o := o || jsonb_build_array(open_pack(ids[i], i - 1)); end loop; return o;
end $$;

/* ---------- payments: a request with a timer. Nothing a player can call adds balance. ---------- */
drop function play_deposit(text, text, numeric);
alter table coins add column change numeric not null default 0, add column updated_at timestamptz;
create table payments (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade, coin text not null references coins, network text not null, usd numeric(12,2) not null check (usd > 0), amount numeric(36,18) not null check (amount > 0), rate numeric not null, address text not null,
  status text not null default 'waiting' check (status in ('waiting','confirmed','cancelled','expired')), created_at timestamptz not null default clock_timestamp(), expires_at timestamptz not null, confirmed_at timestamptz);
create index on payments (user_id, created_at desc); alter table payments enable row level security; revoke all on payments from anon, authenticated;
create function app.pay_json(x payments) returns jsonb language sql stable as $$ select jsonb_build_object('id',x.id,'coin',x.coin,'net',x.network,'usd',x.usd,'amount',x.amount,'rate',x.rate,'address',x.address,'status',case when x.status = 'waiting' and x.expires_at <= now() then 'expired' else x.status end,'left',greatest(0, extract(epoch from x.expires_at - now())),'t',app.ms(x.created_at)) $$;
create function prices() returns jsonb language sql stable security definer set search_path = public as $$ select jsonb_build_object('coins', jsonb_object_agg(id, jsonb_build_object('usd', rate, 'change', change)), 'live', coalesce(min(updated_at) > now() - interval '10 minutes', false)) from coins $$;
create function start_payment(c text, net text, amount numeric) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); s settings; k coins; a numeric := round(amount,2); d numeric; x payments; begin
  select * into s from settings; select * into k from coins where id = c; if not found then raise exception 'Pick a coin.'; end if;
  if net is null or net !~ '^[A-Za-z0-9 ]{2,30}$' then raise exception 'Pick a network.'; end if;
  if a is null or a = 'NaN' or not a >= 10 then raise exception 'The smallest deposit is $10.'; end if;
  if a > s.max_deposit then raise exception 'The biggest deposit is $%.', s.max_deposit; end if;
  if k.updated_at is null or k.updated_at < now() - interval '10 minutes' then raise exception 'Prices are updating. Try again in a minute.'; end if;
  if (select count(*) from payments where user_id = p.id and status = 'waiting' and expires_at > now()) >= 3 then raise exception 'Finish or cancel an open payment first.'; end if;
  if (select count(*) from payments where user_id = p.id and created_at > now() - interval '1 day') >= 25 then raise exception 'Too many payment requests today. Try again tomorrow.'; end if;
  if p.deposit_limit is not null then
    select coalesce(sum(usd),0) into d from payments where user_id = p.id and (status = 'confirmed' or (status = 'waiting' and expires_at > now())) and created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc';
    if d + a > p.deposit_limit then raise exception 'That goes over your daily deposit limit of $%.', p.deposit_limit; end if;
  end if;
  insert into payments(user_id,coin,network,usd,amount,rate,address,expires_at) values (p.id,c,net,a,ceil(a / k.rate * 1e8) / 1e8,k.rate,'EXAMPLE-' || c || '-' || upper(app.hex(5)) || '-DO-NOT-SEND',now() + interval '30 minutes') returning * into x;
  return app.pay_json(x);
end $$;
create function my_payments() returns jsonb language sql stable security definer set search_path = public as $$ select coalesce(jsonb_agg(app.pay_json(x) order by x.created_at desc),'[]') from (select * from payments where user_id = auth.uid() order by created_at desc limit 10) x $$;
create function cancel_payment(pid uuid) returns void language plpgsql security definer set search_path = public as $$ declare p profiles := app.lock(); begin update payments set status = 'cancelled' where id = pid and user_id = p.id and status = 'waiting'; end $$;
-- OWNER ONLY. Run these in the Supabase SQL editor to test with play balance. The website cannot reach them.
create function app.approve_payment(pid uuid) returns text language plpgsql as $$
declare x payments; p profiles; s settings; b numeric := 0; begin
  select * into x from payments where id = pid for update; if not found or x.status <> 'waiting' then raise exception 'That payment is not waiting.'; end if;
  select * into p from profiles where id = x.user_id for update; select * into s from settings;
  update payments set status = 'confirmed', confirmed_at = now() where id = pid;
  insert into balances values (x.user_id, x.coin, x.amount) on conflict (user_id, coin) do update set amount = balances.amount + excluded.amount;
  insert into transactions(user_id,type,usd,coin,note) values (x.user_id,'Deposit',x.usd,x.coin,x.network);
  if not p.first_deposit then b := round(least(x.usd * s.match_rate, s.match_max),2); end if;
  update profiles set coin = x.coin, first_deposit = true, bonus_amount = case when b > 0 then b else bonus_amount end, bonus_need = case when b > 0 then b * s.match_playthrough else bonus_need end, bonus_done = case when b > 0 then 0 else bonus_done end where id = x.user_id;
  return p.username || ' got $' || x.usd;
end $$;
create function app.give_balance(who text, usd numeric) returns text language plpgsql as $$
declare p profiles; begin select * into p from profiles where lower(username) = lower(who) for update; if not found then raise exception 'No player called %.', who; end if;
  if not (usd > 0 and usd <= 100000) then raise exception 'Enter $0.01 to $100,000.'; end if;
  perform app.credit(p.id, p.coin, usd); insert into transactions(user_id,type,usd,coin,note) values (p.id,'Bonus',usd,p.coin,'Added by the owner'); return p.username || ' got $' || usd; end $$;
select app.patch('play_withdraw(text,text,numeric)', '''Complete''', '''Pending''');
create or replace function my_packs() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('unopened',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'tier',tier,'style',style) order by created_at),'[]') from owned_packs where user_id = auth.uid()),
    'cards',(select coalesce(jsonb_object_agg(id,jsonb_build_object('usd',usd,'tier',tier)),'{}') from vault where user_id = auth.uid() and usd is not null),
    'today',app.bet_today(auth.uid()),'unlock',(select daily_unlock from settings)) $$;

revoke all on function buy_packs(text,text,int), open_packs(uuid[]), prices(), start_payment(text,text,numeric), my_payments(), cancel_payment(uuid) from public, anon, authenticated;
grant execute on function buy_packs(text,text,int), open_packs(uuid[]), prices(), start_payment(text,text,numeric), my_payments(), cancel_payment(uuid) to authenticated;
grant execute on function prices() to anon;
revoke all on all functions in schema app from public, anon, authenticated;
