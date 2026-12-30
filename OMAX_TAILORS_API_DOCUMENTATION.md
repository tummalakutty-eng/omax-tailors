# OMAX Tailors API Documentation

## Source of truth

The application uses Supabase Auth, Supabase PostgREST REST tables, and PostgreSQL RPC functions. It does not contain a Django or custom HTTP API server.

The collection was verified against:

- `src/services/supabase.js`
- `src/auth/AuthContext.jsx`
- `src/services/customerService.js`
- `src/services/orderService.js`
- `supabase/migrations/*.sql`

Do not expose or use a Supabase service-role key in Postman or frontend code.

## Environment

Import `OMAX_TAILORS_POSTMAN_ENV.json`, then replace placeholders:

- `supabase_url`: the project URL, for example `https://YOUR_PROJECT_REF.supabase.co`
- `anon_key`: the publishable/anon key
- `owner_email`: owner account email
- `owner_password`: owner account password
- `access_token`: populated by **Authentication → Sign in owner**
- `refresh_token`: populated by sign-in
- `customer_id`: populated by customer/order creation requests
- `order_id`: populated by atomic order creation

`base_url` is included for compatibility and should match `supabase_url`.

## Authentication

All protected requests require:

```http
apikey: {{anon_key}}
Authorization: Bearer {{access_token}}
```

The owner-only RLS policies require the authenticated user to be mapped in `public.app_owner`.

### Implemented authentication operations

| Operation | Method | Path |
|---|---|---|
| Sign in | POST | `/auth/v1/token?grant_type=password` |
| Current user | GET | `/auth/v1/user` |
| Refresh session | POST | `/auth/v1/token?grant_type=refresh_token` |
| Sign out | POST | `/auth/v1/logout` |

The frontend also implements password recovery and password update through Supabase Auth:

- `POST /auth/v1/recover`
- `PUT /auth/v1/user`

Password recovery/update requests require the appropriate Supabase Auth payload and are intentionally omitted from destructive automated runs.

## Protected REST/RPC APIs

### Customers

| Operation | Method | Path |
|---|---|---|
| List/search | GET | `/rest/v1/customers` |
| Create | POST | `/rest/v1/customers` |
| Retrieve | GET | `/rest/v1/customers` with `customer_id=eq.<uuid>` |
| Update | PATCH | `/rest/v1/customers?customer_id=eq.<uuid>` |
| Delete | DELETE | `/rest/v1/customers?customer_id=eq.<uuid>` |

Customer fields:

- `customer_id` UUID, generated
- `customer_name` text, nullable in live schema
- `phone_number` text, nullable
- `created_at` timestamptz
- `updated_at` timestamptz

Duplicate phone numbers are allowed. Do not add uniqueness checks.

### Customer search

The frontend uses PostgREST `or=(customer_name.ilike.%term%,phone_number.ilike.%term%)`, server-side pagination, and:

```http
order=created_at.desc
limit=50
offset=<page offset>
```

### Measurement profiles

| Operation | Method | Path |
|---|---|---|
| Retrieve | GET | `/rest/v1/customer_measurement_profiles?customer_id=eq.<uuid>` |
| Upsert | POST | `/rest/v1/customer_measurement_profiles` with `Prefer: resolution=merge-duplicates,return=representation` |

The primary key is `(customer_id, garment_type)`. Reusable profiles contain one Shirt and/or one Pant profile.

Allowed values:

- Shirt `design_type`: `CROSS`, `PLAIN`
- Sleeve: `HALF`, `FULL`
- Pant `pocket_position`: `FRONT`, `SIDE`
- Inner pocket: boolean `true`/`false`
- Measurements 1–6: nullable numeric quarter-inch values

### Dashboard

| Operation | Method | Path |
|---|---|---|
| Statistics | POST | `/rest/v1/rpc/get_dashboard_statistics` |

No parameters.

Response:

```json
[
  {
    "total_customers": 6,
    "total_shirt_quantity": 3,
    "total_pant_quantity": 1
  }
]
```

### Customer details

| Operation | Method | Path |
|---|---|---|
| Combined details | POST | `/rest/v1/rpc/get_customer_details` |

Body:

```json
{
  "p_customer_id": "uuid"
}
```

The response contains customer fields, summed Shirt/Pant quantities, and reusable profile measurements/options.

### Orders

| Operation | Method | Path |
|---|---|---|
| List | GET | `/rest/v1/orders` |
| Retrieve | GET | `/rest/v1/orders?order_id=eq.<uuid>` |
| Update status | PATCH | `/rest/v1/orders?order_id=eq.<uuid>` |
| Existing atomic order creation | POST | `/rest/v1/rpc/create_order_atomic` |
| Atomic customer/order creation | POST | `/rest/v1/rpc/create_customer_order_atomic` |

`create_order_atomic` parameters:

- `p_customer_id uuid`
- `p_order_date timestamptz`
- `p_delivery_date date`
- `p_order_status varchar`
- `p_total_amount numeric`
- `p_notes text`
- `p_garments jsonb`
- `p_payment_amount numeric`
- `p_payment_method varchar`
- `p_payment_date timestamptz`
- `p_payment_notes text`
- `p_allow_overpayment boolean`

`create_customer_order_atomic` parameters:

- `p_customer_name text`
- `p_phone_number text`
- `p_garments jsonb`
- `p_order_date timestamptz`
- `p_order_status varchar`
- `p_notes text`

Garment entries use:

```json
{
  "garment_type": "SHIRT",
  "quantity": 3,
  "measurements": {
    "measurement_1": 38,
    "measurement_2": 32,
    "measurement_3": null,
    "measurement_4": null,
    "measurement_5": null,
    "measurement_6": null,
    "inner_pocket": "Yes",
    "design_type": "CROSS",
    "sleeve_type": "FULL"
  }
}
```

For Pant, use `pocket_position` instead of `design_type` and `sleeve_type`.

## Postman import

1. Open Postman.
2. Choose **Import**.
3. Import `OMAX_TAILORS_API_COLLECTION.json`.
4. Import `OMAX_TAILORS_POSTMAN_ENV.json`.
5. Select **OMAX Tailors**.
6. Replace placeholder URL/key and owner credentials.
7. Run **Authentication → Sign in owner** first.

## Recommended testing order

1. Sign in owner.
2. Dashboard statistics.
3. Customer list and searches.
4. Customer details.
5. Shirt-only order.
6. Pant-only order.
7. Atomic both-garment order.
8. Measurement profile save/update.
9. Retrieve order and verify snapshot measurements.
10. Negative/validation requests.
11. Anonymous unauthorized request.

Do not run destructive delete tests unless the test environment explicitly permits it.
