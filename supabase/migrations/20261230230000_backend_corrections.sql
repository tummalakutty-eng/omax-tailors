begin;

create extension if not exists pg_trgm;

create index if not exists customers_name_trgm_idx
  on public.customers using gin (lower(customer_name) gin_trgm_ops);

create index if not exists customers_phone_trgm_idx
  on public.customers using gin (lower(phone_number) gin_trgm_ops);

create or replace function public.create_customer_order_atomic(
  p_customer_name text,
  p_phone_number text,
  p_garments jsonb,
  p_order_date timestamptz default null,
  p_order_status varchar default 'PENDING',
  p_notes text default null
)
returns table (
  created_customer_id uuid,
  created_order_id uuid,
  created_order_number bigint
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_customer_id uuid;
  v_order_id uuid;
  v_order_number bigint;
  v_garment jsonb;
  v_garment_type text;
  v_quantity integer;
  v_measurements jsonb;
  v_measurement_number integer;
  v_measurement_text text;
  v_measurement_value numeric;
  v_inner_pocket text;
  v_design_type text;
  v_sleeve_type text;
  v_pocket_position text;
  v_status varchar;
  v_seen_shirt boolean := false;
  v_seen_pant boolean := false;
begin
  if nullif(btrim(coalesce(p_customer_name, '')), '') is null then
    raise exception 'Customer name is required.';
  end if;

  if p_garments is null
     or jsonb_typeof(p_garments) <> 'array'
     or jsonb_array_length(p_garments) = 0 then
    raise exception 'At least one garment is required.';
  end if;

  v_status := upper(coalesce(trim(p_order_status), 'PENDING'));
  if v_status not in ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'DELIVERED', 'CANCELLED') then
    raise exception 'Invalid order status: %', v_status;
  end if;

  for v_garment in select value from jsonb_array_elements(p_garments)
  loop
    v_garment_type := upper(trim(coalesce(v_garment->>'garment_type', '')));
    if v_garment_type not in ('SHIRT', 'PANT') then
      raise exception 'Invalid garment type: %. Must be SHIRT or PANT.', v_garment_type;
    end if;
    if v_garment_type = 'SHIRT' then
      if v_seen_shirt then
        raise exception 'Only one Shirt entry is allowed per order.';
      end if;
      v_seen_shirt := true;
    else
      if v_seen_pant then
        raise exception 'Only one Pant entry is allowed per order.';
      end if;
      v_seen_pant := true;
    end if;

    v_quantity := nullif(v_garment->>'quantity', '')::integer;
    if v_quantity is null or v_quantity <= 0 then
      raise exception 'Quantity for % must be a positive integer.', v_garment_type;
    end if;

    v_measurements := coalesce(v_garment->'measurements', '{}'::jsonb);
    if jsonb_typeof(v_measurements) <> 'object' then
      raise exception 'Measurements for garment % must be a JSON object.', v_garment_type;
    end if;

    v_inner_pocket := lower(btrim(coalesce(v_measurements->>'inner_pocket', '')));
    if v_inner_pocket <> ''
       and v_inner_pocket not in ('yes', 'no', 'true', 'false') then
      raise exception 'Inner Pocket for garment % must be YES or NO.', v_garment_type;
    end if;

    v_design_type := upper(btrim(coalesce(v_measurements->>'design_type', '')));
    if v_garment_type = 'SHIRT'
       and v_design_type <> ''
       and v_design_type not in ('CROSS', 'PLAIN') then
      raise exception 'Design for Shirt must be CROSS or PLAIN.';
    end if;

    v_sleeve_type := upper(btrim(coalesce(v_measurements->>'sleeve_type', '')));
    if v_garment_type = 'SHIRT'
       and v_sleeve_type <> ''
       and v_sleeve_type not in ('HALF', 'FULL') then
      raise exception 'Sleeve for Shirt must be HALF or FULL.';
    end if;

    v_pocket_position := upper(btrim(coalesce(v_measurements->>'pocket_position', '')));
    if v_garment_type = 'PANT'
       and v_pocket_position <> ''
       and v_pocket_position not in ('FRONT', 'SIDE') then
      raise exception 'Pocket Position for Pant must be FRONT or SIDE.';
    end if;

    for v_measurement_number in 1..6
    loop
      v_measurement_text := nullif(
        btrim(v_measurements->>('measurement_' || v_measurement_number)),
        ''
      );
      if v_measurement_text is not null then
        begin
          v_measurement_value := v_measurement_text::numeric;
        exception
          when invalid_text_representation then
            raise exception 'Measurement % for garment % must be numeric.',
              v_measurement_number,
              v_garment_type;
        end;
        if v_measurement_value < 0 then
          raise exception 'Measurement % for garment % cannot be negative.',
            v_measurement_number,
            v_garment_type;
        end if;
        if abs(v_measurement_value * 4 - round(v_measurement_value * 4)) > 0.0000001 then
          raise exception 'Measurement % for garment % must use quarter-inch increments.',
            v_measurement_number,
            v_garment_type;
        end if;
      end if;
    end loop;
  end loop;

  insert into public.customers (customer_name, phone_number)
  values (
    btrim(p_customer_name),
    nullif(btrim(coalesce(p_phone_number, '')), '')
  )
  returning customer_id into v_customer_id;

  insert into public.orders (
    customer_id,
    order_date,
    order_status,
    total_amount,
    notes
  )
  values (
    v_customer_id,
    coalesce(p_order_date, now()),
    v_status,
    0,
    nullif(btrim(coalesce(p_notes, '')), '')
  )
  returning order_id, order_number into v_order_id, v_order_number;

  for v_garment in select value from jsonb_array_elements(p_garments)
  loop
    v_garment_type := upper(trim(v_garment->>'garment_type'));
    v_quantity := (v_garment->>'quantity')::integer;
    v_measurements := coalesce(v_garment->'measurements', '{}'::jsonb);

    insert into public.order_garments (
      order_id,
      garment_type,
      quantity
    )
    values (
      v_order_id,
      v_garment_type,
      v_quantity
    );

    insert into public.customer_measurement_profiles (
      customer_id,
      garment_type,
      measurement_1,
      measurement_2,
      measurement_3,
      measurement_4,
      measurement_5,
      measurement_6,
      design_type,
      inner_pocket,
      sleeve_type,
      pocket_position
    )
    values (
      v_customer_id,
      v_garment_type,
      nullif(btrim(coalesce(v_measurements->>'measurement_1', '')), '')::numeric,
      nullif(btrim(coalesce(v_measurements->>'measurement_2', '')), '')::numeric,
      nullif(btrim(coalesce(v_measurements->>'measurement_3', '')), '')::numeric,
      nullif(btrim(coalesce(v_measurements->>'measurement_4', '')), '')::numeric,
      nullif(btrim(coalesce(v_measurements->>'measurement_5', '')), '')::numeric,
      nullif(btrim(coalesce(v_measurements->>'measurement_6', '')), '')::numeric,
      case when v_garment_type = 'SHIRT'
        then nullif(upper(btrim(coalesce(v_measurements->>'design_type', ''))), '')
        else null end,
      case lower(btrim(coalesce(v_measurements->>'inner_pocket', '')))
        when 'yes' then true
        when 'true' then true
        when 'no' then false
        when 'false' then false
        else null
      end,
      case when v_garment_type = 'SHIRT'
        then nullif(upper(btrim(coalesce(v_measurements->>'sleeve_type', ''))), '')
        else null end,
      case when v_garment_type = 'PANT'
        then nullif(upper(btrim(coalesce(v_measurements->>'pocket_position', ''))), '')
        else null end
    )
    on conflict (customer_id, garment_type)
    do update set
      measurement_1 = excluded.measurement_1,
      measurement_2 = excluded.measurement_2,
      measurement_3 = excluded.measurement_3,
      measurement_4 = excluded.measurement_4,
      measurement_5 = excluded.measurement_5,
      measurement_6 = excluded.measurement_6,
      design_type = excluded.design_type,
      inner_pocket = excluded.inner_pocket,
      sleeve_type = excluded.sleeve_type,
      pocket_position = excluded.pocket_position,
      updated_at = now();

    if v_garment_type = 'SHIRT' then
      insert into public.shirt_measurements (
        garment_id,
        measurement_1,
        measurement_2,
        measurement_3,
        measurement_4,
        measurement_5,
        measurement_6,
        design_type,
        inner_pocket,
        sleeve_type
      )
      select
        garment_id,
        nullif(btrim(coalesce(v_measurements->>'measurement_1', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_2', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_3', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_4', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_5', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_6', '')), '')::numeric,
        nullif(upper(btrim(coalesce(v_measurements->>'design_type', ''))), ''),
        case lower(btrim(coalesce(v_measurements->>'inner_pocket', '')))
          when 'yes' then true
          when 'true' then true
          when 'no' then false
          when 'false' then false
          else null
        end,
        nullif(upper(btrim(coalesce(v_measurements->>'sleeve_type', ''))), '')
      from public.order_garments
      where order_id = v_order_id
        and garment_type = 'SHIRT'
      order by garment_id desc
      limit 1;
    else
      insert into public.pant_measurements (
        garment_id,
        measurement_1,
        measurement_2,
        measurement_3,
        measurement_4,
        measurement_5,
        measurement_6,
        inner_pocket,
        pocket_position
      )
      select
        garment_id,
        nullif(btrim(coalesce(v_measurements->>'measurement_1', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_2', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_3', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_4', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_5', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_6', '')), '')::numeric,
        case lower(btrim(coalesce(v_measurements->>'inner_pocket', '')))
          when 'yes' then true
          when 'true' then true
          when 'no' then false
          when 'false' then false
          else null
        end,
        nullif(upper(btrim(coalesce(v_measurements->>'pocket_position', ''))), '')
      from public.order_garments
      where order_id = v_order_id
        and garment_type = 'PANT'
      order by garment_id desc
      limit 1;
    end if;
  end loop;

  return query
  select v_customer_id, v_order_id, v_order_number;
end;
$$;

revoke all on function public.create_customer_order_atomic(
  text,
  text,
  jsonb,
  timestamptz,
  varchar,
  text
) from public, anon;

grant execute on function public.create_customer_order_atomic(
  text,
  text,
  jsonb,
  timestamptz,
  varchar,
  text
) to authenticated;

create or replace function public.get_dashboard_statistics()
returns table (
  total_customers bigint,
  total_shirt_quantity bigint,
  total_pant_quantity bigint
)
language sql
security invoker
set search_path = public
stable
as $$
  select
    (select count(*) from public.customers),
    coalesce((
      select sum(og.quantity)
      from public.order_garments og
      where og.garment_type = 'SHIRT'
    ), 0),
    coalesce((
      select sum(og.quantity)
      from public.order_garments og
      where og.garment_type = 'PANT'
    ), 0);
$$;

revoke all on function public.get_dashboard_statistics() from public, anon;
grant execute on function public.get_dashboard_statistics() to authenticated;

create or replace function public.get_customer_details(p_customer_id uuid)
returns table (
  customer_id uuid,
  customer_name text,
  phone_number text,
  shirt_quantity bigint,
  pant_quantity bigint,
  shirt_measurement_1 numeric,
  shirt_measurement_2 numeric,
  shirt_measurement_3 numeric,
  shirt_measurement_4 numeric,
  shirt_measurement_5 numeric,
  shirt_measurement_6 numeric,
  shirt_design_type text,
  shirt_inner_pocket boolean,
  shirt_sleeve_type text,
  pant_measurement_1 numeric,
  pant_measurement_2 numeric,
  pant_measurement_3 numeric,
  pant_measurement_4 numeric,
  pant_measurement_5 numeric,
  pant_measurement_6 numeric,
  pant_inner_pocket boolean,
  pant_pocket_position text
)
language sql
security invoker
set search_path = public
stable
as $$
  select
    c.customer_id,
    c.customer_name,
    c.phone_number,
    coalesce(q.shirt_quantity, 0),
    coalesce(q.pant_quantity, 0),
    sp.measurement_1,
    sp.measurement_2,
    sp.measurement_3,
    sp.measurement_4,
    sp.measurement_5,
    sp.measurement_6,
    sp.design_type,
    sp.inner_pocket,
    sp.sleeve_type,
    pp.measurement_1,
    pp.measurement_2,
    pp.measurement_3,
    pp.measurement_4,
    pp.measurement_5,
    pp.measurement_6,
    pp.inner_pocket,
    pp.pocket_position
  from public.customers c
  left join lateral (
    select
      coalesce(sum(og.quantity) filter (where og.garment_type = 'SHIRT'), 0) as shirt_quantity,
      coalesce(sum(og.quantity) filter (where og.garment_type = 'PANT'), 0) as pant_quantity
    from public.orders o
    join public.order_garments og on og.order_id = o.order_id
    where o.customer_id = c.customer_id
  ) q on true
  left join public.customer_measurement_profiles sp
    on sp.customer_id = c.customer_id and sp.garment_type = 'SHIRT'
  left join public.customer_measurement_profiles pp
    on pp.customer_id = c.customer_id and pp.garment_type = 'PANT'
  where c.customer_id = p_customer_id;
$$;

revoke all on function public.get_customer_details(uuid) from public, anon;
grant execute on function public.get_customer_details(uuid) to authenticated;

commit;
