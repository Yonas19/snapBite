-- SnapBite MVP schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 email text unique,
 full_name text,
 role text not null default 'customer' check(role in ('customer','merchant','admin')),
 business_name text,
 telegram_chat_id text,
 subscription_status text not null default 'inactive' check(subscription_status in ('inactive','trialing','active','past_due','cancelled')),
 subscription_expires_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.products (
 id uuid primary key default gen_random_uuid(),
 merchant_id uuid not null references public.profiles(id) on delete cascade,
 name text not null, description text, category text not null default 'Other',
 original_price numeric(10,2) not null check(original_price > 0),
 discounted_price numeric(10,2) not null check(discounted_price >= 0),
 discount_percent numeric(5,2) not null check(discount_percent between 0 and 99),
 quantity integer not null default 1 check(quantity >= 0),
 image_url text, expires_at date, is_active boolean not null default true,
 created_at timestamptz not null default now()
);
create table if not exists public.orders (
 id uuid primary key default gen_random_uuid(),
 customer_id uuid not null default auth.uid() references public.profiles(id),
 merchant_id uuid not null references public.profiles(id),
 status text not null default 'pending' check(status in ('pending','accepted','preparing','ready','completed','cancelled')),
 total numeric(10,2) not null default 0,
 pickup_code text not null default upper(substr(encode(gen_random_bytes(6),'hex'),1,8)),
 created_at timestamptz not null default now()
);
create table if not exists public.order_items (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.orders(id) on delete cascade,
 product_id uuid not null references public.products(id),
 quantity integer not null default 1 check(quantity > 0),
 unit_price numeric(10,2) not null
);
create table if not exists public.donations (
 id uuid primary key default gen_random_uuid(),
 merchant_id uuid not null references public.profiles(id),
 product_id uuid not null references public.products(id),
 quantity integer not null default 1,
 status text not null default 'available' check(status in ('available','reserved','collected','cancelled')),
 created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.profiles(id,email,full_name,role)
 values(
  new.id,
  new.email,
  coalesce(new.raw_user_meta_data->>'full_name',''),
  case
   when new.raw_user_meta_data->>'role' in ('customer','merchant') then new.raw_user_meta_data->>'role'
   else 'customer'
  end
 )
 on conflict(id) do update
 set email=excluded.email, full_name=excluded.full_name, role=excluded.role;
 return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.donations enable row level security;

create policy "profiles read own" on public.profiles for select to authenticated using(id=auth.uid());
create policy "profiles update own" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy "public can view active products" on public.products for select using(is_active=true or merchant_id=auth.uid());
create policy "merchant creates own products" on public.products for insert to authenticated with check(
 merchant_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='merchant')
);
grant select on table public.profiles to authenticated;
grant select on table public.products to anon, authenticated;
grant select, insert on table public.products to authenticated;
grant select, insert on table public.orders to authenticated;
grant update (status) on table public.orders to authenticated;
grant select, insert on table public.order_items to authenticated;
grant select, insert on table public.donations to authenticated;
grant select on table public.profiles, public.products, public.orders, public.order_items to service_role;
grant insert on table public.profiles to service_role;
grant update (role, telegram_chat_id) on table public.profiles to service_role;
grant insert on table public.products to service_role;
create policy "customer creates own orders" on public.orders for insert to authenticated with check(
 customer_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='customer')
);
create policy "customer and merchant read orders" on public.orders for select to authenticated using(customer_id=auth.uid() or merchant_id=auth.uid());
create policy "merchant updates own orders" on public.orders for update to authenticated
 using(merchant_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='merchant'))
 with check(merchant_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='merchant'));
create policy "customer reads own order items" on public.order_items for select to authenticated using(exists(select 1 from public.orders o where o.id=order_id and (o.customer_id=auth.uid() or o.merchant_id=auth.uid())));
create policy "customer creates order items" on public.order_items for insert to authenticated with check(exists(select 1 from public.orders o where o.id=order_id and o.customer_id=auth.uid()));
create policy "merchant reads donations" on public.donations for select to authenticated using(merchant_id=auth.uid());
create policy "merchant creates donations" on public.donations for insert to authenticated with check(
 merchant_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='merchant')
);

-- Important: production ordering should use a Postgres RPC/Edge Function with row locks
-- to atomically validate stock, compute totals and decrement inventory. The starter UI
-- creates a single-item reservation; do not expose service-role keys to browsers.
