-- Country and delivery estimate on orders, country in the saved delivery details. Run once (safe to re-run).
alter table public.orders add column if not exists country text not null default 'AM';  -- ISO code; 'ZZ' = other country
alter table public.orders add column if not exists delivery jsonb;                      -- estimate the customer confirmed: { service, cost, days: [from, to], weight }; null = no estimate. Not part of `total`.
alter table public.profiles add column if not exists country text;
notify pgrst, 'reload schema';
