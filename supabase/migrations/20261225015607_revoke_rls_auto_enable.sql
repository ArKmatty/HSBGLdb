-- Supabase's auto-RLS event trigger function needs no API access; the trigger still fires.
-- Guarded because a fresh project may not have it.

do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;
