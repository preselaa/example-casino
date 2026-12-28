# Your Casino

Accounts, balances, odds and game results run on Supabase. There is no build step: host the folder as it is.

| File | What it does |
| --- | --- |
| `js/config.js` | Name, coin list, and the Supabase connection |
| `css/style.css` | Look and motion. Brand colours are on the first lines |
| `js/art.js` | All game, prize and card art |
| `js/store-supabase.js` | Live accounts, bets and rewards |
| `js/store.js` | The same thing kept in the browser, used when Supabase is not set |
| `js/tables.js`, `js/more.js`, `js/games2.js` | Payouts, rules and screens for the newer games and slots |
| `js/games.js` | Animates Cross the Road, Blackjack, Towers, Crash, Plinko, Mines and Dice |
| `js/fair.js` | The maths players use to check results |
| `js/app.js` | Pages, dialogs, buttons |
| `js/images.js` | Swap in your own pictures |
| `supabase/*.sql` | The whole backend. For a new project, run `schema.sql`, then `02` to `11` in order |

## Using your own pictures

Upload into `img/`, then add the file to the list in `js/images.js`. Names and sizes are in `img/README.md`.

## Changing the odds

In the Supabase Table Editor:

- `settings`: house edge for crash, dice and mines, `chicken_edge` for Cross the Road, `towers_edge` for Towers, bet limit, `max_win`, `daily_unlock` (bets needed for the daily chest and wheel), `withdraw_wager` (0.5 means bet half of deposits before withdrawing), welcome match, cashback
- `plinko_boards`: what every slot pays, for 8 to 16 rows and four risk levels
- `pack_tiers`: pack names, prices, lowest and highest pull
- `pack_styles`, `pack_bands`: the Normal, High, Max and 50/50 odds, and the average payback of each
- `cases`, `case_items`, `prizes`, `levels`, `daily_rewards`, `promos`, `coins`: everything else

The site shows whatever is set here.

## Free bets

A $0 bet plays the full game with no risk and pays nothing. Visitors can do this without an account. Packs and cases have a free try button.

## Balances and payments

Players can't add balance themselves. The payment page makes a request with a live price, a 15 minute timer and the player's own address. Only the project owner can credit someone, in the Supabase SQL Editor:

```sql
select id, usd, coin, status from payments where status = 'waiting';
select app.approve_payment('payment-id');
select app.give_balance('username', 100);
```

Prices come from CoinGecko every 2 minutes. If they stop updating, new payment requests are refused.

## Blockchain deposits (test networks)

The database checks each player's address every minute and adds the balance once a payment has enough confirmations. There is no provider and no percentage fee. It runs on Bitcoin testnet4, Ethereum, Base and Arbitrum Sepolia, BNB testnet, Solana devnet and Tron Nile.

Each player's address is made by the `deposit-address` function the first time they open a deposit, and kept for good. The function only holds public keys, so it can't spend. Every later visit it works the address out again and refuses to show one that doesn't match. Solana keys are sealed as they are made, and only the wallet's recovery words open them.

1. `tools/make-wallet.mjs` makes a test wallet. Keep the words private and never commit them.
2. `tools/public-keys.mjs` prints the public keys. Put them in `supabase/functions/deposit-address/keys.ts` (see `keys.example.ts`), then deploy the function.
3. Run `12_start_watching.sql`, then `13`, `14` and `15` in order.

## Admin dashboard

Open `admin.html`. Make someone an admin in the Supabase SQL Editor:

```sql
select app.make_admin('username');
select app.remove_admin('username');
```

- Admins need a password and a code from an authenticator app. Moving money, releasing holds and changing settings need a code from the last 15 minutes. The database checks this, not the page.
- Admins can hold withdrawals, a whole account or one payout, pause games, deposits or withdrawals for everyone, and log a player out everywhere.
- Admins can add up to `settings.admin_daily` of balance a day in total, and never to themselves.
- Nobody can change deposit addresses or the activity log from the site.

### Withdrawals

Nothing is paid by itself. A withdrawal waits until an admin accepts it, then an admin sends the crypto by hand and pastes the transaction ID. The database refuses to mark one as sent before it was accepted. Declining refunds the player and shows them the reason.

Admin accounts can't be deleted, reset or put on hold from the site. Run `app.remove_admin` first.

## Referrals and bonuses

Every account has a code, and `?ref=CODE` fills it in at sign-up. The referral bonus and first deposit match are locked until they are bet `match_playthrough` times. At 100 times a 1% house edge covers the bonus. Lower numbers can lose money.

## Before launch

- Turn "Confirm email" back on and connect your own email sender in Supabase.
- Payments aren't connected. Real ones need a gambling licence, a licensed payment provider, and age, identity and location checks.
