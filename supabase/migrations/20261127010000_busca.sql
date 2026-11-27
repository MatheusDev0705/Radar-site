-- Fase 2: buscas, empresas e o CRM mínimo (adicionar, envio e bloqueio).
-- Toda tabela é separada por usuário. As chaves estrangeiras incluem user_id
-- para que uma linha nunca aponte para dados de outra conta.

alter table public.niches add column keep_keywords text[] not null default '{}';

-- Bairros (limites do OpenStreetMap, baixados pelo próprio usuário) -------------
create table public.neighborhoods (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  osm_id bigint not null,
  ibge_code integer not null references public.municipalities (ibge_code),
  name text not null,
  geometry jsonb not null,
  fetched_at timestamptz not null default now(),
  primary key (user_id, osm_id)
);
create index neighborhoods_city on public.neighborhoods (user_id, ibge_code);

-- Empresas ----------------------------------------------------------------------
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ibge_code integer not null references public.municipalities (ibge_code),
  niche_slug text not null references public.niches (slug),
  name text not null,
  street text,
  house_number text,
  complement text,
  neighborhood text,
  postcode text,
  lat double precision,
  lon double precision,
  email text,
  website text,
  links text[] not null default '{}',
  cnpj text,
  opened_on date,
  site_class text not null check (site_class in ('none', 'social', 'verify', 'site')),
  site_reason text not null,
  domain_checked_at timestamptz,
  is_chain boolean not null default false,
  chain_reason text,
  not_chain boolean not null default false,
  score integer not null default 0 check (score between 0 and 100),
  score_parts jsonb not null default '[]',
  sources text[] not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index businesses_city on public.businesses (user_id, ibge_code);

create trigger businesses_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();

create table public.business_phones (
  business_id uuid not null,
  user_id uuid not null default auth.uid(),
  national text not null check (national ~ '^\d{10,11}$'),
  is_mobile boolean not null,
  inferred boolean not null default false,
  accountant boolean not null default false,
  hash text not null,
  position integer not null default 0,
  primary key (business_id, national),
  foreign key (business_id, user_id) references public.businesses (id, user_id) on delete cascade
);
create index business_phones_hash on public.business_phones (user_id, hash);

create table public.business_sources (
  user_id uuid not null default auth.uid(),
  source text not null check (source in ('osm', 'cnpj', 'google')),
  external_id text not null,
  business_id uuid not null,
  hash text not null,
  data jsonb not null default '{}',
  fetched_at timestamptz not null default now(),
  primary key (user_id, source, external_id),
  foreign key (business_id, user_id) references public.businesses (id, user_id) on delete cascade
);
create index business_sources_business on public.business_sources (business_id);

-- Buscas e cache ----------------------------------------------------------------
create table public.searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ibge_code integer not null references public.municipalities (ibge_code),
  niche_slugs text[] not null check (cardinality(niche_slugs) between 1 and 20),
  region jsonb not null,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index searches_recent on public.searches (user_id, created_at desc);

create table public.search_items (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null,
  user_id uuid not null default auth.uid(),
  niche_slug text not null references public.niches (slug),
  source text not null check (source in ('osm', 'cnpj', 'google')),
  cache_key text not null,
  status text not null default 'pending' check (status in ('pending', 'done', 'error')),
  found integer not null default 0,
  error text,
  from_cache boolean not null default false,
  fetched_at timestamptz,
  expires_at timestamptz,
  unique (search_id, niche_slug, source),
  unique (id, user_id),
  foreign key (search_id, user_id) references public.searches (id, user_id) on delete cascade
);
create index search_items_cache on public.search_items (user_id, cache_key, expires_at desc);

create table public.search_results (
  item_id uuid not null,
  business_id uuid not null,
  user_id uuid not null default auth.uid(),
  primary key (item_id, business_id),
  foreign key (item_id, user_id) references public.search_items (id, user_id) on delete cascade,
  foreign key (business_id, user_id) references public.businesses (id, user_id) on delete cascade
);
create index search_results_business on public.search_results (business_id);

-- CRM mínimo --------------------------------------------------------------------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  business_id uuid not null,
  status text not null default 'novo' check (status in (
    'novo', 'contatado', 'respondeu', 'previa_enviada', 'negociando', 'fechado', 'perdido', 'nao_contatar')),
  setup_price_cents integer not null default 0 check (setup_price_cents >= 0),
  monthly_price_cents integer not null default 0 check (monthly_price_cents >= 0),
  first_contact_at timestamptz,
  status_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, business_id),
  unique (id, user_id),
  foreign key (business_id, user_id) references public.businesses (id, user_id) on delete cascade
);

create trigger leads_updated_at before update on public.leads
  for each row execute function public.set_updated_at();

create table public.lead_events (
  id bigint generated always as identity primary key,
  lead_id uuid not null,
  user_id uuid not null default auth.uid(),
  type text not null check (type in (
    'added', 'whatsapp_opened', 'message_sent', 'status_changed', 'note',
    'preview_created', 'preview_opened', 'cta_clicked')),
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  foreign key (lead_id, user_id) references public.leads (id, user_id) on delete cascade
);
create index lead_events_lead on public.lead_events (lead_id, created_at desc);
create index lead_events_user on public.lead_events (user_id, type, created_at desc);

-- Lista de bloqueio: só hashes. Continua valendo se a empresa for apagada.
create table public.blocklist (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  hash text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, hash)
);

-- Permissões e RLS --------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['neighborhoods', 'businesses', 'business_phones', 'business_sources',
    'searches', 'search_items', 'search_results', 'leads', 'lead_events', 'blocklist']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "somente o dono" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- O bloqueio vale para sempre: o usuário não apaga nem altera a lista.
revoke update, delete on public.blocklist from authenticated;

-- Funções (executam com as permissões de quem chama, então o RLS vale) ----------
create function public.is_blocked(p_business uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.business_phones p join public.blocklist b on b.hash = p.hash and b.user_id = p.user_id
    where p.business_id = p_business and not p.accountant
  ) or exists (
    select 1 from public.business_sources s join public.blocklist b on b.hash = s.hash and b.user_id = s.user_id
    where s.business_id = p_business
  )
$$;

create function public.business_to_json(b public.businesses)
returns jsonb language sql stable set search_path = '' as $$
  select to_jsonb(b) - 'user_id' || jsonb_build_object(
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
    'blocked', public.is_blocked(b.id)
  )
$$;

/** Empresas de uma busca, sem as bloqueadas. */
create function public.search_businesses(p_search uuid)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.business_to_json(b)), '[]'::jsonb)
  from public.businesses b
  where b.id in (
    select r.business_id from public.search_results r
    join public.search_items i on i.id = r.item_id
    where i.search_id = p_search)
  and not public.is_blocked(b.id)
$$;

create function public.get_business(p_id uuid)
returns jsonb language sql stable set search_path = '' as $$
  select public.business_to_json(b) from public.businesses b where b.id = p_id
$$;

/** Empresas já salvas de um município, para unificar com as que chegam. */
create function public.city_businesses(p_ibge integer)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.business_to_json(b)), '[]'::jsonb)
  from public.businesses b where b.ibge_code = p_ibge
$$;

/** Cria a busca. Nichos com resultado válido (7 dias) reaproveitam o cache. */
create function public.create_search(
  p_ibge integer, p_region jsonb, p_items jsonb, p_force boolean default false)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_search uuid;
  v_item uuid;
  v_old public.search_items;
  r record;
begin
  insert into public.searches (ibge_code, niche_slugs, region)
  values (p_ibge, array(select x->>'niche_slug' from jsonb_array_elements(p_items) x), p_region)
  returning id into v_search;

  for r in select x->>'niche_slug' as niche, x->>'cache_key' as key from jsonb_array_elements(p_items) x
  loop
    v_old := null;
    if not p_force then
      select * into v_old from public.search_items
      where cache_key = r.key and status = 'done' and expires_at > now()
      order by fetched_at desc limit 1;
    end if;

    insert into public.search_items
      (search_id, niche_slug, source, cache_key, status, found, from_cache, fetched_at, expires_at)
    values (v_search, r.niche, 'osm', r.key,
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

/** Grava um lote de empresas já unificadas e liga cada uma aos itens da busca. */
create function public.save_businesses(p_search uuid, p_businesses jsonb)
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
      lat, lon, email, website, links, cnpj, opened_on, site_class, site_reason, domain_checked_at,
      is_chain, chain_reason, score, score_parts, sources)
    values (
      rec.id, rec.ibge_code, rec.niche_slug, rec.name, rec.street, rec.house_number, rec.complement,
      rec.neighborhood, rec.postcode, rec.lat, rec.lon, rec.email, rec.website,
      coalesce(rec.links, '{}'), rec.cnpj, rec.opened_on, rec.site_class, rec.site_reason,
      rec.domain_checked_at, coalesce(rec.is_chain, false), rec.chain_reason,
      coalesce(rec.score, 0), coalesce(rec.score_parts, '[]'), rec.sources)
    on conflict (id) do update set
      name = excluded.name, street = excluded.street, house_number = excluded.house_number,
      complement = excluded.complement, neighborhood = excluded.neighborhood,
      postcode = excluded.postcode, lat = excluded.lat, lon = excluded.lon, email = excluded.email,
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
    on conflict do nothing;
  end loop;
end $$;

/** Encerra os itens pendentes: com sucesso (guarda por 7 dias) ou com erro. */
create function public.finish_search(p_search uuid, p_error text default null)
returns void language sql set search_path = '' as $$
  update public.search_items i set
    status = case when p_error is null then 'done' else 'error' end,
    error = p_error,
    found = (select count(*) from public.search_results r where r.item_id = i.id),
    fetched_at = case when p_error is null then now() end,
    expires_at = case when p_error is null then now() + interval '7 days' end
  where i.search_id = p_search and i.status <> 'done'
$$;

/** Adiciona ao CRM e devolve quantos leads novos foram criados. */
create function public.add_to_crm(p_ids uuid[])
returns integer language sql set search_path = '' as $$
  with created as (
    insert into public.leads (business_id, setup_price_cents, monthly_price_cents)
    select b.id,
      coalesce((select default_setup_price_cents from public.profiles where user_id = b.user_id), 0),
      coalesce((select default_monthly_price_cents from public.profiles where user_id = b.user_id), 0)
    from public.businesses b
    where b.id = any(p_ids) and not public.is_blocked(b.id)
    on conflict (user_id, business_id) do nothing
    returning id
  ), logged as (
    insert into public.lead_events (lead_id, type) select id, 'added' from created returning 1
  )
  select count(*)::integer from logged
$$;

/** Registra a abertura do WhatsApp ou a confirmação de envio. */
create function public.register_message(p_business uuid, p_type text, p_data jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_lead public.leads;
begin
  if p_type not in ('whatsapp_opened', 'message_sent') then
    raise exception 'tipo inválido';
  end if;
  if public.is_blocked(p_business) then
    raise exception 'empresa marcada como Não quer contato' using errcode = 'P0001';
  end if;

  perform public.add_to_crm(array[p_business]);
  select * into v_lead from public.leads where business_id = p_business;
  if v_lead.id is null then
    raise exception 'empresa não encontrada' using errcode = 'P0002';
  end if;
  if v_lead.status = 'nao_contatar' then
    raise exception 'empresa marcada como Não quer contato' using errcode = 'P0001';
  end if;

  insert into public.lead_events (lead_id, type, data) values (v_lead.id, p_type, p_data);

  if p_type = 'message_sent' then
    update public.leads set first_contact_at = coalesce(first_contact_at, now()) where id = v_lead.id;
    if v_lead.status = 'novo' then
      update public.leads set status = 'contatado', status_changed_at = now() where id = v_lead.id;
      insert into public.lead_events (lead_id, type, data)
      values (v_lead.id, 'status_changed', '{"from": "novo", "to": "contatado"}');
    end if;
  end if;
  return v_lead.id;
end $$;

/** Mensagens confirmadas hoje, no horário de Brasília. */
create function public.messages_sent_today()
returns integer language sql stable set search_path = '' as $$
  select count(*)::integer from public.lead_events
  where type = 'message_sent'
    and created_at >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
$$;

/** "Não quer contato": entra na lista de bloqueio e o lead muda de etapa. */
create function public.block_business(p_business uuid)
returns void language plpgsql set search_path = '' as $$
declare
  v_lead public.leads;
begin
  insert into public.blocklist (hash)
  select hash from public.business_phones where business_id = p_business and not accountant
  union
  select hash from public.business_sources where business_id = p_business
  on conflict do nothing;

  select * into v_lead from public.leads where business_id = p_business;
  if v_lead.id is not null and v_lead.status <> 'nao_contatar' then
    update public.leads set status = 'nao_contatar', status_changed_at = now() where id = v_lead.id;
    insert into public.lead_events (lead_id, type, data)
    values (v_lead.id, 'status_changed',
      jsonb_build_object('from', v_lead.status, 'to', 'nao_contatar'));
  end if;
end $$;

revoke execute on function public.is_blocked(uuid) from public, anon;
grant execute on function public.is_blocked(uuid) to authenticated, service_role;
revoke execute on function public.business_to_json(public.businesses) from public, anon;
grant execute on function public.business_to_json(public.businesses) to authenticated, service_role;
revoke execute on function public.search_businesses(uuid) from public, anon;
grant execute on function public.search_businesses(uuid) to authenticated, service_role;
revoke execute on function public.get_business(uuid) from public, anon;
grant execute on function public.get_business(uuid) to authenticated, service_role;
revoke execute on function public.city_businesses(integer) from public, anon;
grant execute on function public.city_businesses(integer) to authenticated, service_role;
revoke execute on function public.create_search(integer, jsonb, jsonb, boolean) from public, anon;
grant execute on function public.create_search(integer, jsonb, jsonb, boolean) to authenticated, service_role;
revoke execute on function public.save_businesses(uuid, jsonb) from public, anon;
grant execute on function public.save_businesses(uuid, jsonb) to authenticated, service_role;
revoke execute on function public.finish_search(uuid, text) from public, anon;
grant execute on function public.finish_search(uuid, text) to authenticated, service_role;
revoke execute on function public.add_to_crm(uuid[]) from public, anon;
grant execute on function public.add_to_crm(uuid[]) to authenticated, service_role;
revoke execute on function public.register_message(uuid, text, jsonb) from public, anon;
grant execute on function public.register_message(uuid, text, jsonb) to authenticated, service_role;
revoke execute on function public.messages_sent_today() from public, anon;
grant execute on function public.messages_sent_today() to authenticated, service_role;
revoke execute on function public.block_business(uuid) from public, anon;
grant execute on function public.block_business(uuid) to authenticated, service_role;
