-- Plinko balls no longer count toward the speed limit of the other games. Run after 09.
select app.patch('play(text,numeric,jsonb)', 'and x.created_at > now() - interval ''10 seconds'') > (case', 'and (x.game = ''plinko'') = (play.game = ''plinko'') and x.created_at > now() - interval ''10 seconds'') > (case');
select app.patch('app.wager(profiles,text,numeric)', 'and x.created_at > now() - interval ''10 seconds'') > 130', 'and x.game <> ''plinko'' and x.created_at > now() - interval ''10 seconds'') > 130');
