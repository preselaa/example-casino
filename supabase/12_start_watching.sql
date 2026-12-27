-- Checks the test networks every minute. Run after 11 and after loading the address pool.
select cron.schedule('casino-chain', '* * * * *', 'call app.watch()');
