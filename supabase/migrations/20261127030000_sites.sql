-- Fase 5: sites gerados e imagens.

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lead_id uuid not null,
  template text not null,
  -- Cores, fontes, seções, textos, serviços e imagens.
  content jsonb not null,
  html text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, lead_id),
  unique (id, user_id),
  foreign key (lead_id, user_id) references public.leads (id, user_id) on delete cascade
);

create trigger sites_updated_at before update on public.sites
  for each row execute function public.set_updated_at();

alter table public.sites enable row level security;
revoke all on public.sites from anon, authenticated;
grant select, insert, update, delete on public.sites to authenticated;
grant all on public.sites to service_role;
create policy "somente o dono" on public.sites for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create function public.create_site(p_lead uuid, p_template text, p_content jsonb, p_html text)
returns uuid language plpgsql set search_path = '' as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.leads where id = p_lead) then
    raise exception 'lead não encontrado' using errcode = 'P0002';
  end if;
  select id into v_id from public.sites where lead_id = p_lead;
  if v_id is not null then
    return v_id;
  end if;
  insert into public.sites (lead_id, template, content, html)
  values (p_lead, p_template, p_content, p_html) returning id into v_id;
  insert into public.lead_events (lead_id, type) values (p_lead, 'preview_created');
  return v_id;
end $$;

revoke execute on function public.create_site(uuid, text, jsonb, text) from public, anon;
grant execute on function public.create_site(uuid, text, jsonb, text) to authenticated, service_role;

-- Imagens dos sites: leitura pública (o site precisa mostrá-las), escrita só
-- pelo dono, dentro da própria pasta.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-assets', 'site-assets', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "dono envia imagens" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "dono lista imagens" on storage.objects for select to authenticated
  using (bucket_id = 'site-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "dono apaga imagens" on storage.objects for delete to authenticated
  using (bucket_id = 'site-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);
