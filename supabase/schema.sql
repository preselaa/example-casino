-- Starting tables for Supabase. Run in the SQL editor.
-- Players can only READ their own rows. Every balance change must happen in a
-- server function (Edge Function with the service role), never from the browser.
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[A-Za-z0-9_-]{3,16}$'),
  active_coin text not null default 'BTC',
  points bigint not null default 0 check (points >= 0),
  packs int not null default 0 check (packs >= 0),
  wagered_usd numeric(18,2) not null default 0,
  deposit_limit_usd numeric(18,2),
  break_until timestamptz,
  rewards jsonb not null default '{}',   -- streak, wheel day, cashback, codes, level claims
  created_at timestamptz not null default now()
);
create table balances (
  user_id uuid references profiles on delete cascade,
  coin text not null,
  amount numeric(36,18) not null default 0 check (amount >= 0),
  primary key (user_id, coin)
);
create table transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  kind text not null check (kind in ('Deposit','Withdrawal','Bonus')),
  coin text not null, network text, amount numeric(36,18) not null, usd numeric(18,2) not null,
  status text not null default 'Pending', created_at timestamptz not null default now()
);
create table bets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  game text not null, coin text not null,
  stake_usd numeric(18,2) not null check (stake_usd > 0), payout_usd numeric(18,2),
  seed_hash text not null, client_seed text not null, nonce int not null,
  created_at timestamptz not null default now()
);
create table vault (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  kind text not null check (kind in ('card','prize')), item text not null, rarity text,
  worth_points bigint not null, state text not null default 'Kept',
  created_at timestamptz not null default now()
);
-- Secret seeds. No policy below, so players can never read this table.
create table seeds (
  user_id uuid primary key references profiles on delete cascade,
  server_seed text not null, server_hash text not null, client_seed text not null, nonce int not null default 0
);
create index on transactions (user_id, created_at desc);
create index on bets (user_id, created_at desc);
create index on vault (user_id, created_at desc);

alter table profiles enable row level security;
alter table balances enable row level security;
alter table transactions enable row level security;
alter table bets enable row level security;
alter table vault enable row level security;
alter table seeds enable row level security;
create policy "read own" on profiles for select using (id = auth.uid());
create policy "read own" on balances for select using (user_id = auth.uid());
create policy "read own" on transactions for select using (user_id = auth.uid());
create policy "read own" on bets for select using (user_id = auth.uid());
create policy "read own" on vault for select using (user_id = auth.uid());
