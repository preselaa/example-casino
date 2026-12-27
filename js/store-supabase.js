// Live version of Store. It takes over when CONFIG.supabase is filled in (js/config.js).
// Every method calls one database function in supabase/schema.sql. No result is decided in the browser.
if (CONFIG.supabase.url && CONFIG.supabase.key) {
  const local = window.Store, C = CONFIG; let sb, user = null, email = '', subs = [], gen = 0, tiers = [], styles = [];
  const say = e => { const m = e?.message || 'Something went wrong. Try again.'; throw new Error(/failed to fetch|network/i.test(m) ? "Can't reach the server. Check your connection and try again." : m); };
  const tell = () => subs.forEach(f => f());
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a); if (error) say(error); return data; };
  const refresh = async () => { const n = ++gen, [d, k] = await Promise.all([rpc('me'), rpc('my_packs')]); if (n === gen) { user = { ...d, email, unopened: k.unopened, today: k.today, payout: k.payout, vault: d.vault.map(v => ({ ...v, ...k.cards[v.id] })) }; tell(); } };
  let flying = 0, timer; const soon = () => { clearTimeout(timer); timer = setTimeout(() => flying ? soon() : user && refresh().catch(() => { }), 700); };
  const call = async (f, a) => { const d = await rpc(f, a); await refresh(); return d; };
  const signedIn = async s => { email = s.user.email; await refresh(); return user; };
  const S = {
    remote: true, ready: false, CASES: [], packTiers: () => tiers, packStyles: () => styles, wins: () => rpc('recent_wins'), race: () => rpc('race'),
    onChange: f => subs.push(f), get user() { return user; }, coin: local.coin,
    hold: {}, // winnings already paid by the server but still animating on screen
    usd: () => user ? Math.max(0, (user.bal[user.coin] || 0) * local.coin(user.coin).rate - (S.hold[user.coin] || 0)) : 0,
    total: () => user ? Math.max(0, Object.entries(user.bal).reduce((s, [k, v]) => s + v * local.coin(k).rate, 0) - Object.values(S.hold).reduce((a, b) => a + b, 0)) : 0,
    level: () => user ? C.levels.reduce((a, l, i) => user.xp >= l.at ? i : a, 0) : 0,
    async init(onRecovery) {
      await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/vendor/supabase-2.121.0.js'; s.onload = ok; s.onerror = () => no(new Error('Could not load the account system.')); document.head.append(s); });
      sb = supabase.createClient(C.supabase.url, C.supabase.key, { auth: { flowType: 'pkce' } });
      sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') setTimeout(onRecovery); if (ev === 'SIGNED_OUT' && user) { gen++; user = null; setTimeout(tell); } });
      const [k, pk, gd] = await Promise.all([rpc('catalog'), rpc('pack_catalog'), rpc('game_data').catch(() => null)]); if (gd) Object.assign(TABLES, gd); else { S.basic = true; GAMES.splice(0, GAMES.length, ...GAMES.filter(g => !Fair.need(g.id) && !['hilo', 'pump', 'poker'].includes(g.id))); } // newer games stay hidden until 08_more_games.sql has run
      const s = k.settings;
      tiers = pk.packs.map((p, i) => ({ ...C.packs.find(x => x.id === p.id) || C.packs[i % C.packs.length], id: p.id, name: p.name, price: +p.price, min: +p.min, max: +p.max }));
      styles = pk.styles.map(x => ({ ...x, payback: +x.payback, bands: x.bands.map(b => [b.w, b.lo, b.hi]) }));
      C.coins.forEach(c => { if (k.coins[c.id]) c.rate = +k.coins[c.id]; });
      Object.assign(C, { edge: +s.house_edge, chickenEdge: +s.chicken_edge, towersEdge: +s.towers_edge, dailyUnlock: +s.daily_unlock, maxWin: +s.max_win, maxBet: +s.max_bet, plinko: k.plinko, cashback: +s.cashback, refBonus: +s.ref_bonus, refMin: +s.ref_min, welcome: { match: +s.match_rate, max: +s.match_max, playthrough: s.match_playthrough }, streak: k.streak, wheel: k.wheel, levels: k.levels.map((l, i) => ({ ...C.levels[i], name: l.name, at: +l.at_usd, reward: +l.reward_usd })) });
      k.prizes.forEach(p => { const x = PRIZES.find(x => x.id === p.id); if (x) { x.price = +p.price; x.name = p.name; } });
      S.CASES = k.cases.map((c, i) => ({ ...local.CASES.find(l => l.id === c.id) || local.CASES[i % 3], id: c.id, name: c.name, cost: +c.cost, items: c.items.map(({ weight, usd, packs, prize }) => ({ w: +weight, usd, packs, prize })) }));
      const { data } = await sb.auth.getSession(); if (data.session) try { await signedIn(data.session); } catch { await sb.auth.signOut(); }
      S.ready = true;
    },
    /* ----- accounts ----- */
    async signUp({ email: e, name, password, adult, ref = '' }) {
      ref = ref.trim(); if (ref && !await rpc('ref_ok', { code: ref })) throw new Error('That referral code doesn’t exist. Check it or leave it empty.');
      e = e.trim(); name = name.trim(); local.checkSignUp({ email: e, name, password, adult });
      if (!await rpc('username_free', { name })) throw new Error('That username is taken. Try another.');
      const { data, error } = await sb.auth.signUp({ email: e, password, options: { data: { username: name, adult: true, ref }, emailRedirectTo: location.origin + location.pathname } }); if (error) say(error);
      return data.session ? signedIn(data.session) : null; // null: they must confirm by email first
    },
    async logIn({ email: e, password }) { const { data, error } = await sb.auth.signInWithPassword({ email: e.trim(), password }); if (error) say(/invalid login/i.test(error.message) ? { message: "That email and password don't match an account." } : error); return signedIn(data.session); },
    async resetPassword({ email: e }) { const { error } = await sb.auth.resetPasswordForEmail(e.trim(), { redirectTo: location.origin + location.pathname }); if (error) say(error); },
    async newPassword({ password }) { if (password.length < 8) throw new Error('Use at least 8 characters for the password.'); const { data, error } = await sb.auth.updateUser({ password }); if (error) say(error); email = data.user.email; await refresh(); },
    async logOut() { await sb.auth.signOut(); gen++; user = null; tell(); },
    async deleteAccount() { await rpc('delete_me'); await sb.auth.signOut({ scope: 'local' }); gen++; user = null; tell(); },
    /* ----- wallet ----- */
    setCoin: c => call('set_coin', { c }), startPayment: ({ coin, net, usd }) => rpc('start_payment', { c: coin, net, amount: usd }), payments: () => rpc('my_payments'), deposits: () => rpc('my_deposits').catch(() => []), cancelPayment: pid => rpc('cancel_payment', { pid }), refresh: () => refresh(),
    prices: async () => { const p = await rpc('prices'); C.coins.forEach(c => { if (p.coins[c.id]) c.rate = +p.coins[c.id].usd; }); return p; },
    withdraw: ({ coin, net, usd, address }) => call('play_withdraw', { c: coin, net, amount: usd, addr: address }), refs: () => rpc('my_refs'),
    /* ----- games ----- */
    async play(game, stake, opts = {}) {
      if (game === 'plinko') { // many balls at once: update the balance here and sync with the server when it goes quiet
        gen++; flying++; let r; try { r = await rpc('play', { game, stake, opts }); } finally { flying--; gen++; soon(); }
        if (user) { user.bal[r.coin] = (user.bal[r.coin] || 0) + (r.pay - Math.round(stake * 100) / 100) / local.coin(r.coin).rate; if (r.unlocked > 0) user.bonus = null; } if (r.pay) S.hold[r.coin] = (S.hold[r.coin] || 0) + r.pay; tell(); return r;
      }
      const r = await rpc(Fair.need(game) ? 'spin' : 'play', { game, stake, opts }); if (r.pay) S.hold[r.coin] = (S.hold[r.coin] || 0) + r.pay; try { await refresh(); } catch { } return r; },
    async drops(stake, opts, n) {
      gen++; flying++; let l; try { l = S.basic ? await Promise.all(Array.from({ length: n }, () => rpc('play', { game: 'plinko', stake, opts }))) : await rpc('drop_balls', { stake, opts, n }); } finally { flying--; gen++; soon(); }
      for (const r of l) if (!r.stop && user) { user.bal[r.coin] = (user.bal[r.coin] || 0) + (r.pay - Math.round(stake * 100) / 100) / local.coin(r.coin).rate; if (r.pay) S.hold[r.coin] = (S.hold[r.coin] || 0) + r.pay; } tell(); return l;
    },
    stepStart: async (game, stake, opts) => { const r = await rpc('step_start', { game, stake, opts }); await refresh(); return r; }, step: async (game, act) => { const r = await rpc('step', { game, act }); if (r.done) await refresh(); return r; },
    landed(r) { if (r.pay) S.hold[r.coin] = Math.max(0, S.hold[r.coin] - r.pay); tell(); },
    minesOpen: async cell => { const r = await rpc('mines_open', { cell }); if (r.done) await refresh(); return r; }, minesCash: () => call('mines_cash'),
    towersPick: async col => { const r = await rpc('towers_pick', { col }); if (r.done) await refresh(); return r; }, towersCash: () => call('towers_cash'),
    bjAct: async move => { const r = await rpc('blackjack_act', { move }); if (r.pay) { const c = user.open?.blackjack?.coin || user.coin; r.coin = c; S.hold[c] = (S.hold[c] || 0) + +r.pay; } try { await refresh(); } catch { } return r; },
    chickenGo: async () => { const r = await rpc('chicken_go'); if (r.done) await refresh(); return r; }, chickenCash: () => call('chicken_cash'),
    crashPoll: async () => { const r = await rpc('crash_poll'); if (r?.done) await refresh(); return r; }, crashCash: () => call('crash_cash'),
    /* ----- rewards ----- */
    buyPacks: (tid, pull = 'normal', qty = 1) => call('buy_packs', { tid, pull, qty }), openPacks: ids => call('open_packs', { ids }), swapMany: ids => call('swap_items', { ids }), today: () => +(user?.today || 0), payout: () => user?.payout || { need: 0, done: 0, dep: 0, ok: false }, openPack: (pack, slot) => call('open_pack', { pack, slot }), deal: (...a) => local.deal.apply(S, a), openCases: async (cid, n) => { const r = await rpc('open_cases', { cid, n }), c = S.CASES.find(c => c.id === cid); r.usd = r.k.reduce((s, k) => s + (c.items[k].usd || 0), 0); S.hold[r.coin] = (S.hold[r.coin] || 0) + r.usd; await refresh(); return r; }, swap: id => call('swap_items', { ids: [id] }),
    streak: () => user ? user.streak : { n: 0, ready: false }, claimStreak: () => call('claim_streak'), wheelReady: () => !!user?.wheelReady, spinWheel: () => call('spin_wheel'),
    cashback: () => user ? { usd: +user.cash, next: user.cashAt + 6048e5 } : { usd: 0, next: 0 }, claimCashback: () => call('claim_cashback'),
    claimLevel: async lv => ({ usd: +await call('claim_level', { lv }) }), promo: promo_code => call('use_promo', { promo_code }),
    setClient: s => call('set_client_seed', { s }), rotate: () => call('rotate_seed'), setLimit: n => call('set_limit', { n: Math.floor(n) || 0 }), takeBreak: hours => call('take_break', { hours }),
  };
  window.Store = S;
}
