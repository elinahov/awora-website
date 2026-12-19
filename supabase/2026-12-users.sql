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
