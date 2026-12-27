-- Real crypto prices, refreshed every 2 minutes from CoinGecko. Run after 04_payments_and_lockdown.sql.
create extension if not exists http with schema extensions;
create extension if not exists pg_cron;
create function app.refresh_prices() returns void language plpgsql as $$
declare r jsonb; g jsonb := '{"BTC":"bitcoin","ETH":"ethereum","SOL":"solana","XRP":"ripple","XMR":"monero","USDT":"tether","USDC":"usd-coin","LTC":"litecoin","DOGE":"dogecoin","BNB":"binancecoin","TRX":"tron","ADA":"cardano"}'; c coins; n numeric; begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '5000');
  begin select content::jsonb into r from extensions.http_get('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,ripple,monero,tether,usd-coin,litecoin,dogecoin,binancecoin,tron,cardano&vs_currencies=usd&include_24hr_change=true') where status = 200;
  exception when others then return; end;
  if r is null then return; end if;
  for c in select * from coins loop
    n := (r->(g->>c.id)->>'usd')::numeric; continue when n is null or n <= 0;
    if c.updated_at is null then update balances set amount = amount * c.rate / n where coin = c.id;   -- first run: keep every balance worth the same in dollars
    elsif c.updated_at > now() - interval '1 hour' and n not between c.rate * 0.7 and c.rate * 1.4 then continue; end if;   -- ignore a broken price
    update coins set rate = n, change = round(coalesce((r->(g->>c.id)->>'usd_24h_change')::numeric, 0), 2), updated_at = now() where id = c.id;
  end loop;
end $$;
revoke all on function app.refresh_prices() from public, anon, authenticated;
select app.refresh_prices();
select cron.schedule('casino-prices', '*/2 * * * *', 'select app.refresh_prices()');
select cron.schedule('casino-cleanup', '17 4 * * *', $$delete from cron.job_run_details where end_time < now() - interval '2 days'; update payments set status = 'expired' where status = 'waiting' and expires_at < now()$$);
