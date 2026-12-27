# Crypto casino demo

Accounts, balances, odds and game results run on Supabase. **All money is play money.** There is no build step: host the folder as it is.

| File | What it does |
| --- | --- |
| `js/config.js` | Name, coin list, and the Supabase connection |
| `css/style.css` | Look and motion. Brand colours are on the first lines |
| `js/art.js` | All game, prize and card art |
| `js/store-supabase.js` | Live accounts, bets and rewards |
| `js/store.js` | The same thing kept in the browser, used when Supabase is not set |
| `js/games.js` | Animates Crash, Plinko, Mines and Dice |
| `js/fair.js` | The maths players use to check results |
| `js/app.js` | Pages, dialogs, buttons |
| `js/images.js` | Swap in your own pictures |
| `supabase/schema.sql`, `supabase/02_packs.sql` | The whole backend. Run both, in that order, to set up a new project |

## Using your own pictures

Upload into `img/`, then add the file to the list in `js/images.js`. Names and sizes are in `img/README.md`.

## Changing the odds

In the Supabase Table Editor:

- `settings`: house edge (0.01 is 1%), points, pack cost, bet limit, welcome match, cashback
- `plinko_payouts`: what each Plinko slot pays
- `pack_tiers`: pack names and prices
- `pack_odds`: the chance and card value for every pack
- `case_items`: chances for prize cases (the site shows whatever is set here)
- `levels`, `daily_rewards`, `promos`, `prizes`, `coins`: rewards, codes, prices and example coin rates

## Free bets

A $0 bet plays the full game with no risk and pays nothing. Visitors can do this without an account. Packs and cases have a free try button.

## Before launch

- Turn "Confirm email" back on and connect your own email sender in Supabase.
- Deposits are pretend. Real ones need a gambling licence, a licensed payment provider, and age, identity and location checks.
