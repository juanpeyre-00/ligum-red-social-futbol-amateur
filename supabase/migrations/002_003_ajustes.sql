-- 002: funciones SECURITY DEFINER que no deben ser públicas.
revoke all on function public.proteger_campos_perfil() from public, anon, authenticated;
revoke all on function public.registrar_impresion(uuid) from public, anon;
grant execute on function public.registrar_impresion(uuid) to authenticated;

-- 003: reportes flexibles (reportes de cuenta, de privacidad y de publicaciones).
alter table public.reportes alter column objetivo_id drop not null;
alter table public.reportes drop constraint if exists reportes_tipo_check;
alter table public.reportes add constraint reportes_tipo_check check (tipo in ('publicacion','comentario','perfil','otro','privacidad'));
alter table public.reportes add column if not exists referencia text check (referencia is null or char_length(referencia) <= 180);
alter table public.reportes add column if not exists detalle text check (detalle is null or char_length(detalle) <= 1000);
