-- Finds deposits on the blockchain by itself. Every player gets their own address on each chain. No provider and no percentage fee.
-- TEST NETWORKS ONLY, and only for admins, until the site opens for real. Run after 10. Private keys are never stored here.
create table chains (coin text not null references coins, network text not null, kind text not null check (kind in ('btc','evm','trx','sol')), api text not null, name text not null, contract text, decimals int not null, confs int not null, last_ok timestamptz, last_error text, primary key (coin, network));
insert into chains(coin,network,kind,api,name,contract,decimals,confs) values
 ('BTC','Bitcoin','btc','https://mempool.space/testnet4/api','Bitcoin testnet4',null,8,2),
 ('ETH','Ethereum','evm','https://ethereum-sepolia-rpc.publicnode.com','Ethereum Sepolia',null,18,12), ('USDC','Ethereum','evm','https://ethereum-sepolia-rpc.publicnode.com','Ethereum Sepolia','0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238',6,12),
 ('ETH','Base','evm','https://base-sepolia-rpc.publicnode.com','Base Sepolia',null,18,30), ('ETH','Arbitrum','evm','https://arbitrum-sepolia-rpc.publicnode.com','Arbitrum Sepolia',null,18,60), ('BNB','BNB Smart Chain','evm','https://bsc-testnet-rpc.publicnode.com','BNB testnet',null,18,15),
 ('SOL','Solana','sol','https://api.devnet.solana.com','Solana devnet',null,9,1), ('TRX','Tron','trx','https://nile.trongrid.io','Tron Nile',null,6,1);
create table wallet_pool (id bigint generated always as identity primary key, kind text not null, address text not null unique, user_id uuid references profiles on delete set null, used boolean not null default false, assigned_at timestamptz, active_until timestamptz, checked_at timestamptz);
create unique index on wallet_pool (user_id, kind) where user_id is not null;
create table chain_deposits (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles on delete cascade, coin text not null, network text not null, address text not null, txid text not null, vout int not null default 0, amount numeric not null check (amount > 0), confs int not null default 0, need int not null,
  status text not null default 'seen' check (status in ('seen','credited','small')), usd numeric, created_at timestamptz not null default now(), credited_at timestamptz, unique (coin, network, txid, vout));
create index on chain_deposits (user_id, created_at desc);
-- Ethereum-type chains are read by balance. credited only ever goes up, so a slow or wrong node can never cause a second credit. swept is what you moved out yourself.
create table chain_balances (address text not null, coin text not null, network text not null, credited numeric not null default 0, swept numeric not null default 0, block numeric not null default 0, primary key (address, coin, network));
do $$ declare t text; begin foreach t in array array['chains','wallet_pool','chain_deposits','chain_balances'] loop execute format('alter table %I enable row level security; revoke all on %I from anon, authenticated', t, t); end loop; end $$;

create function app.fetch(url text, body jsonb default null) returns jsonb language plpgsql as $$ declare r record; begin perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS','6000');
  if body is null then select status, content into r from extensions.http_get(url); else select status, content into r from extensions.http_post(url, body::text, 'application/json'); end if;
  if r.status <> 200 then raise exception 'HTTP %', r.status; end if; return r.content::jsonb; end $$;
create function app.rpc(url text, m text, p jsonb) returns jsonb language plpgsql as $$ declare j jsonb := app.fetch(url, jsonb_build_object('jsonrpc','2.0','id',1,'method',m,'params',p)); begin if j ? 'error' then raise exception '%', left(j->>'error',150); end if; return j->'result'; end $$;
create function app.hexnum(h text) returns numeric language plpgsql immutable as $$ declare n numeric := 0; c text; begin if h is null or h !~ '^0x[0-9a-fA-F]+$' then raise exception 'bad number'; end if; foreach c in array regexp_split_to_array(lower(substr(h,3)),'') loop n := n*16 + strpos('0123456789abcdef',c)-1; end loop; return n; end $$;
-- Turns a Tron address into the hex form its API uses.
create function app.b58hex(a text) returns text language plpgsql immutable as $$ declare n numeric := 0; c text; o text := ''; p int; begin foreach c in array regexp_split_to_array(a,'') loop p := strpos('123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz',c); if p = 0 then raise exception 'bad address'; end if; n := n*58+p-1; end loop; while n > 0 loop o := substr('0123456789abcdef', mod(n,16)::int+1, 1) || o; n := div(n,16); end loop; return left(lpad(o,50,'0'),42); end $$;

create function app.tester(uid uuid) returns boolean language sql stable as $$ select exists (select 1 from admins where user_id = uid) $$;
-- The player's own address for a chain. The first call takes a fresh one from the pool and keeps it for good.
create function app.wallet(uid uuid, k text) returns text language plpgsql as $$ declare a text; begin
  update wallet_pool set active_until = now() + interval '24 hours' where user_id = uid and kind = k returning address into a; if a is not null then return a; end if;
  update wallet_pool set user_id = uid, used = true, assigned_at = now(), active_until = now() + interval '24 hours' where id = (select id from wallet_pool where kind = k and not used order by id limit 1 for update skip locked) returning address into a;
  if a is null then raise exception 'No free addresses left. Contact support.'; end if; return a; end $$;
create function app.pay_address(uid uuid, c text, net text) returns text language plpgsql as $$ declare k text; begin if app.tester(uid) then select kind into k from chains where coin = c and network = net; if k is not null then return app.wallet(uid, k); end if; end if; return (select address from deposit_addresses where coin = c and network = net); end $$;
select app.patch('start_payment(text,text,numeric)', '(select z.address from deposit_addresses z where z.coin = c and z.network = net)', 'app.pay_address(p.id, c, net)');
select app.patch('app.pay_json(payments)', '''address'',x.address,', '''address'',x.address,''test'',(select h.name from chains h join wallet_pool w on w.kind = h.kind and w.address = x.address where h.coin = x.coin and h.network = x.network),');

-- Records a payment seen on chain and credits it once it has enough confirmations. The unique key means a transaction can only ever count once.
create function app.seen(uid uuid, h chains, a text, tx text, v int, amt numeric, cf int) returns void language plpgsql as $$
declare d chain_deposits; k coins; p profiles; s settings; u numeric; t numeric; begin if amt <= 0 then return; end if;
  insert into chain_deposits(user_id,coin,network,address,txid,vout,amount,confs,need) values (uid,h.coin,h.network,a,tx,v,amt,cf,h.confs) on conflict (coin,network,txid,vout) do update set confs = greatest(chain_deposits.confs, excluded.confs) where chain_deposits.status = 'seen';
  select * into p from profiles where id = uid for update; select * into d from chain_deposits where coin = h.coin and network = h.network and txid = tx and vout = v for update;
  if d.status <> 'seen' or d.confs < d.need or d.user_id <> uid then return; end if;
  select * into k from coins where id = h.coin; if k.updated_at is null or k.updated_at < now() - interval '10 minutes' then return; end if; u := trunc(d.amount * k.rate, 2);
  if u < 1 then update chain_deposits set status = 'small', usd = u where id = d.id; return; end if;
  update chain_deposits set status = 'credited', usd = u, credited_at = now() where id = d.id;
  insert into balances values (uid, h.coin, d.amount) on conflict (user_id, coin) do update set amount = balances.amount + excluded.amount;
  insert into transactions(user_id,type,usd,coin,note,amount,txid,address) values (uid,'Deposit',u,h.coin,h.name,d.amount,tx,a);
  update payments set status = 'confirmed', confirmed_at = now() where id = (select id from payments where user_id = uid and coin = h.coin and network = h.network and status = 'waiting' order by created_at desc limit 1);
  select * into s from settings; update profiles set coin = h.coin, first_deposit = true where id = uid;
  if not p.first_deposit then perform app.add_bonus(uid, trunc(least(u * s.match_rate, s.match_max),2)); end if;
  select sum(usd) into t from transactions where user_id = uid and type = 'Deposit';
  if p.referred_by is not null and not p.ref_paid and t >= s.ref_min then update profiles set ref_paid = true where id = uid; perform app.add_bonus(p.referred_by, s.ref_bonus); end if; end $$;

-- Looks at one address on one chain.
create function app.look(w wallet_pool, h chains) returns void language plpgsql as $$
declare j jsonb; x jsonb; y jsonb; o jsonb; i int; tip numeric; q numeric; b chain_balances; hx text; tx jsonb; begin
  if h.kind = 'btc' then tip := (app.fetch(h.api || '/blocks/tip/height'))::text::numeric; j := app.fetch(h.api || '/address/' || w.address || '/txs');
    for x in select * from jsonb_array_elements(j) loop i := 0; for o in select * from jsonb_array_elements(x->'vout') loop if o->>'scriptpubkey_address' = w.address then perform app.seen(w.user_id, h, w.address, x->>'txid', i, (o->>'value')::numeric / 1e8, case when (x->'status'->>'confirmed')::boolean then (tip - (x->'status'->>'block_height')::numeric + 1)::int else 0 end); end if; i := i + 1; end loop; end loop;
  elsif h.kind = 'trx' then hx := app.b58hex(w.address); j := app.fetch(h.api || '/v1/accounts/' || w.address || '/transactions?only_to=true&only_confirmed=true&limit=50');
    for x in select * from jsonb_array_elements(j->'data') loop y := x->'raw_data'->'contract'->0; if y->>'type' = 'TransferContract' and x->'ret'->0->>'contractRet' = 'SUCCESS' and lower(y->'parameter'->'value'->>'to_address') = hx then perform app.seen(w.user_id, h, w.address, x->>'txID', 0, (y->'parameter'->'value'->>'amount')::numeric / 1e6, h.confs); end if; end loop;
  elsif h.kind = 'sol' then j := app.rpc(h.api, 'getSignaturesForAddress', jsonb_build_array(w.address, jsonb_build_object('limit',25,'commitment','finalized')));
    for x in select * from jsonb_array_elements(j) loop continue when jsonb_typeof(x->'err') <> 'null' or exists (select 1 from chain_deposits d where d.coin = h.coin and d.network = h.network and d.txid = x->>'signature' and d.status <> 'seen');
      tx := app.rpc(h.api, 'getTransaction', jsonb_build_array(x->>'signature', '{"encoding":"json","commitment":"finalized","maxSupportedTransactionVersion":0}'::jsonb)); continue when jsonb_typeof(tx) <> 'object'; i := 0;
      for o in select * from jsonb_array_elements(tx->'transaction'->'message'->'accountKeys') loop if o #>> '{}' = w.address then perform app.seen(w.user_id, h, w.address, x->>'signature', 0, ((tx->'meta'->'postBalances'->>i)::numeric - (tx->'meta'->'preBalances'->>i)::numeric) / 1e9, h.confs); end if; i := i + 1; end loop; end loop;
  else tip := app.hexnum(app.rpc(h.api,'eth_blockNumber','[]') #>> '{}') - h.confs; insert into chain_balances(address,coin,network) values (w.address,h.coin,h.network) on conflict do nothing; select * into b from chain_balances where address = w.address and coin = h.coin and network = h.network for update;
    if tip <= b.block then return; end if; hx := '0x' || ltrim(app.numhex(tip),'0');
    if h.contract is null then q := app.hexnum(app.rpc(h.api,'eth_getBalance',jsonb_build_array(w.address,hx)) #>> '{}'); else q := app.hexnum(app.rpc(h.api,'eth_call',jsonb_build_array(jsonb_build_object('to',h.contract,'data','0x70a08231' || lpad(lower(substr(w.address,3)),64,'0')),hx)) #>> '{}'); end if;
    q := q + b.swept - b.credited; update chain_balances set block = tip, credited = credited + greatest(q,0) where address = w.address and coin = h.coin and network = h.network;
    if q > 0 then perform app.seen(w.user_id, h, w.address, 'block ' || tip || ' ' || w.address, 0, q / power(10::numeric, h.decimals), h.confs); end if; end if; end $$;
create function app.numhex(n numeric) returns text language plpgsql immutable as $$ declare o text := ''; begin while n > 0 loop o := substr('0123456789abcdef', mod(n,16)::int+1, 1) || o; n := div(n,16); end loop; return coalesce(nullif(o,''),'0'); end $$;
-- Runs every minute. People who opened the deposit page in the last day are checked every time, everyone else about once an hour.
create procedure app.watch() language plpgsql as $$ declare w wallet_pool; h chains; e text; t0 timestamptz := clock_timestamp(); begin if not pg_try_advisory_lock(771144) then return; end if;
  for w in select * from wallet_pool where user_id is not null and (active_until > now() or checked_at is null or checked_at < now() - interval '1 hour') order by (active_until > now()) desc nulls last, checked_at nulls first limit 40 loop
    for h in select * from chains where kind = w.kind loop e := null; begin perform app.look(w, h); exception when others then e := left(sqlerrm,200); end;
      update chains set last_ok = case when e is null then now() else last_ok end, last_error = e where coin = h.coin and network = h.network; end loop;
    update wallet_pool set checked_at = now() where id = w.id; commit; exit when clock_timestamp() > t0 + interval '50 seconds'; end loop;
  -- pays out deposits that were only waiting for a fresh coin price
  for w in select p.* from wallet_pool p where p.kind = 'evm' and exists (select 1 from chain_deposits d where d.address = p.address and d.status = 'seen') loop for h in select c.* from chains c where c.kind = 'evm' loop perform app.seen(d.user_id, h, d.address, d.txid, d.vout, d.amount, d.confs) from chain_deposits d where d.address = w.address and d.coin = h.coin and d.network = h.network and d.status = 'seen'; end loop; commit; end loop;
  perform pg_advisory_unlock(771144); end $$;

create function my_deposits() returns jsonb language sql stable security definer set search_path = public as $$ select coalesce(jsonb_agg(x),'[]') from (select coin, network net, amount, usd, least(confs,need) confs, need, status, txid, app.ms(created_at) t from chain_deposits where user_id = auth.uid() order by created_at desc limit 10) x $$;
create function admin_chain() returns jsonb language plpgsql stable security definer set search_path = public as $$ begin perform app.admin(); return jsonb_build_object('chains',(select jsonb_agg(jsonb_build_object('coin',c.coin,'net',c.network,'name',c.name,'kind',c.kind,'confs',c.confs,'ok',app.ms(c.last_ok),'error',c.last_error) order by k.id, c.network) from chains c join coins k on k.id = c.coin),
  'pool',(select jsonb_object_agg(kind,j) from (select kind, jsonb_build_object('free',count(*) filter (where not used),'used',count(*) filter (where used)) j from wallet_pool group by kind) z),
  'list',(select coalesce(jsonb_agg(x),'[]') from (select d.id, app.ms(d.created_at) t, p.id uid, p.username name, d.coin, d.network net, d.amount, d.usd, d.confs, d.need, d.status, d.txid, d.address from chain_deposits d join profiles p on p.id = d.user_id order by d.created_at desc limit 100) x)); end $$;
-- Adds public addresses to the pool. Test network formats only for Bitcoin, so a real one can't be added by mistake.
create function app.add_pool(k text, list jsonb) returns int language plpgsql as $$ declare n int; begin if exists (select 1 from jsonb_array_elements_text(list) a where a !~ case k when 'btc' then '^tb1q[a-z0-9]{38}$' when 'evm' then '^0x[0-9a-fA-F]{40}$' when 'trx' then '^T[1-9A-HJ-NP-Za-km-z]{33}$' when 'sol' then '^[1-9A-HJ-NP-Za-km-z]{32,44}$' else '^$' end) then raise exception 'Some of those are not % test addresses.', k; end if;
  insert into wallet_pool(kind,address) select k, a from jsonb_array_elements_text(list) a on conflict do nothing; get diagnostics n = row_count; return n; end $$;
do $$ declare f regprocedure; begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('my_deposits','admin_chain') loop execute format('revoke all on function %s from public, anon, authenticated; grant execute on function %s to authenticated', f, f); end loop; end $$;
revoke all on all functions in schema app from public, anon, authenticated; revoke all on all procedures in schema app from public, anon, authenticated;
