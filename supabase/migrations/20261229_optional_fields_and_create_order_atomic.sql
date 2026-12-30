begin;

alter table public.customers
  alter column customer_name drop not null,
  alter column phone_number drop not null;

alter table public.shirt_measurements
  alter column measurement_1 drop not null,
  alter column measurement_2 drop not null,
  alter column measurement_3 drop not null,
  alter column measurement_4 drop not null,
  alter column measurement_5 drop not null,
  alter column measurement_6 drop not null,
  alter column design_type drop not null,
  alter column inner_pocket drop not null,
  alter column sleeve_type drop not null;

alter table public.pant_measurements
  alter column measurement_1 drop not null,
  alter column measurement_2 drop not null,
  alter column measurement_3 drop not null,
  alter column measurement_4 drop not null,
  alter column measurement_5 drop not null,
  alter column measurement_6 drop not null,
  alter column inner_pocket drop not null,
  alter column pocket_position drop not null;

create or replace function public.create_order_atomic(
  p_customer_id uuid,
  p_order_date timestamptz default null,
  p_delivery_date date default null,
  p_order_status varchar default 'PENDING',
  p_total_amount numeric default null,
  p_notes text default null,
  p_garments jsonb default '[]'::jsonb,
  p_payment_amount numeric default null,
  p_payment_method varchar default null,
  p_payment_date timestamptz default null,
  p_payment_notes text default null,
  p_allow_overpayment boolean default false
)
returns table (
  created_order_id uuid,
  created_order_number bigint
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_order_id uuid;
  v_order_number bigint;
  v_total_amount numeric;
  v_garment_id uuid;
  v_garment jsonb;
  v_measurements jsonb;
  v_garment_type varchar;
  v_customer_exists boolean;
  v_measurement_text text;
  v_measurement_value numeric;
  v_measurement_number integer;
  v_inner_pocket text;
  v_status varchar;
begin
  if p_customer_id is null then
    raise exception 'A valid customer is required.';
  end if;

  select exists (
    select 1
    from public.customers
    where customers.customer_id = p_customer_id
  )
  into v_customer_exists;

  if not v_customer_exists then
    raise exception 'Customer % does not exist.', p_customer_id;
  end if;

  v_status := upper(coalesce(trim(p_order_status), 'PENDING'));
  if v_status not in ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'DELIVERED', 'CANCELLED') then
    raise exception 'Invalid order status: %', v_status;
  end if;

  v_total_amount := coalesce(p_total_amount, 0);
  if v_total_amount < 0 then
    raise exception 'Total amount must be a non-negative amount.';
  end if;

  if p_garments is null
     or jsonb_typeof(p_garments) <> 'array'
     or jsonb_array_length(p_garments) = 0 then
    raise exception 'At least one garment is required.';
  end if;

  if p_payment_amount is not null then
    if p_payment_amount <= 0 then
      raise exception 'Payment amount must be positive.';
    end if;

    if upper(coalesce(trim(p_payment_method), '')) not in (
      'CASH',
      'UPI',
      'CARD',
      'BANK_TRANSFER',
      'OTHER'
    ) then
      raise exception 'A valid payment method is required for a payment.';
    end if;

    if not coalesce(p_allow_overpayment, false)
       and p_payment_amount > v_total_amount then
      raise exception 'Payment amount exceeds the order total.';
    end if;
  end if;

  insert into public.orders (
    customer_id,
    order_date,
    delivery_date,
    order_status,
    total_amount,
    notes
  )
  values (
    p_customer_id,
    coalesce(p_order_date, now()),
    p_delivery_date,
    v_status,
    v_total_amount,
    nullif(trim(coalesce(p_notes, '')), '')
  )
  returning orders.order_id, orders.order_number
  into v_order_id, v_order_number;

  for v_garment in
    select value
    from jsonb_array_elements(p_garments)
  loop
    v_garment_type := upper(trim(coalesce(v_garment->>'garment_type', '')));
    v_measurements := v_garment->'measurements';

    if v_garment_type not in ('SHIRT', 'PANT') then
      raise exception 'Invalid garment type: %. Must be SHIRT or PANT.', v_garment_type;
    end if;

    if v_measurements is null then
      v_measurements := '{}'::jsonb;
    elsif jsonb_typeof(v_measurements) <> 'object' then
      raise exception 'Measurements for garment % must be a JSON object.', v_garment_type;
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

    insert into public.order_garments (
      order_id,
      garment_type
    )
    values (
      v_order_id,
      v_garment_type
    )
    returning order_garments.garment_id
    into v_garment_id;

    if v_garment_type = 'SHIRT' then
      v_inner_pocket := v_measurements->>'inner_pocket';
      if v_inner_pocket is not null
         and btrim(v_inner_pocket) <> ''
         and lower(btrim(v_inner_pocket)) not in ('true', 'false') then
        raise exception 'Shirt inner_pocket must be true or false.';
      end if;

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
      values (
        v_garment_id,
        nullif(btrim(coalesce(v_measurements->>'measurement_1', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_2', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_3', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_4', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_5', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_6', '')), '')::numeric,
        nullif(upper(btrim(coalesce(v_measurements->>'design_type', ''))), ''),
        case
          when v_inner_pocket is null or btrim(v_inner_pocket) = '' then null
          else lower(btrim(v_inner_pocket))::boolean
        end,
        nullif(upper(btrim(coalesce(v_measurements->>'sleeve_type', ''))), '')
      );
    else
      v_inner_pocket := v_measurements->>'inner_pocket';
      if v_inner_pocket is not null
         and btrim(v_inner_pocket) <> ''
         and lower(btrim(v_inner_pocket)) not in ('true', 'false') then
        raise exception 'Pant inner_pocket must be true or false.';
      end if;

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
      values (
        v_garment_id,
        nullif(btrim(coalesce(v_measurements->>'measurement_1', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_2', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_3', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_4', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_5', '')), '')::numeric,
        nullif(btrim(coalesce(v_measurements->>'measurement_6', '')), '')::numeric,
        case
          when v_inner_pocket is null or btrim(v_inner_pocket) = '' then null
          else lower(btrim(v_inner_pocket))::boolean
        end,
        nullif(upper(btrim(coalesce(v_measurements->>'pocket_position', ''))), '')
      );
    end if;
  end loop;

  if p_payment_amount is not null then
    insert into public.payments (
      order_id,
      amount,
      payment_method,
      payment_date,
      notes
    )
    values (
      v_order_id,
      p_payment_amount,
      upper(trim(p_payment_method)),
      coalesce(p_payment_date, now()),
      nullif(trim(coalesce(p_payment_notes, '')), '')
    );
  end if;

  return query
  select v_order_id, v_order_number;
end;
$$;

revoke execute on function public.create_order_atomic(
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
) from public;

revoke execute on function public.create_order_atomic(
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
) from anon;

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
