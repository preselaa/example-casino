-- More games: Limbo, Keno, Wheel, Roulette, Baccarat, Diamonds, Hi-Lo, Pump, Video Poker, ten slots, blackjack side bets and fast Plinko. Run after 07.
create table game_tables (id boolean primary key default true check (id), t jsonb not null); alter table game_tables enable row level security; revoke all on game_tables from anon, authenticated;
insert into game_tables(t) values ('{"wheel":{"low":{"10":[1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0],"20":[1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0,1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0],"30":[1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0,1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0,1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0],"40":[1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0,1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0,1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0,1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0],"50":[1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0,1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0,1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0,1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0,1.5,1.2,1.2,1.2,0,1.2,1.2,1.2,1.2,0]},"medium":{"10":[0,1.9,0,1.5,0,2,0,1.5,0,3],"20":[1.5,0,2,0,2,0,2,0,1.5,0,3,0,1.8,0,2,0,2,0,2,0],"30":[1.5,0,1.5,0,2,0,1.5,0,2,0,2,0,1.5,0,3,0,1.5,0,2,0,2,0,1.7,0,4,0,1.5,0,2,0],"40":[2,0,3,0,2,0,1.5,0,3,0,1.5,0,1.5,0,2,0,1.5,0,3,0,1.5,0,2,0,2,0,1.6,0,2,0,1.5,0,3,0,1.5,0,2,0,1.5,0],"50":[2,0,1.5,0,2,0,1.5,0,3,0,1.5,0,1.5,0,2,0,1.5,0,3,0,1.5,0,2,0,1.5,0,2,0,2,0,1.5,0,3,0,1.5,0,2,0,1.5,0,1.5,0,5,0,1.5,0,2,0,1.5,0]},"high":{"10":[9.9,0,0,0,0,0,0,0,0,0],"20":[19.8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"30":[29.7,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"40":[39.6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"50":[49.5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}},"keno":{"low":{"1":[0,3.95],"2":[0,1.85,4.75],"3":[0,1.3,2.35,7.85],"4":[0,1.05,1.6,3.6,15],"5":[0,0,2.05,3.8,10,54],"6":[0,0,1.55,2.45,5.65,19,110],"7":[0,0,1.3,1.75,3.5,9.75,40,290],"8":[0,0,1.1,1.45,2.4,5.75,19,96,860],"9":[0,0,0,1.8,2.8,5.8,16,66,410,4820],"10":[0,0,0,1.5,2.05,3.85,9.7,33,160,1340,10000]},"medium":{"1":[0,3.95],"2":[0,1.6,6.45],"3":[0,1.05,2.6,14],"4":[0,0,2.4,8.3,63],"5":[0,0,0,7.05,32,320],"6":[0,0,0,3.9,12.05,76,1000],"7":[0,0,0,2.45,6.4,28,220,3820],"8":[0,0,0,1.8,3.8,13,75,770,10000],"9":[0,0,0,0,4.1,11.1,51,380,5340,10000],"10":[0,0,0,0,2.8,6.75,25,140,1500,10000,10000]},"high":{"1":[0,3.95],"2":[0,0,17.1],"3":[0,0,4,36.1],"4":[0,0,0,13.9,190.85],"5":[0,0,0,0,58.1,1120.05],"6":[0,0,0,0,17.6,160.55,4570],"7":[0,0,0,0,9.05,48.85,650,10000],"8":[0,0,0,0,5.05,19.3,160,3310,10000],"9":[0,0,0,0,0,18.5,86.45,1040,10000,10000],"10":[0,0,0,0,0,9.6,36.35,320,6240,10000,10000]}},"math":{"classic":{"w":[4,5,6,7,10,11,12,13,3,3],"free":2,"pay":[[38,188,1127],[30,135,676],[23,105,451],[18.8,75,301],[9,38,150],[7.5,30,120],[6,26,105],[5.3,23,90]],"lines":[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,0,0,1],[1,2,2,2,1],[1,0,1,2,1]],"rtp":0.96},"wild":{"w":[3,4,5,7,10,12,13,14,2.5,3],"free":3,"pay":[[71,589,5886],[47,353,2354],[29,177,1177],[17.7,82,471],[5.9,29,147],[4.7,24,118],[3.5,17.7,88],[2.9,14.7,71]],"lines":[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],[0,0,1,2,2],[2,2,1,0,0],[1,0,0,0,1],[1,2,2,2,1],[1,0,1,2,1]],"rtp":0.96},"tumble":{"w":[5,6,7,8,9,10,11,12,1.5,1],"bomb":[[2,45],[3,25],[5,17],[10,9],[25,3],[50,1]],"pay":[[3.97,9.52,23.81],[1.98,4.76,15.87],[1.59,3.97,9.52],[0.95,2.38,6.35],[0.63,1.19,4.76],[0.48,0.95,3.97],[0.4,0.79,3.17],[0.24,0.63,2.38]],"rtp":0.951}},"slots":{"pharaoh":"classic","koi":"tumble","comet":"tumble","lanterns":"classic","howl":"wild","captain":"wild","cherry":"classic","ember":"wild","pearl":"tumble","cactus":"wild"}}');
create function app.r4(x numeric) returns numeric language sql immutable as $$ select round(x, 4) $$;
create function app.pick(w jsonb, f float8) returns int language plpgsql immutable as $$ declare x float8 := f * (select sum(v::float8) from jsonb_array_elements_text(w) v); i int; n int := jsonb_array_length(w); begin for i in 0..n-1 loop x := x - (w->>i)::float8; if x < 0 then return i; end if; end loop; return n-1; end $$;
create function app.deal(f float8[], n int, size int) returns int[] language plpgsql immutable as $$ declare c int[] := array(select generate_series(0,size-1)); o int[] := '{}'; i int; j int; begin for i in 1..n loop j := floor(f[i]*array_length(c,1))::int+1; o := o || c[j]; c := c[1:j-1] || c[j+1:]; end loop; return o; end $$;
create function app.slot_lines(f float8[], t jsonb) returns numeric language plpgsql immutable as $$
declare w float8[] := array(select v::float8 from jsonb_array_elements_text(t->'w') v); tot float8 := (select sum(v) from unnest(w) v); g int[]; k int; i int; c int; l jsonb; s int; n int; v int; x float8; r numeric := 0; one numeric; sc int; begin
  for k in 0..10 loop g := '{}'; sc := 0; one := 0;
    for i in 1..15 loop x := f[k*15+i]*tot; v := 9; for c in 1..10 loop x := x - w[c]; if x < 0 then v := c-1; exit; end if; end loop; g := g || v; if v = 9 then sc := sc+1; end if; end loop;
    for l in select * from jsonb_array_elements(t->'lines') loop s := -1; n := 0; for c in 0..4 loop v := g[c*3 + (l->>c)::int + 1]; exit when v = 9; if v <> 8 then if s < 0 then s := v; elsif v <> s then exit; end if; end if; n := n+1; end loop; if n >= 3 then one := one + (t->'pay'->greatest(s,0)->>(n-3))::numeric; end if; end loop;
    r := r + one / 10 * case when k = 0 then 1 else (t->>'free')::numeric end; exit when k = 0 and sc < 3;
  end loop; return app.r4(r); end $$;
create function app.slot_tumble(f float8[], t jsonb) returns numeric language plpgsql immutable as $$
declare w float8[] := array(select v::float8 from jsonb_array_elements_text(t->'w') v); tot float8 := (select sum(v) from unnest(w) v); bm int[] := array(select (b->>0)::int from jsonb_array_elements(t->'bomb') b); bc float8[] := array(select (b->>1)::float8 from jsonb_array_elements(t->'bomb') b);
  p int := 0; k int; g int[]; o int[]; ad int[]; kp int[]; n int[]; hit int[]; i int; c int; j int; v int; x float8; a float8; b float8; s numeric; win numeric; r numeric := 0; m int; sc int; need int; begin
  for k in 0..8 loop g := '{}'; win := 0; need := 30; ad := '{}'; kp := '{}';
    -- fill the whole grid, then only the gaps
    loop
      if array_length(g,1) is null then o := '{}'; else o := g; g := '{}'; end if;
      for c in 0..5 loop kp := '{}'; if array_length(o,1) is not null then for i in 1..5 loop v := o[c*5+i]; if v <> -1 then kp := kp || v; end if; end loop; end if; ad := '{}';
        for i in 1..5 - coalesce(array_length(kp,1),0) loop x := f[p % array_length(f,1) + 1] * tot; p := p+1; a := 0; v := null;
          for j in 1..10 loop if x < a + w[j] or j = 10 then if j < 10 then v := j-1; else b := (x-a)/w[j]*100; v := 209; a := 0; for m in 1..array_length(bm,1) loop a := a + bc[m]; if b < a then v := bm[m]*100+9; exit; end if; end loop; end if; exit; end if; a := a + w[j]; end loop;
          if array_length(o,1) is null then ad := ad || v; else ad := v || ad; end if; end loop;
        g := g || ad || kp; end loop;
      if win = 0 and array_length(o,1) is null then sc := (select count(*) from unnest(g) q where q = 8); end if;
      n := array_fill(0, array[8]); foreach v in array g loop if v < 8 then n[v+1] := n[v+1]+1; end if; end loop; hit := '{}'; s := 0;
      for i in 1..8 loop if n[i] >= 8 then hit := hit || (i-1); s := s + (t->'pay'->(i-1)->>(case when n[i] >= 12 then 2 when n[i] >= 10 then 1 else 0 end))::numeric; end if; end loop;
      exit when s = 0; win := win + s; g := array(select case when q = any(hit) then -1 else q end from unnest(g) with ordinality z(q,ord) order by ord);
    end loop;
    m := coalesce((select sum(q/100) from unnest(g) q where q >= 100),0); r := r + win * case when m > 0 then m else 1 end; exit when k = 0 and sc < 4;
  end loop; return app.r4(r); end $$;
create function app.rou(b text, n int) returns numeric language sql immutable as $$ select case when b = 'n' || n then 36 when b ~ '^n([0-9]|[12][0-9]|3[0-6])$' then 0
  when b in ('red','black') then case when n > 0 and (n = any('{1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36}')) = (b = 'red') then 2 else 0 end
  when b = 'even' then case when n > 0 and n % 2 = 0 then 2 else 0 end when b = 'odd' then case when n % 2 = 1 then 2 else 0 end when b = 'low' then case when n between 1 and 18 then 2 else 0 end when b = 'high' then case when n > 18 then 2 else 0 end
  when b in ('d1','d2','d3') then case when n > 0 and (n-1)/12+1 = right(b,1)::int then 3 else 0 end when b in ('c1','c2','c3') then case when n > 0 and (n-1)%3+1 = right(b,1)::int then 3 else 0 end end $$;
-- What a finished-in-one-go game pays, as a multiple of the bet.
create function app.quick(g text, a numeric, o jsonb, f float8[], k numeric, t jsonb) returns numeric language plpgsql immutable as $$
declare m numeric; i int; n int[]; c int[]; d int[]; p int; b int; th int; w text; r record; tot numeric := 0; ret numeric := 0; q numeric; begin
  if t->'slots' ? g then return case when t->'math'->(t->'slots'->>g) ? 'bomb' then app.slot_tumble(f, t->'math'->(t->'slots'->>g)) else app.slot_lines(f, t->'math'->(t->'slots'->>g)) end; end if;
  if g = 'limbo' then m := (o->>'target')::numeric; return case when least(1000000, greatest(1, floor(k::float8/(1-f[1]))::numeric/100)) >= m then m else 0 end; end if;
  if g = 'wheel' then return (t->'wheel'->(o->>'risk')->(o->>'n')->>(floor(f[1]*(o->>'n')::int)::int))::numeric; end if;
  if g = 'keno' then d := app.deal(f,10,40); return (t->'keno'->(o->>'risk')->(jsonb_array_length(o->'picks')::text)->>((select count(*) from jsonb_array_elements_text(o->'picks') x where x::int = any(d))::int))::numeric; end if;
  if g = 'diamonds' then n := array(select count(*)::int from unnest(f[1:5]) x group by floor(x*7) order by 1 desc); return case when n[1]=5 then 50 when n[1]=4 then 5 when n[1]=3 then case when n[2]=2 then 4 else 3 end when n[1]=2 then case when n[2]=2 then 2 else 0.1 end else 0 end; end if;
  if g = 'baccarat' then c := array(select case when (floor(x*52)::int)%13 > 8 then 0 else (floor(x*52)::int)%13+1 end from unnest(f[1:6]) with ordinality z(x,ord) order by ord); p := (c[1]+c[3])%10; b := (c[2]+c[4])%10;
    if p < 8 and b < 8 then i := 5; th := -1; if p < 6 then th := c[i]; p := (p+th)%10; i := 6; end if; if (th < 0 and b < 6) or (th >= 0 and (b < 3 or (b=3 and th<>8) or (b=4 and th between 2 and 7) or (b=5 and th between 4 and 7) or (b=6 and th between 6 and 7))) then b := (b+c[i])%10; end if; end if; w := case when p > b then 'p' when b > p then 'b' else 't' end; end if;
  for r in select key, value::numeric v from jsonb_each_text(o->'bets') loop tot := tot + r.v; q := case when g = 'roulette' then app.rou(r.key, floor(f[1]*37)::int) when w = 't' then case when r.key = 't' then 9 else 1 end when r.key = w then case when w = 'b' then 1.95 else 2 end else 0 end; ret := ret + r.v * q; end loop;
  return case when tot > 0 then app.r4(ret/tot) else 0 end; end $$;
-- Takes the stake and records the bet. Same checks as play().
create function app.wager(p profiles, g text, a numeric) returns jsonb language plpgsql as $$
declare s settings; r numeric; h numeric; un numeric := 0; b uuid; begin select * into s from settings;
  if p.break_until > now() then raise exception 'You''re on a break until % UTC.', to_char(p.break_until at time zone 'utc','Mon DD, HH24:MI'); end if;
  if a is null or a = 'NaN' or not a >= 0 then raise exception 'Enter a bet of $0 or more.'; end if; if a > s.max_bet then raise exception 'The biggest bet is $%.', trim_scale(s.max_bet); end if;
  if (select count(*) from bets x where x.user_id = p.id and x.created_at > now() - interval '10 seconds') > 130 then raise exception 'Slow down a little and try again.'; end if;
  select rate into r from coins where id = p.coin; select amount into h from balances where user_id = p.id and coin = p.coin; if a / r > coalesce(h,0) then raise exception 'Not enough %. Deposit or switch coins.', p.coin; end if;
  update balances set amount = amount - a / r where user_id = p.id and coin = p.coin;
  update profiles set xp = xp + case when bonus_amount is null then a else 0 end, wagered = wagered + case when bonus_amount is null then a else 0 end, loss = loss + a, bonus_done = bonus_done + a where id = p.id;
  if p.bonus_amount is not null and p.bonus_done + a >= p.bonus_need then un := p.bonus_amount; update profiles set bonus_amount = null, bonus_need = null, bonus_done = null where id = p.id; perform app.reward(p.id, null, un, null, 'Bonus unlocked'); end if;
  insert into bets(user_id,game,stake,coin,nonce,seed_hash,client_seed,detail) values (p.id,g,a,p.coin,p.nonce,app.sha(p.server_seed),p.client_seed,'{}') returning id into b;
  return jsonb_build_object('id',b,'unlocked',un,'coin',p.coin); end $$;
create function spin(game text, stake numeric, opts jsonb default '{}') returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); a numeric := trunc(stake,2); t jsonb; k numeric; o jsonb; f float8[]; n int; m numeric; big boolean := false; r record; tot numeric := 0; begin
  select g.t into t from game_tables g; select round((1-house_edge)*100,2) into k from settings;
  if t->'slots' ? game then big := t->'math'->(t->'slots'->>game) ? 'bomb'; n := case when big then 30 else 15 end; opts := '{}';
  elsif game = 'limbo' then m := (opts->>'target')::numeric; if m is null or m = 'NaN' or m < 1.01 or m > 1000000 or m <> trunc(m,2) then raise exception 'Pick a target from 1.01 to 1,000,000.'; end if; n := 1; opts := jsonb_build_object('target',m);
  elsif game = 'wheel' then if t->'wheel'->(opts->>'risk')->(opts->>'n') is null then raise exception 'Pick a risk and a wheel size.'; end if; n := 1; opts := jsonb_build_object('risk',opts->>'risk','n',opts->>'n');
  elsif game = 'keno' then if jsonb_typeof(opts->'picks') is distinct from 'array' or t->'keno'->(opts->>'risk') is null or jsonb_array_length(opts->'picks') not between 1 and 10 or exists (select 1 from jsonb_array_elements_text(opts->'picks') x where x !~ '^\d{1,2}$' or x::int > 39) or (select count(distinct x::int) from jsonb_array_elements_text(opts->'picks') x) <> jsonb_array_length(opts->'picks') then raise exception 'Pick 1 to 10 numbers.'; end if; n := 10; opts := jsonb_build_object('picks',opts->'picks','risk',opts->>'risk');
  elsif game = 'diamonds' then n := 5; opts := '{}';
  elsif game in ('roulette','baccarat') then if jsonb_typeof(opts->'bets') is distinct from 'object' or opts->'bets' = '{}' then raise exception 'Place a chip first.'; end if;
    for r in select key, value v from jsonb_each(opts->'bets') loop if jsonb_typeof(r.v) <> 'number' or (r.v)::numeric < 0 or (r.v)::numeric <> trunc((r.v)::numeric,2) or (game = 'roulette' and app.rou(r.key,0) is null) or (game = 'baccarat' and r.key not in ('p','b','t')) then raise exception 'That bet isn''t valid.'; end if; tot := tot + (r.v)::numeric; end loop;
    if tot is distinct from a then raise exception 'The chips don''t add up to the bet.'; end if; n := case game when 'roulette' then 1 else 6 end; opts := jsonb_build_object('bets',opts->'bets');
  else raise exception 'Pick a game.'; end if;
  o := app.wager(p, game, a); f := app.draw(p.id, n);
  if t->'slots' ? game and (select count(*) from unnest(f) x where app.pick(t->'math'->(t->'slots'->>game)->'w', x) = case when big then 8 else 9 end) >= (case when big then 4 else 3 end) then f := app.floats(p.server_seed, p.client_seed, p.nonce, case when big then 900 else 165 end);
  elsif big then f := app.floats(p.server_seed, p.client_seed, p.nonce, 900); end if;
  m := app.quick(game, a, opts, f, k, t);
  return o || jsonb_build_object('f',to_jsonb(f),'mult',m,'pay',app.settle((o->>'id')::uuid, a*m, jsonb_build_object('mult',m,'opts',opts))); end $$;

/* ---------- games with steps: Hi-Lo, Pump, Video Poker ---------- */
create function app.hand(c int[]) returns int language plpgsql immutable as $$ declare r int[] := array(select x%13 from unnest(c) x order by 1); n int[] := array(select count(*)::int from unnest(c) x group by x%13 order by 1 desc); fl boolean := (select count(distinct x/13) from unnest(c) x) = 1; hi boolean := r = '{0,9,10,11,12}'; st boolean := hi or (n[1] = 1 and r[5]-r[1] = 4); begin
  return case when fl and hi then 0 when fl and st then 1 when n[1]=4 then 2 when n[1]=3 and n[2]=2 then 3 when fl then 4 when st then 5 when n[1]=3 then 6 when n[1]=2 and n[2]=2 then 7 when exists (select 1 from unnest(c) x group by x%13 having count(*)=2 and (x%13=0 or x%13>=10)) then 8 else -1 end; end $$;
create function app.step_view(r rounds) returns jsonb language sql stable as $$ select case r.game when 'hilo' then jsonb_build_object('c',(select jsonb_agg(e order by o) from jsonb_array_elements(r.data->'c') with ordinality z(e,o) where o <= (r.data->>'n')::int+1),'mult',r.data->'m','won',r.data->'won') when 'pump' then jsonb_build_object('n',r.data->'n','level',r.data->'level','mult',app.mines_mult(r.k,(r.data->>'bad')::int,(r.data->>'n')::int)) when 'poker' then jsonb_build_object('c',(select jsonb_agg(e order by o) from jsonb_array_elements(r.data->'c') with ordinality z(e,o) where o <= 5)) end $$;
create function step_start(game text, stake numeric, opts jsonb default '{}') returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); g text := game; k numeric; o jsonb; f float8[]; d jsonb; bad int; r rounds; begin
  if g not in ('hilo','pump','poker') then raise exception 'Pick a game.'; end if; if exists (select 1 from rounds x where x.user_id = p.id and x.game = g) then raise exception 'Finish your open round first.'; end if;
  if g = 'pump' then bad := case opts->>'level' when 'easy' then 1 when 'medium' then 3 when 'hard' then 5 when 'expert' then 10 end; if bad is null then raise exception 'Pick a difficulty.'; end if; end if;
  select round((1-house_edge)*100,2) into k from settings; o := app.wager(p, g, trunc(stake,2)); f := app.draw(p.id, case g when 'hilo' then 52 else 10 end);
  d := case g when 'hilo' then jsonb_build_object('c',(select jsonb_agg(floor(x*52)::int order by ord) from unnest(f) with ordinality z(x,ord)),'n',0,'m',1,'raw',1,'won',0) when 'poker' then jsonb_build_object('c',to_jsonb(app.deal(f,10,52))) else jsonb_build_object('n',0,'bad',bad,'level',opts->>'level','pop',(select min(x) from unnest(app.deal(f,bad,25)) x)) end;
  insert into rounds(bet_id,user_id,game,k,data) values ((o->>'id')::uuid,p.id,g,k,d) returning * into r; return o || app.step_view(r) || jsonb_build_object('done',false); end $$;
create function step(game text, act jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); g text := game; r rounds; d jsonb; s numeric; m numeric; n int; c int; e int; w boolean; q numeric; mv text := act->>'m'; h int[]; i int; j int := 5; bad int; begin
  select * into r from rounds x where x.user_id = p.id and x.game = g and g in ('hilo','pump','poker'); if not found then raise exception 'Place a bet first.'; end if; d := r.data; select stake into s from bets where id = r.bet_id;
  if g = 'poker' then if jsonb_typeof(act->'hold') is distinct from 'array' or jsonb_array_length(act->'hold') <> 5 then raise exception 'Pick the cards to hold.'; end if; h := '{}';
    for i in 0..4 loop if act->'hold'->i = 'true'::jsonb then h := h || (d->'c'->>i)::int; else h := h || (d->'c'->>j)::int; j := j+1; end if; end loop; i := app.hand(h); m := case when i < 0 then 0 else ('{800,50,25,9,5,4,3,2,1}'::int[])[i+1] end;
    return jsonb_build_object('done',true,'c',to_jsonb(h),'hand',i,'mult',m,'pay',app.settle(r.bet_id, s*m, jsonb_build_object('hand',i,'cards',h))); end if;
  n := (d->>'n')::int;
  if g = 'pump' then bad := (d->>'bad')::int;
    if mv = 'cash' then if n = 0 then raise exception 'Pump it once first.'; end if; m := app.mines_mult(r.k,bad,n); return jsonb_build_object('done',true,'n',n,'pop',(d->>'pop')::int+1,'mult',m,'pay',app.settle(r.bet_id,s*m,jsonb_build_object('n',n))); end if;
    if (d->>'pop')::int = n then return jsonb_build_object('done',true,'burst',true,'n',n,'mult',0,'pay',app.settle(r.bet_id,0,jsonb_build_object('n',n))); end if; n := n+1; m := app.mines_mult(r.k,bad,n);
    if n = 25-bad then return jsonb_build_object('done',true,'n',n,'pop',n+1,'mult',m,'pay',app.settle(r.bet_id,s*m,jsonb_build_object('n',n))); end if;
    update rounds set data = d || jsonb_build_object('n',n) where bet_id = r.bet_id; return jsonb_build_object('done',false,'n',n,'mult',m); end if;
  m := (d->>'m')::numeric; if mv = 'cash' then if (d->>'won')::int = 0 then raise exception 'Guess a card first.'; end if; return jsonb_build_object('done',true,'mult',m,'pay',app.settle(r.bet_id,s*m,jsonb_build_object('n',n))); end if;
  if n >= 51 then raise exception 'That was the last card. Cash out.'; end if; c := (d->'c'->>n)::int % 13; e := (d->'c'->>(n+1))::int; 
  if mv = 'skip' then d := d || jsonb_build_object('n',n+1); update rounds set data = d where bet_id = r.bet_id; return jsonb_build_object('done',false,'card',e,'mult',m,'won',d->'won'); end if;
  if mv = 'hi' then q := case when c = 0 then 12 else 13-c end; w := case when c = 0 then e%13 > 0 else e%13 >= c end; elsif mv = 'lo' then q := case when c = 12 then 12 else c+1 end; w := case when c = 12 then e%13 < 12 else e%13 <= c end; else raise exception 'Pick higher or lower.'; end if;
  if not w then return jsonb_build_object('done',true,'card',e,'mult',0,'pay',app.settle(r.bet_id,0,jsonb_build_object('n',n))); end if;
  q := (d->>'raw')::numeric * 13 / q; m := least(1000000, trunc(round(q * r.k / 100, 8), 2)); d := d || jsonb_build_object('n',n+1,'raw',q,'m',m,'won',(d->>'won')::int+1); update rounds set data = d where bet_id = r.bet_id; return jsonb_build_object('done',false,'card',e,'mult',m,'won',d->'won'); end $$;
select app.patch('me()', 'case when r.game = ''blackjack'' then app.bj_view(r.data) end', 'case when r.game = ''blackjack'' then app.bj_view(r.data) else app.step_view(r) end');

/* ---------- blackjack side bets ---------- */
create function app.pairs(a int, b int) returns int language sql immutable as $$ select case when a%13 <> b%13 then 0 when a = b then 22 when a/13%2 = b/13%2 then 13 else 7 end $$;
create function app.plus3(a int, b int, c int) returns int language plpgsql immutable as $$ declare r int[] := array(select x%13 from unnest(array[a,b,c]) x order by 1); fl boolean := a/13 = b/13 and b/13 = c/13; tr boolean := r[1] = r[3]; st boolean := (r[2]=r[1]+1 and r[3]=r[2]+1) or r = '{0,11,12}'; begin return case when tr and fl then 101 when st and fl then 41 when tr then 31 when st then 10 when fl then 6 else 0 end; end $$;
select app.patch('app.bj_view(jsonb)', '''ins'',d->''ins''', '''ins'',d->''ins'',''side'',d->''side''');
select app.patch('app.bj_next(uuid,numeric,jsonb)', 'app.settle(b, base * w,', 'app.settle(b, base * w + coalesce((d->>''sp'')::numeric,0),');
drop function app.bj_start(uuid,uuid,numeric,float8[]);
create function app.bj_start(uid uuid, b uuid, a numeric, f float8[], o jsonb) returns jsonb language plpgsql as $$
declare k int[] := array(select floor(z.x*52)::int from unnest(f) with ordinality z(x,ord) order by z.ord); d jsonb; ph text; pp numeric := coalesce((o->>'pp')::numeric,0); t3 numeric := coalesce((o->>'t3')::numeric,0); base numeric := a-pp-t3; r1 int := app.pairs(k[1],k[3]); r2 int := app.plus3(k[1],k[3],k[2]); begin
  if pp = 'NaN' or t3 = 'NaN' or pp < 0 or t3 < 0 or pp <> trunc(pp,2) or t3 <> trunc(t3,2) or base < 0 or (base = 0 and a > 0) then raise exception 'Side bets need a main bet too.'; end if;
  ph := case when k[2]%13 = 0 then 'ins' when app.bj_total(array[k[2],k[4]]) = 21 or app.bj_total(array[k[1],k[3]]) = 21 then 'end' else 'play' end;
  d := jsonb_build_object('k',to_jsonb(k),'i',4,'d',jsonb_build_array(k[2],k[4]),'h',jsonb_build_array(jsonb_build_object('c',jsonb_build_array(k[1],k[3]),'x',1,'done',false)),'a',0,'ins',null,'ph',ph,'base',base,'sp',pp*r1+t3*r2,'side',case when pp+t3 > 0 then jsonb_build_object('pp',pp,'t3',t3,'r1',r1,'r2',r2) end);
  insert into rounds(bet_id,user_id,game,k,data) values (b,uid,'blackjack',0,d);
  if ph = 'ins' then return app.bj_view(d) || jsonb_build_object('done',false); end if; return app.bj_next(b, base, d); end $$;
select app.patch('play(text,numeric,jsonb)', 'app.bj_start(p.id, b, a, f)', 'app.bj_start(p.id, b, a, f, opts)');

/* ---------- lots of Plinko balls in one go ---------- */
select app.patch('play(text,numeric,jsonb)', '> 130 then raise', '> (case game when ''plinko'' then 1000 else 130 end) then raise');
create function drop_balls(stake numeric, opts jsonb, n int) returns jsonb language plpgsql security definer set search_path = public as $$ declare o jsonb := '[]'; i int; begin if n is null or n not between 1 and 25 then raise exception 'Drop 1 to 25 balls at a time.'; end if;
  for i in 1..n loop begin o := o || jsonb_build_array(play('plinko', stake, opts)); exception when raise_exception then if i = 1 then raise; end if; return o || jsonb_build_array(jsonb_build_object('stop',sqlerrm)); end; end loop; return o; end $$;
create function game_data() returns jsonb language sql stable security definer set search_path = public as $$ select t from game_tables $$;
do $$ declare f regprocedure; begin for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('spin','step','step_start','drop_balls','game_data') loop execute format('revoke all on function %s from public, anon, authenticated; grant execute on function %s to authenticated', f, f); end loop; end $$;
grant execute on function game_data() to anon; revoke all on all functions in schema app from public, anon, authenticated;
