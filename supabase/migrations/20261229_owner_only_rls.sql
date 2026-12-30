begin;

/*
  Owner provisioning after this migration:

  1. Create exactly one owner in Supabase Dashboard > Authentication > Users.
  2. Copy that user's UUID.
  3. Run:

     insert into public.app_owner (owner_user_id)
     values ('<OWNER_AUTH_USER_UUID>');

  4. Configure Supabase Auth URL settings:
     - Site URL: the deployed application origin
     - Redirect URL: <DEPLOYED_ORIGIN>/auth/reset-password

  Do not grant app_owner write privileges to anon or authenticated.
*/

create table if not exists public.app_owner (
  owner_user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.app_owner enable row level security;

revoke all on table public.app_owner from public, anon, authenticated;
grant select on table public.app_owner to authenticated;

do $$
declare
  table_name text;
  policy_record record;
begin
  for table_name in
    select unnest(array[
      'customers',
      'orders',
      'order_garments',
      'shirt_measurements',
      'pant_measurements',
      'payments',
      'app_owner'
    ])
  loop
    for policy_record in
      select policyname
      from pg_policies
      where schemaname = 'public'
        and tablename = table_name
    loop
      execute format(
        'drop policy if exists %I on public.%I',
        policy_record.policyname,
        table_name
      );
    end loop;
  end loop;
end;
$$;

create policy "app_owner can select its identity"
on public.app_owner
for select
to authenticated
using (owner_user_id = auth.uid());

do $$
declare
  table_name text;
begin
  for table_name in
    select unnest(array[
      'customers',
      'orders',
      'order_garments',
      'shirt_measurements',
      'pant_measurements',
      'payments'
    ])
  loop
    execute format(
      'create policy "authorized owner manages %I"
       on public.%I
       for all
       to authenticated
       using (
         exists (
           select 1
           from public.app_owner
           where app_owner.owner_user_id = auth.uid()
         )
       )
       with check (
         exists (
           select 1
           from public.app_owner
           where app_owner.owner_user_id = auth.uid()
         )
       )',
      table_name,
      table_name
    );
  end loop;
end;
$$;

revoke all on function public.create_order_atomic(
  uuid,
  timestamptz,
  date,
  varchar,
  numeric,
  text,
  jsonb,
  numeric,
  varchar,
  timestamptz,
  text,
  boolean
) from public, anon;

grant execute on function public.create_order_atomic(
  uuid,
  timestamptz,
  date,
  varchar,
  numeric,
  text,
  jsonb,
  numeric,
  varchar,
  timestamptz,
  text,
  boolean
) to authenticated;

commit;
