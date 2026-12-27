// Pages, dialogs and clicks. Pages are functions that return HTML; the address hash picks one.
{
const $ = (s, r = document) => r.querySelector(s), S = Store, LIVE = !!Store.remote, C = CONFIG;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const usd = n => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), int = n => Math.round(n).toLocaleString('en-US');
const price = n => usd(n).replace(/\.00$/, '');
const wait = ms => new Promise(r => setTimeout(r, FX.calm ? 30 : ms));
const when = t => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const game = id => GAMES.find(g => g.id === id), prize = id => PRIZES.find(p => p.id === id);
const TOK = {
  usd: '<svg viewBox="0 0 40 40"><circle cx="20" cy="22" r="17" fill="#056a43"/><circle cx="20" cy="19" r="17" fill="#12d98a"/><circle cx="20" cy="19" r="12.500" fill="#0a9e64"/><text x="20" y="25.500" font-size="18" font-weight="800" text-anchor="middle" fill="#fff">$</text></svg>',
  packs: '<svg viewBox="0 0 40 40"><path d="M8 3h24v34H8z" fill="#5a22e8"/><path d="M20 3h12v34H20z" fill="#ff3d8b"/><path d="M8 3h24v5H8zM8 33h24v4H8z" fill="#fff" opacity=".6"/><path d="m20 12 6 8-6 8-6-8z" fill="#ffc83d"/></svg>',
};
const what = r => r.usd ? usd(r.usd) : r.packs ? `${r.packs} free pack${r.packs > 1 ? 's' : ''}` : prize(r.prize).name;
const pic = r => r.prize ? prize(r.prize).art : TOK[r.usd ? 'usd' : 'packs'];
const mark = art('logo', `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 1 37 10.500v19L20 39 3 29.500v-19z" fill="#7b46ff"/><path d="M20 1 37 10.500v19L20 39z" fill="#4a1fc0"/><path d="m20 9 9 11-9 11-9-11z" fill="#ffc83d"/><path d="m20 9 9 11-9 11z" fill="#e59a14"/></svg>`);
const REF = (() => { try { const r = new URLSearchParams(location.search).get('ref'); if (r) sessionStorage.ref = r.slice(0, 12); return sessionStorage.ref || ''; } catch { return ''; } })();
const NAV = [['lobby', 'Lobby', 'home'], ['originals', 'Originals', 'star'], ['slots', 'Slots', 'reel'], 0, ['packs', 'Rip packs', 'pack'], ['cases', 'Prize cases', 'box'], ['vault', 'My vault', 'vault'], 0, ['bonuses', 'Bonuses', 'point'], ['refer', 'Refer a friend', 'user'], ['vip', 'VIP levels', 'crown'], ['race', 'Weekly race', 'cup'], 0, ['account', 'Account', 'user'], ['fair', 'Provably fair', 'shield']];

/* ---------- toasts and dialogs ---------- */
const toast = m => { if ([...$('#toasts').children].some(d => d.textContent === m)) return; const d = document.createElement('div'); d.textContent = m; $('#toasts').append(d); setTimeout(() => d.remove(), 4200); };
const modal = $('#modal');
const open = (h, wide) => { modal.className = wide ? 'wide' : ''; modal.innerHTML = `<div class="dlg">${h}</div>`; if (!modal.open) modal.showModal(); };
const close = () => modal.open && modal.close();
modal.addEventListener('click', e => e.target === modal && close());
const dh = t => `<div class="row"><h2>${t}</h2><button class="ib push" data-act="close" aria-label="Close">${icon('x')}</button></div>`;
const need = () => S.user || (auth('signup'), null);

const auth = mode => {
  const f = (id, l, type, ac, ph = '') => `<label class="f" for="${id}">${l}<input id="${id}" name="${id.slice(2)}" type="${type}" autocomplete="${ac}" placeholder="${ph}" required></label>`;
  const tabs = `<div class="tabs"><button data-act="auth" data-v="signup" class="${mode === 'signup' ? 'on' : ''}">Sign up</button><button data-act="auth" data-v="login" class="${mode === 'login' ? 'on' : ''}">Log in</button></div>`;
  const body = { signup: `${dh('Create your account')}${tabs}<form data-form="signup" novalidate>${f('a-email', 'Email', 'email', 'email', 'you@email.com')}${f('a-name', 'Username', 'text', 'username')}${f('a-password', 'Password', 'password', 'new-password', 'At least 8 characters')}<label class="f" for="a-ref">Referral code, if you have one<input id="a-ref" name="ref" autocomplete="off" autocapitalize="characters" value="${esc(REF)}"></label><label class="chk" for="a-adult"><input type="checkbox" id="a-adult" name="adult"><span>I'm ${C.minAge} or older and gambling is legal where I live.</span></label><p class="err" role="alert"></p><button class="btn go wide">Create account</button></form>`,
    login: `${dh('Welcome back')}${tabs}<form data-form="login" novalidate>${f('a-email', 'Email', 'email', 'email', 'you@email.com')}${f('a-password', 'Password', 'password', 'current-password')}<p class="err" role="alert"></p><button class="btn go wide">Log in</button><button type="button" class="lnk" data-act="auth" data-v="reset">Forgot your password?</button></form>`,
    reset: `${dh('Set a new password')}<p class="soft">${LIVE ? 'We’ll email you a link to set a new one.' : 'Set a new one for this browser.'}</p><form data-form="reset" novalidate>${f('a-email', 'Email', 'email', 'email', 'you@email.com')}${LIVE ? '' : f('a-password', 'New password', 'password', 'new-password', 'At least 8 characters')}<p class="err" role="alert"></p><button class="btn go wide">${LIVE ? 'Email me a link' : 'Save new password'}</button></form>`,
    newpass: `${dh('Set a new password')}<form data-form="newpass" novalidate>${f('a-password', 'New password', 'password', 'new-password', 'At least 8 characters')}<p class="err" role="alert"></p><button class="btn go wide">Save new password</button></form>` }[mode];
  open(body + '');
};

/* ---------- wallet ---------- */
let W = { tab: 'withdraw', coin: 'BTC', net: 0 };
const wallet = tab => {
  if (!need()) return; if (tab === 'deposit') { close(); R = {}; if (location.hash === '#pay') render(1); else location.hash = 'pay'; return; } if (tab) W.tab = tab; const c = S.coin(W.coin), u = S.user, dep = W.tab === 'deposit', nets = `<label class="f" for="w-net">Network<select id="w-net" name="net">${c.nets.map((n, i) => `<option value="${i}"${i === W.net ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
  const bal = (u.bal[c.id] || 0);
  const w = S.payout(), lockd = `<div class="card" style="background:var(--deep)"><div class="row"><b>${!w.dep ? 'Withdrawals open after your first deposit' : w.ok ? 'Withdrawals unlocked' : 'Withdrawals are locked'}</b>${w.dep ? `<span class="push num small">${usd(Math.min(+w.done, +w.need))} of ${usd(+w.need)} bet</span>` : ''}</div>${w.dep ? `<div class="bar"><i style="width:${Math.min(100, w.need > 0 ? w.done / w.need * 100 : 100)}%"></i></div>` : ''}<p class="soft small">Bet half of what you deposit before you withdraw. Free bets don’t count.</p></div>`;
  open(`${dh('Wallet')}<div class="tabs">${['deposit', 'withdraw', 'history'].map(t => `<button data-act="wtab" data-v="${t}" class="${W.tab === t ? 'on' : ''}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>${W.tab === 'history' ? txList(u) : `${lockd}
  <div class="pick">${C.coins.map(k => `<button data-act="wcoin" data-v="${k.id}" class="${k.id === c.id ? 'on' : ''}" aria-pressed="${k.id === c.id}">${coin(k.id)}${k.id}</button>`).join('')}</div>
  <p class="row"><span class="soft">Your ${c.name}</span><b class="push num">${bal.toFixed(c.dp)} ${c.id} <span class="soft">(${usd(bal * c.rate)})</span></b></p>
  <form data-form="${W.tab}" novalidate>${nets}
  ${dep ? '' : `<label class="f" for="w-addr">Send to<input id="w-addr" name="address" placeholder="Your ${c.id} address" autocomplete="off"></label>`}
  <label class="f" for="w-usd">Amount in dollars<input id="w-usd" name="usd" type="number" inputmode="decimal" value="${dep ? 100 : 20}" min="0"></label>
  ${dep ? `<div class="row">${[25, 100, 250, 500].map(n => `<button type="button" class="btn sm" data-act="amt" data-v="${n}">$${n}</button>`).join('')}</div>` : ''}
  <p class="small soft" id="w-eq"></p><p class="err" role="alert"></p><button class="btn go wide" ${w.ok ? '' : 'disabled'}>Withdraw</button></form><p class="soft small">Withdrawals are checked by hand first.</p>
  `}`); eq();
};
const eq = () => { const i = $('#w-usd'), c = S.coin(W.coin); if (i) $('#w-eq').textContent = `About ${(+i.value / c.rate).toFixed(c.dp)} ${c.id} at ${usd(c.rate)}.`; };
const txList = u => u.tx.length ? `<ul class="list">${u.tx.slice(0, 30).map(t => `<li>${coin(t.coin)}<span>${t.type}<small>${esc(t.note)}, ${when(t.t)}</small></span><span class="r num"><b class="${t.usd > 0 ? 'good' : ''}">${t.usd > 0 ? '+' : ''}${usd(t.usd)}</b><small>${t.status}</small></span></li>`).join('')}</ul>` : '<p class="soft">Nothing here yet. Your deposits, withdrawals and bonuses will show up in this list.</p>';
const betList = u => u.bets.length ? `<ul class="list">${u.bets.slice(0, 20).map(b => { const g = game(b.game) || (b.game === 'pack' ? { name: 'Card pack', a: '#ff3d8b', b: '#5a22e8', art: TOK.packs } : { name: 'Prize case', a: '#2f8bff', b: '#1733b8', art: TOK.usd }); return `<li><span class="th" style="--a:${g.a};--b:${g.b}">${g.art}</span><span>${g.name}<small>${when(b.t)}</small></span><span class="r num"><b class="${b.pay > b.stake ? 'good' : ''}">${b.pay ? '+' + usd(b.pay) : '$0.00'}</b><small>Bet ${usd(b.stake)}</small></span></li>`; }).join('')}</ul>` : '<p class="soft">No bets yet. Try Cross the Road, Crash, Plinko, Mines or Dice.</p>';

/* ---------- pieces ---------- */
const tile = g => `<a class="tile" href="#play-${g.id}" style="--a:${g.a};--b:${g.b}">${g.art}${g.play ? '' : '<em>Soon</em>'}<b>${g.name}</b></a>`;
const lane = (t, group) => `<section><div class="head"><h2>${t}</h2><a class="push" href="#${group}">See all</a><button class="ib" data-act="lane" data-v="-1" aria-label="Scroll left">${icon('left')}</button><button class="ib" data-act="lane" data-v="1" aria-label="Scroll right">${icon('right')}</button></div><div class="lane">${GAMES.filter(g => g.group === group).map(tile).join('')}</div></section>`;
const tierOf = id => S.packTiers().find(t => t.id === id);
const face = c => { const k = CREATURES.find(x => x.name === c.name), t = c.tier && tierOf(c.tier); return `<span class="face ${k.rarity}"><span class="w" style="--a:${k.a};--b:${k.b}">${k.art}</span><b>${k.name}</b><span class="m"><span>${k.rarity[0].toUpperCase() + k.rarity.slice(1)}</span><span>${c.usd != null ? price(+c.usd) : ''}</span></span>${t ? `<span class="ed" style="--a:${t.a};--b:${t.b}">${t.name}</span>` : ''}</span>`; };
const sold = r => `Sold for ${usd(+r.usd)}.`;
const page = (t, sub, right = '') => `<div class="row"><div><h1>${t}</h1><p class="soft" style="margin-top:8px;max-width:62ch">${sub}</p></div><div class="push">${right}</div></div>`;
const join = t => `<div class="none"><h2>${t}</h2><p class="soft">It takes a few seconds.</p><div class="row"><button class="btn go" data-act="auth" data-v="signup">Sign up</button></div></div>`;
const NAMES = ['Lu***9', 'ro***x', 'Ka***e', 'mi***0', 'Ze***a', 'Bl***k', 'Ti***7', 'Os***n', 'vi***o', 'Ha***t'];
const reel = (id, i) => `<div class="reel"><div data-reel="${i}"><span>${coin(id)}</span></div></div>`;
let q = '', cat = 'all';

const results = () => { const l = GAMES.filter(g => (cat === 'all' || cat === g.group || (cat === 'play' && g.play)) && g.name.toLowerCase().includes(q.trim().toLowerCase())); return l.length ? `<div class="grid">${l.map(tile).join('')}</div>` : `<div class="none"><h2>No games match that</h2><p class="soft">Check the spelling or clear the search.</p><button class="btn" data-act="clear">Clear search</button></div>`; };
const lanes = () => q.trim() || cat !== 'all' ? results() : `${lane('Originals', 'originals')}${lane('Slots', 'slots')}`;

/* ---------- pages ---------- */
const PAGES = {
  lobby: () => `
  <section class="hero" aria-label="Offers"><div class="slides" id="slides" tabindex="0">
    <article class="slide" style="--c:#5a22e8;--r:#6f3bff"><div class="txt"><h1>Double your first deposit</h1><p>We match it 100%, up to ${price(C.welcome.max)}, in any of twelve coins.</p><button class="btn au pulse" data-act="${S.user ? 'wallet' : 'auth'}" data-v="${S.user ? 'deposit' : 'signup'}">${S.user ? 'Deposit now' : 'Create account'}</button><p class="fine">The match unlocks after you bet it ${C.welcome.playthrough} times.</p></div>
      <div class="cab"><div class="cabin bulbs"><div class="cabt">Triple coin</div><div class="reels">${['BTC', 'ETH', 'SOL'].map(reel).join('')}</div><div class="cabm" id="cabm">Pull the lever, just for fun</div></div><button class="lever" data-act="lever" aria-label="Pull the lever"><i></i></button></div></article>
    <article class="slide" style="--c:#c21a5e;--r:#d62f74"><div class="txt"><h1>Pick a pack and rip it</h1><p>Packs from $1 to $1,000. Choose one of ten, tear the foil and flip your card.</p><a class="btn au" href="#packs">Rip a pack</a></div><div class="fan">${face(CREATURES[4])}${packArt(C.packs[3])}${face(CREATURES[9])}</div></article>
    <article class="slide" style="--c:#00705f;--r:#0b8472"><div class="txt"><h1>Help the chicken cross</h1><p>Twenty lanes, four difficulties, and a payout that climbs with every hop. Cash out before the car.</p><a class="btn au" href="#play-chicken">Play Cross the Road</a></div><div class="hroad"><span class="c1">${CARS[0]}</span><span class="c2">${CARS[1]}</span><span class="c3">${CARS[2]}</span><span class="hh">${art('games/hen', HEN)}</span></div></article>
  </div><div class="dots"><i class="on"></i><i></i><i></i></div><div class="hbtn"><button data-act="slide" data-v="-1" aria-label="Previous offer">${icon('left')}</button><button data-act="slide" data-v="1" aria-label="Next offer">${icon('right')}</button></div></section>
  <section><div class="tools"><label class="find" for="q">${icon('search')}<input id="q" type="search" placeholder="Search games" aria-label="Search games" value="${esc(q)}"></label><div class="chips">${[['all', 'All games'], ['play', 'Play now'], ['originals', 'Originals'], ['slots', 'Slots']].map(c => `<button class="chip ${cat === c[0] ? 'on' : ''}" data-act="cat" data-v="${c[0]}">${c[1]}</button>`).join('')}</div></div></section>
  <div id="lanes" style="display:grid;gap:30px">${lanes()}</div>
  <section class="wins"><div class="row"><h2>Recent wins</h2><span class="livedot">Live</span></div><div class="belt" id="wins"></div></section>
  <section><div class="head"><h2>Pay with twelve coins</h2></div><div class="coinwall">${C.coins.map(c => `<button data-act="coinpay" data-v="${c.id}">${coin(c.id)}${c.name}</button>`).join('')}</div></section>`,

  originals: () => page('Originals', 'Fast games made in house, with every result you can check yourself.') + `<div class="grid">${GAMES.filter(g => g.group === 'originals').map(tile).join('')}</div>`,
  slots: () => page('Slots', 'Ten slots with free spins, wilds and multipliers.') + `<div class="grid">${GAMES.filter(g => g.group === 'slots').map(tile).join('')}</div>`,
  play: id => { const g = game(id); if (!g) return PAGES.lobby(); const more = GAMES.filter(x => x.play && x.id !== id);
    return `<div class="row"><h1>${g.name}</h1><a class="btn sm push" href="#lobby">All games</a></div>${g.play ? Games.html(id) : `<div class="none" style="padding:26px"><div class="gamebig tile" style="--a:${g.a};--b:${g.b}">${g.art}</div><h2>${g.name} is coming soon</h2><p class="soft">Try one of these while you wait.</p></div>`}<section><div class="head"><h2>Play now</h2></div><div class="grid">${more.map(tile).join('')}</div></section>`; },

  pay: () => page('Deposit', 'Pick a coin, set the amount, then send the exact total before the timer runs out.') + (S.user ? '<div id="pay"></div>' : join('Sign up to make a deposit')),

  packs: () => { const u = S.user, wait = u?.unopened || []; return page('Rip packs', 'One card in every pack. Buy up to ten at a time.') + `
    ${wait.length ? `<a class="card waiting" href="#pack-${wait[0].tier}"><b>${wait.length} unopened pack${wait.length > 1 ? 's' : ''} waiting</b><span class="btn go sm push">Open now</span></a>` : u?.packs ? `<a class="card waiting" href="#pack-${C.packs[0].id}"><b>You have ${u.packs} free ${tierOf(C.packs[0].id).name} pack${u.packs > 1 ? 's' : ''}</b><span class="btn go sm push">Use it</span></a>` : ''}
    <div class="shelf">${S.packTiers().map(t => `<a class="pt" href="#pack-${t.id}" style="--a:${t.a};--b:${t.b}"><span class="pp">${packArt(t)}</span><span class="pr">${price(t.price)}</span><span class="pn">${price(t.min)} to ${price(t.max)}</span></a>`).join('')}</div>
    <section><div class="head"><h2>The twelve beasts</h2></div><div class="grid">${CREATURES.map(face).join('')}</div></section>`; },
  pack: id => { const t = tierOf(id); if (!t) return PAGES.packs();
    return `<div class="row"><h1>${t.name} pack</h1><a class="btn sm push" href="#packs">All packs</a></div><div class="ripz" id="rip" style="--a:${t.a};--b:${t.b}"></div>
    <section class="card oddsc" id="oddsc">${oddsBox(t, style)}</section>
    <section><div class="head"><h2>Other packs</h2></div><div class="lane packs">${S.packTiers().filter(x => x.id !== id).map(x => `<a class="pt" href="#pack-${x.id}" style="--a:${x.a};--b:${x.b}"><span class="pp">${packArt(x)}</span><span class="pr">${price(x.price)}</span></a>`).join('')}</div></section>`; },

  cases: () => page('Prize cases', 'Pick a case and open up to four at once. Every drop and its odds are listed inside.') + `<div class="cgrid">${casesBy().map(c => { const t = topDrop(c); return `<a class="cbox" href="#case-${c.id}" style="--a:${c.a};--b:${c.b}"><span class="cglow"></span><span class="cpic">${boxArt(c)}<i class="cdrop">${pic(t)}</i></span><b>${c.name}</b><small>Top drop: ${what(t)}</small><span class="cprice num">${price(c.cost)}</span></a>`; }).join('')}</div>`,
  case: id => { const c = casesBy().find(c => c.id === id); if (!c) return PAGES.cases(); return page(c.name, 'Fair odds, shown on every item.', '<a class="btn sm" href="#cases">All cases</a>') + `<section class="copen" id="copen" style="--a:${c.a};--b:${c.b}"><div class="ray"></div><div class="tapes" id="tapes">${tapes(c)}</div><div class="cbar"><div class="qty" role="group" aria-label="How many cases">${[1, 2, 3, 4].map(n => `<button data-act="cqty" data-v="${n}" class="${n === cq ? 'sel' : ''}" aria-pressed="${n === cq}">${n}x</button>`).join('')}</div><button class="btn au big1" data-act="opencase" data-v="${id}">Open for ${price(c.cost * cq)}</button><button class="btn" data-act="tryc" data-v="${id}">Try free, win nothing</button><label class="chk" for="cfast"><input type="checkbox" id="cfast" ${cfast ? 'checked' : ''}>Fast</label></div></section><h2 class="ch2">What’s inside</h2><div class="cin">${[...c.items].reverse().map(i => `<div class="cit" style="--q:${rc(i.w)}"><span>${pic(i)}</span><b>${what(i)}</b>${i.prize ? `<small>Worth ${price(ival(i))}</small>` : ''}<em class="num">${i.w}%</em></div>`).join('')}</div>`; },

  vault: () => { const u = S.user; return page('My vault', 'Everything you win lands here. Sell it for balance any time.') + (!u ? join('Sign up to start a vault') : !u.vault.length ? '<div class="none"><h2>Your vault is empty</h2><p class="soft">Rip a pack or open a case to fill it.</p><a class="btn go" href="#packs">Rip a pack</a></div>' : `<div class="grid pz">${u.vault.slice(0, 120).map(v => `<article class="prize"><div class="pic" style="--a:#3a2f86;--b:#1d1650">${v.kind === 'card' ? `<div style="width:min(130px,100%)">${face(v)}</div>` : prize(v.ref).art}</div><div class="in"><h3>${v.name}</h3><button class="btn sm vi" data-act="swap" data-v="${v.id}">Sell for ${usd(+v.usd || 0)}</button></div></article>`).join('')}</div>`); },

  bonuses: () => { const u = S.user, st = S.streak(), cb = S.cashback(), rdy = cb.next < Date.now(), b = u?.bonus; return page('Bonuses', 'Bet each day to unlock the chest and the wheel. Cashback pays weekly.', '') + (u ? `<section class="card"><div class="row"><b>Today’s bets</b><span class="push num">${usd(Math.min(C.dailyUnlock, S.today()))} of ${price(C.dailyUnlock)}</span></div><div class="bar"><i style="width:${Math.min(100, S.today() / C.dailyUnlock * 100)}%"></i></div><p class="soft small">${S.today() >= C.dailyUnlock ? 'Unlocked. Claim your chest and spin.' : 'Free bets don’t count.'}</p></section>` : '') + `
    <section class="card"><div class="row"><h2>Daily chest</h2><button class="btn sm go push" data-act="chest" ${u && !st.ready ? 'disabled' : ''}>${u && !st.ready ? 'Back tomorrow' : 'Open today’s chest'}</button></div><div class="days">${C.streak.map((r, i) => `<div class="${i < st.n ? 'got' : i === st.n && (st.ready || !u) ? 'now' : ''}">Day ${i + 1}${pic(r)}<span>${what(r)}</span></div>`).join('')}</div><p class="soft small">Miss a day and the row starts over.</p></section>
    <div class="two"><section class="card"><h2>Daily wheel</h2>${wheelArt()}<button class="btn au wide" data-act="spin" ${u && !S.wheelReady() ? 'disabled' : ''}>${u && !S.wheelReady() ? 'Spun today' : 'Spin the wheel'}</button><p class="soft small">One free spin a day${LIVE ? ', resets at midnight UTC' : ''}. Each of the 12 slices is equally likely.</p></section>
    <div style="display:grid;gap:16px;align-content:start"><section class="card"><h2>${b ? 'Your locked bonus' : 'Welcome match'}</h2>${b ? `<p>${usd(b.amount)} unlocks after ${usd(Math.max(0, b.need - b.done))} more in bets. Blackjack counts half, and VIP progress and cashback pause until then.</p><div class="bar"><i style="width:${Math.min(100, b.done / b.need * 100)}%"></i></div>` : u?.firstDeposit ? '<p class="soft">You’ve finished this one.</p>' : `<p class="soft">100% on your first deposit, up to ${usd(C.welcome.max)}. Bet the match ${C.welcome.playthrough} times to unlock it.</p><button class="btn go" data-act="wallet" data-v="deposit">Deposit now</button>`}</section>
    <section class="card"><h2>Weekly cashback</h2><p class="soft">${C.cashback * 100}% of what you lost since the last payout, up to ${+(C.cashCap * 100).toFixed(2)}% of what you bet.</p><div class="row"><b class="num" style="font:800 28px var(--disp)">${usd(cb.usd)}</b><button class="btn sm go push" data-act="cash" ${u && (!rdy || cb.usd < .01) ? 'disabled' : ''}>${u && !rdy ? 'Paid this week' : 'Claim cashback'}</button></div></section>
    <section class="card"><h2>Promo code</h2><form data-form="promo" class="row" novalidate><span class="f" style="flex:1 1 150px"><input id="promo" name="code" placeholder="Enter a code" aria-label="Promo code" autocomplete="off"></span><button class="btn go">Apply</button></form></section>
</div></div>`; },

  refer: () => { const u = S.user, code = u?.ref; return page('Refer a friend', `Get ${price(C.refBonus)} for every friend who joins with your code and deposits ${price(C.refMin)} or more.`) + (!u ? join('Sign up to get your code') : !code ? '<section class="card"><p class="soft">Referral codes work on the live site.</p></section>' : `
    <div class="two"><section class="card"><h2>Your code</h2><b class="num refc">${code}</b><div class="row"><button class="btn go" data-act="copyref" data-v="${location.origin + location.pathname}?ref=${code}">${icon('copy')}Copy invite link</button><button class="btn" data-act="copyref" data-v="${code}">Copy code</button></div><p class="soft small">Friends can open your link or type the code when they sign up.</p></section>
    <section class="card"><h2>Your friends</h2><div id="refs"><p class="soft">Loading.</p></div></section></div><section class="card"><h2>How it works</h2><p class="soft">The ${price(C.refBonus)} is paid once per friend, as a locked bonus. Bet it ${C.welcome.playthrough} times to unlock it. Blackjack bets count half.</p></section>`); },

  vip: () => { const u = S.user, l = S.level(), n = C.levels[l + 1]; return page('VIP levels', 'Every dollar you bet counts. Each new level pays a one-time reward.') + (u ? `<section class="card"><div class="row"><h2>You're ${C.levels[l].name}</h2><span class="push num soft">${usd(u.xp)} bet so far</span></div>${n ? `<div class="bar"><i style="width:${(u.xp - C.levels[l].at) / (n.at - C.levels[l].at) * 100}%;background:${n.color}"></i></div><p class="soft">${usd(n.at - u.xp)} more to reach ${n.name}.</p>` : '<p class="soft">That’s the top level.</p>'}</section>` : '') + `<div class="five">${C.levels.map((v, i) => `<div class="lv ${u && i === l ? 'cur' : ''}" style="--k:${v.color}">${icon('crown')}<h3>${v.name}</h3><p class="soft small num">${usd(v.at).replace('.00', '')} bet</p>${i ? `<p class="gold num"><b>${usd(v.reward).replace('.00', '')} reward</b></p>` : '<p class="soft">Start here</p>'}${u && i && i <= l ? u.claimed.includes(i) ? '<p class="good">Claimed</p>' : `<button class="btn sm go" data-act="level" data-v="${i}">Claim</button>` : ''}</div>`).join('')}</div>${u ? '' : join('Sign up to start at Bronze')}`; },

  race: () => { const d = new Date(), end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (7 - d.getDay()) % 7 + 1), left = end - d;
    return page('Weekly race', `Who has bet the most since Monday. Resets in ${Math.floor(left / 36e5)} hours.`) + '<div id="race"><p class="soft">Loading the board.</p></div>'; },

  account: () => { const u = S.user; if (!u) return page('Account', 'Sign up or log in to see your balance, bets and limits.') + join('You’re not logged in'); const held = C.coins.filter(c => u.bal[c.id] > 0);
    return page(esc(u.name), `${esc(u.email)}, ${C.levels[S.level()].name} level`, `<button class="btn sm" data-act="logout">${icon('out')}Log out</button>`) + `
    <div class="two"><section class="card"><p class="soft">Total balance</p><b class="num" style="font:800 clamp(28px,5vw,40px) var(--disp)">${usd(S.total())}</b><div class="row"><button class="btn go" data-act="wallet" data-v="deposit">Deposit</button><button class="btn" data-act="wallet" data-v="withdraw">Withdraw</button></div>${held.length ? `<ul class="list">${held.map(c => `<li>${coin(c.id)}<span>${c.name}</span><span class="r num"><b>${usd(u.bal[c.id] * c.rate)}</b><small>${u.bal[c.id].toFixed(c.dp)} ${c.id}</small></span></li>`).join('')}</ul>` : '<p class="soft">No coins yet. Deposit to start.</p>'}${u.admin ? '<a class="btn vi" href="admin.html">Open admin dashboard</a>' : ''}</section>
    <section class="card"><h2>Recent bets</h2>${betList(u)}</section></div>
    <div class="two"><section class="card"><h2>Wallet history</h2>${txList(u)}</section><div style="display:grid;gap:16px;align-content:start"><section class="card"><h2>Stay in control</h2><form data-form="limit" class="row" novalidate><label class="f" for="lim" style="flex:1 1 170px">Daily deposit limit in dollars<input id="lim" name="limit" type="number" min="0" placeholder="No limit" value="${u.limit || ''}"></label><button class="btn" style="align-self:end">Save limit</button></form><div class="row">${[[24, '1 day'], [168, '1 week']].map(b => `<button class="btn sm" data-act="break" data-v="${b[0]}">Take a ${b[1]} break</button>`).join('')}</div>${u.breakUntil > Date.now() ? `<p class="gold">You're on a break until ${when(u.breakUntil)}.</p>` : ''}</section>
    <section class="card"><h2>Settings</h2><label class="chk" for="calm"><input id="calm" type="checkbox" ${FX.calm ? 'checked' : ''}>Reduce motion</label><label class="chk" for="snd"><input id="snd" type="checkbox" ${FX.mute ? '' : 'checked'}>Sound</label></section>
    <button class="btn sm" data-act="wipe">Delete account</button></div></div>`; },

  fair: () => { const f = S.user?.fair; return page('Provably fair', 'You can prove that no result was changed after you bet.') + `<div class="three">${[['Before you bet', 'We lock in a secret seed and show you its fingerprint. Changing the seed would change the fingerprint.'], ['When you bet', 'The result comes from that seed, your own seed and the bet number, so neither side controls it alone.'], ['Afterwards', 'Swap seeds to reveal the old one. Then rerun any bet below and compare.']].map(x => `<section class="card"><h3>${x[0]}</h3><p class="soft">${x[1]}</p></section>`).join('')}</div>
    <div class="two">${f ? `<section class="card"><h2>Your seeds</h2><p class="soft small">Fingerprint of the hidden seed</p><code class="small" style="overflow-wrap:anywhere">${f.hash}</code><form data-form="client" class="row" novalidate><label class="f" for="cs" style="flex:1 1 160px">Your seed<input id="cs" name="client" value="${esc(f.client)}"></label><button class="btn" style="align-self:end">Save seed</button></form><p class="soft">Bets with this pair: ${f.nonce}</p><button class="btn vi" data-act="rotate">Reveal and swap seeds</button>${f.last ? `<p class="soft small">Last revealed seed (${f.last.bets} bets, your seed was ${esc(f.last.client)})</p><code class="small" style="overflow-wrap:anywhere">${f.last.server}</code>` : ''}</section>` : `<section class="card"><h2>Your seeds</h2><p class="soft">Log in to see and change yours.</p><button class="btn go" data-act="auth" data-v="login">Log in</button></section>`}
    <section class="card"><h2>Check a bet</h2><form data-form="verify" novalidate><label class="f" for="v1">Revealed seed<input id="v1" name="server" value="${f?.last?.server || ''}"></label><label class="f" for="v2">Your seed<input id="v2" name="client" value="${esc(f?.last?.client || '')}"></label><label class="f" for="v3">Bet number, starting at 0<input id="v3" name="nonce" type="number" min="0" value="0"></label><button class="btn go">Check result</button><p class="err" role="alert"></p></form><div id="vout"></div></section></div>`; },
};

/* ---------- packs: buy, choose from ten, tear, flip ---------- */
let qty = 1, M = {};
// Several packs: fan them out, burst them one after another, deal the cards face down, then flip each one.
const fanOut = t => {
  const n = R.ids.length, box = $('#rip'); box.className = 'ripz dark';
  box.innerHTML = `<div class="ray"></div><div class="stars"></div><div class="fan10" style="--n:${n}">${R.ids.map((_, i) => `<div class="fp" style="--i:${i - (n - 1) / 2};--z:${i}"><div class="fi"><div class="bt">${packArt(t)}</div><div class="t">${packArt(t)}</div></div></div>`).join('')}</div><div class="buy fbtn"><button class="btn au big1" data-act="ripall">Rip all ${n}</button>${R.free ? '<p>Free try, so you win nothing.</p>' : ''}</div>`; FX.win();
};
const ripAll = async () => {
  if (ripping) return; ripping = true; const box = $('#rip'), t = tierOf(R.tier), b = $('[data-act=ripall]'); b.disabled = true; let cards;
  try { cards = R.free ? R.ids.map((_, i) => S.deal(R.tier, R.style, Guess(30), i)) : await S.openPacks(R.ids); } catch (e) { ripping = false; b.disabled = false; return toast(e.message); }
  const ok = () => box.isConnected, sl = ms => wait(M.fast ? ms / 5 : ms); M = { fast: 0, cards, left: cards.map(c => c.id) }; $('.fbtn').innerHTML = '<button class="spd" data-act="faster">Tap to speed up</button>'; box.dataset.act = 'faster';
  for (const p of box.querySelectorAll('.fp')) { if (!ok()) break; p.classList.add('go'); await sl(130); FX.rip(); FX.spark({ x: p.getBoundingClientRect().left + p.offsetWidth / 2, y: p.getBoundingClientRect().top + 20 }, '#ffb52b', 34, 12); p.classList.add('boom'); await sl(150); }
  FX.fireworks(6, t.a); await sl(480); if (!ok()) { ripping = false; return; }
  const order = [...cards].sort((a, b) => a.usd - b.usd), best = order.at(-1);
  $('.fan10').outerHTML = `<div class="deal n${cards.length}">${cards.map((c, i) => `<div class="dc" data-k="${i}" style="--d:${i * 60}ms"><span class="db">${back()}</span><span class="df">${face(c)}</span><i class="slash"></i></div>`).join('')}</div>`; await sl(500 + cards.length * 60);
  for (const c of order) {
    if (!ok()) break; const el = box.querySelector(`[data-k="${cards.indexOf(c)}"]`), last = c === best && cards.length > 1, spin = last ? 11 : 4; if (last) { el.classList.add('focus'); await sl(260); }
    for (let i = 0; i < spin; i++) { el.className = el.className.replace(/ (common|uncommon|rare|epic|legendary)/g, '') + ' tint ' + RAR[(i + (last ? 0 : 1)) % 5]; FX.tick(i + (last ? 6 : 0)); await sl(last ? 90 + i * 14 : 70); }
    el.className = el.className.replace(/ (common|uncommon|rare|epic|legendary|tint)/g, '') + ' ' + c.rarity + ' open'; const x = c.usd / t.price, col = getComputedStyle(el).getPropertyValue('--rc').trim(); FX.gem(RAR.indexOf(c.rarity) * 3 + 1); FX.spark(el, col, x >= 1 ? 40 : 14, x >= 1 ? 10 : 5);
    if (x >= 2) { FX.fireworks(x >= 4 ? 8 : 3, col); FX.win(x >= 4); if (x >= 4) FX.shake(box); } await sl(last ? 900 : 260);
  }
  delete box.dataset.act; ripping = false; if (!ok()) return; const sum = cards.reduce((s, c) => s + c.usd, 0), paid = t.price * cards.length;
  box.className = 'ripz dark'; box.innerHTML = `<div class="ray"></div><div class="haul"><p>${cards.length} cards from ${price(paid)} of packs</p><b class="tot num" id="tot">$0.00</b><div class="hgrid">${[...order].reverse().map(c => `<button class="hc ${c.rarity}" ${R.free ? 'disabled' : `data-act="sellone" data-v="${c.id}"`} aria-label="${R.free ? '' : 'Sell '}${c.name}, ${usd(c.usd)}">${face(c)}<span class="vp num">${usd(c.usd)}</span></button>`).join('')}</div><p class="soft">${R.free ? 'This was a free try, so nothing was won.' : 'Tap a card to sell just that one.'}</p><div class="row hb">${R.free ? '<button class="btn au big1" data-act="nextpack">Done</button>' : `<button class="btn go big1" data-act="sellall">Sell all <span id="sa">${usd(sum)}</span></button><button class="btn big1" data-act="nextpack">Keep all</button>`}<button class="btn vi big1" data-act="againpack">${R.free ? 'Try again' : `Rip ${cards.length} more`}</button></div></div>`;
  const t0 = performance.now(), up = n => { const p = FX.calm ? 1 : Math.min(1, (n - t0) / 1200), e = $('#tot'); if (!e) return; e.textContent = usd(sum * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(up); }; requestAnimationFrame(up); if (sum >= paid) { FX.win(1); FX.burst(130, $('#tot')); FX.fireworks(10, '#ffd34d'); }
};
const sums = () => { const s = M.cards.filter(c => M.left.includes(c.id)).reduce((a, c) => a + c.usd, 0), e = $('#sa'); if (e) e.textContent = usd(s); if (!M.left.length) ACT.nextpack(); };

/* ---------- payment page ---------- */
let P = { coin: 'BTC', net: 0, usd: 50, now: null, list: [], px: null };
const SETA = x => !/^EXAMPLE/.test(x.address);
const ptotal = () => { const c = S.coin(P.coin), i = $('#p-usd'); if (i) $('#p-eq').innerHTML = `<b class="num">${(Math.ceil((+i.value || 0) / c.rate * 1e8) / 1e8).toFixed(8)} ${c.id}</b><span class="soft num">1 ${c.id} = ${c.rate < 1 ? '$' + c.rate.toPrecision(4) : usd(c.rate)}</span>`; };
const paint = () => {
  const box = $('#pay'); if (!box) return; const c = S.coin(P.now ? P.now.coin : P.coin), x = P.now, st = x && (x.status === 'waiting' && x.end <= Date.now() ? 'expired' : x.status);
  const chg = id => { const d = P.px?.coins[id]?.change || 0; return P.px?.live ? `<small class="${d < 0 ? 'bad' : 'good'}">${d < 0 ? '▼' : '▲'} ${Math.abs(d).toFixed(1)}%</small>` : ''; }, rate = r => r < 1 ? '$' + r.toPrecision(3) : usd(r);
  const list = P.list.filter(p => p.id !== x?.id).length ? `<section class="card"><h2>Your payments</h2><ul class="list">${P.list.filter(p => p.id !== x?.id).map(p => `<li>${coin(p.coin)}<span>${usd(+p.usd)}<small>${when(p.t)}</small></span><span class="r">${p.status === 'waiting' ? `<button class="btn sm" data-act="popen" data-v="${p.id}">Open</button>` : `<b class="${p.status === 'confirmed' ? 'good' : 'soft'}">${cap(p.status)}</b>`}</span></li>`).join('')}</ul></section>` : '';
  if (!x) box.innerHTML = `<div class="payw"><section class="card"><div class="row"><h2>1. Choose a coin</h2>${P.px?.live ? '<span class="livedot push">Live prices</span>' : ''}</div><div class="pgrid">${C.coins.map(k => `<button data-act="pcoin" data-v="${k.id}" class="${k.id === P.coin ? 'on' : ''}" aria-pressed="${k.id === P.coin}">${coin(k.id)}<span><b>${k.name}</b><span class="num soft">${rate(k.rate)}</span></span>${chg(k.id)}</button>`).join('')}</div></section>
    <section class="card"><h2>2. Set the amount</h2>${c.nets.length > 1 ? `<div class="f">Network<div class="seg">${c.nets.map((n, i) => `<button data-act="pnet" data-v="${i}" class="${i === P.net ? 'on' : ''}">${n}</button>`).join('')}</div></div>` : `<p class="soft">Network: <b>${c.nets[0]}</b></p>`}<form data-form="pay" novalidate style="display:grid;gap:14px"><label class="f" for="p-usd">Amount in dollars<input id="p-usd" name="usd" type="number" inputmode="decimal" min="10" value="${P.usd}"></label><div class="chipsx">${[25, 50, 100, 250, 500, 1000].map(n => `<button type="button" class="btn sm" data-act="pamt" data-v="${n}">$${n.toLocaleString('en-US')}</button>`).join('')}</div><div class="ptot" id="p-eq"></div>${S.user && !S.user.firstDeposit ? `<p class="gold small">First deposit: we match it 100%, up to ${price(C.welcome.max)}. Bet the match ${C.welcome.playthrough} times to unlock it.</p>` : ''}<p class="err" role="alert"></p><button class="btn go wide big1">Continue to payment</button></form></section></div>${list}`;
  else box.innerHTML = `<section class="card payc p-${st}"><div class="ptop">${st === 'waiting' ? `<div class="ring" id="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="53"/><circle id="arc" cx="60" cy="60" r="53" pathLength="100"/></svg><b class="num" id="left">15:00</b></div>` : `<div class="pdone">${icon(st === 'confirmed' ? 'shield' : 'x')}</div>`}<div><h2>${{ waiting: 'Waiting for your payment', confirmed: 'Payment received', expired: 'This payment is void', cancelled: 'Payment cancelled' }[st]}</h2><p class="soft">${{ waiting: 'The price is locked for 15 minutes, then this payment is void.', confirmed: `${usd(+x.usd)} was added to your balance.`, expired: 'The 15 minutes ran out. Start a new one to get a fresh price.', cancelled: 'Nothing was charged.' }[st]}</p></div></div>
    ${st === 'waiting' ? `<div class="pamt"><span class="soft">Send exactly</span><div class="row">${coin(x.coin)}<b class="num">${(+x.amount).toFixed(8)} ${x.coin}</b><button class="btn sm push" data-act="pcopy" data-v="${(+x.amount).toFixed(8)}">${icon('copy')}Copy</button></div><span class="soft num">${usd(+x.usd)} at ${rate(+x.rate)}, on ${esc(x.net)}</span></div>
    <div class="paddr"><div class="exq">${coin(x.coin)}</div><div><span class="soft">To this address</span><code>${SETA(x) ? esc(x.address) : 'Not open yet'}</code></div></div>
    <p class="warn">${icon('shield')}<span><b>Deposits aren’t open yet.</b> Don’t send crypto. It won’t be added to your balance.</span></p>
    <ol class="psteps"><li class="on">Waiting for payment</li><li>Confirming on ${esc(x.net)}</li><li>Added to your balance</li></ol><button class="btn wide" data-act="pcancel">Cancel payment</button>` : `<button class="btn go wide big1" data-act="${st === 'confirmed' ? 'go' : 'pnew'}" data-v="lobby">${st === 'confirmed' ? 'Start playing' : 'New payment'}</button>`}</section>${list}`;
  ptotal();
};
const loadRefs = async () => { try { const r = await S.refs(), e = $('#refs'); if (e) e.innerHTML = `<p><b class="num">${r.joined}</b> joined, <b class="num">${r.paid}</b> deposited, <b class="num gold">${price(r.paid * C.refBonus)}</b> earned</p>` + (r.list.length ? `<ul class="list">${r.list.map(f => `<li>${icon('user')}<span>${esc(f.name)}</span><span class="r ${f.paid ? 'good' : 'soft'}">${f.paid ? 'Bonus paid' : 'No deposit yet'}</span></li>`).join('')}</ul>` : '<p class="soft">Share your link to get your first one.</p>'); } catch (e) { toast(e.message); } };
const cap = s => s[0].toUpperCase() + s.slice(1);
const payOn = async () => {
  paint(); const load = async () => { try { [P.px, P.list] = await Promise.all([S.prices(), S.payments()]); } catch { return; } if (!$('#pay')) return; if (P.now) { const n = P.list.find(p => p.id === P.now.id); if (n && n.status !== P.now.status) { P.now = { ...n, end: Date.now() + n.left * 1000 }; paint(); if (n.status === 'confirmed') { try { await S.refresh?.(); } catch { } shell(); FX.win(1); FX.burst(130); FX.fireworks(10); } } } else if (document.activeElement?.id !== 'p-usd') paint(); else ptotal(); };
  await load(); timers.push(setInterval(load, 12000)); timers.push(setInterval(() => { const l = $('#left'); if (!l || !P.now) return; const s = Math.max(0, Math.ceil((P.now.end - Date.now()) / 1000)); l.textContent = `${String(s / 60 | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; $('#arc').style.strokeDashoffset = 100 - s / 9; $('#ring').classList.toggle('low', s < 300); if (!s) paint(); }, 250));
};
let R = {}, ripping = false; // R holds the pack being opened: tier, id, slot, free, card
const back = () => `<span class="bk">${art('card-back', icon('crown'))}</span>`;
const stage = () => {
  const box = $('#rip'), id = route()[1], t = tierOf(id); if (!box || !t) return; const u = S.user, own = (u?.unopened || []).filter(p => p.tier === id), free = false;
  if (own.length && !R.free && !R.id && !R.ids) R = own.length > 1 ? { tier: id, ids: own.slice(0, 10).map(p => p.id), style: own[0].style } : { tier: id, id: own[0].id, style: own[0].style }; ripping = false;
  if (R.tier === id) return R.ids ? fanOut(t) : choose(t);
  const cost = t.price * qty, short = u && S.usd() < cost;
  box.innerHTML = `<div class="ray"></div><div class="buy"><div class="show">${packArt(t)}</div>
    <div class="qty" role="group" aria-label="How many packs"><button data-act="qty" data-v="-1" aria-label="Fewer packs" ${qty < 2 ? 'disabled' : ''}>−</button><b>${qty}x</b><button data-act="qty" data-v="1" aria-label="More packs" ${qty > 9 ? 'disabled' : ''}>+</button><button class="mx" data-act="qty" data-v="10" ${qty > 9 ? 'disabled' : ''}>10x</button></div>
    <button class="btn au big1" data-act="${short ? 'wallet' : 'buypack'}" data-v="${short ? 'deposit' : id}">${short ? `Add ${usd(cost - S.usd())} to buy ${qty > 1 ? 'these' : 'this'}` : `Buy ${qty > 1 ? qty + ' ' : ''}for ${price(cost)}`}</button>
    <div class="row" style="justify-content:center"><button class="btn sbtn" data-act="styles" data-v="${id}">Pack style<b>${styleOf().name}</b>${icon('down')}</button><button class="btn" data-act="trypack" data-v="${id}">Try free, win nothing</button></div></div>`;
};
const styleOf = () => S.packStyles().find(x => x.id === style) || S.packStyles()[0], RAR = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
let style = 'normal', draft = 'normal';
const oddsBox = (t, sid, sheet) => {
  const s = S.packStyles().find(x => x.id === sid) || S.packStyles()[0], p = Fair.pack(t, s), top = Math.max(...p.bands.map(b => b.pct)), f = n => price(Math.round(n * 100) / 100);
  return `<div class="ohead"><span class="opack">${packArt(t)}</span><div><h2>${s.name}</h2><p class="soft">${s.about}</p></div>${sheet ? `<button class="ib push" data-act="close" aria-label="Close">${icon('x')}</button>` : ''}</div>
  <p class="oline"><span>Choose your pack style</span></p><div class="ochips">${S.packStyles().map(x => `<button class="${x.id === s.id ? 'on' : ''}" aria-pressed="${x.id === s.id}" data-act="${sheet ? 'draft' : 'style'}" data-v="${x.id}">${x.name}</button>`).join('')}</div>
  <p class="soft"><b>Pull rates for the ${price(t.price)} ${t.name} pack</b></p><div class="obars">${p.bands.map((b, i) => `<div class="${RAR[i]}"><span class="num">${b.w ? `${f(b.lo)} - ${f(b.hi)}` : '-'}</span><i><u style="width:${b.pct / top * 100}%"></u></i><span class="num">${+b.pct.toFixed(1)}%</span></div>`).join('')}</div>
  <p class="omm">Min value<b>${f(p.min)}</b><s></s><b>${f(p.max)}</b>Max pull</p>
  <p class="soft small">Cards sell back for 100% of the value shown. Inside each range, lower values come up more often. On average this style pays back ${p.back.toFixed(1)}% of the pack price.</p>${sheet ? '<button class="btn au wide big1" data-act="applystyle">Apply</button>' : ''}`;
};
const choose = t => {
  $('#rip').innerHTML = `<div class="ray"></div><div class="pickz"><h2>Choose your pack</h2><p>Scroll side to side. The one you pick decides your card.${R.free ? ' This is a free try, so you win nothing.' : ''}</p>
    <div class="deck" id="car" tabindex="0" aria-label="Ten packs">${Array.from({ length: 10 }, (_, i) => `<button class="cp" data-act="pickpack" data-v="${i}" aria-label="Pack ${i + 1}">${packArt(t)}</button>`).join('')}</div>
    <div class="row" style="justify-content:center;flex-wrap:nowrap"><button class="ib" data-act="car" data-v="-1" aria-label="Previous pack">${icon('left')}</button><button class="btn au big1" data-act="openpick">Open pack <span id="cpn">1</span></button><button class="ib" data-act="car" data-v="1" aria-label="Next pack">${icon('right')}</button></div></div>`;
  const c = $('#car'), cps = [...c.children]; let q = 0, last = -1;
  const lay = () => { q = 0; if (!c.isConnected) return; const mid = c.scrollLeft + c.clientWidth / 2; let best = 0, bd = 1e9; cps.forEach((p, i) => { const d = (p.offsetLeft + p.offsetWidth / 2 - mid) / p.offsetWidth, a = Math.min(1, Math.abs(d)); if (Math.abs(d) < bd) { bd = Math.abs(d); best = i; } p.firstElementChild.style.transform = `perspective(900px) rotateY(${Math.max(-1, Math.min(1, d)) * -38}deg) scale(${1.08 - a * .26})`; p.style.zIndex = 10 - Math.round(Math.abs(d)); p.style.opacity = 1 - a * .35; }); if (best !== last) { if (last >= 0) FX.tick(); last = best; R.slot = best; $('#cpn').textContent = best + 1; cps.forEach((p, i) => p.classList.toggle('on', i === best)); } };
  c.addEventListener('scroll', () => { q ||= requestAnimationFrame(lay); }, { passive: true });
  c.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); carTo(R.slot + (e.key === 'ArrowRight' ? 1 : -1)); } });
  lay(); setTimeout(() => c.isConnected && carTo(4), 250);
};
const carTo = i => { const c = $('#car'), p = c?.children[Math.max(0, Math.min(9, i))]; if (p) c.scrollTo({ left: p.offsetLeft + p.offsetWidth / 2 - c.clientWidth / 2, behavior: FX.calm ? 'auto' : 'smooth' }); };
const tear = () => { const t = tierOf(R.tier); $('#rip').innerHTML = `<div class="ray"></div><div class="buy"><div class="pk in" id="pk"><div class="bt">${packArt(t)}</div><div class="t">${packArt(t)}</div><div class="cut"></div><div class="slit"></div></div><p>Swipe across the dashed line to rip it</p><button class="btn au big1" data-act="rip">Rip it open</button></div>`; FX.tap(); };
const rip = async () => {
  if (ripping || !$('#pk')) return; ripping = true; const box = $('#rip'), btn = $('[data-act=rip]', box); btn.disabled = true;
  try { R.card = R.free ? S.deal(R.tier, R.style, Guess(30), R.slot) : await S.openPack(R.id, R.slot); }
  catch (e) { ripping = false; btn.disabled = false; $('#pk')?.style.setProperty('--p', 0); return toast(e.message); }
  if (!box.isConnected) { ripping = false; return; }
  FX.rip(); FX.spark($('#pk'), '#fff3b0', 60, 13); $('#pk').classList.add('off'); await wait(620); ripping = false; if (!box.isConnected) return;
  box.innerHTML = `<div class="ray"></div><div class="buy reveal"><div class="flip one" role="img" aria-label="Your card is spinning"><span class="halo"></span><span class="turn"><span class="side sa">${back()}</span><span class="side sb"></span></span></div><div id="after"><p>Any of these could be yours</p></div></div>`;
  FX.fireworks(5, R.card.tier && tierOf(R.card.tier).a); spinCard($('.flip', box));
};
// The card spins for 3 seconds, showing every tier this pack style can really hold, then stops on the one you got.
const spinCard = async el => {
  const c = R.card, t = tierOf(R.tier), odds = Fair.pack(t, S.packStyles().find(s => s.id === R.style) || styleOf()).bands, can = RAR.filter((x, i) => odds[i].w > 0), pool = can.flatMap(x => CREATURES.filter(k => k.rarity === x).slice(0, 2)), seq = []; for (let i = 0; i < 13; i++) { const x = can[i % can.length], l = pool.filter(k => k.rarity === x); seq.push(l[(i / can.length | 0) % l.length]); }
  const turn = $('.turn', el), sides = [$('.sa', el), $('.sb', el)], N = 13, box = $('#rip'), dress = x => { el.className = `flip one spin ${x}`; box.className = 'ripz ' + x; }, blank = k => `<span class="face ${k.rarity}"><span class="w" style="--a:${k.a};--b:${k.b}">${k.art}</span><b>?</b><span class="m"><span>${k.rarity[0].toUpperCase() + k.rarity.slice(1)}</span><span>$?</span></span></span>`;
  if (!FX.calm) await new Promise(ok => { const t0 = performance.now(), D = 3000; let last = 0; const go = now => { if (!el.isConnected) return ok(); const p = Math.min(1, (now - t0) / D), a = N * 180 * (1 - (1 - p) ** 2.3), h = Math.floor((a + 90) / 180); if (h !== last) { last = h; const k = seq[h % seq.length], fin = h >= N; sides[h % 2].innerHTML = fin ? face(c) : blank(k); dress(fin ? c.rarity : k.rarity); FX.tick(h); } turn.style.transform = `rotateY(${a}deg) scale(${1 + Math.sin(p * 3.14) * .12})`; if (p < 1) requestAnimationFrame(go); else ok(); }; requestAnimationFrame(go); });
  else { sides[1].innerHTML = face(c); turn.style.transform = 'rotateY(180deg)'; }
  if (!el.isConnected) return; dress(c.rarity); el.classList.remove('spin'); el.classList.add('done'); el.setAttribute('aria-label', `${c.name}, ${c.rarity}, ${usd(c.usd)}`);
  const x = c.usd / t.price, col = getComputedStyle(el).getPropertyValue('--rc').trim(); FX.spark(el, col, 70, 12);
  if (x >= 1) { FX.win(x >= 3); FX.burst(Math.min(170, 40 + x * 16), el); FX.fireworks(x >= 4 ? 14 : x >= 2 ? 7 : 3, col); if (x >= 3) FX.shake(box, x >= 5); } else FX.gem(2);
  const v = `<h2>${c.name}</h2><p class="val"><b class="num">$0.00</b></p><p>${x >= 1 ? `${x.toFixed(2)}× your ${price(t.price)} pack` : `From a ${price(t.price)} pack`}</p>${R.free ? '<p>This was a free try, so it isn’t yours to keep.</p>' : ''}<div class="row" style="justify-content:center">${R.free ? '<button class="btn au" data-act="nextpack">Done</button>' : `<button class="btn go" data-act="sellcard">Sell for ${usd(c.usd)}</button><button class="btn" data-act="nextpack">Keep it</button>`}<button class="btn vi" data-act="againpack">${R.free ? 'Try again free' : 'Open another'}</button></div>`;
  $('#after').innerHTML = v; const b = $('.val b'), t1 = performance.now(), up = n => { const p = FX.calm ? 1 : Math.min(1, (n - t1) / 800); b.textContent = usd(c.usd * (1 - (1 - p) ** 3)); if (p < 1 && b.isConnected) requestAnimationFrame(up); }; requestAnimationFrame(up);
};
const Guess = n => [...crypto.getRandomValues(new Uint32Array(n))].map(x => x / 2 ** 32);
let drag = null;
document.addEventListener('pointerdown', e => { const p = e.target.closest('#pk'); if (p && !ripping) { const r = p.getBoundingClientRect(); drag = { p, x: e.clientX, w: r.width, v: 0 }; e.preventDefault(); } });
document.addEventListener('pointermove', e => { if (drag) { const v = Math.min(1, Math.abs(e.clientX - drag.x) / (drag.w * .8)); drag.v = v; drag.p.style.setProperty('--p', v); $('.t', drag.p).style.transform = `rotate(${v * 7}deg) translateY(${-v * 12}px)`; } else { const t = e.pointerType === 'mouse' && e.target.closest?.('.tile'); if (t && !FX.calm) { const r = t.getBoundingClientRect(); t.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 18 + 'deg'); t.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 14 + 'deg'); } } });
document.addEventListener('pointerout', e => { const t = e.target.closest?.('.tile'); if (t && !t.contains(e.relatedTarget)) { t.style.setProperty('--rx', '0deg'); t.style.setProperty('--ry', '0deg'); } });
const drop = () => { if (!drag) return; const d = drag; drag = null; $('.t', d.p).style.transform = ''; if (d.v > .6) rip(); else d.p.style.setProperty('--p', 0); };
document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
const buyPack = async (v, b) => { if (!need()) return; b.disabled = true; try { const ids = await S.buyPacks(v, style, qty); R = ids.length > 1 ? { tier: v, ids, style } : { tier: v, id: ids[0], style }; FX.win(); if (route()[1] === v) { if (R.ids) fanOut(tierOf(v)); else choose(tierOf(v)); } } catch (e) { b.disabled = false; toast(e.message); } };

/* ---------- cases and wheel ---------- */
const rc = w => w >= 25 ? '#8f88c9' : w >= 9 ? '#12d98a' : w >= 3 ? '#35a8ff' : w >= 1 ? '#c36bff' : '#ffc83d';
const caseItem = i => `<li class="${i.usd ? 'cash' : ''}" style="--q:${rc(i.w)}">${pic(i)}${what(i)}</li>`, mix = c => Array.from({ length: 8 }, (_, i) => c.items[i % c.items.length]);
let spinning = false;
let cq = 1, cfast = false;
const CSTY = { pocket: ['#5fd0ff', '#123a8f'], neon: ['#ff4fd0', '#3a0f8f'], starter: ['#ffc83d', '#a83a08'], jackpot: ['#3fe08a', '#04513f'], tech: ['#7b8cff', '#1a1a7a'], style: ['#ff7a5c', '#7a0f3a'], gamer: ['#b16bff', '#2a0a6b'], dream: ['#ffe07a', '#7a1a1a'] };
const casesBy = () => S.CASES.map(c => ({ ...c, a: CSTY[c.id]?.[0] || c.a, b: CSTY[c.id]?.[1] || c.b })).sort((x, y) => x.cost - y.cost), ival = i => i.usd || PRIZES.find(p => p.id === i.prize).price, topDrop = c => c.items.reduce((a, i) => ival(i) > ival(a) ? i : a);
const boxArt = c => `<svg viewBox="0 0 160 130" aria-hidden="true"><path d="M14 46h132v66q0 10-10 10H24q-10 0-10-10z" fill="${c.b}"/><path d="M14 46h132v18H14z" fill="#0004"/><path d="M8 26q0-14 14-14h116q14 0 14 14v24H8z" fill="${c.a}"/><path d="M8 26q0-14 14-14h116q14 0 14 14v5H8z" fill="#fff5"/><path d="M34 12h14v110H34zM112 12h14v110h-14z" fill="#0003"/><rect x="64" y="38" width="32" height="34" rx="7" fill="#ffd34d"/><circle cx="80" cy="52" r="5" fill="#5b3413"/><path d="M78 54h4v10h-4z" fill="#5b3413"/></svg>`;
const tapes = c => Array.from({ length: cq }, (_, r) => `<div class="tape"><ul>${Array.from({ length: 12 }, (_, i) => c.items[(i * 5 + r) % c.items.length]).map(caseItem).join('')}</ul></div>`).join('');
const openCase = async (id, free) => {
  if (spinning || !(free || need())) return; const c = casesBy().find(c => c.id === id), n = cq, box = $('#copen'), all = $('.cbar'); let r;
  if (!free && S.usd() < c.cost * n) return wallet('deposit'); spinning = true; all.inert = true;
  try { r = free ? { k: Array.from({ length: n }, () => c.items.indexOf(Fair.pick(Math.random(), c.items))) } : await S.openCases(id, n); } catch (e) { spinning = false; all.inert = false; return toast(e.message); }
  $('.cres')?.remove(); box.classList.remove('hot'); $('#tapes').innerHTML = tapes(c); FX.rip(); const T = cfast ? 1500 : 5400, W = innerWidth < 700 ? 112 : 158, rows = [...box.querySelectorAll('.tape')], N = 44; let k0 = 0;
  await Promise.all(rows.map(async (row, i) => {
    const u = row.firstChild, dur = T + i * (cfast ? 150 : 650); u.innerHTML = Array.from({ length: 50 }, (_, j) => j === N ? c.items[r.k[i]] : Fair.pick(Math.random(), c.items)).map(caseItem).join(''); const x = N * W + W / 2 - row.clientWidth / 2, off = (Math.random() - .5) * W * .7;
    const a = u.animate([{ transform: 'none' }, { transform: `translateX(${-x - off}px)`, offset: .94, easing: 'ease-in-out' }, { transform: `translateX(${-x}px)` }], { duration: FX.calm ? 1 : dur, easing: 'cubic-bezier(.08,.72,.12,1)', fill: 'forwards' }); let last = 0; const t0 = performance.now(), tk = t => { if (!u.isConnected || a.playState === 'finished') return; const s = Math.floor((-new DOMMatrix(getComputedStyle(u).transform).e + row.clientWidth / 2) / W); if (s !== last) { last = s; if (i === 0) FX.tick(Math.min(12, s / 4)); row.classList.toggle('slow', (t - t0) / dur > .62); } requestAnimationFrame(tk); }; requestAnimationFrame(tk);
    await a.finished.catch(() => { }); if (!u.isConnected) return; const it = c.items[r.k[i]], el = u.children[N], x2 = ival(it) / c.cost, q = rc(it.w); row.classList.remove('slow'); el.classList.add('hit'); [...u.children].forEach(e => e !== el && e.classList.add('off')); FX.gem(4 + ++k0 * 2); FX.spark(el, q, x2 >= 1 ? 60 : 18, x2 >= 1 ? 12 : 6); if (x2 >= 1.5) { FX.win(x2 >= 4); FX.burst(x2 >= 4 ? 120 : 50, el); } if (x2 >= 4) { FX.fireworks(10, q); FX.shake(box, true); box.classList.add('hot'); }
  }));
  spinning = false; if (!free) S.landed({ coin: r.coin, pay: r.usd }); if (!box.isConnected) return; all.inert = false; const got = r.k.map(k => c.items[k]), sum = got.reduce((s, i) => s + (i.prize ? ival(i) * .8 : i.usd), 0), prize = got.some(i => i.prize);
  $('#tapes').insertAdjacentHTML('afterend', `<div class="cres ${sum > c.cost * n ? 'up' : ''}"><b class="num">${free ? 'Free try' : usd(sum)}</b><span>${got.map(what).join(', ')}${free ? '. Nothing won or spent.' : prize ? '. Prizes are in your vault.' : ' added to your balance.'}</span></div>`);
};
const wheelArt = () => { const n = C.wheel.length, a = 360 / n, col = ['#ff3d6e', '#5a22e8', '#12a878', '#ff8a2b', '#2f8bff', '#b02bd0'], R = d => d * Math.PI / 180, p = (r, d) => `${100 + r * Math.sin(R(d))} ${100 - r * Math.cos(R(d))}`;
  return `<div class="wheelbox bulbs"><svg class="ptr" viewBox="0 0 38 40"><path d="M2 2h34L19 38z" fill="#fff"/><path d="M19 2h17L19 38z" fill="#c9c4ec"/></svg><svg class="wh" id="wh" viewBox="0 0 200 200" role="img" aria-label="Prize wheel">${C.wheel.map((r, i) => `<path d="M100 100L${p(100, i * a - a / 2)}A100 100 0 0 1 ${p(100, i * a + a / 2)}z" fill="${col[i % 6]}"/><g transform="rotate(${i * a} 100 100)"><text x="100" y="22" text-anchor="middle" font-size="12.500" font-weight="700" fill="#fff">${r.usd ? '$' + r.usd : 'Pack'}</text><g transform="translate(88 29) scale(.6)">${pic(r).replace(/<\/?svg[^>]*>/g, '')}</g></g>`).join('')}<circle cx="100" cy="100" r="22" fill="#ffc83d"/><circle cx="100" cy="100" r="14" fill="#8f1040"/></svg></div>`; };

/* ---------- lobby motion ---------- */
let timers = [], cabBusy = false;
const lever = async (user) => {
  if (cabBusy || !$('.reels')) return; cabBusy = true; const root = $('.cab'), ids = C.coins.map(c => c.id), win = !user || Math.random() < .35, w = ids[user ? Math.floor(Math.random() * 12) : 0], out = [0, 1, 2].map(() => win ? w : ids[Math.floor(Math.random() * 12)]);
  if (user) { $('.lever').classList.add('pull'); setTimeout(() => $('.lever')?.classList.remove('pull'), 320); FX.tap(); }
  $('#cabm').textContent = 'Spinning';
  document.querySelectorAll('[data-reel]').forEach((r, i) => { const n = 14 + i * 5, first = r.lastElementChild.innerHTML; r.style.transition = 'none'; r.style.transform = 'none'; r.innerHTML = `<span>${first}</span>` + Array.from({ length: n - 1 }, (_, k) => `<span>${coin(ids[(k * 5 + i * 3) % 12])}</span>`).join('') + `<span>${coin(out[i])}</span>`; const h = r.parentElement.clientHeight; r.offsetWidth; r.style.transition = `transform ${1.3 + i * .5}s cubic-bezier(.2,.7,.2,1.06)`; r.style.transform = `translateY(${-n * h}px)`; if (user) setTimeout(FX.tick, 1300 + i * 500); });
  await wait(2450); cabBusy = false; if (!root.isConnected) return; const all = out.every(o => o === out[0]);
  document.querySelectorAll('[data-reel]').forEach(r => { const l = r.lastElementChild; r.style.transition = 'none'; r.style.transform = 'none'; r.replaceChildren(l); });
  $('#cabm').textContent = all ? `Triple ${S.coin(out[0]).name}!` : 'No match'; if (all && user) { FX.win(1); FX.burst(120, $('.cabin')); }
};
const slideTo = i => { const s = $('#slides'); s?.scrollTo({ left: ((i + 3) % 3) * s.clientWidth, behavior: FX.calm ? 'auto' : 'smooth' }); };
const cur = () => { const s = $('#slides'); return Math.round(s.scrollLeft / s.clientWidth); };
const loadWins = async () => {
  let l = []; try { l = await S.wins(); } catch { } const b = $('#wins'); if (!b) return;
  if (!l.length) { b.innerHTML = '<p class="card" style="margin:0 clamp(16px,3vw,32px)">No wins yet this week. The next one could be yours.</p>'; return; }
  const row = l.map(w => { const g = game(w.game), t = w.game === 'pack' && tierOf(w.tier); return `<li><span class="th" style="--a:${g?.a || t?.a || '#2f8bff'};--b:${g?.b || t?.b || '#1733b8'}">${g?.art || (t ? CREATURES[t.beast].art : TOK.usd)}</span><span>${esc(w.name)}<b class="num">${usd(+w.pay)}</b><small>${(+w.mult).toFixed(2)}× ${g?.name || (t ? t.name + ' pack' : 'Prize case')}</small></span>${COIN_SVG[w.coin] ? coin(w.coin) : ''}</li>`; });
  const n = l.length >= 5 ? Math.ceil(9 / l.length) : 0; b.innerHTML = n ? `<ul>${[0, 1].map(() => Array(n).fill(row.join('')).join('')).join('')}</ul>` : `<ul class="still">${row.join('')}</ul>`;
};
const loadRace = async () => {
  let l = []; try { l = await S.race(); } catch { } const b = $('#race'); if (!b) return;
  b.innerHTML = !l.length ? '<div class="none"><h2>Nobody is on the board yet</h2><p class="soft">Place a bet to take first place.</p><a class="btn go" href="#play-chicken">Play Cross the Road</a></div>' : `<section class="card"><ul class="list">${l.map((r, i) => `<li ${r.me ? 'class="gold"' : ''}><b class="rk r${i + 1}">${i + 1}</b><span>${esc(r.name)}${r.me ? ' (you)' : ''}</span><b class="r num">${usd(+r.usd)}</b></li>`).join('')}</ul></section>`;
};
const lobbyOn = () => {
  const s = $('#slides'); let hold = 0; s.addEventListener('scroll', () => document.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i === cur())), { passive: true });
  ['pointerdown', 'keydown', 'pointermove'].forEach(e => $('.hero').addEventListener(e, () => hold = Date.now()));
  s.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); slideTo(cur() + (e.key === 'ArrowRight' ? 1 : -1)); } });
  timers.push(setInterval(() => { if (!FX.calm && Date.now() - hold > 9000 && !modal.open && !document.hidden) slideTo(cur() + 1); }, 8000));
  loadWins();
  if (!FX.calm) timers.push(setTimeout(() => lever(0), 700));
};

/* ---------- shell ---------- */
const route = () => { const h = location.hash.slice(1) || 'lobby'; return h.startsWith('play-') ? ['play', h.slice(5)] : h.startsWith('pack-') ? ['pack', h.slice(5)] : h.startsWith('case-') ? ['case', h.slice(5)] : [Object.hasOwn(PAGES, h) ? h : 'lobby']; };
const shell = () => {
  const u = S.user, [p, id] = route(), at = p === 'play' ? game(id)?.group : p === 'pack' ? 'packs' : p === 'case' ? 'cases' : p, link = (n, k = 0) => `<a href="#${n[0]}" class="${at === n[0] ? 'on' : ''}" ${at === n[0] ? 'aria-current="page"' : ''}>${icon(n[2])}<span>${n[1]}</span></a>`;
  $('#side').innerHTML = `<a class="logo" href="#lobby">${mark}<span>${esc(C.name)}</span></a>` + NAV.map(n => n ? link(n) : '<hr>').join('');
  $('#top').innerHTML = `<a class="logo" href="#lobby" aria-label="${esc(C.name)}, lobby">${mark}<span>${esc(C.name)}</span></a><span class="push"></span>${u ? `<button class="bal num" data-act="coins" aria-label="Change coin">${coin(u.coin)}<span>${usd(S.usd())}</span>${icon('down')}</button><button class="btn go" data-act="wallet" data-v="deposit">Deposit</button><a class="ib hide" href="#account" aria-label="Account">${icon('user')}</a>` : `<button class="btn" data-act="auth" data-v="login">Log in</button><button class="btn go" data-act="auth" data-v="signup">Sign up</button>`}<button class="ib" data-act="mute" aria-label="${FX.mute ? 'Turn sound on' : 'Turn sound off'}">${icon(FX.mute ? 'mute' : 'sound')}</button>`;
  $('#tabs').innerHTML = `<button data-act="menu">${icon('dice')}Menu</button>${link(['packs', 'Packs', 'pack'])}<button class="mid" data-act="wallet" data-v="deposit">${icon('wallet')}Wallet</button>${link(['bonuses', 'Bonuses', 'gift'])}${link(['account', 'Account', 'user'])}`;
};
$('#foot').innerHTML = `<div class="coins">${C.coins.map(c => `<span title="${c.name}">${coin(c.id)}</span>`).join('')}</div><div class="links">${NAV.filter(Boolean).slice(3).map(n => `<a href="#${n[0]}">${n[1]}</a>`).join('')}</div><div class="row" style="flex-wrap:nowrap"><span class="age">${C.minAge}+</span><p class="soft small">Only bet what you can afford to lose. If gambling stops being fun, take a break from your account page or call 1-800-GAMBLER in the US.</p></div>`;
$('#floaters').innerHTML = Array.from({ length: 9 }, (_, i) => `<span style="left:${(i * 37 + 6) % 96}%;animation-duration:${26 + i * 5 % 21}s;animation-delay:${-i * 7}s">${COIN_SVG[C.coins[i].id].replace('<svg ', `<svg style="width:${34 + i * 13 % 40}px" `)}</span>`).join('');
const render = (top) => { timers.forEach(clearInterval); timers = []; cabBusy = false; Games.have = () => { }; const [p, id] = route(); shell(); $('#app').innerHTML = PAGES[p](id); if (p === 'lobby' || (p === 'play' && !game(id))) lobbyOn(); if (p === 'play' && game(id)?.play) Games.mount(id); if (p !== 'pack' || R.tier !== id) R = {}; if (p === 'pack') stage(); if (p === 'refer' && S.user?.ref) loadRefs(); if (p === 'race') loadRace(); if (p === 'pay' && S.user) payOn(); if (top) scrollTo(0, 0); };
addEventListener('hashchange', () => { if (!S.ready) return; close(); render(1); });
S.onChange(() => { const b = $('.bal span:not(.coin)'); if (S.user && b) b.textContent = usd(S.usd()); Games.have(); });

/* ---------- clicks ---------- */
const attempt = async (f, ok, again = 1) => { if (!need()) return; try { const r = await f(); if (ok) toast(ok(r)); FX.win(); if (again) render(); return r; } catch (e) { toast(e.message); } };
const ACT = {
  close, auth: v => auth(v), wallet: v => wallet(v), wtab: v => wallet(v), wcoin: v => { W.coin = v; W.net = 0; wallet(); }, amt: v => { $('#w-usd').value = v; eq(); },
  coinpay: v => { P.coin = v; P.net = 0; P.now = null; wallet('deposit'); },
  coins: () => open(`${dh('Bet with')}<ul class="list">${C.coins.map(c => `<li><button class="row" style="width:100%;min-height:44px" data-act="setcoin" data-v="${c.id}">${coin(c.id)}${c.name}<b class="push num ${c.id === S.user.coin ? 'good' : ''}">${usd((S.user.bal[c.id] || 0) * c.rate)}</b></button></li>`).join('')}</ul>`),
  setcoin: async v => { try { await S.setCoin(v); close(); shell(); } catch (e) { toast(e.message); } },
  menu: () => open(`${dh('Menu')}<div class="pick" style="grid-template-columns:repeat(3,minmax(0,1fr))">${NAV.filter(Boolean).map(n => `<button data-act="go" data-v="${n[0]}">${icon(n[2])}${n[1]}</button>`).join('')}</div>`),
  go: v => { close(); if (location.hash === '#' + v) render(1); else location.hash = v; },
  mute: () => { FX.setMute(!FX.mute); shell(); FX.tap(); }, logout: async () => { await S.logOut(); render(1); toast('Logged out.'); },
  lane: (v, b) => { const l = b.closest('section').querySelector('.lane'); l.scrollBy({ left: v * l.clientWidth * .8, behavior: FX.calm ? 'auto' : 'smooth' }); },
  slide: v => slideTo(cur() + +v), lever: () => lever(1),
  cat: v => { cat = v; document.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.v === v)); $('#lanes').innerHTML = lanes(); }, clear: () => { q = ''; cat = 'all'; render(); },
  rip: () => rip(), buypack: buyPack, styles: v => { draft = style; open(oddsBox(tierOf(v), draft, 1)); modal.dataset.t = v; }, draft: v => { draft = v; open(oddsBox(tierOf(modal.dataset.t), draft, 1)); FX.tap(); }, applystyle: () => { close(); ACT.style(draft); },
  style: v => { style = v; FX.tap(); const t = tierOf(route()[1]); if (t) $('#oddsc').innerHTML = oddsBox(t, style); const b = $('.sbtn b'); if (b) b.textContent = styleOf().name; }, trypack: v => { R = { tier: v, free: true, style }; if (qty > 1) { R.ids = Array(qty).fill(''); fanOut(tierOf(v)); } else choose(tierOf(v)); },
  qty: v => { qty = +v === 10 ? 10 : Math.max(1, Math.min(10, qty + +v)); FX.tick(qty * 2); stage(); const s = $('.show'); s?.animate([{ transform: 'scale(1.08)' }, { transform: 'none' }], 200); }, ripall: () => ripAll(), faster: () => { M.fast = 1; }, sellone: async (v, b) => { b.disabled = true; try { const r = await S.swapMany([v]); b.classList.add('gone'); b.querySelector('.vp').textContent = 'Sold'; M.left = M.left.filter(x => x !== v); toast(sold(r)); FX.win(); FX.burst(20, b); sums(); } catch (e) { b.disabled = false; toast(e.message); } },
  sellall: async (v, b) => { b.disabled = true; try { const r = await S.swapMany(M.left); toast(sold(r)); FX.win(1); FX.burst(110, b); ACT.nextpack(); } catch (e) { b.disabled = false; toast(e.message); } },
  copyref: async v => { try { await navigator.clipboard.writeText(v); toast('Copied.'); FX.win(); } catch { toast(v); } }, pcoin: v => { P.coin = v; P.net = 0; paint(); }, pnet: v => { P.net = +v; paint(); }, pamt: v => { P.usd = +v; $('#p-usd').value = v; ptotal(); }, pcancel: async () => { try { await S.cancelPayment(P.now.id); } catch { } P.now = null; paint(); }, pnew: () => { P.now = null; paint(); }, popen: v => { P.now = P.list.find(x => x.id === v); P.now.end = Date.now() + P.now.left * 1000; paint(); scrollTo(0, 0); }, pcopy: async v => { try { await navigator.clipboard.writeText(v); toast('Amount copied.'); } catch { toast('Copying is blocked here.'); } },
  car: v => carTo(R.slot + +v), pickpack: v => { if (+v === R.slot) tear(); else carTo(+v); }, openpick: () => tear(),
  nextpack: () => { R = {}; $('#rip').className = 'ripz'; stage(); }, againpack: (v, b) => { const { tier, free } = R; if (free) { $('#rip').className = 'ripz'; return ACT.trypack(tier); } R = {}; $('#rip').className = 'ripz'; if (S.user.unopened?.some(p => p.tier === tier) || S.usd() < tierOf(tier).price * qty) return stage(); buyPack(tier, b); },
  sellcard: async (v, b) => { b.disabled = true; try { const r = await S.swap(R.card.id); toast(sold(r)); FX.win(); FX.burst(40, b); R = {}; $('#rip').className = 'ripz'; stage(); } catch (e) { b.disabled = false; toast(e.message); } },
  cqty: v => { if (spinning) return; cq = +v; FX.tick(cq * 2); $('#app').innerHTML = PAGES.case(route()[1]); }, opencase: v => openCase(v), tryc: v => openCase(v, true),
  swap: v => attempt(() => S.swap(v), r => sold(r)),
  chest: (v, b) => attempt(() => S.claimStreak(), r => `You got ${what(r)}.`).then(r => r && FX.burst(80)),
  spin: async (v, b) => { if (!need()) return; let i; try { i = await S.spinWheel(); } catch (e) { return toast(e.message); } b.disabled = true; const w = $('#wh'); w.style.transform = `rotate(${360 * 6 - i * 360 / C.wheel.length + (Math.random() - .5) * 18}deg)`; await wait(5150); toast(`The wheel gave you ${what(C.wheel[i])}.`); FX.win(1); FX.burst(100, w.isConnected ? w : null); if (b.isConnected) b.textContent = 'Spun today'; },
  cash: () => attempt(() => S.claimCashback(), r => `${usd(r)} cashback added.`), level: v => attempt(() => S.claimLevel(+v), r => `${usd(r.usd)} level reward added.`).then(r => r && FX.burst(90)),
  copy: async () => { try { await navigator.clipboard.writeText(`https://yoursite.com/?ref=${S.user?.name || 'yourname'}`); toast('Link copied.'); } catch { toast('Copying is blocked here. Select the link instead.'); } },
  break: v => attempt(() => S.takeBreak(+v), () => 'Break started. Betting is off until it ends.'), rotate: () => attempt(() => S.rotate(), () => 'Old seed revealed. New seeds are in use.'),
  wipe: () => open(`${dh('Delete this account?')}<p class="soft">Its balance, vault and history will be gone for good.</p><button class="btn wide" data-act="close">Keep account</button><button class="btn wide" style="background:#c21a45" data-act="wipeyes">Delete account</button>`), wipeyes: async () => { try { await S.deleteAccount(); close(); render(1); toast('Account deleted.'); } catch (e) { toast(e.message); } },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b.dataset.v, b); });
document.addEventListener('input', e => { if (e.target.id === 'p-usd') { P.usd = +e.target.value; ptotal(); } if (e.target.id === 'q') { q = e.target.value; $('#lanes').innerHTML = lanes(); } if (e.target.id === 'w-usd') eq(); });
document.addEventListener('change', e => { if (e.target.id === 'w-net') { W.net = +e.target.value;  } if (e.target.id === 'cfast') cfast = e.target.checked; if (e.target.id === 'calm') FX.setCalm(e.target.checked); if (e.target.id === 'snd') { FX.setMute(!e.target.checked); shell(); } });
const FORM = {
  signup: async d => { if (!await S.signUp({ ...d, adult: !!d.adult })) return open(`${dh('Check your email')}<p>We sent a link to ${esc(d.email)}. Open it to finish creating your account.</p>`); close(); render(); toast(`Welcome, ${d.name.trim()}. Deposit to start, or bet $0 to play free.`); FX.win(); FX.burst(90); },
  login: async d => { const u = await S.logIn(d); close(); render(); toast(`Welcome back, ${u.name}.`); },
  reset: async d => { await S.resetPassword(d); auth('login'); toast(LIVE ? 'If that email has an account, a reset link is on its way.' : 'Password saved. Log in with it now.'); },
  newpass: async d => { await S.newPassword(d); close(); render(); toast('Password saved.'); },
  pay: async d => { P.usd = +d.usd; P.now = await S.startPayment({ coin: P.coin, net: S.coin(P.coin).nets[P.net], usd: P.usd }); P.now.end = Date.now() + P.now.left * 1000; paint(); FX.win(); scrollTo(0, 0); },
  withdraw: async d => { await S.withdraw({ coin: W.coin, net: S.coin(W.coin).nets[W.net], usd: +d.usd, address: d.address }); wallet('history'); shell(); toast('Withdrawal requested. It shows as pending until it’s checked.'); },
  promo: async d => { if (!need()) return; const r = await S.promo(d.code); render(); toast(`Code applied: ${what(r)}.`); FX.win(); FX.burst(60); },
  limit: async d => { await S.setLimit(+d.limit); render(); toast(S.user.limit ? `Limit set to $${S.user.limit} a day.` : 'Limit removed.'); },
  client: async d => { await S.setClient(d.client); render(); toast('Seed saved.'); },
  verify: async d => { if (!d.server.trim() || !d.client.trim()) throw new Error('Reveal a seed first, then paste it here.'); const f = await Fair.floats(d.server.trim(), d.client.trim(), Math.max(0, Math.floor(+d.nonce)), 24), slot = Fair.plinko(f, 16).reduce((a, b) => a + b, 0); $('#vout').innerHTML = `<p class="soft small">What bet ${Math.floor(+d.nonce)} gives in each game</p><ul class="list">${[['Crash', Fair.crash(f[0]).toFixed(2) + '×'], ['Dice', Fair.dice(f[0]).toFixed(2)], ['Plinko, 16 rows medium', Fair.board(16, 'medium')[slot] + '×'], ['Chicken on Hard, first car', 'lane ' + (Math.min(...Fair.cars(f, 5)) + 1)], ['Mines, first 3 tiles', Fair.mines(f, 3).map(n => n + 1).join(', ')]].map(r => `<li><span>${r[0]}</span><b class="r num">${r[1]}</b></li>`).join('')}</ul>`; },
};
document.addEventListener('submit', async e => { e.preventDefault(); const f = e.target, k = f.dataset.form; if (!k) return; const er = $('.err', f), b = f.querySelector('.btn:not([type=button])'); if (b?.disabled) return; if (er) er.textContent = ''; if (b) b.disabled = true; try { await FORM[k](Object.fromEntries(new FormData(f)), f); } catch (x) { if (er) er.textContent = x.message; else toast(x.message); } finally { if (b) b.disabled = false; } });
window.App = { auth, toast, render };
setInterval(async () => { if (LIVE && S.ready && !document.hidden && route()[0] !== 'pay') try { await S.prices(); const b = $('.bal span:not(.coin)'); if (S.user && b) b.textContent = usd(S.usd()); } catch { } }, 60000);
const boot = async () => {
  if (LIVE) $('#app').innerHTML = '<div class="none"><h2>Opening the casino</h2></div>';
  try { await S.init(() => auth('newpass')); render(); }
  catch (e) { $('#app').innerHTML = `<div class="none"><h2>The casino can’t open right now</h2><p class="soft">${esc(e.message)}</p><button class="btn go" data-act="retry">Try again</button></div>`; }
};
ACT.retry = () => location.reload();
boot();
}
