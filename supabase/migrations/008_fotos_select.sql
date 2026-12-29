-- Storage: cada usuario puede listar los archivos de SU carpeta en avatars/portadas.
-- Sin esta política, list() devolvía vacío y remove() no borraba nada (la foto "quitada"
-- seguía publicada) y las subidas con upsert fallaban por RLS.
-- Las fotos siguen siendo públicas por URL (buckets públicos); esto solo permite listar
-- y borrar lo propio.
drop policy if exists fotos_select on storage.objects;
create policy fotos_select on storage.objects for select to authenticated
  using (bucket_id in ('avatars','portadas') and (storage.foldername(name))[1] = (select auth.uid())::text);
