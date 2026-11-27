-- Fase 6: link público de prévia e contador anônimo.

alter table public.sites
  add column preview_code text unique,
  add column active boolean not null default false,
  add column expires_at timestamptz;

-- Eventos da prévia. Nunca guardam IP: só um hash que muda todo dia.
create table public.preview_events (
  id bigint generated always as identity primary key,
  site_id uuid not null,
  user_id uuid not null,
  kind text not null check (kind in ('visit', 'cta')),
  device text not null check (device in ('celular', 'tablet', 'computador')),
  visitor text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  foreign key (site_id, user_id) references public.sites (id, user_id) on delete cascade
);
create index preview_events_site on public.preview_events (site_id, created_at desc);
create index preview_events_user on public.preview_events (user_id, kind, created_at desc);

alter table public.preview_events enable row level security;
revoke all on public.preview_events from anon, authenticated;
grant select on public.preview_events to authenticated;
-- O dono só marca o alerta como visto.
grant update (read_at) on public.preview_events to authenticated;
grant all on public.preview_events to service_role;
create policy "dono lê" on public.preview_events for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "dono marca como visto" on public.preview_events for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Só o servidor: sal do dia e limite de requisições.
create table public.daily_salts (
  day date primary key,
  salt text not null
);
create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (key, window_start)
);
alter table public.daily_salts enable row level security;
alter table public.rate_limits enable row level security;
revoke all on public.daily_salts, public.rate_limits from anon, authenticated;
grant all on public.daily_salts, public.rate_limits to service_role;

/** Sal de hoje (horário de Brasília). Os dos dias anteriores são apagados. */
create function public.today_salt()
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'America/Sao_Paulo')::date;
  v_salt text;
begin
  insert into public.daily_salts (day, salt)
  values (v_day, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict (day) do nothing;
  delete from public.daily_salts where day < v_day;
  select salt into v_salt from public.daily_salts where day = v_day;
  return v_salt;
end $$;

/** O que a página pública precisa. Devolve null se desligada ou vencida. */
create function public.public_preview(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'owner_id', s.user_id, 'content', s.content,
    'owner_name', p.display_name, 'owner_whatsapp', p.whatsapp)
  from public.sites s
  join public.profiles p on p.user_id = s.user_id
  where s.preview_code = p_code and s.active
    and (s.expires_at is null or s.expires_at > now())
$$;

/** Registra uma visita ou um clique, com limite por minuto. */
create function public.record_preview_event(
  p_code text, p_kind text, p_device text, p_visitor text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v public.sites;
  v_lead uuid;
  v_window timestamptz := date_trunc('minute', now());
  v_hits integer;
  v_first boolean;
begin
  select * into v from public.sites
  where preview_code = p_code and active and (expires_at is null or expires_at > now());
  if v.id is null then
    return false;
  end if;

  delete from public.rate_limits where window_start < now() - interval '10 minutes';
  -- Por visitante: 20 por minuto.
  insert into public.rate_limits (key, window_start) values (p_visitor, v_window)
  on conflict (key, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into v_hits;
  if v_hits > 20 then
    return false;
  end if;
  -- Por prévia: 200 por minuto, mesmo que os visitantes mudem.
  insert into public.rate_limits (key, window_start) values ('site:' || v.id, v_window)
  on conflict (key, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into v_hits;
  if v_hits > 200 then
    return false;
  end if;

  v_first := not exists (
    select 1 from public.preview_events
    where site_id = v.id and visitor = p_visitor and kind = 'visit');

  insert into public.preview_events (site_id, user_id, kind, device, visitor)
  values (v.id, v.user_id, p_kind, p_device, p_visitor);

  v_lead := v.lead_id;
  -- No histórico do lead: a primeira visita de cada pessoa no dia e todo clique.
  if p_kind = 'cta' or v_first then
    insert into public.lead_events (lead_id, user_id, type, data)
    values (v_lead, v.user_id,
      case when p_kind = 'cta' then 'cta_clicked' else 'preview_opened' end,
      jsonb_build_object('device', p_device));
  end if;
  return true;
end $$;

/** Liga o link (criando o código na primeira vez) e define a validade. */
create function public.publish_preview(p_site uuid, p_days integer)
returns text language plpgsql set search_path = '' as $$
declare
  v_code text;
begin
  if p_days < 1 or p_days > 365 then
    raise exception 'validade inválida';
  end if;
  update public.sites set
    preview_code = coalesce(preview_code, substr(replace(gen_random_uuid()::text, '-', ''), 1, 20)),
    active = true,
    expires_at = now() + make_interval(days => p_days)
  where id = p_site
  returning preview_code into v_code;
  if v_code is null then
    raise exception 'site não encontrado' using errcode = 'P0002';
  end if;
  return v_code;
end $$;

/** Totais de uma prévia. Visitantes únicos são contados por dia. */
create function public.site_stats(p_site uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'visits', count(*) filter (where kind = 'visit'),
    'visitors', count(distinct visitor) filter (where kind = 'visit'),
    'last_visit', max(created_at) filter (where kind = 'visit'),
    'clicks', count(*) filter (where kind = 'cta'))
  from public.preview_events where site_id = p_site
$$;

-- O cartão da empresa passa a saber se há uma prévia no ar.
create or replace function public.business_to_json(b public.businesses)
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
    'preview_code', (
      select s.preview_code from public.sites s
      join public.leads l on l.id = s.lead_id
      where l.business_id = b.id and s.active and (s.expires_at is null or s.expires_at > now())),
    'blocked', public.is_blocked(b.id)
  )
$$;

/** Enviar a prévia para quem já foi contatado muda a etapa para Prévia enviada. */
create function public.on_preview_sent()
returns trigger language plpgsql set search_path = '' as $$
begin
  if position('/p/' in coalesce(new.data->>'text', '')) > 0 and exists (
    select 1 from public.sites s
    where s.lead_id = new.lead_id and s.preview_code is not null
      and position('/p/' || s.preview_code in new.data->>'text') > 0
  ) and exists (
    -- Já havia um envio anterior.
    select 1 from public.lead_events e
    where e.lead_id = new.lead_id and e.type = 'message_sent' and e.id <> new.id
  ) then
    perform public.set_lead_status(l.id, 'previa_enviada')
    from public.leads l where l.id = new.lead_id and l.status in ('contatado', 'respondeu');
  end if;
  return null;
end $$;

-- Nome depois de "lead_events_followup" para rodar em seguida.
create trigger lead_events_preview after insert on public.lead_events
  for each row when (new.type = 'message_sent')
  execute function public.on_preview_sent();

revoke execute on function public.publish_preview(uuid, integer) from public, anon;
grant execute on function public.publish_preview(uuid, integer) to authenticated, service_role;
revoke execute on function public.site_stats(uuid) from public, anon;
grant execute on function public.site_stats(uuid) to authenticated, service_role;

-- Estas só podem ser chamadas pelo servidor.
revoke execute on function public.today_salt() from public, anon, authenticated;
grant execute on function public.today_salt() to service_role;
revoke execute on function public.public_preview(text) from public, anon, authenticated;
grant execute on function public.public_preview(text) to service_role;
revoke execute on function public.record_preview_event(text, text, text, text) from public, anon, authenticated;
grant execute on function public.record_preview_event(text, text, text, text) to service_role;
