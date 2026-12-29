-- 013: quien abre el enlace de una liga sin tener cuenta ve sus campeonatos (solo datos públicos:
-- nombre, modalidad, formato, días y cantidad de equipos). El perfil de la liga ya era público.
grant execute on function public.campeonatos_publicos(uuid) to anon;

-- Las políticas públicas de perfiles y publicaciones llaman a estas funciones; sin permiso,
-- un visitante sin cuenta recibía un error. Para anon todas devuelven false o datos ya públicos.
grant execute on function public.es_admin() to anon;
grant execute on function public.bloqueo_con(uuid) to anon;
grant execute on function public.autor_visible(uuid) to anon;
