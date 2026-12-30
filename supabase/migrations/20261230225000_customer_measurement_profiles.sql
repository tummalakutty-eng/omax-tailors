begin;

create table public.customer_measurement_profiles (
  customer_id uuid not null
    references public.customers(customer_id) on delete cascade,
  garment_type text not null
    check (garment_type in ('SHIRT', 'PANT')),
  measurement_1 numeric,
  measurement_2 numeric,
  measurement_3 numeric,
  measurement_4 numeric,
  measurement_5 numeric,
  measurement_6 numeric,
  design_type text,
  inner_pocket boolean,
  sleeve_type text,
  pocket_position text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (customer_id, garment_type),
  constraint customer_measurement_profile_option_values check (
    (design_type is null or design_type in ('CROSS', 'PLAIN'))
    and (sleeve_type is null or sleeve_type in ('HALF', 'FULL'))
    and (pocket_position is null or pocket_position in ('FRONT', 'SIDE'))
  ),
  constraint customer_measurement_profile_type_options check (
    (garment_type = 'SHIRT' and pocket_position is null)
    or (garment_type = 'PANT' and design_type is null and sleeve_type is null)
  )
);

with latest_shirt as (
  select distinct on (o.customer_id)
    o.customer_id,
    sm.measurement_1, sm.measurement_2, sm.measurement_3,
    sm.measurement_4, sm.measurement_5, sm.measurement_6,
    case when upper(sm.design_type) in ('CROSS', 'PLAIN') then upper(sm.design_type) end as design_type,
    sm.inner_pocket,
    case when upper(sm.sleeve_type) in ('HALF', 'FULL') then upper(sm.sleeve_type) end as sleeve_type
  from public.orders o
  join public.order_garments og on og.order_id = o.order_id and og.garment_type = 'SHIRT'
  join public.shirt_measurements sm on sm.garment_id = og.garment_id
  where sm.measurement_1 is not null or sm.measurement_2 is not null
     or sm.measurement_3 is not null or sm.measurement_4 is not null
     or sm.measurement_5 is not null or sm.measurement_6 is not null
     or sm.design_type is not null or sm.inner_pocket is not null or sm.sleeve_type is not null
  order by o.customer_id, o.created_at desc nulls last, o.order_id desc, og.garment_id
)
insert into public.customer_measurement_profiles (
  customer_id, garment_type,
  measurement_1, measurement_2, measurement_3,
  measurement_4, measurement_5, measurement_6,
  design_type, inner_pocket, sleeve_type
)
select customer_id, 'SHIRT',
       measurement_1, measurement_2, measurement_3,
       measurement_4, measurement_5, measurement_6,
       design_type, inner_pocket, sleeve_type
from latest_shirt;

with latest_pant as (
  select distinct on (o.customer_id)
    o.customer_id,
    pm.measurement_1, pm.measurement_2, pm.measurement_3,
    pm.measurement_4, pm.measurement_5, pm.measurement_6,
    pm.inner_pocket,
    case when upper(pm.pocket_position) in ('FRONT', 'SIDE') then upper(pm.pocket_position) end as pocket_position
  from public.orders o
  join public.order_garments og on og.order_id = o.order_id and og.garment_type = 'PANT'
  join public.pant_measurements pm on pm.garment_id = og.garment_id
  where pm.measurement_1 is not null or pm.measurement_2 is not null
     or pm.measurement_3 is not null or pm.measurement_4 is not null
     or pm.measurement_5 is not null or pm.measurement_6 is not null
     or pm.inner_pocket is not null or pm.pocket_position is not null
  order by o.customer_id, o.created_at desc nulls last, o.order_id desc, og.garment_id
)
insert into public.customer_measurement_profiles (
  customer_id, garment_type,
  measurement_1, measurement_2, measurement_3,
  measurement_4, measurement_5, measurement_6,
  inner_pocket, pocket_position
)
select customer_id, 'PANT',
       measurement_1, measurement_2, measurement_3,
       measurement_4, measurement_5, measurement_6,
       inner_pocket, pocket_position
from latest_pant;

alter table public.customer_measurement_profiles enable row level security;
revoke all on table public.customer_measurement_profiles from public, anon, authenticated;
grant select, insert, update, delete on table public.customer_measurement_profiles to authenticated;

create policy "authorized owner manages customer measurement profiles"
on public.customer_measurement_profiles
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
);

commit;
