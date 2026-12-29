-- Verificación de identidad con Didit (proveedor externo).
-- Ligum NO guarda fotos, números de documento ni datos biométricos: solo el id de la sesión de Didit
-- y su estado. Las imágenes las procesa y guarda Didit según la retención configurada en su consola.
-- Solo las Edge Functions (clave de servicio) escriben aquí; cada usuario ve sus propias sesiones.

create table if not exists public.verificaciones_identidad (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfiles(id) on delete cascade,
  session_id text not null unique check (session_id ~ '^[A-Za-z0-9-]{8,64}$'),
  estado text not null default 'creada'
    check (estado in ('creada', 'en_curso', 'en_revision', 'aprobada', 'rechazada', 'abandonada', 'expirada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists verificaciones_identidad_usuario on public.verificaciones_identidad (usuario_id, created_at desc);

alter table public.verificaciones_identidad enable row level security;

drop policy if exists verif_identidad_select on public.verificaciones_identidad;
create policy verif_identidad_select on public.verificaciones_identidad for select to authenticated
  using (usuario_id = (select auth.uid()) or public.es_admin());

-- Sin políticas de insert/update/delete: los clientes no pueden crear ni cambiar estados.
revoke insert, update, delete on public.verificaciones_identidad from anon, authenticated;
