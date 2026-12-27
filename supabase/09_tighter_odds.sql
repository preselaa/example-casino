-- 15 minute deposits that void themselves, tougher packs and a higher house edge. Run after 08. The site shows these odds to players automatically.
select app.patch('start_payment(text,text,numeric)', 'interval ''30 minutes''', 'interval ''15 minutes''');
select app.patch('app.approve_payment(uuid)', 'x.status not in (''waiting'',''expired'') then', 'x.status <> ''waiting'' or x.expires_at <= now() then');
select cron.schedule('casino-void', '* * * * *', $$update payments set status = 'expired' where status = 'waiting' and expires_at <= now()$$);
select cron.schedule('casino-free-bets', '41 4 * * *', $$delete from bets where stake = 0 and pay is not null and created_at < now() - interval '1 day'$$);
-- Packs: on Normal about 7 in 10 pulls are worth less than the pack, and half of all pulls less than half of it.
update pack_styles set payback = 0.90, about = case id when 'normal' then 'Most pulls are worth less than the pack. 28% are worth more.' when 'high' then 'Bigger swings. 1 in 5 pulls is worth more than the pack.' when 'max' then 'Mostly small pulls, with a 1 in 10 shot at the top tier.' else 'Half the time you nearly double up. Half the time you get almost nothing.' end where true;
update pack_bands b set weight = v.w, lo = v.l, hi = v.h from (values ('normal',1,50,null,0.5),('normal',2,22,0.5,1),('normal',3,17,1,2),('normal',4,8,2,4),('normal',5,3,4,null),('high',1,65,null,0.4),('high',2,15,0.4,1),('high',3,11,1,2),('high',4,6,2,4),('high',5,3,4,null),('fifty',5,50,1.65,1.9)) v(s,n,w,l,h) where b.style = v.s and b.band = v.n;
-- House edge: Crash, Dice, Mines, Limbo, Hi-Lo and Pump 4%, Cross the Road and Towers 5%. Smaller biggest bet, so one player can't sink the bank.
update settings set house_edge = 0.04, chicken_edge = 0.05, towers_edge = 0.05, max_bet = 1000, max_win = 25000 where true;
-- Prize shop is gone. Eight prize cases, each paying back about 85 to 91% on average.
revoke all on function redeem(text) from public, anon, authenticated;
delete from case_items where true;
insert into cases(pos,id,name,cost) values (4,'pocket','Pocket Change',1),(5,'neon','Neon Rush',5),(6,'jackpot','Fifty to Two Grand',50),(7,'gamer','Player One',250),(8,'dream','Dream Garage',500);
update cases set name = case id when 'starter' then 'Lucky Ten' when 'tech' then 'Tech Drop' when 'style' then 'Drip' else name end where true;
insert into case_items(case_id,pos,weight,usd,prize) values ('pocket',0,55,.15,null),('pocket',1,27,.5,null),('pocket',2,12,1.8,null),('pocket',3,4,5,null),('pocket',4,1.7,10,null),('pocket',5,.3,30,null),
 ('neon',0,50,1,null),('neon',1,27,3,null),('neon',2,13,8,null),('neon',3,7,15,null),('neon',4,2.6,25,null),('neon',5,.4,110,null),
 ('starter',0,50,3,null),('starter',1,26,6,null),('starter',2,14,12,null),('starter',3,8.5,25,null),('starter',4,1.5,null,'sealed'),
 ('jackpot',0,60,10,null),('jackpot',1,25,30,null),('jackpot',2,9,100,null),('jackpot',3,4.5,250,null),('jackpot',4,1.3,600,null),('jackpot',5,.2,2000,null),
 ('tech',0,48,25,null),('tech',1,29.4,60,null),('tech',2,14,null,'buds'),('tech',3,6,null,'headset'),('tech',4,2,null,'console'),('tech',5,.6,null,'phone'),
 ('style',0,49.5,40,null),('style',1,30,100,null),('style',2,15,null,'shoe'),('style',3,4.5,null,'watch'),('style',4,1,null,'bag'),
 ('gamer',0,49,80,null),('gamer',1,28,160,null),('gamer',2,14,null,'console'),('gamer',3,2,300,null),('gamer',4,4,null,'phone'),('gamer',5,3,null,'pc'),
 ('dream',0,50,150,null),('dream',1,28,350,null),('dream',2,14,900,null),('dream',3,3.95,1000,null),('dream',4,4,null,'trip'),('dream',5,.05,null,'car');
create function open_cases(cid text, n int) returns jsonb language plpgsql security definer set search_path = public as $$ declare o jsonb := '[]'; i int; c text; begin if n is null or n not between 1 and 4 then raise exception 'Open 1 to 4 cases at a time.'; end if; select coin into c from profiles where id = auth.uid();
  for i in 1..n loop o := o || to_jsonb(open_case(cid)); end loop; return jsonb_build_object('k',o,'coin',c); end $$;
revoke all on function open_cases(text,int) from public, anon, authenticated; grant execute on function open_cases(text,int) to authenticated;
