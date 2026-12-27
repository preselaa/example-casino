# Crypto casino demo

Open `index.html` in a browser. There is nothing to install or build. Everything uses play money.

| File | What it does |
| --- | --- |
| `js/config.js` | Name, coins, bonuses, VIP levels, promo codes |
| `css/style.css` | Look and motion. Brand colours are on the first lines |
| `js/art.js` | All game, prize and card art |
| `js/store.js` | Accounts, balances, bets, rewards. The only file that saves data |
| `js/fair.js` | Provably fair results |
| `js/games.js` | Crash, Plinko, Mines, Dice |
| `js/app.js` | Pages, dialogs, buttons |

## Connecting Supabase

1. Create a new Supabase project just for this site and run `supabase/schema.sql`.
2. In `js/store.js`, swap sign-up, login and password reset for Supabase Auth.
3. Move deposits, bets, packs, cases and bonuses into Edge Functions. Results must be decided on the server, because anything in the browser can be edited by a player.
4. `Store.user` and a few methods (such as `settle` and `redeem`) answer instantly today. Load the user once after login, and add `await` where a method becomes a server call.
5. Remove "Demo tools" and the example account.

Real deposits also need a crypto payment provider, a gambling licence, and age, identity and location checks.
