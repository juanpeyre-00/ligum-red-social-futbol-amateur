# Ligum: guía para el socio técnico

Bienvenido, Martín. Esta guía se lee en 10 minutos y permite empezar a trabajar el mismo día. Actualizada el 29 de diciembre de 2026.

## 1. Qué es Ligum

Ligum es una red social y herramienta de gestión para el fútbol amateur en Chile. Conecta a las **ligas** (organizadores de torneos de futbolito y fútbol 7) con los **equipos** que buscan dónde jugar.

- **La liga** publica su perfil con cupos, días, horarios, sedes y precios. Recibe postulaciones de equipos y las acepta o rechaza, arma campeonatos (formato, fixture, resultados y tabla) y publica novedades.
- **El equipo** encuentra ligas cerca, postula, administra su plantel y sigue a su liga.
- **Confianza:** cuentas verificadas (identidad con Didit), reportes, bloqueo de usuarios y panel de moderación.

Primer cliente en conversación: **Acción Total** (Liga Superior, Copa Acción Total, torneos corporativos). La reunión se está agendando para los primeros días de enero de 2027. Les ofrecemos un piloto gratis de 1 mes.

## 2. Estado actual

**Funciona hoy (con Supabase real):**

- registro con correo y código, y recuperación de contraseña;
- perfiles de liga y de equipo, búsqueda de ligas, postulaciones y plantel;
- campeonatos con tabla, publicaciones y fotos;
- bloqueo, reportes y moderación, y verificación de identidad;
- textos legales (borradores) y modo demo con datos de ejemplo.

**Hecho en el código, falta activar con credenciales:**

- ingreso con Google y Facebook (Supabase › Authentication › Providers; los botones aparecen solos cuando se activan);
- verificación de identidad con Didit (3 secretos en Supabase);
- pagos con Mercado Pago (secreto en Supabase).

**Cómo funcionan las cuentas (cambio del 29 dic 2026, a partir de tu comentario):**

- **Una sola cuenta por equipo:** la del capitán o delegado. Los jugadores **no necesitan cuenta**.
- El capitán toca **"Compartir por WhatsApp"** en *Mi equipo* y manda el enlace `/unirse/<código>` al grupo. Cada jugador lo abre, escribe nombre, posición y número, y aparece en el plantel. El capitán puede quitar a cualquiera y **cambiar el enlace** (el anterior deja de servir). También puede agregarlos a mano.
- La liga toca **"Invitar equipos"** en su panel y comparte `/liga/<id>`. Quien lo abre sin cuenta ve la liga real y un botón **"Crear cuenta y postular"**, que crea la cuenta de equipo y lo lleva directo a postular a esa liga.
- Código: `supabase/migrations/012_invitaciones.sql` y `013_liga_publica.sql`, `lib/plantel.ts`, `lib/compartir.ts`, `app/unirse/[codigo].tsx`, `components/equipo/InvitarJugadores.tsx`.

**Pendiente o bloqueado:**

- El sitio público `ligum.netlify.app` todavía muestra una versión antigua. Falta un token válido de Netlify para publicar la nueva; el build ya está listo.
- App nativa: todavía no hay build de Android ni de iOS (existe `eas.json`). iOS requiere Apple Developer (US$99 al año), así que por ahora el plan es web + Android.
- El plan gratis de Supabase pausa el proyecto tras 7 días sin uso.
- Los textos legales son borradores sin revisión de un abogado.

## 3. Cómo está hecho

- **App:** Expo SDK 57, Expo Router y React Native (react-native-web para la web), en TypeScript, con zustand para el estado. Una sola base de código para web, Android e iOS.
- **Backend:** Supabase (proyecto `qdchcrcpshmmkmohfgxt`, región São Paulo): Postgres con RLS en todas las tablas, Auth, Storage para las fotos y Edge Functions en Deno.
- **Edge Functions:**
  - `didit-crear-sesion` y `didit-webhook` (identidad);
  - `mp-crear-pago` y `mp-webhook` (Mercado Pago).

  Los webhooks verifican la firma y vuelven a consultar el estado al proveedor antes de confiar.
- **Hosting web:** Netlify, con el sitio estático que genera `expo export` y `_redirects` para las rutas.
- **Seguridad:** la app nunca envía campos sensibles (rol, verificado, organizador); los fija el servidor con triggers y políticas. No se guardan fotos de cédulas.

**Importante:** Expo 57 cambió mucho. Antes de escribir código de Expo, lee la documentación de esa versión exacta: https://docs.expo.dev/versions/v57.0.0/

## 4. Dónde está cada cosa

- `app/`: pantallas (Expo Router).
  - `(tabs)/`: las pestañas principales.
  - `auth/`: registro e ingreso.
  - `dirigente/`: panel de la liga y campeonatos.
  - `liga/[id]`: ficha pública de una liga.
  - `seguridad/`: verificación, reportes y bloqueos.
  - `admin/moderacion` y `legal/`.
- `lib/`: lógica y acceso a datos (`account.ts`, `ligas.ts`, `campeonatos.ts`, `plantel.ts`, `socialAuth.ts`, `identidad.ts`, `pagos.ts`, `moderacion.ts` y otros). `mockData.ts` alimenta el modo demo.
- `supabase/migrations/`: el esquema completo, migraciones 001 a 011, todas aplicadas en producción.
- `supabase/functions/`: Edge Functions, con helpers compartidos en `_shared/`.
- `scripts/security.test.mjs`: 36 pruebas de seguridad y de lógica, que corren sin red.
- `docs/legal/`: textos legales en borrador (se generan a `lib/legalDocs.ts`). `docs/security/`: programa de seguridad.
- `HANDOFF.md`: bitácora detallada de todo lo hecho y de los pasos pendientes. **Es el documento a leer después de este.**
- `CONTRIBUTING.md`: cómo trabajar en el repositorio (ramas, pull requests, respaldos).

## 5. Correrlo en tu computador

1. Acepta la invitación de GitHub al repositorio privado `juanpeyre-00/ligum-red-social-futbol-amateur` y clónalo.
2. Corre `npm install`.
3. Crea `.env` a partir de `.env.example`, con la URL de Supabase y la clave **publicable** (Supabase › Project Settings › API Keys). Nunca la clave secreta.
4. Corre `npm run web` y abre http://localhost:8081. Para probar sin cuenta, en la pantalla de ingreso elige "Ver demo como equipo" o "Ver demo como organizador".
5. En el celular: corre `npm start` y escanea el código QR con la app Expo Go.

Antes de cada commit corre las tres revisiones del proyecto (GitHub Actions también las corre en cada pull request):

1. `npx tsc --noEmit` (se ignoran los errores dentro de `base44/`, que es código antiguo)
2. `node --test scripts/security.test.mjs`
3. `npx expo export --platform web --clear`

## 6. Cómo trabajamos y por qué nada se pierde

- **Ramas y pull requests:** nadie trabaja directo en `main`. Cada cambio va en una rama con un pull request; las revisiones automáticas corren solas, y Juan (con Claude) revisa y une.
- **Respaldo:** todo queda en la historia de Git, y Claude crea cada semana una rama `respaldo/AAAA-MM-DD` con una copia de `main`. Si algo se rompe, se vuelve a esa copia en un minuto.
- **Seguimiento diario:** Claude revisa el repositorio todos los días. Le avisa a Juan de cada commit y pull request nuevo, y de cualquier cosa rara (un `push --force`, archivos borrados o un secreto subido por error).

## 7. Reglas del proyecto

- Nunca claves ni tokens en el código, en commits ni en el chat. Los secretos van en Supabase › Edge Functions › Secrets.
- No guardar fotos de cédulas ni números de documento.
- No enviar correos ni publicar en redes en nombre de Ligum sin aprobación de Juan.
- No poner RUT ni domicilio en textos públicos.
- Los textos legales son borradores hasta que los revise un abogado.
- Cada cambio de base de datos es una migración nueva y numerada en `supabase/migrations/`, con RLS.

## 8. Accesos

Cada uno entra con su propia cuenta, y nadie comparte contraseñas. Juan te invita a:

- [ ] **GitHub:** colaborador del repositorio privado. Te llega un correo de GitHub; acéptalo y ya ves todo el código, esta guía y `HANDOFF.md`.
- [ ] **Supabase:** miembro de la organización, con rol Developer: base de datos, logs y funciones.
- [ ] **Netlify:** miembro del equipo, para publicar el sitio.
- [ ] **Documentos de Claude** (esta guía y el plan piloto con ligas): Juan te los comparte. Si te aparece "Solicitar acceso", pídelo; Juan recibe el aviso y lo aprueba.
- [ ] Más adelante, solo si los necesitas: Didit, Mercado Pago, Google Cloud y Meta for Developers.

Si algo no abre, escríbele a Juan: el aviso le llega y lo revisa con Claude ese mismo día.

## 9. En qué puedes ayudar primero (en orden)

1. **Publicar la versión nueva** en Netlify y dejar el deploy automático desde GitHub, para que cada push a `main` publique solo.
2. **Rediseño:** proponer y aplicar el diseño que tienes en mente (pantallas en `app/`, colores y tipografías en `constants/theme.ts`). Mejor en una rama con PR y capturas antes y después.
3. **Probar todo como usuario real** en web y Android, sobre todo registrarse, crear una liga, invitar equipos y postular. Cada falla se anota como un issue en GitHub.
4. **Build de Android** con EAS (gratis), para instalarla como APK y luego subirla a Google Play (pago único de US$25).
5. **Evitar la pausa de Supabase** y revisar los avisos de seguridad y rendimiento de su panel.

## 10. Enlaces

- Repositorio (privado): https://github.com/juanpeyre-00/ligum-red-social-futbol-amateur
- Sitio: https://ligum.netlify.app (muestra la versión antigua hasta el próximo deploy)
- Demo con capturas: https://claude.ai/artifact/WSBXb7Jgb6RDKbttR1b9uh (Juan la comparte)
- Documentación de Expo 57: https://docs.expo.dev/versions/v57.0.0/
