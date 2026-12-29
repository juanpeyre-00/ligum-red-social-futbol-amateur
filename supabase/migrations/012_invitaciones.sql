-- 012: invitar jugadores al plantel con un enlace, sin que cada jugador necesite cuenta.
-- Una sola cuenta por equipo (capitán o delegado) administra todo. El capitán comparte un
-- enlace /unirse/<código>; el jugador escribe nombre, posición y número y queda en el plantel.
-- El capitán puede quitar a cualquiera y cambiar el enlace (el anterior deja de servir).
-- Ligum no guarda RUT, fecha de nacimiento ni contacto del jugador.

create table if not exists public.invitaciones_plantel (
  equipo_id uuid primary key references public.perfiles(id) on delete cascade,
  codigo text not null unique check (codigo ~ '^[a-f0-9]{32}$'),
  created_at timestamptz not null default now()
);
alter table public.invitaciones_plantel enable row level security;
drop policy if exists inv_plantel_select on public.invitaciones_plantel;
create policy inv_plantel_select on public.invitaciones_plantel for select to authenticated
  using (equipo_id = (select auth.uid()));
revoke insert, update, delete on public.invitaciones_plantel from anon, authenticated;

-- El capitán obtiene su enlace (lo crea la primera vez). p_nuevo = true lo cambia.
create or replace function public.invitacion_plantel(p_nuevo boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_codigo text;
begin
  if v_uid is null then raise exception 'sesion_requerida' using errcode = '28000'; end if;
  if not exists (select 1 from perfiles where id = v_uid and rol = 'club' and not suspendido) then
    raise exception 'solo_equipos' using errcode = '42501';
  end if;
  select codigo into v_codigo from invitaciones_plantel where equipo_id = v_uid;
  if v_codigo is null or p_nuevo then
    v_codigo := replace(gen_random_uuid()::text, '-', '');
    insert into invitaciones_plantel (equipo_id, codigo) values (v_uid, v_codigo)
      on conflict (equipo_id) do update set codigo = excluded.codigo, created_at = now();
  end if;
  return v_codigo;
end $$;
revoke all on function public.invitacion_plantel(boolean) from public, anon;
grant execute on function public.invitacion_plantel(boolean) to authenticated;

-- Quien abre el enlace ve solo el nombre del equipo, su comuna y su foto.
create or replace function public.ver_invitacion_plantel(p_codigo text)
returns table (equipo_nombre text, comuna text, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.nombre, p.comuna, p.avatar_url
  from invitaciones_plantel i join perfiles p on p.id = i.equipo_id
  where p_codigo ~ '^[a-f0-9]{32}$' and i.codigo = p_codigo and not p.suspendido and not p.pausado
$$;
revoke all on function public.ver_invitacion_plantel(text) from public;
grant execute on function public.ver_invitacion_plantel(text) to anon, authenticated;

-- El jugador se suma al plantel. Máximo 60 integrantes (trigger de 010) y 25 altas por hora por equipo.
create or replace function public.unirse_plantel(p_codigo text, p_nombre text, p_posicion text, p_numero smallint)
returns text
language plpgsql security definer set search_path = public as $$
declare v_equipo uuid; v_nombre text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g'));
begin
  if p_codigo !~ '^[a-f0-9]{32}$' then raise exception 'invitacion_invalida' using errcode = '22023'; end if;
  select i.equipo_id into v_equipo from invitaciones_plantel i join perfiles p on p.id = i.equipo_id
    where i.codigo = p_codigo and not p.suspendido and not p.pausado;
  if v_equipo is null then raise exception 'invitacion_invalida' using errcode = '22023'; end if;
  if char_length(v_nombre) not between 2 and 80 then raise exception 'nombre_invalido' using errcode = '22023'; end if;
  if p_posicion is not null and p_posicion not in ('Arquero','Defensa','Mediocampo','Delantero') then
    raise exception 'posicion_invalida' using errcode = '22023';
  end if;
  if p_numero is not null and (p_numero < 0 or p_numero > 99) then raise exception 'numero_invalido' using errcode = '22023'; end if;
  if (select count(*) from plantel where equipo_id = v_equipo and created_at > now() - interval '1 hour') >= 25 then
    raise exception 'demasiadas_altas' using errcode = '54000';
  end if;
  insert into plantel (equipo_id, nombre, posicion, numero) values (v_equipo, v_nombre, p_posicion, p_numero);
  return (select nombre from perfiles where id = v_equipo);
end $$;
revoke all on function public.unirse_plantel(text, text, text, smallint) from public;
grant execute on function public.unirse_plantel(text, text, text, smallint) to anon, authenticated;

revoke truncate, trigger, references on public.invitaciones_plantel from anon, authenticated;
