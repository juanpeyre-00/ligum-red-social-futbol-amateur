-- 006: pagos automáticos con Mercado Pago. Las Edge Functions mp-crear-pago y
-- mp-webhook usan estas tablas con la clave secreta; los clientes solo leen lo suyo.

-- Precios vigentes. Los edita el dueño por SQL; un plan sin fila activa no se cobra.
create table if not exists public.planes_precios (
  plan text primary key check (plan in ('premium','organizador')),
  titulo text not null check (char_length(titulo) between 3 and 120),
  precio_clp integer not null check (precio_clp between 100 and 10000000),
  dias integer not null default 30 check (dias between 1 and 366),
  activo boolean not null default false
);
insert into public.planes_precios (plan, titulo, precio_clp, dias, activo)
values ('organizador', 'Ligum · Gestión de campeonatos (30 días)', 19990, 30, true)
on conflict (plan) do nothing;

alter table public.planes_precios enable row level security;
create policy precios_select on public.planes_precios for select using (activo);

-- Un registro por intento de pago. external_reference de Mercado Pago = id.
create table if not exists public.pagos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfiles(id) on delete cascade,
  plan text not null check (plan in ('premium','organizador')),
  monto_clp integer not null check (monto_clp > 0),
  dias integer not null check (dias between 1 and 366),
  estado text not null default 'pendiente' check (estado in ('pendiente','approved','authorized','in_process','in_mediation','rejected','cancelled','refunded','charged_back')),
  mp_payment_id text unique,
  aplicado boolean not null default false,
  aplicado_en timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_pagos_usuario on public.pagos(usuario_id, created_at desc);
drop trigger if exists trg_pagos_updated on public.pagos;
create trigger trg_pagos_updated before update on public.pagos for each row execute function public.tocar_updated_at();

alter table public.pagos enable row level security;
-- Cada cuenta ve sus pagos; nadie escribe desde la app (solo las Edge Functions).
create policy pagos_select on public.pagos for select to authenticated using (usuario_id = (select auth.uid()));

-- Activa el plan una sola vez por pago aprobado (idempotente ante webhooks repetidos).
-- Si el plan ya estaba vigente, suma los días desde su vencimiento.
create or replace function public.aplicar_pago(p_pago uuid, p_mp_payment_id text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v public.pagos;
begin
  update public.pagos set aplicado = true, aplicado_en = now(), estado = 'approved', mp_payment_id = p_mp_payment_id
   where id = p_pago and not aplicado and (mp_payment_id is null or mp_payment_id = p_mp_payment_id)
   returning * into v;
  if not found then return false; end if;
  update public.perfiles
     set plan = v.plan,
         plan_hasta = greatest(now(), coalesce(case when plan = v.plan then plan_hasta end, now())) + make_interval(days => v.dias)
   where id = v.usuario_id;
  return true;
end $$;
revoke all on function public.aplicar_pago(uuid, text) from public, anon, authenticated;
grant execute on function public.aplicar_pago(uuid, text) to service_role;

-- Planes vencidos vuelven a gratis (se ejecuta a diario con pg_cron).
create or replace function public.vencer_planes() returns integer
language sql security definer set search_path = public as $$
  with vencidos as (
    update public.perfiles set plan = 'gratis', plan_hasta = null
     where plan <> 'gratis' and plan_hasta is not null and plan_hasta < now()
     returning 1)
  select count(*)::integer from vencidos
$$;
revoke all on function public.vencer_planes() from public, anon, authenticated;
grant execute on function public.vencer_planes() to service_role;

create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'ligum_vencer_planes';
select cron.schedule('ligum_vencer_planes', '15 4 * * *', $$select public.vencer_planes()$$);
