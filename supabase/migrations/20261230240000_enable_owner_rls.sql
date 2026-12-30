begin;

alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_garments enable row level security;
alter table public.shirt_measurements enable row level security;
alter table public.pant_measurements enable row level security;
alter table public.payments enable row level security;

commit;
