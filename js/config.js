// White-label settings. Change the name here; change the colours at the top of css/style.css.
window.CONFIG = {
  name: 'Your Casino',
  // Real accounts are on. Clear both values to go back to the browser-only demo.
  // The publishable key is safe to show in public. Never put the secret or service_role key here.
  supabase: { url: 'https://iwjvgbifjyyprndmvwej.supabase.co', key: 'sb_publishable_zWwtGX8U3zbkc8dOXd15Lg_D1YXFNO-' },
  minAge: 21,
  edge: 0.01,
  pointsPerUsd: 10,
  startPoints: 5000,
  welcome: { match: 1, max: 500, playthrough: 20 },
  cashback: 0.10,
  // Example exchange rates for the demo. Swap for a live price feed later.
  coins: [
    { id: 'BTC', name: 'Bitcoin', rate: 100000, dp: 8, nets: ['Bitcoin', 'Lightning'] },
    { id: 'ETH', name: 'Ethereum', rate: 3500, dp: 6, nets: ['Ethereum', 'Arbitrum', 'Base'] },
    { id: 'SOL', name: 'Solana', rate: 180, dp: 4, nets: ['Solana'] },
    { id: 'XRP', name: 'XRP', rate: 2, dp: 2, nets: ['XRP Ledger'] },
    { id: 'XMR', name: 'Monero', rate: 300, dp: 5, nets: ['Monero'] },
    { id: 'USDT', name: 'Tether', rate: 1, dp: 2, nets: ['Tron', 'Ethereum', 'Solana'] },
    { id: 'USDC', name: 'USD Coin', rate: 1, dp: 2, nets: ['Solana', 'Ethereum', 'Base'] },
    { id: 'LTC', name: 'Litecoin', rate: 100, dp: 5, nets: ['Litecoin'] },
    { id: 'DOGE', name: 'Dogecoin', rate: 0.2, dp: 2, nets: ['Dogecoin'] },
    { id: 'BNB', name: 'BNB', rate: 700, dp: 5, nets: ['BNB Smart Chain'] },
    { id: 'TRX', name: 'Tron', rate: 0.25, dp: 2, nets: ['Tron'] },
    { id: 'ADA', name: 'Cardano', rate: 0.5, dp: 2, nets: ['Cardano'] },
  ],
  levels: [
    { name: 'Bronze', at: 0, reward: 0, color: '#d98a4e' },
    { name: 'Silver', at: 500, reward: 10, color: '#c9d2ea' },
    { name: 'Gold', at: 2500, reward: 50, color: '#ffc83d' },
    { name: 'Platinum', at: 10000, reward: 200, color: '#7fe7ff' },
    { name: 'Diamond', at: 50000, reward: 1000, color: '#c79bff' },
  ],
  // Pack looks. beast is which creature is on the front (0 to 11). With Supabase on, prices and odds come from the database.
  packs: [
    { id: 'pocket', name: 'Pocket', price: 1, a: '#8f88c9', b: '#3a2f86', beast: 3 },
    { id: 'street', name: 'Street', price: 2.5, a: '#12c98a', b: '#056a63', beast: 0 },
    { id: 'wild', name: 'Wild', price: 5, a: '#ff9a4d', b: '#c22a63', beast: 4 },
    { id: 'neon', name: 'Neon', price: 10, a: '#ff3d8b', b: '#5a22e8', beast: 5 },
    { id: 'storm', name: 'Storm', price: 25, a: '#35c8ff', b: '#1733b8', beast: 8 },
    { id: 'inferno', name: 'Inferno', price: 50, a: '#ffb52b', b: '#d3204b', beast: 10 },
    { id: 'royal', name: 'Royal', price: 100, a: '#a64bff', b: '#2a0a8c', beast: 9 },
    { id: 'eclipse', name: 'Eclipse', price: 250, a: '#4a5bd8', b: '#0c0a20', beast: 7 },
    { id: 'crown', name: 'Crown', price: 500, a: '#ffd873', b: '#b5651d', beast: 7 },
    { id: 'apex', name: 'Apex', price: 1000, a: '#8ff0ff', b: '#d12fc0', beast: 11 },
  ],
  // Demo odds for every pack: chance, then card value as a multiple of the pack price.
  packOdds: [['common', 55, 0.3], ['uncommon', 27, 0.7], ['rare', 13, 1.6], ['epic', 4.2, 5], ['legendary', 0.8, 20]],
  promos: { WELCOME: { points: 1000 }, RIPIT: { packs: 1 }, HIGHROLL: { usd: 25 } },
  streak: [{ points: 250 }, { points: 500 }, { usd: 2 }, { points: 1000 }, { packs: 1 }, { usd: 5 }, { packs: 2 }],
  wheel: [{ points: 100 }, { usd: 1 }, { points: 500 }, { packs: 1 }, { points: 250 }, { usd: 5 }, { points: 100 }, { usd: 2 }, { points: 1000 }, { packs: 1 }, { points: 250 }, { usd: 25 }],
};
