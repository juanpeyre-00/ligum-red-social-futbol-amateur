-- Bloquear usuarios desde la app.
-- Un bloqueo es mutuo en sus efectos: ninguno de los dos ve las publicaciones ni los
-- comentarios del otro, no puede comentar ni reaccionar a sus publicaciones ni seguirlo,
-- y al bloquear se eliminan los seguimientos entre ambos.
-- La persona bloqueada no ve quién la bloqueó (la tabla solo es visible para quien bloquea).

alter table public.bloqueos alter column bloqueador_id set default auth.uid();
alter table public.bloqueos drop constraint if exists bloqueos_no_a_si_mismo;
alter table public.bloqueos add constraint bloqueos_no_a_si_mismo check (bloqueador_id <> bloqueado_id);

-- ¿Hay un bloqueo, en cualquier sentido, entre quien consulta y p_otro?
-- SECURITY DEFINER porque la RLS de bloqueos oculta los bloqueos que otros hicieron
-- contra mí; solo responde por pares que incluyen a auth.uid().
create or replace function public.bloqueo_con(p_otro uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.uid() is not null and p_otro is not null and exists (
    select 1 from public.bloqueos b
     where (b.bloqueador_id = auth.uid() and b.bloqueado_id = p_otro)
        or (b.bloqueador_id = p_otro and b.bloqueado_id = auth.uid())), false)
$$;
revoke all on function public.bloqueo_con(uuid) from public, anon;
grant execute on function public.bloqueo_con(uuid) to authenticated;

-- ¿Puede quien consulta interactuar (comentar / reaccionar) con esta publicación?
create or replace function public.puede_interactuar(p_publicacion uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.publicaciones p
     where p.id = p_publicacion
       and (p.autor_id = auth.uid() or (not p.oculta and public.autor_visible(p.autor_id)))
       and not public.bloqueo_con(p.autor_id))
$$;
revoke all on function public.puede_interactuar(uuid) from public, anon;
grant execute on function public.puede_interactuar(uuid) to authenticated;

-- Publicaciones: oculta en ambos sentidos (antes solo funcionaba para quien bloqueaba).
drop policy if exists pub_select on public.publicaciones;
create policy pub_select on public.publicaciones for select using (
  ((autor_id = (select auth.uid())) or ((not oculta) and public.autor_visible(autor_id)))
  and not public.bloqueo_con(autor_id));

-- Comentarios: no se ven los de cuentas bloqueadas y no se comenta donde hay bloqueo.
drop policy if exists com_select on public.comentarios;
create policy com_select on public.comentarios for select using (
  ((not oculto) or (autor_id = (select auth.uid()))) and not public.bloqueo_con(autor_id));

drop policy if exists com_insert on public.comentarios;
create policy com_insert on public.comentarios for insert with check (
  autor_id = (select auth.uid())
  and not exists (select 1 from public.perfiles p where p.id = (select auth.uid()) and p.suspendido)
  and public.puede_interactuar(publicacion_id));

-- Reacciones: no se reacciona donde hay bloqueo.
drop policy if exists reac_insert on public.reacciones;
create policy reac_insert on public.reacciones for insert with check (
  usuario_id = (select auth.uid()) and public.puede_interactuar(publicacion_id));

-- Seguidores: no se sigue a quien hay bloqueo.
drop policy if exists seg_insert on public.seguidores;
create policy seg_insert on public.seguidores for insert with check (
  seguidor_id = (select auth.uid()) and seguidor_id <> seguido_id and not public.bloqueo_con(seguido_id));

-- Al bloquear se cortan los seguimientos en ambos sentidos.
create or replace function public.bloqueo_corta_seguimientos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.seguidores
   where (seguidor_id = new.bloqueador_id and seguido_id = new.bloqueado_id)
      or (seguidor_id = new.bloqueado_id and seguido_id = new.bloqueador_id);
  return new;
end $$;
revoke all on function public.bloqueo_corta_seguimientos() from public, anon, authenticated;

drop trigger if exists bloqueo_corta_seguimientos on public.bloqueos;
create trigger bloqueo_corta_seguimientos after insert on public.bloqueos
  for each row execute function public.bloqueo_corta_seguimientos();
