-- ECHO : suivi des appels payants. Aucune donnée de santé n’est stockée ici, seulement des compteurs.
create table if not exists public.echo_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  request_id text not null,
  created_at timestamptz not null default now(),
  model text,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  -- montant réservé avant l’appel, puis remplacé par le coût réel
  cost_usd numeric(12, 6) not null default 0 check (cost_usd >= 0),
  status text not null default 'reserved' check (status in ('reserved', 'done', 'error')),
  unique (user_id, request_id)
);
create index if not exists echo_usage_user_time on public.echo_usage (user_id, created_at desc);

alter table public.echo_usage enable row level security;
alter table public.echo_usage force row level security;
revoke all on public.echo_usage from anon, authenticated;
grant select on public.echo_usage to authenticated;
drop policy if exists "chacun voit ses compteurs" on public.echo_usage;
create policy "chacun voit ses compteurs" on public.echo_usage for select to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update on public.echo_usage to service_role;
drop policy if exists "serveur" on public.echo_usage;
create policy "serveur" on public.echo_usage for all to service_role using (true) with check (true);

create or replace function public.echo_month_start() returns timestamptz language sql stable set search_path = '' as $$
  select date_trunc('month', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid'
$$;
create or replace function public.echo_day_start() returns timestamptz language sql stable set search_path = '' as $$
  select date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid'
$$;

-- Réserve le coût maximal d’un appel. Verrou par utilisateur : deux demandes simultanées ne peuvent pas dépasser le plafond ensemble.
create or replace function public.echo_reserve(p_user uuid, p_request text, p_estimate numeric, p_budget numeric, p_daily integer, p_minute integer)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_spent numeric; v_today integer; v_minute integer; v_reason text;
begin
  perform pg_advisory_xact_lock(hashtextextended('echo:' || p_user::text, 0));
  select coalesce(sum(cost_usd), 0) into v_spent from public.echo_usage where user_id = p_user and created_at >= public.echo_month_start();
  select count(*) into v_today from public.echo_usage where user_id = p_user and created_at >= public.echo_day_start();
  select count(*) into v_minute from public.echo_usage where user_id = p_user and created_at > now() - interval '1 minute';
  if exists (select 1 from public.echo_usage where user_id = p_user and request_id = p_request) then v_reason := 'duplicate';
  elsif p_budget <= 0 or v_spent + p_estimate > p_budget then v_reason := 'budget';
  elsif v_today >= p_daily then v_reason := 'daily';
  elsif v_minute >= p_minute then v_reason := 'minute';
  end if;
  if v_reason is not null then return jsonb_build_object('ok', false, 'reason', v_reason, 'spent', v_spent, 'today', v_today); end if;
  insert into public.echo_usage (user_id, request_id, cost_usd) values (p_user, p_request, p_estimate);
  return jsonb_build_object('ok', true, 'spent', v_spent, 'today', v_today + 1);
end $$;

create or replace function public.echo_settle(p_user uuid, p_request text, p_model text, p_input integer, p_output integer, p_cost numeric, p_status text)
returns void language sql security invoker set search_path = '' as $$
  update public.echo_usage set model = p_model, input_tokens = p_input, output_tokens = p_output, cost_usd = p_cost, status = p_status
  where user_id = p_user and request_id = p_request and status = 'reserved'
$$;

create or replace function public.echo_usage_now(p_user uuid) returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('spent', coalesce(sum(cost_usd), 0), 'today', count(*) filter (where created_at >= public.echo_day_start()))
  from public.echo_usage where user_id = p_user and created_at >= public.echo_month_start()
$$;

-- Ces fonctions ne sont appelables que par le serveur.
revoke all on function public.echo_reserve(uuid, text, numeric, numeric, integer, integer) from public, anon, authenticated;
revoke all on function public.echo_settle(uuid, text, text, integer, integer, numeric, text) from public, anon, authenticated;
revoke all on function public.echo_usage_now(uuid) from public, anon, authenticated;
grant execute on function public.echo_reserve(uuid, text, numeric, numeric, integer, integer) to service_role;
grant execute on function public.echo_settle(uuid, text, text, integer, integer, numeric, text) to service_role;
grant execute on function public.echo_usage_now(uuid) to service_role;
