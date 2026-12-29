-- 009: datos reales en lugar de maquetas.
--  * Postulaciones de equipos a ligas (sin cobros), con respuesta de la liga.
--  * Ficha pública de ligas (resumen de sus campeonatos, sin correos ni sedes).
--  * Plantel del equipo (privado: solo lo ve el equipo).
--  * Moderación: administradores, revisión de reportes, ocultar contenido, suspender,
--    y sello manual de verificación (Ligum NO guarda fotos de cédulas).

-- ───────────── Administradores ─────────────
create table if not exists public.administradores (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.administradores enable row level security;
-- Sin políticas: solo se agregan administradores por SQL (dueño del proyecto).

create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.administradores where usuario_id = auth.uid())
$$;
revoke all on function public.es_admin() from public, anon;
grant execute on function public.es_admin() to authenticated;

-- Los administradores pueden cambiar verificado/suspendido; nadie cambia el plan desde la app.
create or replace function public.proteger_campos_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and (new.plan is distinct from old.plan or new.plan_hasta is distinct from old.plan_hasta) then
    raise exception 'Campo protegido';
  end if;
  if auth.uid() is not null and not public.es_admin()
     and (new.verificado is distinct from old.verificado or new.suspendido is distinct from old.suspendido) then
    raise exception 'Campo protegido';
  end if;
  if auth.uid() is not null and public.es_admin() and old.id <> auth.uid()
     and (new.nombre, new.handle, new.rol, new.comuna, new.bio, new.avatar_url, new.portada_url, new.pausado)
         is distinct from (old.nombre, old.handle, old.rol, old.comuna, old.bio, old.avatar_url, old.portada_url, old.pausado) then
    raise exception 'Un administrador solo puede cambiar verificado o suspendido';
  end if;
  return new;
end $$;

drop policy if exists perfiles_update_admin on public.perfiles;
create policy perfiles_update_admin on public.perfiles for update using (public.es_admin()) with check (public.es_admin());

drop policy if exists perfiles_select on public.perfiles;
create policy perfiles_select on public.perfiles for select using (
  ((not suspendido) and (not pausado)) or id = (select auth.uid()) or public.es_admin());

-- Los administradores ven y ocultan contenido reportado.
drop policy if exists pub_select on public.publicaciones;
create policy pub_select on public.publicaciones for select using (
  public.es_admin()
  or (((autor_id = (select auth.uid())) or ((not oculta) and public.autor_visible(autor_id)))
      and not public.bloqueo_con(autor_id)));
drop policy if exists pub_update_admin on public.publicaciones;
create policy pub_update_admin on public.publicaciones for update using (public.es_admin()) with check (public.es_admin());

drop policy if exists com_select on public.comentarios;
create policy com_select on public.comentarios for select using (
  public.es_admin() or (((not oculto) or (autor_id = (select auth.uid()))) and not public.bloqueo_con(autor_id)));
drop policy if exists com_update_admin on public.comentarios;
create policy com_update_admin on public.comentarios for update using (public.es_admin()) with check (public.es_admin());

-- Un administrador solo cambia la columna "oculta"/"oculto", nunca el texto ni el autor.
create or replace function public.solo_ocultar() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.cuerpo is distinct from old.cuerpo or new.autor_id is distinct from old.autor_id then
    raise exception 'Solo se puede ocultar o mostrar el contenido';
  end if;
  return new;
end $$;
drop trigger if exists pub_solo_ocultar on public.publicaciones;
create trigger pub_solo_ocultar before update on public.publicaciones for each row execute function public.solo_ocultar();
drop trigger if exists com_solo_ocultar on public.comentarios;
create trigger com_solo_ocultar before update on public.comentarios for each row execute function public.solo_ocultar();

-- ───────────── Reportes ─────────────
alter table public.reportes drop constraint if exists reportes_tipo_check;
alter table public.reportes add constraint reportes_tipo_check
  check (tipo = any (array['publicacion','comentario','perfil','otro','privacidad','verificacion']));
alter table public.reportes add column if not exists revisado_en timestamptz;

drop policy if exists rep_select_admin on public.reportes;
create policy rep_select_admin on public.reportes for select using (public.es_admin());
drop policy if exists rep_select_propios on public.reportes;
create policy rep_select_propios on public.reportes for select using (reportante_id = (select auth.uid()));
drop policy if exists rep_update_admin on public.reportes;
create policy rep_update_admin on public.reportes for update using (public.es_admin()) with check (public.es_admin());

-- Máximo 10 reportes por hora por cuenta (evita inundar la moderación).
create or replace function public.limitar_reportes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.reportes where reportante_id = new.reportante_id and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Demasiados reportes. Inténtalo más tarde.' using errcode = '54000';
  end if;
  if new.tipo = 'verificacion' and exists (select 1 from public.reportes where reportante_id = new.reportante_id
      and tipo = 'verificacion' and estado = 'abierto') then
    raise exception 'Ya tienes una solicitud de verificación en revisión.' using errcode = '23505';
  end if;
  new.estado := 'abierto';
  new.revisado_en := null;
  return new;
end $$;
drop trigger if exists rep_limite on public.reportes;
create trigger rep_limite before insert on public.reportes for each row execute function public.limitar_reportes();

-- ───────────── Ficha pública de ligas ─────────────
-- Resumen de los campeonatos de una liga, sin sede, correos ni resultados.
create or replace function public.campeonatos_publicos(p_liga uuid)
returns table (id uuid, nombre text, modalidad text, formato text, dias text[], equipos integer)
language sql stable security definer set search_path = public as $$
  select c.id, c.nombre, c.modalidad, c.formato, c.dias,
         (select count(*)::integer from public.campeonato_equipos e where e.campeonato_id = c.id)
    from public.campeonatos c
    join public.perfiles p on p.id = c.organizador_id
   where c.organizador_id = p_liga and p.rol = 'liga' and not p.suspendido and not p.pausado
     and not public.bloqueo_con(p_liga)
   order by c.created_at desc
   limit 20
$$;
revoke all on function public.campeonatos_publicos(uuid) from public, anon;
grant execute on function public.campeonatos_publicos(uuid) to authenticated;

-- ───────────── Postulaciones ─────────────
create table if not exists public.postulaciones (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  liga_id uuid not null references public.perfiles(id) on delete cascade,
  mensaje text not null check (char_length(btrim(mensaje)) between 10 and 500),
  estado text not null default 'pendiente' check (estado in ('pendiente','aceptada','rechazada','retirada')),
  respondida_en timestamptz,
  created_at timestamptz not null default now(),
  check (equipo_id <> liga_id)
);
create unique index if not exists uq_postulacion_pendiente on public.postulaciones(equipo_id, liga_id) where estado = 'pendiente';
create index if not exists idx_postulacion_liga on public.postulaciones(liga_id, created_at desc);
alter table public.postulaciones enable row level security;

drop policy if exists post_select on public.postulaciones;
create policy post_select on public.postulaciones for select using (equipo_id = (select auth.uid()) or liga_id = (select auth.uid()));

drop policy if exists post_insert on public.postulaciones;
create policy post_insert on public.postulaciones for insert with check (
  equipo_id = (select auth.uid()) and estado = 'pendiente' and respondida_en is null
  and exists (select 1 from public.perfiles p where p.id = (select auth.uid()) and p.rol = 'club' and not p.suspendido)
  and exists (select 1 from public.perfiles l where l.id = liga_id and l.rol = 'liga' and not l.suspendido and not l.pausado)
  and not public.bloqueo_con(liga_id));
-- Sin update/delete directos: se usan las funciones de abajo.

create or replace function public.limitar_postulaciones() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.postulaciones where equipo_id = new.equipo_id and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Llegaste al máximo de 10 postulaciones por día.' using errcode = '54000';
  end if;
  return new;
end $$;
drop trigger if exists post_limite on public.postulaciones;
create trigger post_limite before insert on public.postulaciones for each row execute function public.limitar_postulaciones();

-- La liga acepta o rechaza una postulación pendiente dirigida a ella.
create or replace function public.responder_postulacion(p_id uuid, p_acepta boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.postulaciones set estado = case when p_acepta then 'aceptada' else 'rechazada' end, respondida_en = now()
   where id = p_id and liga_id = auth.uid() and estado = 'pendiente';
  return found;
end $$;
revoke all on function public.responder_postulacion(uuid, boolean) from public, anon;
grant execute on function public.responder_postulacion(uuid, boolean) to authenticated;

-- El equipo retira su postulación pendiente.
create or replace function public.retirar_postulacion(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.postulaciones set estado = 'retirada', respondida_en = now()
   where id = p_id and equipo_id = auth.uid() and estado = 'pendiente';
  return found;
end $$;
revoke all on function public.retirar_postulacion(uuid) from public, anon;
grant execute on function public.retirar_postulacion(uuid) to authenticated;

-- Solo con la postulación ACEPTADA cada parte ve el correo de la otra (el equipo lo autoriza al postular).
create or replace function public.contacto_postulacion(p_id uuid) returns text
language sql stable security definer set search_path = public, auth as $$
  select u.email from public.postulaciones p
    join auth.users u on u.id = case when p.liga_id = auth.uid() then p.equipo_id else p.liga_id end
   where p.id = p_id and p.estado = 'aceptada' and auth.uid() in (p.liga_id, p.equipo_id)
$$;
revoke all on function public.contacto_postulacion(uuid) from public, anon;
grant execute on function public.contacto_postulacion(uuid) to authenticated;

-- ───────────── Plantel (privado del equipo) ─────────────
create table if not exists public.plantel (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null default auth.uid() references public.perfiles(id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 2 and 80),
  posicion text check (posicion is null or posicion in ('Arquero','Defensa','Mediocampo','Delantero')),
  numero smallint check (numero is null or numero between 0 and 99),
  created_at timestamptz not null default now()
);
create index if not exists idx_plantel_equipo on public.plantel(equipo_id);
alter table public.plantel enable row level security;
drop policy if exists plantel_propio on public.plantel;
create policy plantel_propio on public.plantel for all
  using (equipo_id = (select auth.uid()))
  with check (equipo_id = (select auth.uid()) and (select count(*) from public.plantel x where x.equipo_id = (select auth.uid())) < 60);
