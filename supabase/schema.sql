-- Awora catalog schema (MVP: public read-only catalog, no orders or auth yet).
-- Run in the Supabase SQL editor, txxhen run seed.sql (generate it with `npm run seed:sql`).

create table if not exists public.colors (
  id text primary key,
  hex text not null,
  name jsonb not null,              -- {"en": "...", "hy": "..."}
  sort int not null default 0
);

create table if not exists public.combos (
  id text primary key,
  name jsonb not null,
  base text not null references public.colors(id),
  pattern text not null references public.colors(id),
  accent text not null references public.colors(id),
  sort int not null default 0
);

create table if not exists public.collections (
  id text primary key,
  name jsonb not null,
  color text, -- brand swatch token (ivory, petal, butter…), not a filament color
  sort int not null default 0
);

create table if not exists public.products (
  slug text primary key,
  category text not null check (category in ('cover', 'outline', 'decor', 'item')),
  kind text not null check (kind in ('cover', 'outline', 'tray', 'frame', 'mirror', 'item')),
  collection text references public.collections(id),
  name jsonb not null,
  blurb jsonb not null,
  defaults jsonb not null,          -- starting configuration, see src/lib/config.js
  tags text[] not null default '{}',
  details jsonb not null default '{}', -- photo products (kind 'item'): price, images, parts, dims, material, includes
  published boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- Public read access for the storefront; writes only through the dashboard / service role.
alter table public.colors enable row level security;
alter table public.combos enable row level security;
alter table public.collections enable row level security;
alter table public.products enable row level security;

drop policy if exists "public read colors" on public.colors;
drop policy if exists "public read combos" on public.combos;
drop policy if exists "public read collections" on public.collections;
drop policy if exists "public read products" on public.products;
create policy "public read colors" on public.colors for select using (true);
create policy "public read combos" on public.combos for select using (true);
create policy "public read collections" on public.collections for select using (true);
create policy "public read products" on public.products for select using (published);

-- ─────────────────────────────────────────────────────────────────────────────
-- Accounts, admin, pricing and orders
-- Auth: Supabase Auth, email + password (Authentication → Providers → Email).
-- Promote an admin after they sign up:
--   insert into public.admins (user_id) select id from auth.users where email = 'you@example.com'
--   on conflict do nothing;

create table if not exists public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- no client policies: admins are managed with SQL only

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to anon, authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text, phone text, city text, address text,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "own profile read" on public.profiles;
drop policy if exists "own profile insert" on public.profiles;
drop policy if exists "own profile update" on public.profiles;
create policy "own profile read" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "own profile insert" on public.profiles for insert with check (id = auth.uid());
create policy "own profile update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- Key/value settings. 'pricing' = { coverFirst, coverExtra, lever, shapes:{id:n}, patterns:{id:n}, sizes:{kind:{id:n}}, outline:{first, extra, shapes:{id:n}} } in AMD.
create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.settings enable row level security;
drop policy if exists "public read settings" on public.settings;
drop policy if exists "admin write settings" on public.settings;
create policy "public read settings" on public.settings for select using (true);
create policy "admin write settings" on public.settings for all using (public.is_admin()) with check (public.is_admin());

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigserial unique,
  user_id uuid references auth.users on delete set null,
  name text not null,
  phone text not null,
  email text not null,
  city text not null,
  address text not null,
  note text,
  lang text not null default 'hy',
  items jsonb not null,             -- [{ slug, name, config, code, qty, price }]
  total int not null,
  status text not null default 'new' check (status in ('new', 'confirmed', 'in_production', 'shipped', 'delivered', 'cancelled')),
  admin_note text,
  ip text,
  created_at timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_user_idx on public.orders (user_id);
alter table public.orders enable row level security;
drop policy if exists "own or admin read orders" on public.orders;
drop policy if exists "admin update orders" on public.orders;
drop policy if exists "admin delete orders" on public.orders;
-- No insert policy: orders are created only by /api/order with the service role (prices are recomputed there).
create policy "own or admin read orders" on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy "admin update orders" on public.orders for update using (public.is_admin()) with check (public.is_admin());
create policy "admin delete orders" on public.orders for delete using (public.is_admin());

-- Admins edit the catalog from /admin.
drop policy if exists "admin write colors" on public.colors;
drop policy if exists "admin write combos" on public.combos;
drop policy if exists "admin write collections" on public.collections;
drop policy if exists "admin write products" on public.products;
create policy "admin write colors" on public.colors for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write combos" on public.combos for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write collections" on public.collections for all using (public.is_admin()) with check (public.is_admin());
create policy "admin write products" on public.products for all using (public.is_admin()) with check (public.is_admin());

-- Migration (safe to re-run): allow outline frames on databases created before they existed.
-- Also allows photo products (kind/category 'item', e.g. the Christmas collection), with tags and details.
alter table public.products drop constraint if exists products_category_check;
alter table public.products add constraint products_category_check check (category in ('cover', 'outline', 'decor', 'item'));
alter table public.products drop constraint if exists products_kind_check;
alter table public.products add constraint products_kind_check check (kind in ('cover', 'outline', 'tray', 'frame', 'mirror', 'item'));
alter table public.products add column if not exists tags text[] not null default '{}';  -- e.g. {christmas}: picks the pages a product shows on
alter table public.products add column if not exists details jsonb not null default '{}'; -- photo products: price, images, parts, dims, material, includes

-- Migration (safe to re-run): how the customer wants to be contacted (whatsapp, telegram, call).
alter table public.orders add column if not exists contact_via text check (contact_via in ('whatsapp', 'telegram', 'call'));

-- Migration (safe to re-run): colors can be marked "available soon" (shown greyed out, can't be ordered).
alter table public.colors add column if not exists available boolean not null default true;

-- Migration (safe to re-run): a collection's color is a brand swatch token (CSS var name), not a filament color id.
alter table public.collections drop constraint if exists collections_color_fkey;

-- ─────────────────────────────────────────────────────────────────────────────
-- Gift cards (safe to re-run). Issued in /admin/gifts; the recipient opens /:lang/gift?code=…;
-- the code is redeemed at checkout by /api/order (service role) through redeem_gift_card().
create table if not exists public.gift_cards (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,                 -- AW-XXXX-XXXX, upper case
  amount int not null check (amount > 0),    -- original value, AMD
  balance int not null check (balance >= 0), -- what is left, AMD
  to_name text, to_email text, from_name text, message text,
  lang text not null default 'hy' check (lang in ('hy', 'en')),
  status text not null default 'active' check (status in ('active', 'void')),
  expires_at date,                           -- last day it can be used; null = no end date
  sent_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now()
);
alter table public.gift_cards enable row level security;
drop policy if exists "admin all gift cards" on public.gift_cards;
-- Admins only. Customers never read the table: /api/gift returns one card's public fields by its code.
create policy "admin all gift cards" on public.gift_cards for all using (public.is_admin()) with check (public.is_admin());

alter table public.orders add column if not exists gift_code text;
alter table public.orders add column if not exists gift_amount int not null default 0; -- taken off `total`; the customer pays total - gift_amount

-- Takes up to p_max off a card in one locked step. Returns no row when the code can't be used.
create or replace function public.redeem_gift_card(p_code text, p_max int)
returns table (code text, applied int, balance int)
language plpgsql security definer set search_path = public as $$
declare g public.gift_cards;
begin
  select * into g from public.gift_cards where gift_cards.code = upper(trim(p_code)) for update;
  if not found or g.status <> 'active' or g.balance <= 0 or (g.expires_at is not null and g.expires_at < current_date) then return; end if;
  applied := least(g.balance, greatest(p_max, 0));
  update public.gift_cards set balance = g.balance - applied where id = g.id;
  code := g.code; balance := g.balance - applied;
  return next;
end $$;

-- Gives an amount back (the order failed to save).
create or replace function public.refund_gift_card(p_code text, p_amount int) returns void
language sql security definer set search_path = public as $$
  update public.gift_cards set balance = least(amount, balance + greatest(p_amount, 0)) where code = upper(trim(p_code));
$$;

revoke execute on function public.redeem_gift_card(text, int) from public, anon, authenticated;
revoke execute on function public.refund_gift_card(text, int) from public, anon, authenticated;
grant execute on function public.redeem_gift_card(text, int) to service_role;
grant execute on function public.refund_gift_card(text, int) to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- Customer activity for the admin Users page (safe to re-run).
-- Only signed-in customers are tracked: guests have no account to attach visits to.
-- The site writes through track_visit() / save_cart() (security definer, own row only);
-- admins read the table; /api/stats ('users') joins it with accounts and orders.
create table if not exists public.user_activity (
  user_id uuid primary key references auth.users on delete cascade,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  visits int not null default 0,        -- a visit = opening the site after 30+ minutes away
  page_views int not null default 0,
  last_path text,
  last_lang text,
  device text,                          -- e.g. 'iPhone · Safari'
  cart jsonb not null default '[]',     -- [{ slug, code, qty, price }] as the customer's cart holds it now
  cart_count int not null default 0,    -- pieces
  cart_value int not null default 0,    -- AMD
  cart_updated_at timestamptz
);
alter table public.user_activity enable row level security;
drop policy if exists "admin read activity" on public.user_activity;
create policy "admin read activity" on public.user_activity for select using (public.is_admin());

create or replace function public.track_visit(p_path text, p_lang text, p_device text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.user_activity as a (user_id, visits, page_views, last_path, last_lang, device)
  values (auth.uid(), 1, 1, left(p_path, 200), left(p_lang, 5), left(p_device, 60))
  on conflict (user_id) do update set
    visits = a.visits + case when a.last_seen_at < now() - interval '30 minutes' then 1 else 0 end,
    page_views = a.page_views + 1,
    last_seen_at = now(),
    last_path = excluded.last_path,
    last_lang = excluded.last_lang,
    device = coalesce(excluded.device, a.device);
end $$;

create or replace function public.save_cart(p_items jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare items jsonb;
begin
  if auth.uid() is null then return; end if;
  items := case when jsonb_typeof(p_items) = 'array' and jsonb_array_length(p_items) <= 60 then p_items else '[]'::jsonb end;
  insert into public.user_activity as a (user_id, cart, cart_count, cart_value, cart_updated_at)
  select auth.uid(), items,
         coalesce(sum(greatest((i->>'qty')::int, 0)), 0),
         coalesce(sum(greatest((i->>'qty')::int, 0) * greatest((i->>'price')::int, 0)), 0),
         now()
  from jsonb_array_elements(items) i
  on conflict (user_id) do update set
    cart = excluded.cart, cart_count = excluded.cart_count, cart_value = excluded.cart_value, cart_updated_at = now();
end $$;

grant execute on function public.track_visit(text, text, text) to authenticated;
grant execute on function public.save_cart(jsonb) to authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- Country and delivery estimate on orders, country in the saved delivery details. Run once (safe to re-run).
alter table public.orders add column if not exists country text not null default 'AM';  -- ISO code; 'ZZ' = other country
alter table public.orders add column if not exists delivery jsonb;                      -- estimate the customer confirmed: { service, cost, days: [from, to], weight }; null = no estimate. Not part of `total`.
alter table public.profiles add column if not exists country text;
notify pgrst, 'reload schema';
