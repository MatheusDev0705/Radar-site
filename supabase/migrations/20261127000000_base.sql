-- Fase 1: configurações do usuário, municípios e catálogo de nichos.
-- Todas as permissões são explícitas: primeiro revoga, depois concede.

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Configurações de cada usuário ------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  whatsapp text not null default '' check (whatsapp ~ '^(\d{11})?$'),
  signature text not null default '' check (char_length(signature) <= 200),
  default_setup_price_cents integer not null default 0 check (default_setup_price_cents >= 0),
  default_monthly_price_cents integer not null default 0 check (default_monthly_price_cents >= 0),
  monthly_goal_cents integer not null default 0 check (monthly_goal_cents >= 0),
  daily_message_limit integer not null default 20 check (daily_message_limit between 1 and 500),
  response_alert_hours integer not null default 24 check (response_alert_hours between 1 and 720),
  source_osm_enabled boolean not null default true,
  overpass_url text not null default 'https://overpass-api.de/api/interpreter'
    check (overpass_url like 'https://%'),
  overpass_timeout_seconds integer not null default 60
    check (overpass_timeout_seconds between 10 and 180),
  google_daily_limit integer not null default 50 check (google_daily_limit between 0 and 10000),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

create policy "dono lê o perfil" on public.profiles
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "dono cria o perfil" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "dono altera o perfil" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Municípios (referência) ------------------------------------------------------
create table public.municipalities (
  ibge_code integer primary key,
  name text not null,
  search_name text not null,
  uf char(2) not null,
  region text not null,
  rf_code text,
  osm_area_id bigint,
  bbox jsonb,
  boundary jsonb,
  boundary_fetched_at timestamptz
);

create index municipalities_search on public.municipalities (uf, search_name text_pattern_ops);

alter table public.municipalities enable row level security;
revoke all on public.municipalities from anon, authenticated;
grant select on public.municipalities to authenticated;
grant all on public.municipalities to service_role;
create policy "usuário logado lê municípios" on public.municipalities
  for select to authenticated using (true);

-- Catálogo de nichos (referência) ----------------------------------------------
create table public.niches (
  slug text primary key,
  name text not null,
  icon text not null,
  category_slug text not null,
  category_name text not null,
  sort_order integer not null,
  osm_selectors jsonb not null,
  cnae_rules jsonb not null,
  message_templates text[] not null check (cardinality(message_templates) = 3),
  services text[] not null,
  site_template text not null
);

alter table public.niches enable row level security;
revoke all on public.niches from anon, authenticated;
grant select on public.niches to authenticated;
grant all on public.niches to service_role;
create policy "usuário logado lê nichos" on public.niches
  for select to authenticated using (true);

-- Ajustes do usuário em cada nicho ---------------------------------------------
create table public.niche_overrides (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  niche_slug text not null references public.niches (slug) on delete cascade,
  message_templates text[] check (cardinality(message_templates) = 3),
  services text[] check (cardinality(services) <= 20),
  updated_at timestamptz not null default now(),
  primary key (user_id, niche_slug)
);

create trigger niche_overrides_updated_at before update on public.niche_overrides
  for each row execute function public.set_updated_at();

alter table public.niche_overrides enable row level security;
revoke all on public.niche_overrides from anon, authenticated;
grant select, insert, update, delete on public.niche_overrides to authenticated;
grant all on public.niche_overrides to service_role;
create policy "dono gerencia ajustes de nicho" on public.niche_overrides
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
