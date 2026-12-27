-- Addresses made on demand, safer accounts, holds, and a locked-down admin. Run after 12. Then deploy supabase/functions/deposit-address.
/* ---------- addresses are made when a player first opens a deposit ---------- */
-- Only public information is stored. The function that makes them can't spend from them. Solana private keys are sealed so only the wallet owner's words open them.
alter table wallet_pool add column idx bigint, add column sealed text;
create sequence wallet_idx start 1000; revoke all on sequence wallet_idx from public, anon, authenticated;
insert into chains(coin,network,kind,api,name,contract,decimals,confs) values
 ('USDT','Ethereum','evm','https://ethereum-sepolia-rpc.publicnode.com','Ethereum Sepolia','0xaA8E23Fb1079EA71e0a56F48a2aA51851D8433D0',6,12),
 ('USDC','Base','evm','https://base-sepolia-rpc.publicnode.com','Base Sepolia','0x036CbD53842c5426634e7929541eC2318f3dCF7e',6,30),
 ('USDT','Tron','trx','https://nile.trongrid.io','Tron Nile','TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf',6,1);
-- An address can never be edited or moved to another player, whoever asks.
create function app.keep_address() returns trigger language plpgsql as $$ begin
  if new.address is distinct from old.address or new.kind is distinct from old.kind or new.idx is distinct from old.idx or new.sealed is distinct from old.sealed or (old.user_id is not null and new.user_id is not null and new.user_id <> old.user_id) or (old.used and not new.used) then raise exception 'Deposit addresses can''t be changed.'; end if; return new; end $$;
create trigger keep_address before update on wallet_pool for each row execute function app.keep_address();
create function wallet_open(uid uuid, c text, net text) returns jsonb language plpgsql security definer set search_path = public as $$ declare k text; w wallet_pool; begin
  select kind into k from chains where coin = c and network = net; if k is null then return null; end if; if not exists (select 1 from profiles where id = uid and not frozen) then return null; end if;
  select * into w from wallet_pool where user_id = uid and kind = k; return jsonb_build_object('kind',k,'address',w.address,'idx',coalesce(w.idx, case when w.id is null then nextval('wallet_idx') end)); end $$;
create function wallet_save(uid uuid, k text, n bigint, a text, box text default null) returns text language plpgsql security definer set search_path = public as $$ begin
  if a !~ (case k when 'btc' then '^tb1q[a-z0-9]{38}$' when 'evm' then '^0x[0-9a-fA-F]{40}$' when 'trx' then '^T[1-9A-HJ-NP-Za-km-z]{33}$' when 'sol' then '^[1-9A-HJ-NP-Za-km-z]{32,44}$' else '^$' end) then raise exception 'Not a test address.'; end if;
  insert into wallet_pool(kind,address,user_id,used,assigned_at,active_until,idx,sealed) values (k,a,uid,true,now(),now() + interval '24 hours',n,box) on conflict (user_id, kind) where user_id is not null do nothing;
  return (select address from wallet_pool where user_id = uid and kind = k); end $$;
create or replace function app.pay_address(uid uuid, c text, net text) returns text language plpgsql as $$ declare k text; a text; begin
  if (select paused_deposits from settings) then raise exception 'Deposits are paused right now. Try again later.'; end if;
  select kind into k from chains where coin = c and network = net; if k is null then raise exception 'That coin isn''t available yet. Pick another one.'; end if;
  update wallet_pool set active_until = now() + interval '24 hours' where user_id = uid and kind = k returning address into a; if a is null then raise exception 'Your address isn''t ready. Try again.'; end if; return a; end $$;
create function deposit_nets() returns jsonb language sql stable security definer set search_path = public as $$ select jsonb_agg(jsonb_build_object('coin',coin,'net',network,'name',name)) from chains $$;
-- Tokens on Tron, such as USDT. Only transfers of the exact token contract count.
create function app.look_trc20(w wallet_pool, h chains) returns void language plpgsql as $$ declare x record; begin
  for x in select t->>'transaction_id' tx, sum((t->>'value')::numeric) v from jsonb_array_elements(app.fetch(h.api || '/v1/accounts/' || w.address || '/transactions/trc20?only_to=true&only_confirmed=true&limit=50&contract_address=' || h.contract)->'data') t where t->>'to' = w.address and t->>'type' = 'Transfer' and t->'token_info'->>'address' = h.contract group by 1 loop
    perform app.seen(w.user_id, h, w.address, x.tx, 0, x.v / power(10::numeric, h.decimals), h.confs); end loop; end $$;
select app.patch('app.look(wallet_pool,chains)', 'elsif h.kind = ''trx'' then hx', 'elsif h.kind = ''trx'' and h.contract is not null then perform app.look_trc20(w, h); elsif h.kind = ''trx'' then hx');

/* ---------- account safety ---------- */
alter table settings add column paused_bets boolean not null default false, add column paused_deposits boolean not null default false, add column paused_withdrawals boolean not null default false, add column admin_daily numeric not null default 1000;
alter table profiles add column secured_at timestamptz, add column named_at timestamptz, add column wd_hold text, add column admin_note text;
alter table transactions add column hold_note text;
create table ips (user_id uuid not null references profiles on delete cascade, ip text not null, first_at timestamptz not null default now(), last_at timestamptz not null default now(), primary key (user_id, ip)); create index on ips (ip);
alter table ips enable row level security; revoke all on ips from anon, authenticated;
create function app.see_ip(uid uuid) returns void language plpgsql as $$ declare a text; begin a := left(nullif(current_setting('request.headers', true),'')::jsonb->>'cf-connecting-ip', 60); if a is not null then insert into ips(user_id,ip) values (uid,a) on conflict (user_id,ip) do update set last_at = now() where ips.last_at < now() - interval '10 minutes'; end if; exception when others then null; end $$;
-- Changing the login locks withdrawals for a day, so a stolen account can't be emptied straight away.
create function app.login_changed() returns trigger language plpgsql security definer set search_path = public as $$ begin update profiles set secured_at = now() where id = new.id; return new; end $$;
create trigger casino_login_changed after update of email, encrypted_password on auth.users for each row when (old.email is distinct from new.email or old.encrypted_password is distinct from new.encrypted_password) execute function app.login_changed();
create function app.has_2fa(uid uuid) returns boolean language sql stable as $$ select exists (select 1 from auth.mfa_factors where user_id = uid and status = 'verified') $$;
create function app.need_2fa(uid uuid) returns void language plpgsql stable as $$ begin if app.has_2fa(uid) and coalesce(auth.jwt()->>'aal','') <> 'aal2' then raise exception 'Enter your authenticator code first. Log out and back in.'; end if; end $$;
create function change_username(name text) returns void language plpgsql security definer set search_path = public as $$ declare p profiles := app.lock(); begin
  perform app.need_2fa(p.id); name := trim(name); if name = p.username then raise exception 'That’s already your username.'; end if; if name !~ '^[A-Za-z0-9_-]{3,16}$' then raise exception 'Use 3 to 16 letters, numbers, dashes or underscores.'; end if;
  if p.named_at > now() - interval '30 days' then raise exception 'You can change your username once every 30 days.'; end if; if exists (select 1 from profiles where lower(username) = lower(name) and id <> p.id) then raise exception 'That username is taken. Try another.'; end if;
  update profiles set username = name, named_at = now() where id = p.id; end $$;
create function my_security() returns jsonb language sql stable security definer set search_path = public as $$ select jsonb_build_object('twofa',app.has_2fa(auth.uid()),'locked',(select app.ms(secured_at + interval '24 hours') from profiles where id = auth.uid() and secured_at > now() - interval '24 hours'),'named',(select app.ms(named_at + interval '30 days') from profiles where id = auth.uid() and named_at > now() - interval '30 days'),
  'sessions',(select coalesce(jsonb_agg(x),'[]') from (select left(user_agent,300) ua, host(ip) ip, app.ms(created_at) t, app.ms(coalesce(refreshed_at at time zone 'utc', updated_at)) last, id::text = auth.jwt()->>'session_id' here from auth.sessions where user_id = auth.uid() and (not_after is null or not_after > now()) order by coalesce(refreshed_at at time zone 'utc', updated_at) desc limit 10) x)) $$;
select app.patch('me()', 'perform app.crash_sync(p.id);', 'perform app.crash_sync(p.id); perform app.see_ip(p.id);');
select app.patch('me()', '''frozen'',p.frozen,', '''frozen'',p.frozen,''wdHold'',p.wd_hold is not null,');
select app.patch('delete_me()', 'begin', 'begin perform app.need_2fa(p.id);');

/* ---------- suspicious activity ---------- */
create function app.flags(uid uuid) returns jsonb language sql stable as $$
  with t as (select coalesce(sum(usd) filter (where type = 'Deposit'),0) dep, coalesce(-sum(usd) filter (where type = 'Withdrawal' and status <> 'Rejected'),0) wd from transactions where user_id = uid), g as (select coalesce(sum(pay - stake),0) won, coalesce(sum(stake),0) st from app.plays where user_id = uid)
  select coalesce(jsonb_agg(f) filter (where f is not null),'[]') from t, g, lateral (values
    ((select 'Withdraws to the same address as ' || string_agg(distinct p.username, ', ') from transactions a join transactions b on b.address = a.address and b.user_id <> a.user_id and b.type = 'Withdrawal' join profiles p on p.id = b.user_id where a.user_id = uid and a.type = 'Withdrawal' and a.address is not null)),
    ((select 'Same internet connection as ' || string_agg(distinct p.username, ', ') from ips a join ips b on b.ip = a.ip and b.user_id <> a.user_id join profiles p on p.id = b.user_id where a.user_id = uid)),
    ((select 'Joined with a code from ' || r.username || ', on the same internet connection' from profiles p join profiles r on r.id = p.referred_by where p.id = uid and exists (select 1 from ips a join ips b on b.ip = a.ip where a.user_id = p.id and b.user_id = r.id))),
    (case when t.wd > 100 and t.wd > t.dep * 5 then 'Withdrawals are more than 5 times their deposits' end), (case when g.won > 1000 then 'Up $' || trim_scale(round(g.won)) || ' from bets' end),
    ((select 'Changed their email or password in the last 3 days' from profiles where id = uid and secured_at > now() - interval '3 days'))) v(f) $$;
-- A new withdrawal starts on hold when something looks wrong. An admin has to look and release it.
create function app.auto_hold(uid uuid, a numeric, addr text) returns text language sql stable as $$ select nullif(concat_ws('. ',
  case when exists (select 1 from transactions where type = 'Withdrawal' and address = addr and user_id <> uid) then 'Another account already withdrew to this address' end,
  case when exists (select 1 from ips x join ips y on y.ip = x.ip and y.user_id <> x.user_id where x.user_id = uid) then 'Shares an internet connection with another account' end,
  case when a > 100 and a > 5 * (select coalesce(sum(usd),0) from transactions where user_id = uid and type = 'Deposit') then 'More than 5 times their deposits' end,
  case when a >= 2000 then 'Large withdrawal' end), '') $$;
select app.patch('play_withdraw(text,text,numeric,text)', 'if a is null or a = ''NaN''', 'perform app.need_2fa(p.id); if (select paused_withdrawals from settings) then raise exception ''Withdrawals are paused right now. Try again later.''; end if;
  if p.wd_hold is not null then raise exception ''Your withdrawals are on hold while we check your account. Contact support.''; end if;
  if p.secured_at > now() - interval ''24 hours'' then raise exception ''Withdrawals are locked for 24 hours after an email or password change.''; end if;
  if a is null or a = ''NaN''');
select app.patch('play_withdraw(text,text,numeric,text)', 'status,amount,address)', 'status,amount,address,hold_note)');
select app.patch('play_withdraw(text,text,numeric,text)', 'trunc(a / r, 8),trim(addr))', 'trunc(a / r, 8),trim(addr),app.auto_hold(p.id, a, trim(addr)))');
create function app.bets_on() returns trigger language plpgsql as $$ begin if (select paused_bets from settings) then raise exception 'Games are paused right now. Try again later.'; end if; return new; end $$;
create trigger bets_on before insert on bets for each row execute function app.bets_on(); create trigger packs_on before insert on owned_packs for each row execute function app.bets_on();

/* ---------- admins: password is not enough ---------- */
-- Every admin call needs a code from an authenticator app entered in the last 12 hours. Money moves need one from the last 15 minutes.
create function app.code_age() returns interval language sql stable as $$ select now() - to_timestamp(max((x->>'timestamp')::numeric)) from jsonb_array_elements(case when jsonb_typeof(auth.jwt()->'amr') = 'array' then auth.jwt()->'amr' else '[]' end) x where jsonb_typeof(x) = 'object' and x->>'method' in ('totp','mfa/totp') $$;
create or replace function app.admin() returns text language plpgsql stable as $$ declare n text; begin select p.username into n from admins a join profiles p on p.id = a.user_id where a.user_id = auth.uid() and not p.frozen; if not found then raise exception 'Admins only.'; end if;
  if coalesce(auth.jwt()->>'aal','') <> 'aal2' or coalesce(app.code_age() > interval '12 hours', true) then raise exception 'Admin code needed.'; end if; return n; end $$;
create function app.admin_fresh() returns text language plpgsql stable as $$ declare n text := app.admin(); begin if app.code_age() > interval '15 minutes' then raise exception 'Fresh code needed.'; end if; return n; end $$;
do $$ declare f text; begin foreach f in array array['admin_sent(uuid,text)','admin_reject(uuid,text)','admin_balance(uuid,numeric,text)','admin_zero(uuid)','admin_delete(uuid,text)','admin_set(text,numeric)'] loop perform app.patch(f::regprocedure, 'perform app.admin();', 'perform app.admin_fresh();'); end loop; end $$;
select app.patch('admin_sent(uuid,text)', 'update transactions set status=''Complete''', 'if exists (select 1 from transactions t join profiles p on p.id=t.user_id where t.id=tid and (t.hold_note is not null or p.wd_hold is not null or p.frozen)) then raise exception ''This payout is on hold. Release the hold first.''; end if;
  update transactions set status=''Complete''');
select app.patch('admin_balance(uuid,numeric,text)', 'if a > 0 then perform app.credit', 'if uid = auth.uid() and a > 0 then raise exception ''You can''''t add balance to your own account.''; end if; perform pg_advisory_xact_lock(771145);
  if a > 0 and a + (select coalesce(sum(t.usd),0) from transactions t where t.type=''Adjustment'' and t.usd > 0 and t.note not like ''Added by the owner%'' and t.created_at > now() - interval ''1 day'') > (select admin_daily from settings) then raise exception ''Admins can add $% a day in total. The owner can add more in Supabase.'', (select trim_scale(admin_daily) from settings); end if;
  if a > 0 and why ilike ''added by the owner%'' then raise exception ''Write a different reason.''; end if; if a > 0 then perform app.credit');
-- These two let a stolen admin login redirect or invent deposits, so nobody can call them from the site any more.
revoke all on function admin_address(text,text,text) from public, anon, authenticated; revoke all on function admin_approve(uuid) from public, anon, authenticated;
-- Replaced by admin_hold, which asks for a reason and a fresh code to release.
revoke all on function admin_freeze(uuid,boolean) from public, anon, authenticated;
-- The activity log can only grow.
create function app.no_edit() returns trigger language plpgsql as $$ begin raise exception 'The activity log can''t be changed.'; end $$;
create trigger no_edit before update or delete on admin_log for each row execute function app.no_edit(); create trigger no_clear before truncate on admin_log for each statement execute function app.no_edit();

create function admin_hold(uid uuid, what text, hold boolean, why text default '') returns void language plpgsql security definer set search_path = public as $$ declare n text; begin
  if hold then perform app.admin(); else perform app.admin_fresh(); end if; if uid = auth.uid() then raise exception 'You can''t put yourself on hold.'; end if; if hold and length(trim(coalesce(why,''))) < 3 then raise exception 'Write a reason, so the log makes sense later.'; end if;
  if what = 'withdrawals' then update profiles set wd_hold = case when hold then left(trim(why),200) end where id = uid returning username into n; elsif what = 'account' then update profiles set frozen = hold where id = uid returning username into n; else raise exception 'Pick what to hold.'; end if;
  if n is null then raise exception 'No such player.'; end if; perform app.log(case when hold then 'Held ' else 'Released ' end || what, n, why); end $$;
create function admin_hold_payout(tid uuid, hold boolean, why text default '') returns void language plpgsql security definer set search_path = public as $$ declare u uuid; begin if hold then perform app.admin(); else perform app.admin_fresh(); end if; if hold and length(trim(coalesce(why,''))) < 3 then raise exception 'Write a reason, so the log makes sense later.'; end if;
  update transactions set hold_note = case when hold then left(trim(why),200) end where id = tid and type = 'Withdrawal' and status = 'Pending' returning user_id into u; if u is null then raise exception 'That withdrawal is already closed.'; end if; perform app.log(case when hold then 'Held payout' else 'Released payout' end, (select username from profiles where id = u), why); end $$;
create function admin_kick(uid uuid) returns void language plpgsql security definer set search_path = public as $$ begin perform app.admin(); delete from auth.sessions where user_id = uid; perform app.log('Logged out everywhere', (select username from profiles where id = uid)); end $$;
create function admin_note(uid uuid, note text) returns void language plpgsql security definer set search_path = public as $$ begin perform app.admin(); update profiles set admin_note = nullif(left(trim(note),1000),'') where id = uid; perform app.log('Changed a note', (select username from profiles where id = uid)); end $$;
create function admin_pause(what text, stop boolean) returns void language plpgsql security definer set search_path = public as $$ begin if stop then perform app.admin(); else perform app.admin_fresh(); end if; if what not in ('bets','deposits','withdrawals') then raise exception 'Pick what to pause.'; end if; execute format('update settings set %I = $1 where id', 'paused_' || what) using stop; perform app.log(case when stop then 'Paused ' else 'Restarted ' end || what, 'Whole site'); end $$;
create function admin_check(uid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform app.admin(); return (select jsonb_build_object('flags',app.flags(uid),'hold',p.wd_hold,'note',p.admin_note,'twofa',app.has_2fa(uid),
  'ips',(select coalesce(jsonb_agg(x),'[]') from (select ip, app.ms(last_at) last from ips i where i.user_id = uid order by last_at desc limit 8) x),'devices',(select count(*) from auth.sessions s where s.user_id = uid),
  'wallets',(select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'address',address) order by kind),'[]') from wallet_pool w where w.user_id = uid)) from profiles p where p.id = uid); end $$;
create function admin_security() returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform app.admin(); return jsonb_build_object(
  'paused',(select jsonb_build_object('bets',paused_bets,'deposits',paused_deposits,'withdrawals',paused_withdrawals) from settings),'cap',(select admin_daily from settings),
  'flagged',(select coalesce(jsonb_agg(x),'[]') from (select * from (select p.id, p.username name, app.money(p.id) bal, p.frozen, p.wd_hold hold, app.flags(p.id) flags from profiles p where p.frozen or p.wd_hold is not null or p.id in (select t.user_id from transactions t where t.type = 'Withdrawal' union select a.user_id from ips a join ips b on b.ip = a.ip and b.user_id <> a.user_id union select id from profiles where secured_at > now() - interval '3 days' union select y.user_id from app.plays y group by 1 having sum(y.pay - y.stake) > 1000)) z where frozen or hold is not null or jsonb_array_length(flags) > 0 order by jsonb_array_length(flags) desc, bal desc limit 100) x),
  'admins',(select jsonb_agg(jsonb_build_object('name',p.username,'twofa',app.has_2fa(p.id),'seen',app.ms(u.last_sign_in_at),'devices',(select count(*) from auth.sessions s where s.user_id = p.id))) from admins a join profiles p on p.id = a.user_id join auth.users u on u.id = p.id)); end $$;
select app.patch('admin_payouts()', '''list'',(', '''holds'',(select coalesce(jsonb_object_agg(t.id,jsonb_build_object(''note'',t.hold_note,''who'',p.wd_hold,''frozen'',p.frozen,''flags'',app.flags(p.id))),''{}'') from transactions t join profiles p on p.id=t.user_id where t.type=''Withdrawal'' and t.status=''Pending''),''list'',(');
select app.patch('admin_chain()', 'from wallet_pool group by kind', 'from wallet_pool where user_id is not null group by kind');

/* ---------- locks ---------- */
do $$ declare f regprocedure; begin
  for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('change_username','my_security','deposit_nets','admin_hold','admin_hold_payout','admin_kick','admin_note','admin_pause','admin_check','admin_security','wallet_open','wallet_save') loop execute format('revoke all on function %s from public, anon, authenticated', f); if f::text like 'wallet%' then execute format('grant execute on function %s to service_role', f); else execute format('grant execute on function %s to authenticated', f); end if; end loop; end $$;
grant execute on function deposit_nets() to anon;
revoke all on all functions in schema app from public, anon, authenticated;
