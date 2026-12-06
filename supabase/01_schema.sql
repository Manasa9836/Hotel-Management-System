-- =====================================================================
-- Hotel Revenue Management System — database schema (Supabase / PostgreSQL)
-- Run this ONCE in: Supabase Dashboard -> SQL Editor -> New query -> Run
--
-- What it creates
--   profiles          one row per staff member (name, username, role)
--   room_bookings     Floor 1  Rooms
--   service_charges   Floor 2  Services
--   expenses          Floor 3  Expenses
--   food_orders       Floor 4  Dining
--   + Row Level Security (RLS) so each role can only do what the app allows
-- =====================================================================

-- ---------- 1. Roles ----------
create type public.user_role as enum ('admin', 'frontdesk', 'accountant');

-- ---------- 2. Staff profiles ----------
-- Supabase Auth (auth.users) stores the email + password hash.
-- This table adds the things the app needs: display name, username, role.
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  name       text not null check (length(trim(name)) > 0),
  username   text not null unique check (username = lower(username) and length(username) >= 3),
  role       public.user_role not null,
  created_at timestamptz not null default now()
);

-- Returns the role of the signed-in user. SECURITY DEFINER lets it read
-- profiles without being blocked by profiles' own RLS (avoids a loop).
-- (Named app_role because current_role is a reserved SQL word.)
create or replace function public.app_role()
returns public.user_role
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

revoke all on function public.app_role() from public, anon;
grant execute on function public.app_role() to authenticated;

-- ---------- 3. Record tables ----------
-- "amount" on rooms and food is calculated by the database itself
-- (nights x rate, qty x price), so it can never be wrong or faked.

create table public.room_bookings (
  id              uuid primary key default gen_random_uuid(),
  entry_date      date not null default current_date,           -- check-in date
  guest           text not null check (length(trim(guest)) > 0),
  room_no         text not null check (length(trim(room_no)) > 0),
  room_type       text not null check (room_type in ('Standard', 'Deluxe', 'Suite', 'Family')),
  nights          integer not null check (nights >= 1),
  rate            numeric(10, 2) not null check (rate >= 0),    -- per night
  amount          numeric(12, 2) generated always as (nights * rate) stored,
  created_by      uuid references public.profiles (id) on delete set null,
  created_by_name text,
  created_role    public.user_role,
  created_at      timestamptz not null default now()
);

create table public.food_orders (
  id              uuid primary key default gen_random_uuid(),
  entry_date      date not null default current_date,
  item            text not null check (length(trim(item)) > 0),
  category        text not null check (category in ('Breakfast', 'Lunch', 'Dinner', 'Beverages', 'Snacks')),
  order_type      text not null check (order_type in ('Dine-in', 'Room delivery', 'Takeaway')),
  qty             integer not null check (qty >= 1),
  price           numeric(10, 2) not null check (price >= 0),   -- per unit
  amount          numeric(12, 2) generated always as (qty * price) stored,
  created_by      uuid references public.profiles (id) on delete set null,
  created_by_name text,
  created_role    public.user_role,
  created_at      timestamptz not null default now()
);

create table public.service_charges (
  id              uuid primary key default gen_random_uuid(),
  entry_date      date not null default current_date,
  service         text not null check (service in ('Laundry', 'Spa', 'Room Service', 'Airport Transfer', 'Gym', 'Other')),
  guest           text not null check (length(trim(guest)) > 0),
  room_no         text,
  amount          numeric(12, 2) not null check (amount >= 0),
  created_by      uuid references public.profiles (id) on delete set null,
  created_by_name text,
  created_role    public.user_role,
  created_at      timestamptz not null default now()
);

create table public.expenses (
  id              uuid primary key default gen_random_uuid(),
  entry_date      date not null default current_date,
  category        text not null check (category in
                    ('Salaries', 'Electricity', 'Maintenance', 'Food Supplies', 'Water', 'Housekeeping', 'Marketing', 'Other')),
  description     text not null check (length(trim(description)) > 0),
  paid_to         text,
  amount          numeric(12, 2) not null check (amount >= 0),
  created_by      uuid references public.profiles (id) on delete set null,
  created_by_name text,
  created_role    public.user_role,
  created_at      timestamptz not null default now()
);

-- Reports and calendars filter by date a lot.
create index on public.room_bookings   (entry_date);
create index on public.food_orders     (entry_date);
create index on public.service_charges (entry_date);
create index on public.expenses        (entry_date);

-- ---------- 4. "Added by" is filled in by the database ----------
-- When a signed-in user inserts a row, the database stamps who they are.
-- The browser cannot lie about it. (SQL-editor inserts keep whatever you give.)
create or replace function public.stamp_creator()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare p public.profiles;
begin
  if auth.uid() is not null then
    select * into p from public.profiles where id = auth.uid();
    new.created_by      := auth.uid();
    new.created_by_name := p.name;
    new.created_role    := p.role;
  end if;
  return new;
end $$;

create trigger stamp_creator before insert on public.room_bookings   for each row execute function public.stamp_creator();
create trigger stamp_creator before insert on public.food_orders     for each row execute function public.stamp_creator();
create trigger stamp_creator before insert on public.service_charges for each row execute function public.stamp_creator();
create trigger stamp_creator before insert on public.expenses        for each row execute function public.stamp_creator();

-- ---------- 5. Row Level Security ----------
-- Same rules as ROLES in app.js:
--   Admin       everything
--   Front desk  rooms, services, dining: view / add / delete
--   Accountant  expenses: view / add / delete;
--               rooms, services, dining: VIEW only (Profit & Reports need totals)
-- There are no UPDATE policies because the app has no "edit" button.

alter table public.profiles        enable row level security;
alter table public.room_bookings   enable row level security;
alter table public.food_orders     enable row level security;
alter table public.service_charges enable row level security;
alter table public.expenses        enable row level security;

-- profiles: you can read your own row; admin can read everyone.
-- Adding / removing staff is done with the service-role key (Stage 4), never from the browser.
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.app_role() = 'admin');

-- Revenue tables: all three roles can view; admin + front desk can add / delete.
do $$
declare t text;
begin
  foreach t in array array['room_bookings', 'food_orders', 'service_charges'] loop
    execute format($f$create policy "%1$s: view" on public.%1$I
      for select to authenticated
      using (public.app_role() in ('admin', 'frontdesk', 'accountant'))$f$, t);
    execute format($f$create policy "%1$s: add" on public.%1$I
      for insert to authenticated
      with check (public.app_role() in ('admin', 'frontdesk'))$f$, t);
    execute format($f$create policy "%1$s: delete" on public.%1$I
      for delete to authenticated
      using (public.app_role() in ('admin', 'frontdesk'))$f$, t);
  end loop;
end $$;

-- Expenses: front desk cannot see them at all.
create policy "expenses: view" on public.expenses
  for select to authenticated using (public.app_role() in ('admin', 'accountant'));
create policy "expenses: add" on public.expenses
  for insert to authenticated with check (public.app_role() in ('admin', 'accountant'));
create policy "expenses: delete" on public.expenses
  for delete to authenticated using (public.app_role() in ('admin', 'accountant'));

-- Signed-out visitors (the "anon" key) get nothing.
revoke all on public.profiles, public.room_bookings, public.food_orders,
              public.service_charges, public.expenses from anon;
