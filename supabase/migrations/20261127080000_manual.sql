-- Empresas adicionadas à mão.

alter table public.business_sources drop constraint business_sources_source_check;
alter table public.business_sources add constraint business_sources_source_check
  check (source in ('osm', 'cnpj', 'google', 'manual'));

-- Igual à anterior, mas aceita gravar fora de uma busca (p_search nulo).
create or replace function public.save_businesses_unchecked(p_search uuid, p_businesses jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  item jsonb;
  rec public.businesses;
begin
  if p_search is not null and not exists (select 1 from public.searches where id = p_search) then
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
