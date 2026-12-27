-- Blackjack and Towers. Run after 05_live_prices.sql.
alter table settings add column towers_edge numeric not null default 0.02 check (towers_edge between 0 and 0.2);
alter table rounds add column data jsonb;
/* ---------- towers: 9 floors. cfg is tiles * 10 + bad tiles ---------- */
create function app.tower_mult(k numeric, cfg numeric, n int) returns numeric language plpgsql immutable as $$
declare m numeric := k / 100; t int := cfg::int / 10; b int := cfg::int % 10; i int; begin if n = 0 then return 1; end if; for i in 1..n loop m := m * t / (t - b); end loop; return round(m, 2); end $$;
create function app.tower_cfg(l text) returns int language sql immutable as $$ select case l when 'easy' then 41 when 'medium' then 31 when 'hard' then 21 when 'expert' then 32 when 'master' then 43 end $$;
create function app.tower_start(uid uuid, b uuid, cfg int, edge numeric, f float8[]) returns void language plpgsql as $$
declare t int := cfg / 10; z int := cfg % 10; pool int[]; pick int[] := '{}'; r int; i int; j int; begin
  for r in 0..8 loop pool := array(select generate_series(0, t - 1)); for i in 1..z loop j := floor(f[r*z+i] * array_length(pool,1))::int + 1; pick := pick || (r*4 + pool[j]); pool := pool[1:j-1] || pool[j+1:]; end loop; end loop;
  insert into rounds(bet_id,user_id,game,k,point,mines) values (b,uid,'towers',round((1 - edge) * 100, 2),cfg,pick);
end $$;
create function towers_pick(col int) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); r rounds; s numeric; n int; e int; m numeric; begin
  select * into r from rounds where user_id = p.id and game = 'towers'; if not found then raise exception 'Place a bet first.'; end if;
  if col is null or col < 0 or col >= r.point::int / 10 then raise exception 'Pick a tile.'; end if;
  select stake into s from bets where id = r.bet_id; n := coalesce(array_length(r.opened,1),0); e := n*4 + col;
  if e = any(r.mines) then perform app.settle(r.bet_id, 0, jsonb_build_object('bad',r.mines,'opened',r.opened || e)); return jsonb_build_object('done',true,'hit',true,'bad',to_jsonb(r.mines),'mult',0,'pay',0); end if;
  update rounds set opened = opened || e where bet_id = r.bet_id; m := app.tower_mult(r.k, r.point, n + 1);
  if n = 8 then return jsonb_build_object('done',true,'hit',false,'bad',to_jsonb(r.mines),'mult',m,'pay',app.settle(r.bet_id, s * m, jsonb_build_object('bad',r.mines,'opened',r.opened || e))); end if;
  return jsonb_build_object('done',false,'hit',false,'mult',m);
end $$;
create function towers_cash() returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); r rounds; s numeric; n int; m numeric; begin
  select * into r from rounds where user_id = p.id and game = 'towers'; n := array_length(r.opened,1); if n is null then raise exception 'Climb a floor first.'; end if;
  select stake into s from bets where id = r.bet_id; m := app.tower_mult(r.k, r.point, n);
  return jsonb_build_object('done',true,'bad',to_jsonb(r.mines),'mult',m,'pay',app.settle(r.bet_id, s * m, jsonb_build_object('bad',r.mines,'opened',r.opened)));
end $$;

/* ---------- blackjack: endless decks, dealer stands on 17, blackjack pays 3 to 2, one split ---------- */
-- A card is 0 to 51: card % 13 is the rank (0 is an ace, 12 a king), card / 13 the suit.
create function app.bj_total(c int[]) returns int language plpgsql immutable as $$
declare t int := 0; a boolean := false; x int; begin foreach x in array c loop t := t + least(x % 13 + 1, 10); a := a or x % 13 = 0; end loop; return case when a and t <= 11 then t + 10 else t end; end $$;
create function app.bj_arr(j jsonb) returns int[] language sql immutable as $$ select coalesce(array(select x::int from jsonb_array_elements_text(j) with ordinality t(x,o) order by o), '{}') $$;
create function app.bj_view(d jsonb) returns jsonb language sql immutable as $$ select jsonb_build_object('ph',d->'ph','d',case when d->>'ph' = 'done' then d->'d' else jsonb_build_array(d->'d'->0) end,'h',d->'h','a',d->'a','ins',d->'ins') $$;
-- Moves to the next open hand, or plays out the dealer and pays.
create function app.bj_next(b uuid, base numeric, d jsonb) returns jsonb language plpgsql as $$
declare n int := jsonb_array_length(d->'h'); i int; dl int[] := app.bj_arr(d->'d'); ix int := (d->>'i')::int; h int[]; t int; dt int; w numeric := 0; live boolean := false; nat boolean; dn boolean; st numeric; pay numeric; x numeric; begin
  if d->>'ph' = 'play' then for i in 0..n-1 loop if not (d->'h'->i->>'done')::boolean then d := jsonb_set(d, '{a}', to_jsonb(i)); update rounds set data = d where bet_id = b; return app.bj_view(d) || jsonb_build_object('done',false); end if; end loop; end if;
  nat := n = 1 and jsonb_array_length(d->'h'->0->'c') = 2 and app.bj_total(app.bj_arr(d->'h'->0->'c')) = 21; dn := app.bj_total(dl) = 21;
  for i in 0..n-1 loop live := live or app.bj_total(app.bj_arr(d->'h'->i->'c')) <= 21; end loop;
  if live and not nat and not dn then while app.bj_total(dl) < 17 loop dl := dl || (d->'k'->ix)::int; ix := ix + 1; end loop; end if;
  dt := app.bj_total(dl);
  for i in 0..n-1 loop h := app.bj_arr(d->'h'->i->'c'); t := app.bj_total(h); x := (d->'h'->i->>'x')::numeric;
    w := w + case when t > 21 then 0 when nat and not dn then 2.5 when nat and dn then 1 when dn and array_length(dl,1) = 2 then 0 when dt > 21 or t > dt then 2 * x when t = dt then x else 0 end; end loop;
  if d->>'ins' = 'true' and dn and array_length(app.bj_arr(d->'d'),1) = 2 then w := w + 1.5; end if;
  d := d || jsonb_build_object('ph','done','d',to_jsonb(dl)); select stake into st from bets where id = b;
  pay := app.settle(b, base * w, jsonb_build_object('dealer',to_jsonb(dl),'hands',d->'h')); return app.bj_view(d) || jsonb_build_object('done',true,'pay',pay,'mult',case when st > 0 then round(pay / st, 2) else round(w / greatest(1, (select sum((e->>'x')::numeric) from jsonb_array_elements(d->'h') e)), 2) end);
end $$;
create function app.bj_start(uid uuid, b uuid, base numeric, f float8[]) returns jsonb language plpgsql as $$
declare k int[] := array(select floor(x * 52)::int from unnest(f) with ordinality t(x,o) order by o); d jsonb; ph text; begin
  ph := case when k[2] % 13 = 0 then 'ins' when app.bj_total(array[k[2],k[4]]) = 21 or app.bj_total(array[k[1],k[3]]) = 21 then 'end' else 'play' end;
  d := jsonb_build_object('k',to_jsonb(k),'i',4,'d',jsonb_build_array(k[2],k[4]),'h',jsonb_build_array(jsonb_build_object('c',jsonb_build_array(k[1],k[3]),'x',1,'done',false)),'a',0,'ins',null,'ph',ph,'base',base);
  insert into rounds(bet_id,user_id,game,k,data) values (b,uid,'blackjack',0,d);
  if ph = 'ins' then return app.bj_view(d) || jsonb_build_object('done',false); end if; return app.bj_next(b, base, d);
end $$;
create function app.bj_add(p profiles, b uuid, a numeric) returns void language plpgsql as $$
declare c text; r numeric; h numeric; begin
  if a <= 0 then return; end if; select coin into c from bets where id = b; select rate into r from coins where id = c; select amount into h from balances where user_id = p.id and coin = c;
  if a / r > coalesce(h,0) then raise exception 'Not enough % for that.', c; end if;
  update balances set amount = amount - a / r where user_id = p.id and coin = c; update bets set stake = stake + a where id = b;
  update profiles set xp = xp + a, loss = loss + a, bonus_done = bonus_done + a where id = p.id;
end $$;
create function blackjack_act(move text) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles := app.lock(); r rounds; d jsonb; base numeric; a int; h jsonb; c int[]; ix int; y int; h2 jsonb; ace boolean; begin
  select * into r from rounds where user_id = p.id and game = 'blackjack'; if not found then raise exception 'Deal a hand first.'; end if;
  d := r.data; base := (d->>'base')::numeric; a := (d->>'a')::int; ix := (d->>'i')::int;
  if d->>'ph' = 'ins' then
    if move not in ('insure','skip') then raise exception 'Choose insurance first.'; end if;
    if move = 'insure' then perform app.bj_add(p, r.bet_id, round(base / 2, 2)); end if;
    d := d || jsonb_build_object('ins', move = 'insure', 'ph', case when app.bj_total(app.bj_arr(d->'d')) = 21 or app.bj_total(app.bj_arr(d->'h'->0->'c')) = 21 then 'end' else 'play' end);
    return app.bj_next(r.bet_id, base, d);
  end if;
  h := d->'h'->a; c := app.bj_arr(h->'c');
  if move = 'hit' then c := c || (d->'k'->ix)::int; ix := ix + 1; h := h || jsonb_build_object('c',to_jsonb(c),'done',app.bj_total(c) >= 21);
  elsif move = 'stand' then h := h || '{"done":true}';
  elsif move = 'double' then if array_length(c,1) <> 2 then raise exception 'You can only double on two cards.'; end if;
    perform app.bj_add(p, r.bet_id, base); c := c || (d->'k'->ix)::int; ix := ix + 1; h := h || jsonb_build_object('c',to_jsonb(c),'x',2,'done',true);
  elsif move = 'split' then if jsonb_array_length(d->'h') > 1 or array_length(c,1) <> 2 or least(c[1] % 13, 9) <> least(c[2] % 13, 9) then raise exception 'You can only split a pair, once.'; end if;
    perform app.bj_add(p, r.bet_id, base); ace := c[1] % 13 = 0; y := c[2]; c := array[c[1], (d->'k'->ix)::int];
    h := jsonb_build_object('c',to_jsonb(c),'x',1,'done',ace or app.bj_total(c) = 21); c := array[y, (d->'k'->(ix+1))::int]; h2 := jsonb_build_object('c',to_jsonb(c),'x',1,'done',ace or app.bj_total(c) = 21); ix := ix + 2;
    d := d || jsonb_build_object('h', jsonb_build_array(h, h2));
  else raise exception 'Pick a move.'; end if;
  if move <> 'split' then d := jsonb_set(d, array['h', a::text], h); end if; d := d || jsonb_build_object('i', ix); return app.bj_next(r.bet_id, base, d);
end $$;

/* ---------- plug both into play() and me() ---------- */
select app.patch('play(text,numeric,jsonb)', '''mines'',''chicken'') then raise', '''mines'',''chicken'',''blackjack'',''towers'') then raise');
select app.patch('play(text,numeric,jsonb)', 'if game = ''plinko'' then n :=', 'if game = ''blackjack'' then n := 44; end if; if game = ''towers'' then n := app.tower_cfg(opts->>''level''); if n is null then raise exception ''Pick a difficulty.''; end if; end if;
  if game = ''plinko'' then n :=');
select app.patch('play(text,numeric,jsonb)', 'when ''chicken'' then n else 1 end', 'when ''chicken'' then n when ''blackjack'' then n when ''towers'' then 9 * (n % 10) else 1 end');
select app.patch('play(text,numeric,jsonb)', 'elsif game in (''mines'',''chicken'') then', 'elsif game = ''blackjack'' then return o || app.bj_start(p.id, b, a, f);
  elsif game = ''towers'' then perform app.tower_start(p.id, b, n, s.towers_edge, f); return o;
  elsif game in (''mines'',''chicken'') then');
select app.patch('me()', '''mult'',case when', '''cfg'',case when r.game = ''towers'' then r.point end,''view'',case when r.game = ''blackjack'' then app.bj_view(r.data) end,''mult'',case when r.game = ''towers'' then app.tower_mult(r.k,r.point,coalesce(array_length(r.opened,1),0)) when');
/* ---------- withdrawals: bet half of what you deposited first ---------- */
alter table settings add column withdraw_wager numeric not null default 0.5 check (withdraw_wager >= 0);
create function app.payout(uid uuid) returns jsonb language sql stable as $$ select jsonb_build_object('need',greatest(0, round(d * w, 2)),'done',b,'ok',d > 0 and b >= round(d * w, 2),'dep',d) from
  (select coalesce(sum(usd),0) d from transactions where user_id = uid and type = 'Deposit') x, (select coalesce(sum(stake),0) b from bets where user_id = uid) y, (select withdraw_wager w from settings) z $$;
select app.patch('play_withdraw(text,text,numeric)', 'select rate into r from coins', 'if (app.payout(p.id)->>''dep'')::numeric = 0 then raise exception ''Make a deposit before you withdraw.''; end if;
  if not (app.payout(p.id)->>''ok'')::boolean then raise exception ''Bet $% more to unlock withdrawals.'', (app.payout(p.id)->>''need'')::numeric - (app.payout(p.id)->>''done'')::numeric; end if;
  if exists (select 1 from rounds where user_id = p.id) then raise exception ''Finish your open round first.''; end if;
  select rate into r from coins');
select app.patch('my_packs()', '''today'',app.bet_today(auth.uid())', '''payout'',app.payout(auth.uid()),''today'',app.bet_today(auth.uid())');
revoke all on function towers_pick(int), towers_cash(), blackjack_act(text) from public, anon, authenticated;
grant execute on function towers_pick(int), towers_cash(), blackjack_act(text) to authenticated;
revoke all on all functions in schema app from public, anon, authenticated;
