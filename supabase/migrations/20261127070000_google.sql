-- Fase 9: conferência opcional no Google Places.

alter table public.profiles
  add column source_google_enabled boolean not null default false,
  -- 30 por dia fica abaixo das 1.000 chamadas grátis por mês da faixa usada.
  alter column google_daily_limit set default 30;

-- Só o identificador do lugar pode ser guardado.
alter table public.businesses add column google_place_id text;

create table public.api_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null,
  day date not null,
  calls integer not null default 0,
  primary key (user_id, provider, day)
);
alter table public.api_usage enable row level security;
revoke all on public.api_usage from anon, authenticated;
grant select on public.api_usage to authenticated;
grant all on public.api_usage to service_role;
create policy "dono lê o uso" on public.api_usage for select to authenticated
  using ((select auth.uid()) = user_id);

/** Conta uma chamada se ainda houver saldo no limite diário do usuário. */
create function public.take_google_quota()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_day date := (now() at time zone 'America/Sao_Paulo')::date;
  v_limit integer;
begin
  select google_daily_limit into v_limit from public.profiles
  where user_id = v_user and source_google_enabled;
  if v_user is null or coalesce(v_limit, 0) <= 0 then
    return false;
  end if;
  insert into public.api_usage (user_id, provider, day) values (v_user, 'google', v_day)
  on conflict do nothing;
  update public.api_usage set calls = calls + 1
  where user_id = v_user and provider = 'google' and day = v_day and calls < v_limit;
  return found;
end $$;

revoke execute on function public.take_google_quota() from public, anon;
grant execute on function public.take_google_quota() to authenticated, service_role;
