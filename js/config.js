// White-label settings. Change the name here; change the colours at the top of css/style.css.
window.CONFIG = {
  name: 'Your Casino',
  // Real accounts are on. Clear both values to run it in the browser only.
  // The publishable key is safe to show in public. Never put the secret or service_role key here.
  supabase: { url: 'https://iwjvgbifjyyprndmvwej.supabase.co', key: 'sb_publishable_zWwtGX8U3zbkc8dOXd15Lg_D1YXFNO-' },
  minAge: 21,
  edge: 0.01,
  welcome: { match: 1, max: 20, playthrough: 100 },
  refBonus: 10, refMin: 40, // friend deposits refMin, the person who invited them gets refBonus
  cashback: 0.10, cashCap: 0.001, // share of losses, never more than this share of bets
  // Set exchange rates. With Supabase on, the coins table is used instead.
  coins: [
    { id: 'BTC', name: 'Bitcoin', rate: 49767, dp: 8, nets: ['Bitcoin', 'Lightning'] },
    { id: 'ETH', name: 'Ethereum', rate: 1596.07, dp: 6, nets: ['Ethereum', 'Arbitrum', 'Base'] },
    { id: 'SOL', name: 'Solana', rate: 60.49, dp: 4, nets: ['Solana'] },
    { id: 'XRP', name: 'XRP', rate: 0.8067, dp: 2, nets: ['XRP Ledger'] },
    { id: 'XMR', name: 'Monero', rate: 390.01, dp: 5, nets: ['Monero'] },
    { id: 'USDT', name: 'Tether', rate: 1, dp: 2, nets: ['Tron', 'Ethereum', 'Solana'] },
    { id: 'USDC', name: 'USD Coin', rate: 1, dp: 2, nets: ['Solana', 'Ethereum', 'Base'] },
    { id: 'LTC', name: 'Litecoin', rate: 42.32, dp: 5, nets: ['Litecoin'] },
    { id: 'DOGE', name: 'Dogecoin', rate: 0.0489, dp: 2, nets: ['Dogecoin'] },
    { id: 'BNB', name: 'BNB', rate: 469.96, dp: 5, nets: ['BNB Smart Chain'] },
    { id: 'TRX', name: 'Tron', rate: 0.2871, dp: 2, nets: ['Tron'] },
    { id: 'ADA', name: 'Cardano', rate: 0.1278, dp: 2, nets: ['Cardano'] },
  ],
  levels: [
    { name: 'Bronze', at: 0, reward: 0, color: '#d98a4e' },
    { name: 'Silver', at: 500, reward: 1, color: '#c9d2ea' },
    { name: 'Gold', at: 2500, reward: 5, color: '#ffc83d' },
    { name: 'Platinum', at: 10000, reward: 20, color: '#7fe7ff' },
    { name: 'Diamond', at: 50000, reward: 100, color: '#c79bff' },
  ],
  // Pack looks. beast is which creature is on the front (0 to 11). With Supabase on, prices and odds come from the database.
  packs: [
    { id: 'starter', name: 'Starter', price: 1, min: 0.1, max: 20, a: '#8fa3c9', b: '#35457a', beast: 3 },
    { id: 'select', name: 'Select', price: 2.5, min: 0.5, max: 50, a: '#19d98a', b: '#056a63', beast: 0 },
    { id: 'basic', name: 'Basic', price: 5, min: 1, max: 100, a: '#ff9a4d', b: '#c22a63', beast: 4 },
    { id: 'signature', name: 'Signature', price: 10, min: 3, max: 200, a: '#ff3d8b', b: '#5a22e8', beast: 5 },
    { id: 'bronze', name: 'Bronze', price: 25, min: 8, max: 500, a: '#e39a5c', b: '#7a3711', beast: 2 },
    { id: 'silver', name: 'Silver', price: 50, min: 15, max: 1000, a: '#e4ebfb', b: '#6a78a8', beast: 8 },
    { id: 'gold', name: 'Gold', price: 100, min: 30, max: 2000, a: '#ffd95e', b: '#c0780f', beast: 7 },
    { id: 'sapphire', name: 'Sapphire', price: 250, min: 75, max: 5000, a: '#4aa8ff', b: '#0f2ca8', beast: 6 },
    { id: 'amethyst', name: 'Amethyst', price: 500, min: 150, max: 10000, a: '#c07bff', b: '#4a0fa8', beast: 9 },
    { id: 'ruby', name: 'Ruby', price: 1000, min: 300, max: 40000, a: '#ff5a78', b: '#8a0526', beast: 10 },
  ],
  // Pull styles. Each range is [chance, low, high] as a multiple of the pack price. null means the pack's own lowest or highest pull.
  packStyles: [
    { id: 'normal', name: 'Normal', about: 'Steady pulls that stay close to the pack price.', payback: 0.93, bands: [[60, null, 1], [27.9, 1, 2], [8.5, 2, 3], [2.5, 3, 4], [1.1, 4, null]] },
    { id: 'high', name: 'High', about: 'Bigger swings, with more weight on the top tier.', payback: 0.93, bands: [[80, null, 1], [7.8, 1, 2], [4.8, 2, 3], [2.8, 3, 4], [4.6, 4, null]] },
    { id: 'max', name: 'Max', about: 'Mostly small pulls, with a 1 in 10 shot at the top tier.', payback: 0.93, bands: [[90, null, 0.4], [0, 1, 2], [0, 2, 3], [0, 3, 4], [10, 5, null]] },
    { id: 'fifty', name: '50/50', about: 'Half the time you hit the top. Half the time you don’t.', payback: 0.95, bands: [[50, 0.05, 0.05], [0, 1, 2], [0, 2, 3], [0, 3, 4], [50, 1.8, 2.2]] },
  ],
  // Plinko payouts from the edge to the middle, by risk and number of rows.
  plinko: {"low": {"8": [5.6, 2.1, 1.1, 1, 0.5], "9": [5.6, 2, 1.6, 1, 0.7], "10": [8.9, 3, 1.4, 1.1, 1, 0.5], "11": [8.4, 3, 1.9, 1.3, 1, 0.7], "12": [10, 3, 1.6, 1.4, 1.1, 1, 0.5], "13": [8.1, 4, 3, 1.9, 1.2, 0.9, 0.7], "14": [7.1, 4, 1.9, 1.4, 1.3, 1.1, 1, 0.5], "15": [15, 8, 3, 2, 1.5, 1.1, 1, 0.7], "16": [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5]}, 
    "medium": {"8": [13, 3, 1.3, 0.7, 0.4], "9": [18, 4, 1.7, 0.9, 0.5], "10": [22, 5, 2, 1.4, 0.6, 0.4], "11": [24, 6, 3, 1.8, 0.7, 0.5], "12": [33, 11, 4, 2, 1.1, 0.6, 0.3], "13": [43, 13, 6, 3, 1.3, 0.7, 0.4], "14": [58, 15, 7, 4, 1.9, 1, 0.5, 0.2], "15": [88, 18, 11, 5, 3, 1.3, 0.5, 0.3], "16": [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3]}, 
    "high": {"8": [29, 4, 1.5, 0.3, 0.2], "9": [43, 7, 2, 0.6, 0.2], "10": [76, 10, 3, 0.9, 0.3, 0.2], "11": [120, 14, 5.2, 1.4, 0.4, 0.2], "12": [170, 24, 8.1, 2, 0.7, 0.2, 0.2], "13": [260, 37, 11, 4, 1, 0.2, 0.2], "14": [420, 56, 18, 5, 1.9, 0.3, 0.2, 0.2], "15": [620, 83, 27, 8, 3, 0.5, 0.2, 0.2], "16": [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2]}, 
    "expert": {"8": [50, 5, 1, 0.1, 0.1], "9": [100, 9.5, 1.3, 0.1, 0.1], "10": [201, 17.5, 1.9, 0.1, 0.1, 0.1], "11": [324, 18, 4.5, 1, 0.1, 0.1], "12": [619, 46, 7, 1, 0.1, 0.1, 0.1], "13": [1012, 12.5, 6.5, 3, 1.7, 0.1, 0.1], "14": [2369, 73, 17.5, 4, 1, 0.1, 0.1, 0.1], "15": [5000, 177, 31, 5.5, 1, 0.1, 0.1, 0.1], "16": [10000, 216, 26, 7, 2.5, 1.1, 0.1, 0.1, 0.1]}},
  chickenEdge: 0.02,
  towersEdge: 0.02,
  promos: {},
  streak: [{ usd: 0.05 }, { usd: 0.05 }, { usd: 0.1 }, { usd: 0.1 }, { usd: 0.15 }, { usd: 0.2 }, { usd: 0.25 }],
  wheel: [{ usd: 0.05 }, { usd: 0.1 }, { usd: 0.25 }, { usd: 0.05 }, { usd: 0.1 }, { usd: 0.5 }, { usd: 0.05 }, { usd: 0.15 }, { usd: 0.25 }, { usd: 0.05 }, { usd: 0.1 }, { usd: 1 }],
  dailyUnlock: 200,
  withdrawWager: 0.5, // players bet this share of their deposits before they can withdraw
  maxWin: 100000, maxBet: 1000,
};
