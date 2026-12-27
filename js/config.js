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
  promos: { WELCOME: { points: 1000 }, RIPIT: { packs: 1 }, HIGHROLL: { usd: 25 } },
  streak: [{ points: 250 }, { points: 500 }, { usd: 2 }, { points: 1000 }, { packs: 1 }, { usd: 5 }, { packs: 2 }],
  wheel: [{ points: 100 }, { usd: 1 }, { points: 500 }, { packs: 1 }, { points: 250 }, { usd: 5 }, { points: 100 }, { usd: 2 }, { points: 1000 }, { packs: 1 }, { points: 250 }, { usd: 25 }],
};
