-- Fase 8: dados abertos do CNPJ e geocodificação sob demanda.

alter table public.profiles add column source_cnpj_enabled boolean not null default false;
alter table public.businesses
  add column email_accountant boolean not null default false,
  add column geocoded_at timestamptz;

-- Busca no estado inteiro não tem um município só.
alter table public.searches alter column ibge_code drop not null;
alter table public.searches add constraint searches_place
  check (ibge_code is not null or region->>'type' = 'state');

-- Base pública, carregada pelo script na máquina do dono. Só leitura no app.
create table public.cnpj_establishments (
  cnpj text primary key check (cnpj ~ '^[0-9A-Z]{14}$'),
  root text not null,
  name text not null,
  legal_name text,
  niche_slugs text[] not null,
  main_cnae text not null,
  uf char(2) not null,
  ibge_code integer not null,
  street text,
  house_number text,
  complement text,
  neighborhood text,
  neighborhood_key text,
  postcode text,
  phones text[] not null default '{}',
  accountant_phones text[] not null default '{}',
  email text,
  accountant_email boolean not null default false,
  opened_on date,
  root_branches integer not null default 1,
  name_companies integer not null default 1,
  reference text not null
);
create index cnpj_city on public.cnpj_establishments (ibge_code, opened_on desc);
create index cnpj_state on public.cnpj_establishments (uf, opened_on desc);
create index cnpj_niches on public.cnpj_establishments using gin (niche_slugs);

alter table public.cnpj_establishments enable row level security;
revoke all on public.cnpj_establishments from anon, authenticated;
grant select on public.cnpj_establishments to authenticated;
grant all on public.cnpj_establishments to service_role;
create policy "usuário logado lê a base pública" on public.cnpj_establishments
  for select to authenticated using (true);

-- Geocodificação (Nominatim): cache e fila de uma requisição por segundo.
create table public.geocode_cache (
  query text primary key,
  lat double precision,
  lon double precision,
  created_at timestamptz not null default now()
);
create table public.geocode_throttle (
  id boolean primary key default true check (id),
  last_at timestamptz not null default 'epoch',
  day date not null default current_date,
  used integer not null default 0
);
insert into public.geocode_throttle default values;
alter table public.geocode_cache enable row level security;
alter table public.geocode_throttle enable row level security;
revoke all on public.geocode_cache, public.geocode_throttle from anon, authenticated;
grant all on public.geocode_cache, public.geocode_throttle to service_role;

/** Reserva a vez de consultar: "ok", "wait" (menos de 1,1 s) ou "daily". */
create function public.take_geocode_slot(p_daily integer)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.geocode_throttle;
  v_day date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  select * into v from public.geocode_throttle for update;
  if v.day = v_day and v.used >= p_daily then
    return 'daily';
  end if;
  if clock_timestamp() - v.last_at < interval '1100 milliseconds' then
    return 'wait';
  end if;
  update public.geocode_throttle set
    last_at = clock_timestamp(), day = v_day,
    used = case when v.day = v_day then v.used + 1 else 1 end
  where id;
  return 'ok';
end $$;

-- Funções da busca, agora com mais de uma fonte ----------------------------------

create or replace function public.business_to_json(b public.businesses)
returns jsonb language sql stable set search_path = '' as $$
  select to_jsonb(b) - 'user_id' || jsonb_build_object(
    'city_name', (select m.name from public.municipalities m where m.ibge_code = b.ibge_code),
    'uf', (select m.uf from public.municipalities m where m.ibge_code = b.ibge_code),
    'phones', coalesce((
      select jsonb_agg(jsonb_build_object(
        'national', p.national, 'is_mobile', p.is_mobile, 'inferred', p.inferred, 'accountant', p.accountant
      ) order by p.position, p.national)
      from public.business_phones p where p.business_id = b.id), '[]'::jsonb),
    'external_ids', coalesce((
      select jsonb_agg(s.source || ':' || s.external_id order by s.source, s.external_id)
      from public.business_sources s where s.business_id = b.id), '[]'::jsonb),
    'lead', (
      select jsonb_build_object('id', l.id, 'status', l.status)
      from public.leads l where l.business_id = b.id),
    'preview_code', (
      select s.preview_code from public.sites s
      join public.leads l on l.id = s.lead_id
      where l.business_id = b.id and s.active and (s.expires_at is null or s.expires_at > now())),
    'blocked', public.is_blocked(b.id)
  )
$$;

create or replace function public.create_search(
  p_ibge integer, p_region jsonb, p_items jsonb, p_force boolean default false)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_search uuid;
  v_item uuid;
  v_old public.search_items;
  r record;
begin
  insert into public.searches (ibge_code, niche_slugs, region)
  values (p_ibge, array(select distinct x->>'niche_slug' from jsonb_array_elements(p_items) x), p_region)
  returning id into v_search;

  for r in
    select x->>'niche_slug' as niche, x->>'cache_key' as key, coalesce(x->>'source', 'osm') as source
    from jsonb_array_elements(p_items) x
  loop
    v_old := null;
    if not p_force then
      select * into v_old from public.search_items
      where cache_key = r.key and status = 'done' and expires_at > now()
      order by fetched_at desc limit 1;
    end if;

    insert into public.search_items
      (search_id, niche_slug, source, cache_key, status, found, from_cache, fetched_at, expires_at)
    values (v_search, r.niche, r.source, r.key,
      case when v_old.id is null then 'pending' else 'done' end,
      coalesce(v_old.found, 0), v_old.id is not null, v_old.fetched_at, v_old.expires_at)
    returning id into v_item;

    if v_old.id is not null then
      insert into public.search_results (item_id, business_id)
      select v_item, business_id from public.search_results where item_id = v_old.id;
    end if;
  end loop;
  return v_search;
end $$;

create or replace function public.save_businesses_unchecked(p_search uuid, p_businesses jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  item jsonb;
  rec public.businesses;
begin
  if not exists (select 1 from public.searches where id = p_search) then
    raise exception 'busca não encontrada' using errcode = 'P0002';
  end if;

  for item in select * from jsonb_array_elements(p_businesses)
  loop
    rec := jsonb_populate_record(null::public.businesses, item);
    insert into public.businesses (
      id, ibge_code, niche_slug, name, street, house_number, complement, neighborhood, postcode,
      lat, lon, email, email_accountant, website, links, cnpj, opened_on, site_class, site_reason,
      domain_checked_at, is_chain, chain_reason, score, score_parts, sources)
    values (
      rec.id, rec.ibge_code, rec.niche_slug, rec.name, rec.street, rec.house_number, rec.complement,
      rec.neighborhood, rec.postcode, rec.lat, rec.lon, rec.email,
      coalesce(rec.email_accountant, false), rec.website,
      coalesce(rec.links, '{}'), rec.cnpj, rec.opened_on, rec.site_class, rec.site_reason,
      rec.domain_checked_at, coalesce(rec.is_chain, false), rec.chain_reason,
      coalesce(rec.score, 0), coalesce(rec.score_parts, '[]'), rec.sources)
    on conflict (id) do update set
      name = excluded.name, street = excluded.street, house_number = excluded.house_number,
      complement = excluded.complement, neighborhood = excluded.neighborhood,
      postcode = excluded.postcode, lat = excluded.lat, lon = excluded.lon, email = excluded.email,
      email_accountant = excluded.email_accountant,
      website = excluded.website, links = excluded.links, cnpj = excluded.cnpj,
      opened_on = excluded.opened_on, site_class = excluded.site_class,
      site_reason = excluded.site_reason, domain_checked_at = excluded.domain_checked_at,
      is_chain = excluded.is_chain, chain_reason = excluded.chain_reason,
      score = excluded.score, score_parts = excluded.score_parts, sources = excluded.sources;

    delete from public.business_phones where business_id = rec.id;
    insert into public.business_phones
      (business_id, national, is_mobile, inferred, accountant, hash, position)
    select rec.id, p->>'national', (p->>'is_mobile')::boolean,
      coalesce((p->>'inferred')::boolean, false), coalesce((p->>'accountant')::boolean, false),
      p->>'hash', (ord - 1)::integer
    from jsonb_array_elements(item->'phones') with ordinality as x(p, ord)
    on conflict do nothing;

    insert into public.business_sources (source, external_id, business_id, hash, data, fetched_at)
    select s->>'source', s->>'external_id', rec.id, s->>'hash', coalesce(s->'data', '{}'), now()
    from jsonb_array_elements(item->'new_sources') s
    on conflict (user_id, source, external_id) do update
      set business_id = excluded.business_id, data = excluded.data, fetched_at = excluded.fetched_at;

    insert into public.search_results (item_id, business_id)
    select i.id, rec.id from public.search_items i
    where i.search_id = p_search
      and i.niche_slug in (select jsonb_array_elements_text(item->'niche_slugs'))
      and i.source in (select s->>'source' from jsonb_array_elements(item->'new_sources') s)
    on conflict do nothing;
  end loop;
end $$;

drop function public.finish_search(uuid, text);

/** Encerra os itens pendentes de uma fonte (ou de todas). */
create function public.finish_search(p_search uuid, p_error text default null, p_source text default null)
returns void language sql set search_path = '' as $$
  update public.search_items i set
    status = case when p_error is null then 'done' else 'error' end,
    error = p_error,
    found = (select count(*) from public.search_results r where r.item_id = i.id),
    fetched_at = case when p_error is null then now() end,
    expires_at = case when p_error is null then now() + interval '7 days' end
  where i.search_id = p_search and i.status <> 'done'
    and (p_source is null or i.source = p_source)
$$;

drop function public.city_businesses(integer);

create function public.city_businesses(p_ibge integer[])
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.business_to_json(b)), '[]'::jsonb)
  from public.businesses b where b.ibge_code = any(p_ibge)
$$;

/** Um lote da base do CNPJ para os nichos pendentes da busca. */
create function public.cnpj_candidates(
  p_search uuid, p_neighborhoods text[], p_offset integer, p_limit integer)
returns jsonb language sql stable set search_path = '' as $$
  with search as (
    select s.ibge_code, s.region,
      array(select i.niche_slug from public.search_items i
            where i.search_id = s.id and i.source = 'cnpj' and i.status <> 'done') as niches
    from public.searches s where s.id = p_search
  ), page as (
    select c.* from public.cnpj_establishments c, search s
    where c.niche_slugs && s.niches
      and (case when s.ibge_code is null then c.uf = s.region->>'uf' else c.ibge_code = s.ibge_code end)
      and (p_neighborhoods is null or c.neighborhood_key = any(p_neighborhoods))
    order by c.opened_on desc nulls last, c.cnpj
    offset p_offset limit least(p_limit, 500)
  )
  select coalesce(jsonb_agg(to_jsonb(page)), '[]'::jsonb) from page
$$;

revoke execute on function public.finish_search(uuid, text, text) from public, anon;
grant execute on function public.finish_search(uuid, text, text) to authenticated, service_role;
revoke execute on function public.city_businesses(integer[]) from public, anon;
grant execute on function public.city_businesses(integer[]) to authenticated, service_role;
revoke execute on function public.cnpj_candidates(uuid, text[], integer, integer) from public, anon;
grant execute on function public.cnpj_candidates(uuid, text[], integer, integer) to authenticated, service_role;

-- Estas só podem ser chamadas pelo servidor.
revoke execute on function public.take_geocode_slot(integer) from public, anon, authenticated;
grant execute on function public.take_geocode_slot(integer) to service_role;
