-- The last line of defence: an admin's login can't be deleted by anything until app.remove_admin has been run. Run after 14.
create function app.keep_admin() returns trigger language plpgsql security definer set search_path = public as $$ begin if exists (select 1 from admins where user_id = old.id) then raise exception 'Admin accounts can''t be deleted. Run app.remove_admin first.'; end if; return old; end $$;
revoke all on function app.keep_admin() from public, anon, authenticated;
create trigger casino_keep_admin before delete on auth.users for each row execute function app.keep_admin();
