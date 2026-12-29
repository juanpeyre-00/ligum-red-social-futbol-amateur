# Cómo trabajar en Ligum

1. **Nunca directo en `main`.** Crea una rama (`git switch -c arreglo-registro`), haz tus cambios y abre un pull request.
2. **Revisiones automáticas.** GitHub Actions corre en cada pull request las tres revisiones (`npx tsc --noEmit`, `node --test scripts/security.test.mjs`, `npx expo export --platform web --clear`). No se une un pull request en rojo.
3. **Revisión.** Juan (con Claude) revisa y une el pull request. Claude revisa el repositorio todos los días y le avisa a Juan de cualquier cambio.
4. **Nada se pierde.** Todo queda en la historia de Git y cada semana Claude crea una rama de respaldo `respaldo/AAAA-MM-DD`. Nunca uses `git push --force` en `main` ni borres las ramas de respaldo.
5. **Base de datos.** Cada cambio es una migración nueva y numerada en `supabase/migrations/`, con RLS. No se edita una migración ya aplicada.
6. **Secretos.** Nunca claves ni tokens en el código, en commits o en issues. Van en Supabase › Edge Functions › Secrets. Si subiste uno por error, avísale a Juan de inmediato para cambiarlo.
7. **Datos personales.** No guardar fotos de cédulas ni números de documento. No poner RUT ni domicilio en textos públicos.

La guía completa del proyecto está en [`docs/SOCIO.md`](docs/SOCIO.md).
