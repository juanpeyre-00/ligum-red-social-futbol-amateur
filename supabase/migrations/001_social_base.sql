-- Ligum · base social real (Supabase). Aplicar ANTES de conectar la app.
-- Todo con RLS activado. Sin políticas = sin acceso.

create extension if not exists "pgcrypto";

-- Perfiles públicos (1 por cuenta de auth). rol: club | liga
create table if not exists public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null check (handle ~ '^[a-z0-9_]{3,24}$'),
  nombre text not null check (char_length(nombre) between 2 and 80),
  rol text not null default 'club' check (rol in ('club','liga')),
  comuna text,
  bio text check (bio is null or char_length(bio) <= 280),
  avatar_url text,
  plan text not null default 'gratis' check (plan in ('gratis','premium','organizador')),
  plan_hasta timestamptz,
  verificado boolean not null default false,
  suspendido boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.publicaciones (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null references public.perfiles(id) on delete cascade,
  cuerpo text not null check (char_length(cuerpo) between 1 and 1000),
  etiqueta text,
  imagen_url text,
  oculta boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_pub_created on public.publicaciones(created_at desc);
create index if not exists idx_pub_autor on public.publicaciones(autor_id);

create table if not exists public.comentarios (
  id uuid primary key default gen_random_uuid(),
  publicacion_id uuid not null references public.publicaciones(id) on delete cascade,
  autor_id uuid not null references public.perfiles(id) on delete cascade,
  cuerpo text not null check (char_length(cuerpo) between 1 and 500),
  oculto boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_com_pub on public.comentarios(publicacion_id);

create table if not exists public.reacciones (
  publicacion_id uuid references public.publicaciones(id) on delete cascade,
  usuario_id uuid references public.perfiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (publicacion_id, usuario_id)
);

create table if not exists public.seguidores (
  seguidor_id uuid references public.perfiles(id) on delete cascade,
  seguido_id uuid references public.perfiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (seguidor_id, seguido_id),
  check (seguidor_id <> seguido_id)
);

create table if not exists public.bloqueos (
  bloqueador_id uuid references public.perfiles(id) on delete cascade,
  bloqueado_id uuid references public.perfiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (bloqueador_id, bloqueado_id)
);

create table if not exists public.reportes (
  id uuid primary key default gen_random_uuid(),
  reportante_id uuid not null references public.perfiles(id) on delete cascade,
  tipo text not null check (tipo in ('publicacion','comentario','perfil')),
  objetivo_id uuid not null,
  motivo text not null check (char_length(motivo) between 3 and 500),
  estado text not null default 'abierto' check (estado in ('abierto','revisado','accion_tomada','descartado')),
  created_at timestamptz not null default now()
);

-- Interés comercial (planes / auspicios): el pago real se hace fuera de la app en la beta.
create table if not exists public.interes_comercial (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfiles(id) on delete cascade,
  oferta text not null check (oferta in ('organizador','premium','auspicio')),
  nota text check (nota is null or char_length(nota) <= 500),
  created_at timestamptz not null default now()
);

-- Espacios publicitarios propios (anuncio identificado). Mostrar solo a plan gratis.
create table if not exists public.anuncios (
  id uuid primary key default gen_random_uuid(),
  anunciante text not null,
  titulo text not null,
  texto text,
  url text,
  imagen_url text,
  comuna text,
  activo boolean not null default false,
  desde date, hasta date,
  impresiones integer not null default 0,
  clics integer not null default 0
);

create index if not exists idx_com_autor on public.comentarios(autor_id);
create index if not exists idx_reac_usuario on public.reacciones(usuario_id);
create index if not exists idx_seg_seguido on public.seguidores(seguido_id);
create index if not exists idx_blo_bloqueado on public.bloqueos(bloqueado_id);
create index if not exists idx_rep_reportante on public.reportes(reportante_id);
create index if not exists idx_int_usuario on public.interes_comercial(usuario_id);

-- ---------- RLS ----------
alter table public.perfiles enable row level security;
alter table public.publicaciones enable row level security;
alter table public.comentarios enable row level security;
alter table public.reacciones enable row level security;
alter table public.seguidores enable row level security;
alter table public.bloqueos enable row level security;
alter table public.reportes enable row level security;
alter table public.interes_comercial enable row level security;
alter table public.anuncios enable row level security;

-- Perfiles: lectura pública; solo el dueño crea/edita el suyo.
-- plan, verificado y suspendido NO los puede cambiar el usuario (ver trigger).
create policy perfiles_select on public.perfiles for select using (not suspendido or id = (select auth.uid()));
create policy perfiles_insert on public.perfiles for insert to authenticated with check (id = (select auth.uid()) and plan = 'gratis' and verificado = false and suspendido = false);
create policy perfiles_update on public.perfiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create or replace function public.proteger_campos_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and (new.plan is distinct from old.plan or new.plan_hasta is distinct from old.plan_hasta
     or new.verificado is distinct from old.verificado or new.suspendido is distinct from old.suspendido) then
    raise exception 'Campo protegido';
  end if;
  return new;
end $$;
drop trigger if exists trg_proteger_perfil on public.perfiles;
create trigger trg_proteger_perfil before update on public.perfiles for each row execute function public.proteger_campos_perfil();

-- Publicaciones: ver las no ocultas y de autores no bloqueados (en ambos sentidos).
create policy pub_select on public.publicaciones for select using (
  (not oculta or autor_id = (select auth.uid()))
  and not exists (select 1 from public.bloqueos b
    where (b.bloqueador_id = (select auth.uid()) and b.bloqueado_id = autor_id)
       or (b.bloqueador_id = autor_id and b.bloqueado_id = (select auth.uid()))));
create policy pub_insert on public.publicaciones for insert to authenticated with check (
  autor_id = (select auth.uid()) and not exists (select 1 from public.perfiles p where p.id = (select auth.uid()) and p.suspendido));
create policy pub_delete on public.publicaciones for delete to authenticated using (autor_id = (select auth.uid()));

create policy com_select on public.comentarios for select using (not oculto or autor_id = (select auth.uid()));
create policy com_insert on public.comentarios for insert to authenticated with check (
  autor_id = (select auth.uid()) and not exists (select 1 from public.perfiles p where p.id = (select auth.uid()) and p.suspendido));
create policy com_delete on public.comentarios for delete to authenticated using (autor_id = (select auth.uid()));

create policy reac_select on public.reacciones for select using (true);
create policy reac_insert on public.reacciones for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy reac_delete on public.reacciones for delete to authenticated using (usuario_id = (select auth.uid()));

create policy seg_select on public.seguidores for select using (true);
create policy seg_insert on public.seguidores for insert to authenticated with check (seguidor_id = (select auth.uid()));
create policy seg_delete on public.seguidores for delete to authenticated using (seguidor_id = (select auth.uid()));

create policy blo_all on public.bloqueos for all to authenticated using (bloqueador_id = (select auth.uid())) with check (bloqueador_id = (select auth.uid()));

-- Reportes: se crean, no se leen desde la app (los revisa el equipo en el panel de Supabase).
create policy rep_insert on public.reportes for insert to authenticated with check (reportante_id = (select auth.uid()));

create policy int_insert on public.interes_comercial for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy int_select on public.interes_comercial for select to authenticated using (usuario_id = (select auth.uid()));

create policy anu_select on public.anuncios for select using (activo and (desde is null or desde <= current_date) and (hasta is null or hasta >= current_date));

-- Contadores de anuncios: solo vía función, nunca update directo.
create or replace function public.registrar_impresion(p_id uuid) returns void
language sql security definer set search_path = public as
$$ update public.anuncios set impresiones = impresiones + 1 where id = p_id and activo $$;
revoke all on function public.registrar_impresion(uuid) from public;
grant execute on function public.registrar_impresion(uuid) to anon, authenticated;

-- Eliminación de cuenta: borra el usuario de auth y todo cae en cascada.
create or replace function public.eliminar_mi_cuenta() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.eliminar_mi_cuenta() from public, anon;
grant execute on function public.eliminar_mi_cuenta() to authenticated;
