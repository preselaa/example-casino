-- Admin dashboard, referrals, payout tracking and money-leak fixes. Run after 06_blackjack_towers.sql.
/* ---------- leaks ---------- */
-- Payouts used to round up to the next cent, so $0.01 bets paid more than they should. Now they round down.
select app.patch('app.settle(uuid,numeric,jsonb)', 'a numeric := round(amount,2)', 'a numeric := trunc(amount,2)');
alter table settings add column cash_cap numeric not null default 0.001, add column ref_bonus numeric not null default 10, add column ref_min numeric not null default 40;
update settings set match_rate = 1, match_max = 20, match_playthrough = 100, daily_unlock = 200 where true;
alter table profiles add column wagered numeric not null default 0, add column frozen boolean not null default false,
  add column ref_code text not null default upper(app.hex(4)), add column referred_by uuid references profiles on delete set null, add column ref_paid boolean not null default false;
create unique index on profiles (ref_code); create index on profiles (referred_by); create index on bets (created_at desc); create index on transactions (type, created_at desc);
-- Blackjack counts half toward a bonus. VIP progress and cashback pause while a bonus is active, so rewards can't be stacked.
select app.patch('play(text,numeric,jsonb)', 'set xp = xp + a, loss = loss + a,', 'set xp = xp + case when bonus_amount is null then a else 0 end, wagered = wagered + case when bonus_amount is null then a else 0 end, loss = loss + a,');
select app.patch('play(text,numeric,jsonb)', 'bonus_done = bonus_done + a where', 'bonus_done = bonus_done + a * case game when ''blackjack'' then 0.5 else 1 end where');
select app.patch('play(text,numeric,jsonb)', 'p.bonus_done + a >= p.bonus_need', 'p.bonus_done + a * (case game when ''blackjack'' then 0.5 else 1 end) >= p.bonus_need');
select app.patch('play(text,numeric,jsonb)', '''Welcome match''', '''Bonus unlocked''');
select app.patch('play(text,numeric,jsonb)', '> 80 then raise', '> 130 then raise');   -- room for 10 balls a second
select app.patch('app.bj_add(profiles,uuid,numeric)', 'set xp = xp + a, loss = loss + a, bonus_done = bonus_done + a', 'set xp = xp + case when bonus_amount is null then a else 0 end, wagered = wagered + case when bonus_amount is null then a else 0 end, loss = loss + a, bonus_done = bonus_done + a * 0.5');
-- Cashback: 10% of losses, but never more than 0.1% of what was bet. Without the cap, big coin-flip bets were profitable for players.
create function app.cash(p profiles) returns numeric language sql stable as $$ select trunc(least(greatest(0, p.loss) * cashback, p.wagered * cash_cap), 2) from settings $$;
create or replace function claim_cashback() returns numeric language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); a numeric := app.cash(p); begin
  if p.cash_at > now() - interval '7 days' then raise exception 'Cashback pays once a week.'; end if; if a < 0.01 then raise exception 'No cashback to claim right now.'; end if;
  update profiles set loss = 0, wagered = 0, cash_at = now() where id = p.id; perform app.reward(p.id, null, a, null, 'Weekly cashback'); return a; end $$;

/* ---------- freezing ---------- */
create function app.lock_any() returns profiles language plpgsql as $$ declare p profiles; begin select * into p from profiles where id = auth.uid() for update; if not found then raise exception 'Log in first.'; end if; return p; end $$;
create or replace function app.lock() returns profiles language plpgsql as $$ declare p profiles; begin
  select * into p from profiles where id = auth.uid() for update; if not found then raise exception 'Log in first.'; end if;
  if p.frozen then raise exception 'Your account is on hold. Contact support.'; end if; return p; end $$;
select app.patch('me()', 'p profiles := app.lock();', 'p profiles := app.lock_any();');
select app.patch('me()', '''loss'',p.loss,', '''loss'',p.loss,''cash'',app.cash(p),''frozen'',p.frozen,''admin'',exists(select 1 from admins where user_id = p.id),''ref'',p.ref_code,');

/* ---------- referrals ---------- */
-- Bonuses are locked until the player bets them match_playthrough times. A second bonus adds to the first.
create function app.add_bonus(uid uuid, a numeric) returns void language sql as $$ update profiles set bonus_amount = coalesce(bonus_amount,0) + a, bonus_need = coalesce(bonus_need,0) + a * (select match_playthrough from settings), bonus_done = coalesce(bonus_done,0) where id = uid and a > 0 $$;
create or replace function app.new_user() returns trigger language plpgsql security definer set search_path = public as $$ begin
  if (new.raw_user_meta_data->>'adult') is distinct from 'true' then raise exception 'Confirm your age to continue.'; end if;
  insert into profiles(id,username,adult_confirmed_at,points,packs,server_seed,client_seed,referred_by) select new.id, new.raw_user_meta_data->>'username', now(), start_points, 0, app.hex(32), app.hex(6), (select id from profiles where ref_code = upper(trim(new.raw_user_meta_data->>'ref'))) from settings;
  return new; end $$;
create function ref_ok(code text) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from profiles where ref_code = upper(trim(code))) $$;
create function my_refs() returns jsonb language sql stable security definer set search_path = public as $$ select jsonb_build_object('joined',count(*),'paid',count(*) filter (where ref_paid),'list',coalesce(jsonb_agg(jsonb_build_object('name',app.mask(username),'paid',ref_paid) order by created_at desc),'[]')) from profiles where referred_by = auth.uid() $$;
create or replace function app.approve_payment(pid uuid) returns text language plpgsql as $$
declare x payments; p profiles; s settings; t numeric; begin
  select * into x from payments where id = pid for update; if not found or x.status not in ('waiting','expired') then raise exception 'That payment is already closed.'; end if;
  select * into p from profiles where id = x.user_id for update; select * into s from settings;
  update payments set status = 'confirmed', confirmed_at = now() where id = pid;
  insert into balances values (x.user_id, x.coin, x.amount) on conflict (user_id, coin) do update set amount = balances.amount + excluded.amount;
  insert into transactions(user_id,type,usd,coin,note,amount) values (x.user_id,'Deposit',x.usd,x.coin,x.network,x.amount);
  update profiles set coin = x.coin, first_deposit = true where id = x.user_id;
  if not p.first_deposit then perform app.add_bonus(x.user_id, trunc(least(x.usd * s.match_rate, s.match_max),2)); end if;
  select sum(usd) into t from transactions where user_id = x.user_id and type = 'Deposit';
  if p.referred_by is not null and not p.ref_paid and t >= s.ref_min then update profiles set ref_paid = true where id = x.user_id; perform app.add_bonus(p.referred_by, s.ref_bonus); end if;
  return p.username || ' got $' || x.usd; end $$;

/* ---------- where deposits go. CHANGE THESE in the admin dashboard under Settings, or in the Table Editor ---------- */
create table deposit_addresses (coin text not null references coins, network text not null, address text not null check (address ~ '^[A-Za-z0-9:._-]{8,140}$'), primary key (coin, network));
insert into deposit_addresses select c, n, 'EXAMPLE-' || c || '-ADDRESS-CHANGE-ME' from (values ('BTC','Bitcoin'),('BTC','Lightning'),('ETH','Ethereum'),('ETH','Arbitrum'),('ETH','Base'),('SOL','Solana'),('XRP','XRP Ledger'),('XMR','Monero'),('USDT','Tron'),('USDT','Ethereum'),('USDT','Solana'),('USDC','Solana'),('USDC','Ethereum'),('USDC','Base'),('LTC','Litecoin'),('DOGE','Dogecoin'),('BNB','BNB Smart Chain'),('TRX','Tron'),('ADA','Cardano')) v(c,n);
select app.patch('start_payment(text,text,numeric)', 'if net is null or net !~ ''^[A-Za-z0-9 ]{2,30}$'' then', 'if not exists (select 1 from deposit_addresses z where z.coin = c and z.network = net) then');
select app.patch('start_payment(text,text,numeric)', '''EXAMPLE-'' || c || ''-'' || upper(app.hex(5)) || ''-DO-NOT-SEND''', '(select z.address from deposit_addresses z where z.coin = c and z.network = net)');

/* ---------- withdrawals keep the exact coin amount and address ---------- */
alter table transactions add column amount numeric, add column address text, add column txid text, add column done_at timestamptz;
drop function play_withdraw(text,text,numeric);
create function play_withdraw(c text, net text, amount numeric, addr text) returns void language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); a numeric := trunc(amount,2); r numeric; h numeric; w jsonb := app.payout(p.id); begin
  if a is null or a = 'NaN' or not a >= 10 then raise exception 'The smallest withdrawal is $10.'; end if;
  if (w->>'dep')::numeric = 0 then raise exception 'Make a deposit before you withdraw.'; end if;
  if not (w->>'ok')::boolean then raise exception 'Bet $% more to unlock withdrawals.', (w->>'need')::numeric - (w->>'done')::numeric; end if;
  if exists (select 1 from rounds where user_id = p.id) then raise exception 'Finish your open round first.'; end if;
  if not exists (select 1 from deposit_addresses z where z.coin = c and z.network = net) then raise exception 'Pick a coin and network.'; end if;
  if coalesce(trim(addr),'') !~ '^[A-Za-z0-9:._-]{8,140}$' then raise exception 'Enter a valid address.'; end if;
  if (select count(*) from transactions t where t.user_id = p.id and t.type = 'Withdrawal' and t.status = 'Pending') >= 3 then raise exception 'You already have 3 withdrawals waiting.'; end if;
  select rate into r from coins where id = c; select b.amount into h from balances b where user_id = p.id and coin = c;
  if a / r > coalesce(h,0) then raise exception 'You have $% in %.', trunc(coalesce(h,0) * r, 2), c; end if;
  update balances b set amount = b.amount - a / r where user_id = p.id and coin = c;
  insert into transactions(user_id,type,usd,coin,note,status,amount,address) values (p.id,'Withdrawal',-a,c,net,'Pending',trunc(a / r, 8),trim(addr));
end $$;

/* ---------- closing accounts keeps the books ---------- */
create table closed_accounts (id uuid primary key default gen_random_uuid(), username text, deposits numeric, withdrawals numeric, staked numeric, paid numeric, bonuses numeric, closed_at timestamptz not null default now());
create view app.plays as select user_id, game, stake, pay, created_at from bets where pay is not null and stake > 0 union all select user_id, 'prize', -usd, trunc(-usd * 0.8, 2), created_at from transactions where type = 'Prize';
create view app.perks as select user_id, usd, created_at from transactions where type = 'Bonus' and note not in (select name from cases);
create function app.close_account(uid uuid) returns text language plpgsql as $$ declare n text; begin
  select username into n from profiles where id = uid for update; if not found then raise exception 'No such player.'; end if;
  if exists (select 1 from transactions where user_id = uid and type = 'Withdrawal' and status = 'Pending') then raise exception 'Send or reject the waiting withdrawals first.'; end if;
  insert into closed_accounts(username,deposits,withdrawals,staked,paid,bonuses) select n, (select coalesce(sum(usd),0) from transactions where user_id = uid and type = 'Deposit'), (select coalesce(-sum(usd),0) from transactions where user_id = uid and type = 'Withdrawal' and status = 'Complete'), (select coalesce(sum(stake),0) from app.plays where user_id = uid), (select coalesce(sum(pay),0) from app.plays where user_id = uid), (select coalesce(sum(usd),0) from app.perks where user_id = uid);
  delete from auth.users where id = uid; return n; end $$;
create or replace function delete_me() returns void language plpgsql security definer set search_path = public as $$ declare p profiles := app.lock(); begin perform app.close_account(p.id); end $$;

/* ---------- admins ---------- */
create table admins (user_id uuid primary key references profiles on delete cascade, added_at timestamptz not null default now());
create table admin_log (id bigint generated always as identity primary key, admin text not null, action text not null, target text, note text, at timestamptz not null default now());
-- OWNER ONLY, in the SQL editor: select app.make_admin('username');  select app.remove_admin('username');
create function app.make_admin(who text) returns text language plpgsql as $$ declare p profiles; begin select * into p from profiles where lower(username) = lower(who); if not found then raise exception 'No player called %.', who; end if; insert into admins(user_id) values (p.id) on conflict do nothing; return p.username || ' is now an admin'; end $$;
create function app.remove_admin(who text) returns text language plpgsql as $$ begin delete from admins where user_id = (select id from profiles where lower(username) = lower(who)); return who || ' is not an admin'; end $$;
create function app.admin() returns text language plpgsql stable as $$ declare n text; begin select p.username into n from admins a join profiles p on p.id = a.user_id where a.user_id = auth.uid() and not p.frozen; if not found then raise exception 'Admins only.'; end if; return n; end $$;
create function app.log(act text, target text, note text default null) returns void language sql as $$ insert into admin_log(admin,action,target,note) values (app.admin(),act,target,left(note,300)) $$;
create function app.money(uid uuid) returns numeric language sql stable as $$ select coalesce(sum(b.amount * c.rate),0) from balances b join coins c on c.id = b.coin where b.user_id = uid $$;
create or replace function app.give_balance(who text, usd numeric) returns text language plpgsql as $$
declare p profiles; begin select * into p from profiles where lower(username) = lower(who) for update; if not found then raise exception 'No player called %.', who; end if;
  if not (usd > 0 and usd <= 100000) then raise exception 'Enter $0.01 to $100,000.'; end if;
  perform app.credit(p.id, p.coin, usd); insert into transactions(user_id,type,usd,coin,note) values (p.id,'Adjustment',usd,p.coin,'Added by the owner'); return p.username || ' got $' || usd; end $$;

create function admin_overview(since timestamptz default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s timestamptz := coalesce(since, '-infinity'); al boolean := since is null; o jsonb; c record; d0 date := (now() at time zone 'utc')::date - 13; begin perform app.admin();
  select coalesce(sum(staked),0) st, coalesce(sum(paid),0) pa, coalesce(sum(bonuses),0) bo, coalesce(sum(deposits),0) de, coalesce(sum(withdrawals),0) wi, count(*) n into c from closed_accounts where al;
  select jsonb_build_object('staked',coalesce(sum(stake),0)+c.st,'paid',coalesce(sum(pay),0)+c.pa,'bets',count(*),'active',count(distinct user_id)) into o from app.plays where created_at >= s;
  return o || jsonb_build_object('bonuses',(select coalesce(sum(usd),0)+c.bo from app.perks where created_at >= s),
    'free',(select count(*) from bets where stake = 0 and created_at >= s),
    'deposits',(select coalesce(sum(usd),0)+c.de from transactions where type='Deposit' and created_at >= s),
    'sent',(select coalesce(-sum(usd),0)+c.wi from transactions where type='Withdrawal' and status='Complete' and done_at >= s),
    'coins',(select coalesce(jsonb_agg(x),'[]') from (select k.id coin, coalesce(i.a,0) inn, coalesce(w.a,0) outt, coalesce(b.a,0) held, k.rate from coins k left join (select coin, sum(amount) a from transactions where type='Deposit' and created_at >= s group by 1) i on i.coin=k.id left join (select coin, sum(amount) a from transactions where type='Withdrawal' and status='Complete' and done_at >= s group by 1) w on w.coin=k.id left join (select coin, sum(amount) a from balances group by 1) b on b.coin=k.id where coalesce(i.a,0)+coalesce(w.a,0)+coalesce(b.a,0) > 0 order by coalesce(b.a,0)*k.rate desc) x),
    'pending',(select jsonb_build_object('n',count(*),'usd',coalesce(-sum(usd),0)) from transactions where type='Withdrawal' and status='Pending'),
    'waiting',(select jsonb_build_object('n',count(*),'usd',coalesce(sum(usd),0)) from payments where status='waiting' and expires_at > now()),
    'ship',(select count(*) from vault where state='Shipping requested'),
    'owed',(select coalesce(sum(b.amount*k.rate),0) from balances b join coins k on k.id=b.coin),'items',(select coalesce(sum(usd),0) from vault where state='Kept') + (select coalesce(sum(paid),0) from owned_packs),
    'players',(select count(*) from profiles),'fresh',(select count(*) from profiles where created_at >= s),'priceAge',(select extract(epoch from now()-min(updated_at)) from coins),
    'games',(select coalesce(jsonb_agg(x order by x.staked desc),'[]') from (select game, count(*) bets, sum(stake) staked, sum(pay) paid from app.plays where created_at >= s group by 1) x),
    'days',(select jsonb_agg(jsonb_build_object('d',d::date,'v',(select coalesce(sum(stake-pay),0) from app.plays where (created_at at time zone 'utc')::date = d::date) - (select coalesce(sum(usd),0) from app.perks where (created_at at time zone 'utc')::date = d::date)) order by d) from generate_series(d0::timestamp, d0::timestamp + interval '13 days', interval '1 day') d),
    'top',(select coalesce(jsonb_agg(x),'[]') from (select p.id, p.username name, sum(y.pay-y.stake) net from app.plays y join profiles p on p.id=y.user_id where y.created_at >= s group by 1,2 having sum(y.pay-y.stake) > 0 order by 3 desc limit 5) x)); end $$;

create function admin_players(q text default '', sort text default 'new', off int default 0) returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform app.admin();
  return (select coalesce(jsonb_agg(x),'[]') from (select p.id, p.username name, u.email, app.ms(p.created_at) t, p.frozen, exists(select 1 from admins a where a.user_id=p.id) admin, app.money(p.id) bal,
    (select coalesce(sum(usd),0) from transactions t where t.user_id=p.id and type='Deposit') dep, (select coalesce(-sum(usd),0) from transactions t where t.user_id=p.id and type='Withdrawal' and status='Complete') wd,
    coalesce(b.net,0) net, coalesce(b.staked,0) staked, app.ms(b.last) last from profiles p join auth.users u on u.id=p.id left join (select user_id, sum(stake-pay) net, sum(stake) staked, max(created_at) last from app.plays group by 1) b on b.user_id=p.id
    where (coalesce(q,'')='' or strpos(lower(p.username),lower(q)) > 0 or strpos(lower(u.email),lower(q)) > 0)
    order by case sort when 'balance' then app.money(p.id) when 'won' then -coalesce(b.net,0) when 'lost' then coalesce(b.net,0) when 'bet' then coalesce(b.staked,0) else extract(epoch from p.created_at) end desc, p.id limit 50 offset greatest(0,off)) x); end $$;

create function admin_bets(q text default '', g text default '', kind text default 'all', before timestamptz default null) returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform app.admin();
  return (select coalesce(jsonb_agg(x),'[]') from (select b.id, app.ms(b.created_at) t, b.created_at at, p.id uid, p.username name, b.game, b.stake, b.pay, b.coin, b.detail - 'edge' info from bets b join profiles p on p.id=b.user_id
    where (before is null or b.created_at < before) and (coalesce(q,'')='' or strpos(lower(p.username),lower(q)) > 0) and (coalesce(g,'')='' or b.game=g)
      and case kind when 'won' then b.pay > b.stake and b.stake > 0 when 'lost' then b.pay < b.stake when 'big' then b.pay >= 500 or b.stake >= 500 when 'free' then b.stake = 0 when 'open' then b.pay is null else b.stake > 0 end order by b.created_at desc limit 60) x); end $$;

create function admin_player(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform app.admin();
  return (select jsonb_build_object('id',p.id,'name',p.username,'email',u.email,'t',app.ms(p.created_at),'seen',app.ms(u.last_sign_in_at),'frozen',p.frozen,'admin',exists(select 1 from admins a where a.user_id=p.id),'bal',app.money(p.id),'coin',p.coin,
    'bonus',p.bonus_amount,'need',p.bonus_need,'done',p.bonus_done,'limit',p.deposit_limit,'ref',p.ref_code,'by',(select username from profiles r where r.id=p.referred_by),'refs',(select count(*) from profiles r where r.referred_by=p.id),
    'staked',(select coalesce(sum(stake),0) from app.plays where user_id=p.id),'paid',(select coalesce(sum(pay),0) from app.plays where user_id=p.id),'perks',(select coalesce(sum(usd),0) from app.perks where user_id=p.id),
    'dep',(select coalesce(sum(usd),0) from transactions where user_id=p.id and type='Deposit'),'wd',(select coalesce(-sum(usd),0) from transactions where user_id=p.id and type='Withdrawal' and status='Complete'),
    'coins',(select coalesce(jsonb_agg(jsonb_build_object('coin',b.coin,'amount',b.amount,'usd',b.amount*c.rate)),'[]') from balances b join coins c on c.id=b.coin where b.user_id=p.id and b.amount*c.rate >= 0.005),
    'bets',(select coalesce(jsonb_agg(x),'[]') from (select app.ms(created_at) t, game, stake, pay, coin from bets where user_id=p.id order by created_at desc limit 40) x),
    'tx',(select coalesce(jsonb_agg(x),'[]') from (select app.ms(created_at) t, type, usd, coin, note, status from transactions where user_id=p.id order by created_at desc limit 40) x)) from profiles p join auth.users u on u.id=p.id where p.id=uid); end $$;

create function admin_payouts() returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform app.admin();
  return jsonb_build_object('list',(select coalesce(jsonb_agg(x),'[]') from (select t.id, app.ms(t.created_at) t, app.ms(t.done_at) done, p.id uid, p.username name, -t.usd usd, t.coin, t.amount, t.note net, t.address, t.status, t.txid, (select coalesce(sum(usd),0) from transactions d where d.user_id=p.id and d.type='Deposit') dep, (select coalesce(sum(pay-stake),0) from app.plays y where y.user_id=p.id) won from transactions t join profiles p on p.id=t.user_id where t.type='Withdrawal' order by (t.status='Pending') desc, t.created_at desc limit 200) x),
    'ship',(select coalesce(jsonb_agg(x),'[]') from (select v.id, v.name item, p.username name, p.id uid, u.email, v.usd from vault v join profiles p on p.id=v.user_id join auth.users u on u.id=p.id where v.state='Shipping requested' order by v.created_at) x)); end $$;
create function admin_deposits() returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform app.admin();
  return (select coalesce(jsonb_agg(x),'[]') from (select y.id, app.ms(y.created_at) t, p.id uid, p.username name, y.usd, y.coin, y.amount, y.network net, y.address, case when y.status='waiting' and y.expires_at <= now() then 'expired' else y.status end status from payments y join profiles p on p.id=y.user_id order by (y.status='waiting' and y.expires_at > now()) desc, y.created_at desc limit 200) x); end $$;
create function admin_logs() returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform app.admin(); return (select coalesce(jsonb_agg(x),'[]') from (select app.ms(at) t, admin, action, target, note from admin_log order by id desc limit 200) x); end $$;

create function admin_sent(tid uuid, tx text) returns void language plpgsql security definer set search_path = public as $$ declare x transactions; begin perform app.admin();
  if coalesce(trim(tx),'') !~ '^[A-Za-z0-9:._-]{8,140}$' then raise exception 'Paste the transaction ID.'; end if;
  update transactions set status='Complete', txid=trim(tx), done_at=now() where id=tid and type='Withdrawal' and status='Pending' returning * into x; if not found then raise exception 'That withdrawal is already closed.'; end if;
  perform app.log('Marked payout sent', (select username from profiles where id=x.user_id), '$' || -x.usd || ', ' || trim_scale(x.amount) || ' ' || x.coin); end $$;
create function admin_reject(tid uuid, why text default '') returns void language plpgsql security definer set search_path = public as $$ declare x transactions; begin perform app.admin();
  update transactions set status='Rejected', done_at=now() where id=tid and type='Withdrawal' and status='Pending' returning * into x; if not found then raise exception 'That withdrawal is already closed.'; end if;
  insert into balances values (x.user_id,x.coin,coalesce(x.amount,-x.usd/(select rate from coins where id=x.coin))) on conflict (user_id,coin) do update set amount=balances.amount+excluded.amount;
  perform app.log('Rejected payout', (select username from profiles where id=x.user_id), '$' || -x.usd || ' returned. ' || coalesce(why,'')); end $$;
create function admin_approve(pid uuid) returns text language plpgsql security definer set search_path = public as $$ declare r text; begin perform app.admin(); r := app.approve_payment(pid); perform app.log('Approved deposit', (select p.username from payments y join profiles p on p.id=y.user_id where y.id=pid), r); return r; end $$;
create function admin_dismiss(pid uuid) returns void language plpgsql security definer set search_path = public as $$ begin perform app.admin(); update payments set status='cancelled' where id=pid and status in ('waiting','expired'); if not found then raise exception 'That payment is already closed.'; end if; perform app.log('Dismissed deposit', (select p.username from payments y join profiles p on p.id=y.user_id where y.id=pid)); end $$;
create function admin_shipped(item uuid) returns void language plpgsql security definer set search_path = public as $$ declare v vault; begin perform app.admin(); update vault set state='Shipped' where id=item and state='Shipping requested' returning * into v; if not found then raise exception 'That prize is already handled.'; end if; perform app.log('Marked prize shipped', (select username from profiles where id=v.user_id), v.name); end $$;
create function admin_balance(uid uuid, usd numeric, why text) returns void language plpgsql security definer set search_path = public as $$
declare p profiles; a numeric := trunc(usd,2); r numeric; h numeric; begin perform app.admin(); select * into p from profiles where id=uid for update; if not found then raise exception 'No such player.'; end if;
  if a is null or a = 'NaN' or a = 0 or abs(a) > 100000 then raise exception 'Enter an amount up to $100,000.'; end if; if length(coalesce(trim(why),'')) < 3 then raise exception 'Write a reason, so the log makes sense later.'; end if;
  if a > 0 then perform app.credit(uid,p.coin,a); else select rate into r from coins where id=p.coin; select amount into h from balances where user_id=uid and coin=p.coin; if -a/r > coalesce(h,0) then raise exception 'They only have $% in %.', trunc(coalesce(h,0)*r,2), p.coin; end if; update balances set amount=amount+a/r where user_id=uid and coin=p.coin; end if;
  insert into transactions(user_id,type,usd,coin,note) values (uid,'Adjustment',a,p.coin,left(why,100)); perform app.log(case when a>0 then 'Added balance' else 'Removed balance' end, p.username, '$' || abs(a) || '. ' || why); end $$;
create function admin_zero(uid uuid) returns void language plpgsql security definer set search_path = public as $$ declare p profiles; m numeric; begin perform app.admin(); select * into p from profiles where id=uid for update; if not found then raise exception 'No such player.'; end if; m := trunc(app.money(uid),2);
  delete from balances where user_id=uid; if m > 0 then insert into transactions(user_id,type,usd,coin,note) values (uid,'Adjustment',-m,p.coin,'Balance reset'); end if; perform app.log('Reset balance to $0', p.username, 'Was $' || m); end $$;
create function admin_freeze(uid uuid, hold boolean) returns void language plpgsql security definer set search_path = public as $$ declare n text; begin perform app.admin(); if uid = auth.uid() then raise exception 'You can''t put yourself on hold.'; end if; update profiles set frozen=hold where id=uid returning username into n; if not found then raise exception 'No such player.'; end if; perform app.log(case when hold then 'Put on hold' else 'Took off hold' end, n); end $$;
create function admin_delete(uid uuid, name text) returns void language plpgsql security definer set search_path = public as $$ declare n text; m numeric; begin perform app.admin(); select username into n from profiles where id=uid; if not found then raise exception 'No such player.'; end if;
  if exists (select 1 from admins where user_id=uid) then raise exception 'Remove their admin access first.'; end if; if name is distinct from n then raise exception 'Type the username exactly to delete the account.'; end if; m := trunc(app.money(uid),2); perform app.close_account(uid); perform app.log('Deleted account', n, 'Balance was $' || m); end $$;
create function admin_settings() returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform app.admin(); return jsonb_build_object('s',(select to_jsonb(s) from settings s),'a',(select jsonb_agg(to_jsonb(a) order by k.id, a.network) from deposit_addresses a join coins k on k.id=a.coin)); end $$;
create function admin_set(key text, val numeric) returns void language plpgsql security definer set search_path = public as $$ declare lo numeric; hi numeric; old numeric; begin perform app.admin();
  select l, h into lo, hi from (values ('house_edge',0.005,0.2),('chicken_edge',0.005,0.2),('towers_edge',0.005,0.2),('max_bet',1,100000),('max_win',100,1000000),('max_deposit',10,100000),('match_max',0,1000),('match_playthrough',1,500),('ref_bonus',0,100),('ref_min',10,10000),('withdraw_wager',0,10),('daily_unlock',0,10000),('cashback',0,0.5),('cash_cap',0,0.005)) v(k,l,h) where k = key;
  if not found then raise exception 'That setting can''t be changed here.'; end if; if val is null or val = 'NaN' or val < lo or val > hi then raise exception 'Use a number from % to %.', trim_scale(lo), trim_scale(hi); end if;
  execute format('select %I::numeric from settings', key) into old; execute format('update settings set %I = $1 where id', key) using val; perform app.log('Changed a setting', key, trim_scale(old) || ' to ' || trim_scale(val)); end $$;
create function admin_address(c text, net text, addr text) returns void language plpgsql security definer set search_path = public as $$ declare old text; begin perform app.admin(); select address into old from deposit_addresses where coin=c and network=net; if not found then raise exception 'Pick a coin and network.'; end if;
  if coalesce(trim(addr),'') !~ '^[A-Za-z0-9:._-]{8,140}$' then raise exception 'That address doesn''t look right.'; end if; update deposit_addresses set address=trim(addr) where coin=c and network=net; perform app.log('Changed deposit address', c || ' on ' || net, old || ' to ' || trim(addr)); end $$;

/* ---------- locks ---------- */
do $$ declare t text; f regprocedure; begin
  foreach t in array array['admins','admin_log','closed_accounts','deposit_addresses'] loop execute format('alter table %I enable row level security; revoke all on %I from anon, authenticated', t, t); end loop;
  for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and (proname like 'admin\_%' or proname in ('ref_ok','my_refs','play_withdraw','delete_me','claim_cashback')) loop execute format('revoke all on function %s from public, anon, authenticated; grant execute on function %s to authenticated', f, f); end loop; end $$;
grant execute on function ref_ok(text) to anon;
revoke all on all tables in schema app from public, anon, authenticated;
revoke all on all functions in schema app from public, anon, authenticated;
