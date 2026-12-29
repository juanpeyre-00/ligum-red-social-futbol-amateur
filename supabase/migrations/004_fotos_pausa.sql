-- 004: portada, pausa de cuenta y almacenamiento de fotos de perfil/portada.
alter table public.perfiles add column if not exists portada_url text;
alter table public.perfiles add column if not exists pausado boolean not null default false;

-- Un perfil pausado no se ve para otros; el dueño sí lo ve.
drop policy if exists perfiles_select on public.perfiles;
create policy perfiles_select on public.perfiles for select
  using ((not suspendido and not pausado) or id = (select auth.uid()));

create or replace function public.autor_visible(p_id uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.perfiles where id = p_id and not suspendido and not pausado) $$;
revoke all on function public.autor_visible(uuid) from public, anon;
grant execute on function public.autor_visible(uuid) to authenticated;

drop policy if exists pub_select on public.publicaciones;
create policy pub_select on public.publicaciones for select using (
  (autor_id = (select auth.uid()) or (not oculta and public.autor_visible(autor_id)))
  and not exists (select 1 from public.bloqueos b
    where (b.bloqueador_id = (select auth.uid()) and b.bloqueado_id = autor_id)
       or (b.bloqueador_id = autor_id and b.bloqueado_id = (select auth.uid()))));

-- Buckets públicos de lectura; solo el dueño escribe en su carpeta <uid>/.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars','avatars',true,3145728,array['image/jpeg','image/png','image/webp']),
       ('portadas','portadas',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy fotos_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars','portadas') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy fotos_update on storage.objects for update to authenticated
  using (bucket_id in ('avatars','portadas') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy fotos_delete on storage.objects for delete to authenticated
  using (bucket_id in ('avatars','portadas') and (storage.foldername(name))[1] = (select auth.uid())::text);
