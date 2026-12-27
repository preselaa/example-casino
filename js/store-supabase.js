// Live version of Store. It takes over when CONFIG.supabase is filled in (js/config.js).
// Every method calls one database function in supabase/schema.sql. No result is decided in the browser.
if (CONFIG.supabase.url && CONFIG.supabase.key) {
  const local = window.Store, C = CONFIG; let sb, user = null, email = '', subs = [], gen = 0;
  const say = e => { const m = e?.message || 'Something went wrong. Try again.'; throw new Error(/failed to fetch|network/i.test(m) ? "Can't reach the server. Check your connection and try again." : m); };
  const tell = () => subs.forEach(f => f());
  const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a); if (error) say(error); return data; };
  const refresh = async () => { const n = ++gen, d = await rpc('me'); if (n === gen) { user = { ...d, email }; tell(); } };
  const call = async (f, a) => { const d = await rpc(f, a); await refresh(); return d; };
  const signedIn = async s => { email = s.user.email; await refresh(); return user; };
  const S = {
    remote: true, RARITY: {}, WORTH: {}, CASES: [], PACK_COST: 0,
    onChange: f => subs.push(f), get user() { return user; }, coin: local.coin,
    hold: {}, // winnings already paid by the server but still animating on screen
    usd: () => user ? Math.max(0, (user.bal[user.coin] || 0) * local.coin(user.coin).rate - (S.hold[user.coin] || 0)) : 0,
    total: () => user ? Math.max(0, Object.entries(user.bal).reduce((s, [k, v]) => s + v * local.coin(k).rate, 0) - Object.values(S.hold).reduce((a, b) => a + b, 0)) : 0,
    level: () => user ? C.levels.reduce((a, l, i) => user.xp >= l.at ? i : a, 0) : 0,
    async init(onRecovery) {
      await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/vendor/supabase-2.121.0.js'; s.onload = ok; s.onerror = () => no(new Error('Could not load the account system.')); document.head.append(s); });
      sb = supabase.createClient(C.supabase.url, C.supabase.key, { auth: { flowType: 'pkce' } });
      sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') setTimeout(onRecovery); if (ev === 'SIGNED_OUT' && user) { gen++; user = null; setTimeout(tell); } });
      const k = await rpc('catalog'), s = k.settings;
      C.coins.forEach(c => { if (k.coins[c.id]) c.rate = +k.coins[c.id]; });
      Object.assign(C, { edge: +s.house_edge, pointsPerUsd: s.points_per_usd, startPoints: s.start_points, cashback: +s.cashback, welcome: { match: +s.match_rate, max: +s.match_max, playthrough: s.match_playthrough }, streak: k.streak, wheel: k.wheel, levels: k.levels.map((l, i) => ({ ...C.levels[i], name: l.name, at: +l.at_usd, reward: +l.reward_usd })) });
      Fair.plinkoMults = k.plinko.map(Number); S.PACK_COST = s.pack_cost;
      k.cards.forEach(c => { S.RARITY[c.rarity] = +c.weight; S.WORTH[c.rarity] = c.worth; }); k.prizes.forEach(p => { const x = PRIZES.find(x => x.id === p.id); if (x) { x.pts = p.points; x.name = p.name; } });
      S.CASES = k.cases.map((c, i) => ({ ...local.CASES.find(l => l.id === c.id) || local.CASES[i % 3], id: c.id, name: c.name, cost: c.cost, items: c.items.map(({ weight, points, usd, packs, prize }) => ({ w: +weight, points, usd, packs, prize })) }));
      const { data } = await sb.auth.getSession(); if (data.session) try { await signedIn(data.session); } catch { await sb.auth.signOut(); }
    },
    /* ----- accounts ----- */
    async signUp({ email: e, name, password, adult }) {
      e = e.trim(); name = name.trim(); local.checkSignUp({ email: e, name, password, adult });
      if (!await rpc('username_free', { name })) throw new Error('That username is taken. Try another.');
      const { data, error } = await sb.auth.signUp({ email: e, password, options: { data: { username: name, adult: true }, emailRedirectTo: location.origin + location.pathname } }); if (error) say(error);
      return data.session ? signedIn(data.session) : null; // null: they must confirm by email first
    },
    async logIn({ email: e, password }) { const { data, error } = await sb.auth.signInWithPassword({ email: e.trim(), password }); if (error) say(/invalid login/i.test(error.message) ? { message: "That email and password don't match an account." } : error); return signedIn(data.session); },
    async resetPassword({ email: e }) { const { error } = await sb.auth.resetPasswordForEmail(e.trim(), { redirectTo: location.origin + location.pathname }); if (error) say(error); },
    async newPassword({ password }) { if (password.length < 8) throw new Error('Use at least 8 characters for the password.'); const { data, error } = await sb.auth.updateUser({ password }); if (error) say(error); email = data.user.email; await refresh(); },
    async logOut() { await sb.auth.signOut(); gen++; user = null; tell(); },
    async deleteAccount() { await rpc('delete_me'); await sb.auth.signOut({ scope: 'local' }); gen++; user = null; tell(); },
    /* ----- wallet ----- */
    setCoin: c => call('set_coin', { c }), deposit: ({ coin, net, usd }) => call('play_deposit', { c: coin, net, amount: usd }), withdraw: ({ coin, net, usd }) => call('play_withdraw', { c: coin, net, amount: usd }),
    /* ----- games ----- */
    async play(game, stake, opts = {}) { const r = await rpc('play', { game, stake, opts }); if (r.pay) S.hold[r.coin] = (S.hold[r.coin] || 0) + r.pay; try { await refresh(); } catch { } return r; },
    landed(r) { if (r.pay) S.hold[r.coin] = Math.max(0, S.hold[r.coin] - r.pay); tell(); },
    minesOpen: async cell => { const r = await rpc('mines_open', { cell }); if (r.done) await refresh(); return r; }, minesCash: () => call('mines_cash'),
    crashPoll: async () => { const r = await rpc('crash_poll'); if (r?.done) await refresh(); return r; }, crashCash: () => call('crash_cash'),
    /* ----- rewards ----- */
    openPack: () => call('open_pack'), openCase: cid => call('open_case', { cid }), redeem: pid => call('redeem', { pid }), swap: id => call('swap_items', { ids: [id] }), swapMany: ids => call('swap_items', { ids }), ship: item => call('ship_item', { item }),
    streak: () => user ? user.streak : { n: 0, ready: false }, claimStreak: () => call('claim_streak'), wheelReady: () => !!user?.wheelReady, spinWheel: () => call('spin_wheel'),
    cashback: () => user ? { usd: Math.round(Math.max(0, user.loss) * C.cashback * 100) / 100, next: user.cashAt + 6048e5 } : { usd: 0, next: 0 }, claimCashback: () => call('claim_cashback'),
    claimLevel: async lv => ({ usd: +await call('claim_level', { lv }) }), promo: promo_code => call('use_promo', { promo_code }),
    setClient: s => call('set_client_seed', { s }), rotate: () => call('rotate_seed'), setLimit: n => call('set_limit', { n: Math.floor(n) || 0 }), takeBreak: hours => call('take_break', { hours }),
  };
  window.Store = S;
}
