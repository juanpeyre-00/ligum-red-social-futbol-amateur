-- 005: campeonatos, equipos inscritos, partidos y resultados (reemplaza la entidad
-- SummerTournamentEntry y la función club-results de Base44). Todo con RLS.

create table if not exists public.campeonatos (
  id uuid primary key default gen_random_uuid(),
  organizador_id uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 100),
  sede text not null check (char_length(btrim(sede)) between 1 and 100),
  modalidad text not null check (char_length(modalidad) between 1 and 32),
  formato text not null check (char_length(formato) between 1 and 32),
  dias text[] not null default '{}' check (cardinality(dias) <= 7),
  created_at timestamptz not null default now()
);
create index if not exists idx_camp_organizador on public.campeonatos(organizador_id);

create table if not exists public.campeonato_equipos (
  id uuid primary key default gen_random_uuid(),
  campeonato_id uuid not null references public.campeonatos(id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 100),
  -- Correo de la cuenta Ligum del equipo (opcional). Solo lo ve el organizador;
  -- el equipo vinculado recibe sus resultados con mis_resultados().
  correo_cuenta text check (correo_cuenta is null or (
    char_length(correo_cuenta) <= 254 and correo_cuenta = lower(btrim(correo_cuenta))
    and correo_cuenta ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
  created_at timestamptz not null default now(),
  unique (id, campeonato_id)
);
create unique index if not exists uq_equipo_nombre on public.campeonato_equipos(campeonato_id, lower(btrim(nombre)));
create unique index if not exists uq_equipo_correo on public.campeonato_equipos(campeonato_id, correo_cuenta) where correo_cuenta is not null;
create index if not exists idx_equipo_correo on public.campeonato_equipos(correo_cuenta) where correo_cuenta is not null;

create table if not exists public.campeonato_partidos (
  id uuid primary key default gen_random_uuid(),
  campeonato_id uuid not null references public.campeonatos(id) on delete cascade,
  local_id uuid not null,
  visita_id uuid not null,
  fecha text not null check (char_length(btrim(fecha)) between 1 and 40),
  goles_local smallint check (goles_local between 0 and 99),
  goles_visita smallint check (goles_visita between 0 and 99),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (local_id <> visita_id),
  check ((goles_local is null) = (goles_visita is null)),
  -- Ambos equipos deben pertenecer al mismo campeonato del partido.
  foreign key (local_id, campeonato_id) references public.campeonato_equipos(id, campeonato_id) on delete cascade,
  foreign key (visita_id, campeonato_id) references public.campeonato_equipos(id, campeonato_id) on delete cascade
);
create index if not exists idx_partido_campeonato on public.campeonato_partidos(campeonato_id);
create index if not exists idx_partido_local on public.campeonato_partidos(local_id, campeonato_id);
create index if not exists idx_partido_visita on public.campeonato_partidos(visita_id, campeonato_id);

create or replace function public.tocar_updated_at() returns trigger
language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;
revoke all on function public.tocar_updated_at() from public, anon, authenticated;
drop trigger if exists trg_partido_updated on public.campeonato_partidos;
create trigger trg_partido_updated before update on public.campeonato_partidos for each row execute function public.tocar_updated_at();

alter table public.campeonatos enable row level security;
alter table public.campeonato_equipos enable row level security;
alter table public.campeonato_partidos enable row level security;

-- Solo el organizador dueño ve y edita su campeonato. Crear exige cuenta de liga activa.
create policy camp_select on public.campeonatos for select to authenticated
  using (organizador_id = (select auth.uid()));
create policy camp_insert on public.campeonatos for insert to authenticated
  with check (organizador_id = (select auth.uid()) and exists (
    select 1 from public.perfiles p where p.id = (select auth.uid()) and p.rol = 'liga' and not p.suspendido));
create policy camp_update on public.campeonatos for update to authenticated
  using (organizador_id = (select auth.uid())) with check (organizador_id = (select auth.uid()));

-- Equipos y partidos: solo dentro de un campeonato propio (la subconsulta respeta camp_select).
create policy eq_select on public.campeonato_equipos for select to authenticated
  using (exists (select 1 from public.campeonatos c where c.id = campeonato_id));
create policy eq_insert on public.campeonato_equipos for insert to authenticated
  with check (exists (select 1 from public.campeonatos c where c.id = campeonato_id));
create policy eq_update on public.campeonato_equipos for update to authenticated
  using (exists (select 1 from public.campeonatos c where c.id = campeonato_id))
  with check (exists (select 1 from public.campeonatos c where c.id = campeonato_id));

create policy par_select on public.campeonato_partidos for select to authenticated
  using (exists (select 1 from public.campeonatos c where c.id = campeonato_id));
create policy par_insert on public.campeonato_partidos for insert to authenticated
  with check (exists (select 1 from public.campeonatos c where c.id = campeonato_id));
create policy par_update on public.campeonato_partidos for update to authenticated
  using (exists (select 1 from public.campeonatos c where c.id = campeonato_id))
  with check (exists (select 1 from public.campeonatos c where c.id = campeonato_id));

-- Resultados para la cuenta de equipo vinculada por correo. Solo devuelve partidos
-- con marcador, nunca correos ni datos del organizador.
create or replace function public.mis_resultados()
returns table (id uuid, competicion text, rival text, fecha text, goles_favor smallint, goles_contra smallint, actualizado timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, c.nombre, r.nombre, p.fecha,
         case when p.local_id = e.id then p.goles_local else p.goles_visita end,
         case when p.local_id = e.id then p.goles_visita else p.goles_local end,
         p.updated_at
  from public.campeonato_equipos e
  join public.campeonatos c on c.id = e.campeonato_id
  join public.campeonato_partidos p on p.campeonato_id = e.campeonato_id and e.id in (p.local_id, p.visita_id)
  join public.campeonato_equipos r on r.id = case when p.local_id = e.id then p.visita_id else p.local_id end
  where (select auth.uid()) is not null
    and e.correo_cuenta = lower(coalesce((select auth.jwt()) ->> 'email', ''))
    and e.correo_cuenta <> ''
    and p.goles_local is not null and p.goles_visita is not null
  order by p.updated_at desc
  limit 200
$$;
revoke all on function public.mis_resultados() from public, anon;
grant execute on function public.mis_resultados() to authenticated;
