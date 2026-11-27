-- Fase 7: dados do painel numa única chamada.

create function public.dashboard_data()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'leads', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', l.id, 'name', b.name, 'status', l.status,
        'setup_price_cents', l.setup_price_cents, 'monthly_price_cents', l.monthly_price_cents,
        'created_at', l.created_at, 'status_changed_at', l.status_changed_at,
        'closed_at', l.closed_at, 'monthly_ended_at', l.monthly_ended_at,
        'next_action', l.next_action, 'next_action_on', l.next_action_on))
      from public.leads l join public.businesses b on b.id = l.business_id), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'lead_id', e.lead_id, 'type', e.type, 'to', e.data->>'to', 'created_at', e.created_at))
      from public.lead_events e), '[]'::jsonb),
    'preview', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'lead_id', s.lead_id, 'kind', p.kind, 'visitor', p.visitor,
        'created_at', p.created_at, 'read_at', p.read_at))
      from public.preview_events p join public.sites s on s.id = p.site_id), '[]'::jsonb))
$$;

revoke execute on function public.dashboard_data() from public, anon;
grant execute on function public.dashboard_data() to authenticated, service_role;
