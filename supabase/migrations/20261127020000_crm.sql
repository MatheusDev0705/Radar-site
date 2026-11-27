-- Fase 4: CRM completo.

alter table public.profiles
  add column followup_days integer not null default 5 check (followup_days between 4 and 7);

alter table public.leads
  add column next_action text check (char_length(next_action) <= 200),
  add column next_action_on date,
  -- Verdadeiro quando a próxima ação é o lembrete automático.
  add column next_action_auto boolean not null default false,
  -- O lembrete automático é criado uma única vez.
  add column followup_created_at timestamptz,
  add column tags text[] not null default '{}' check (cardinality(tags) <= 12),
  add column closed_at timestamptz,
  add column monthly_ended_at timestamptz;

create table public.lead_notes (
  id bigint generated always as identity primary key,
  lead_id uuid not null,
  user_id uuid not null default auth.uid(),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  foreign key (lead_id, user_id) references public.leads (id, user_id) on delete cascade
);
create index lead_notes_lead on public.lead_notes (lead_id, created_at desc);

alter table public.lead_notes enable row level security;
revoke all on public.lead_notes from anon, authenticated;
grant select, insert, delete on public.lead_notes to authenticated;
grant all on public.lead_notes to service_role;
create policy "somente o dono" on public.lead_notes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- O histórico só cresce: não se altera um evento já registrado.
revoke update on public.lead_events from authenticated;

/** Empresas bloqueadas deixam de ser gravadas em buscas novas. */
create function public.is_blocked_payload(p_item jsonb)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.blocklist b
    where b.user_id = (select auth.uid())
      and b.hash in (
        select p->>'hash' from jsonb_array_elements(p_item->'phones') p
          where not coalesce((p->>'accountant')::boolean, false)
        union all
        select s->>'hash' from jsonb_array_elements(p_item->'new_sources') s))
$$;

alter function public.save_businesses(uuid, jsonb) rename to save_businesses_unchecked;

create function public.save_businesses(p_search uuid, p_businesses jsonb)
returns void language sql set search_path = '' as $$
  select public.save_businesses_unchecked(p_search, coalesce((
    select jsonb_agg(item) from jsonb_array_elements(p_businesses) item
    where not public.is_blocked_payload(item)), '[]'::jsonb))
$$;

/** Muda a etapa do lead, com as regras de cada uma. */
create function public.set_lead_status(p_lead uuid, p_status text)
returns void language plpgsql set search_path = '' as $$
declare
  v public.leads;
begin
  select * into v from public.leads where id = p_lead for update;
  if v.id is null then
    raise exception 'lead não encontrado' using errcode = 'P0002';
  end if;
  if v.status = p_status then
    return;
  end if;
  if v.status = 'nao_contatar' then
    raise exception 'Não quer contato não pode ser desfeito' using errcode = 'P0001';
  end if;
  if p_status = 'nao_contatar' then
    update public.leads set next_action = null, next_action_on = null,
      monthly_ended_at = case when closed_at is not null then coalesce(monthly_ended_at, now()) end
    where id = p_lead;
    perform public.block_business(v.business_id);
    return;
  end if;

  update public.leads set
    status = p_status,
    status_changed_at = now(),
    -- Entrar em Fechado marca a venda. Sair para Perdido encerra a mensalidade;
    -- sair para outra etapa é correção e desfaz a venda.
    closed_at = case
      when p_status = 'fechado' then coalesce(case when v.monthly_ended_at is null then v.closed_at end, now())
      when p_status = 'perdido' then v.closed_at
    end,
    monthly_ended_at = case
      when p_status = 'perdido' and v.closed_at is not null then coalesce(v.monthly_ended_at, now())
    end,
    first_contact_at = case when p_status = 'contatado' then coalesce(v.first_contact_at, now()) else v.first_contact_at end,
    -- Houve resposta (ou desistência): o lembrete automático perde o sentido.
    next_action = case when v.next_action_auto and p_status <> 'contatado' then null else v.next_action end,
    next_action_on = case when v.next_action_auto and p_status <> 'contatado' then null else v.next_action_on end,
    next_action_auto = v.next_action_auto and p_status = 'contatado'
  where id = p_lead;

  insert into public.lead_events (lead_id, type, data)
  values (p_lead, 'status_changed', jsonb_build_object('from', v.status, 'to', p_status));
end $$;

/** Cria o lembrete no primeiro envio e o encerra quando ele é cumprido. */
create function public.on_message_sent()
returns trigger language plpgsql set search_path = '' as $$
declare
  v public.leads;
  v_days integer;
begin
  select * into v from public.leads where id = new.lead_id;
  if v.followup_created_at is null then
    select followup_days into v_days from public.profiles where user_id = new.user_id;
    update public.leads set
      followup_created_at = now(),
      next_action = coalesce(next_action, 'Follow-up: perguntar se viu a mensagem'),
      next_action_on = coalesce(next_action_on,
        (now() at time zone 'America/Sao_Paulo')::date + coalesce(v_days, 5)),
      next_action_auto = next_action is null
    where id = v.id and status in ('novo', 'contatado');
  elsif v.next_action_auto then
    -- Segunda mensagem: o lembrete único já foi usado.
    update public.leads set next_action = null, next_action_on = null, next_action_auto = false
    where id = v.id;
  end if;
  return new;
end $$;

create trigger lead_events_followup after insert on public.lead_events
  for each row when (new.type = 'message_sent')
  execute function public.on_message_sent();

create function public.add_note(p_lead uuid, p_body text)
returns void language plpgsql set search_path = '' as $$
begin
  insert into public.lead_notes (lead_id, body) values (p_lead, p_body);
  insert into public.lead_events (lead_id, type, data)
  values (p_lead, 'note', jsonb_build_object('text', left(p_body, 200)));
end $$;

/** A pedido da empresa: apaga os dados e guarda só os hashes do bloqueio. */
create function public.delete_business(p_business uuid)
returns void language plpgsql set search_path = '' as $$
begin
  perform public.block_business(p_business);
  delete from public.businesses where id = p_business;
end $$;

create function public.lead_to_json(l public.leads)
returns jsonb language sql stable set search_path = '' as $$
  select to_jsonb(l) - 'user_id' || jsonb_build_object(
    'business', public.business_to_json(b),
    'city', jsonb_build_object('name', m.name, 'uf', m.uf))
  from public.businesses b
  join public.municipalities m on m.ibge_code = b.ibge_code
  where b.id = l.business_id
$$;

create function public.crm_leads()
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.lead_to_json(l) order by l.updated_at desc), '[]'::jsonb)
  from public.leads l
$$;

create function public.get_lead(p_id uuid)
returns jsonb language sql stable set search_path = '' as $$
  select public.lead_to_json(l) || jsonb_build_object(
    'notes', coalesce((
      select jsonb_agg(jsonb_build_object('id', n.id, 'body', n.body, 'created_at', n.created_at)
        order by n.id desc)
      from public.lead_notes n where n.lead_id = l.id), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'type', e.type, 'data', e.data, 'created_at', e.created_at)
        order by e.id desc)
      from public.lead_events e where e.lead_id = l.id), '[]'::jsonb))
  from public.leads l where l.id = p_id
$$;

revoke execute on function public.is_blocked_payload(jsonb) from public, anon;
grant execute on function public.is_blocked_payload(jsonb) to authenticated, service_role;
revoke execute on function public.save_businesses(uuid, jsonb) from public, anon;
grant execute on function public.save_businesses(uuid, jsonb) to authenticated, service_role;
revoke execute on function public.set_lead_status(uuid, text) from public, anon;
grant execute on function public.set_lead_status(uuid, text) to authenticated, service_role;
revoke execute on function public.add_note(uuid, text) from public, anon;
grant execute on function public.add_note(uuid, text) to authenticated, service_role;
revoke execute on function public.delete_business(uuid) from public, anon;
grant execute on function public.delete_business(uuid) to authenticated, service_role;
revoke execute on function public.lead_to_json(public.leads) from public, anon;
grant execute on function public.lead_to_json(public.leads) to authenticated, service_role;
revoke execute on function public.crm_leads() from public, anon;
grant execute on function public.crm_leads() to authenticated, service_role;
revoke execute on function public.get_lead(uuid) from public, anon;
grant execute on function public.get_lead(uuid) to authenticated, service_role;
