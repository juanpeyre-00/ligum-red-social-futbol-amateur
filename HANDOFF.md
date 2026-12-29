# Ligum: traspaso a Claude Code (17 dic 2026)

Leer primero AGENTS.md (Expo SDK 57: revisar https://docs.expo.dev/versions/v57.0.0/ antes de escribir código Expo).

## Estado real
- App Expo Router + react-native-web + zustand. Sitio en https://ligum.netlify.app (se publica arrastrando `dist/` a Netlify; build: `npx expo export --platform web --clear`, luego agregar `dist/_redirects` con `/*  /index.html  200`).
- Backend: Supabase proyecto `qdchcrcpshmmkmohfgxt` (migraciones en `supabase/migrations/001..011`, todas aplicadas). RLS en todas las tablas. Tests: `node --test scripts/security.test.mjs` (38/38).
- Hecho: registro/login, feed real (comentarios, likes, seguir), reportes, eliminar/pausar cuenta, fotos de perfil y portada (buckets `avatars` y `portadas`), anuncios "Auspiciado" solo para plan gratis (`components/AdCard.tsx`, tabla `anuncios`), lectura de normas/privacidad/términos (`app/legal/[doc].tsx`, generado desde `docs/legal/*.md` en `lib/legalDocs.ts`), clic y animación en pestañas.
- Pagos: `app/planes.tsx` muestra botón "Pagar con Mercado Pago" si existen `EXPO_PUBLIC_MP_LINK_ORGANIZADOR` / `EXPO_PUBLIC_MP_LINK_PREMIUM` (links públicos de Mercado Pago). El plan se activa a mano (UPDATE de `perfiles.plan`, el trigger solo lo permite con service role / SQL).

## Pendiente original del traspaso (ya resuelto: ver secciones 1–6 y "Cierre")
1. Probar registro, login y recuperar contraseña en el sitio publicado (Supabase tiene "Confirm email" desactivado). Implementar pantalla de recuperación de contraseña.
2. Migrar `app/dirigente/campeonatos.tsx`, `components/liga/LeagueResults.tsx` y `lib/base44.ts` de Base44 a Supabase (tablas nuevas con RLS + migración 005).
3. Pagos automáticos: Edge Function de Supabase con webhook de Mercado Pago que active `perfiles.plan`/`plan_hasta`. El access token va como secret en Supabase (lo ingresa el dueño, nunca en el código ni en el chat).
4. Bloquear usuarios desde la UI (tabla `bloqueos` ya existe).
5. Verificación de identidad: NO guardar cédulas en Ligum; integrar proveedor (decisión del dueño) o sello manual `verificado`.
6. Cámara/subida de fotos nativa: `expo-image-picker` ya instalado; falta permiso/prueba en dispositivo.
7. Revisar accesibilidad, rendimiento y textos en español.

## Reglas
- No guardar secretos en el repo. No enviar correos ni publicar redes sin confirmación del dueño.
- No poner RUT/domicilio en nuevos textos públicos sin confirmar.
- Los textos legales son borradores; requieren abogado antes de cobrar.
- Después de cada cambio: `npx tsc --noEmit` (ignorar errores de `base44/`), tests de seguridad, build web.

## Trabajo de Claude Code (17 dic 2026)

### 1. Registro, login y recuperación de contraseña — HECHO
- Probado en el sitio publicado (https://ligum.netlify.app) con una cuenta de prueba `ligum.qa.*@example.com` (rol liga): el registro de 4 pasos crea la cuenta y entra al inicio, el login con la contraseña correcta entra, y con una contraseña incorrecta muestra "Correo o contraseña incorrectos". "¿La olvidaste?" no hacía nada (era un `Pressable` sin acción).
- Nuevo: `app/auth/recuperar.tsx` (pide el correo y envía el enlace con `resetPasswordForEmail`; siempre responde "si existe una cuenta…" para no revelar qué correos están registrados) y `app/auth/nueva-clave.tsx` (contraseña nueva de mínimo 8 caracteres + confirmación; al guardar cierra **todas** las sesiones de la cuenta con `signOut({ scope: 'global' })`).
- `lib/passwordRecovery.ts`: lógica compartida. El enlace del correo vuelve a `/auth/callback` (la misma URL que ya usa Google), que detecta `type=recovery` y redirige a `/auth/nueva-clave`. En la app nativa el callback ahora lee el deep link con `Linking.useLinkingURL()` (SDK 57; `useURL` está obsoleto). Los enlaces vencidos (`otp_expired`) muestran un mensaje claro.
- "¿La olvidaste?" en `app/auth/login.tsx` abre `/auth/recuperar`. Estilos compartidos en `components/auth/authFormStyles.ts`.
- `public/_redirects` agregado: ahora `npx expo export` lo copia solo a `dist/` y ya no hay que agregarlo a mano.
- Probado de punta a punta con el build local conectado a Supabase real: la petición de recuperación sale con el correo normalizado y `redirect_to=<sitio>/auth/callback` (se interceptó para **no enviar correos**); el enlace de recuperación (simulado con una sesión real de la cuenta de prueba) abre la pantalla nueva, valida largo y coincidencia, cambia la contraseña, revoca el refresh token anterior (400), la contraseña vieja ya no entra y la nueva sí.
- Tests nuevos en `scripts/security.test.mjs` (15/15).
- **Pendiente del dueño (no se puede desde aquí):** en Supabase > Authentication > URL Configuration, confirmar que `https://ligum.netlify.app/auth/callback` (y `ligum://auth/callback` para la app) esté en "Redirect URLs"; si no, el enlace del correo vuelve a la Site URL. El envío real del correo de recuperación no se probó porque requiere enviar un correo: pruébalo tú con tu propio correo desde "¿La olvidaste?". Con el SMTP por defecto de Supabase el límite es de pocos correos por hora; para producción conviene un SMTP propio.
- Para publicar: `npx expo export --platform web --clear` con un `.env` local (no versionado) que tenga `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, y subir `dist/` a Netlify.

### 2. Campeonatos y resultados: de Base44 a Supabase — HECHO
- En Base44 la entidad `SummerTournamentEntry` tenía **0 registros**, así que no hubo datos que copiar; se migró solo el código.
- Migración `supabase/migrations/005_campeonatos.sql` (aplicada): tablas `campeonatos`, `campeonato_equipos` y `campeonato_partidos`, todas con RLS.
  - Solo el organizador dueño ve y edita sus campeonatos, equipos y partidos. Crear un campeonato exige un perfil `rol = 'liga'` no suspendido. Desde la app no se borra nada (igual que en Base44).
  - La base valida: nombre de equipo único por campeonato (sin distinguir mayúsculas), correo en minúsculas con formato válido, goles de 0 a 99 y ambos o ninguno, un equipo no juega contra sí mismo, y ambos equipos de un partido pertenecen a ese campeonato (llave foránea compuesta).
  - `mis_resultados()` (SECURITY DEFINER, solo para usuarios con sesión) reemplaza la función `club-results` de Base44: devuelve a la cuenta de equipo los partidos con marcador de los equipos vinculados a su correo, sin exponer correos ni datos del organizador. El asesor de Supabase la marca como "ejecutable por usuarios con sesión": es intencional.
- Código: `lib/campeonatos.ts` (capa de datos), `app/dirigente/campeonatos.tsx` y `components/liga/LeagueResults.tsx` ahora usan Supabase. Mensajes claros si el nombre está repetido o si la cuenta no tiene permiso. Se borró `lib/base44.ts` y se desinstalaron `@base44/sdk` y `@base44/vite-plugin`; el bundle web ya no contiene Base44. La carpeta `base44/` queda solo como referencia.
- Probado contra Supabase real con 3 cuentas de prueba (organizador A, equipo B, otro organizador C): 24/24 comprobaciones de RLS y validaciones (C no ve, no agrega ni modifica nada de A; B solo recibe su resultado; una cuenta de equipo no crea campeonatos; anónimo no accede). En el navegador: A ve su campeonato, la tabla y agrega equipos; B ve "3–1 frente a Rival QA" en la pestaña Equipo.
- Tests: 18/18. Nota: la vinculación es por correo, como en Base44. Con "Confirm email" desactivado, alguien podría registrarse antes con el correo de un equipo y ver sus marcadores (solo eso). Al activar la confirmación de correo el riesgo desaparece.

### 3. Pagos automáticos con Mercado Pago — HECHO (falta que el dueño cargue los secretos)
- Migración `supabase/migrations/006_pagos_mercadopago.sql` (aplicada):
  - `planes_precios`: precio por plan (organizador: $19.990 CLP por 30 días). La app solo ve precios activos. Premium no tiene precio todavía, así que no se puede comprar.
  - `pagos`: un registro por intento de pago. Cada usuario ve solo los suyos y nadie los escribe desde la app.
  - `aplicar_pago()`: activa el plan y no aplica dos veces el mismo pago. Si el plan sigue vigente, suma los días. Solo la puede llamar el servidor.
  - `vencer_planes()`: devuelve a "gratis" los planes vencidos. Corre a diario con pg_cron (job `ligum_vencer_planes`, 04:15 UTC).
- Edge Functions (desplegadas):
  - `mp-crear-pago` (requiere sesión). Valida el plan; el plan organizador es solo para cuentas `rol = 'liga'`. Toma el precio desde la base, nunca desde la app. Limita a 5 intentos cada 10 min. Crea la preferencia de Checkout Pro y devuelve el link. Acepta llamadas solo desde https://ligum.netlify.app (o `SITE_URL`) y `http://localhost:8081`.
  - `mp-webhook` (sin sesión, protegido por firma). Verifica `x-signature` (HMAC-SHA256). Consulta el pago en la API de Mercado Pago, sin confiar en el aviso. Activa el plan solo si el pago está aprobado, en CLP, con monto ≥ al precio y con referencia que coincida. Los reembolsos y contracargos quedan registrados pero **no quitan el plan solos**: decide el dueño.
  - Código compartido y probado en `supabase/functions/_shared/mercadopago.ts`.
- App: `lib/pagos.ts` y `app/planes.tsx`:
  - El precio viene del servidor y el botón "Pagar con Mercado Pago" abre el checkout.
  - Al volver muestra aprobado, pendiente o rechazado. Si fue aprobado, revisa cada 3 s hasta ver el plan activo.
  - Muestra "Tu plan … vigente hasta".
  - Si los pagos aún no están configurados, usa el link antiguo `EXPO_PUBLIC_MP_LINK_*` si existe; si no, muestra "El pago en línea aún no está habilitado".
- Probado contra Supabase real:
  - Sin sesión → 401. Plan inventado → 400. Cuenta de equipo → 403. Premium → 409. Sin token de MP → 503. Origen ajeno → 403.
  - Webhook: GET → 405. Avisos que no son de pago se ignoran. Sin secretos → 503 (no activa nada).
  - Un usuario no puede leer pagos ajenos, insertar pagos, llamar `aplicar_pago` ni cambiarse el plan.
  - Por SQL (en una transacción revertida): el primer `aplicar_pago` activa 30 días y el segundo devuelve false; `vencer_planes` lo vuelve a gratis.
  - En el navegador: se ve el precio, el aviso de rechazo y el mensaje sin configurar.
  - Tests 21/21.
- **Pendiente del dueño:**
  1. En Mercado Pago (Tus integraciones > tu aplicación > Webhooks), configurar la URL `https://qdchcrcpshmmkmohfgxt.supabase.co/functions/v1/mp-webhook` con el evento **Pagos** y copiar la "clave secreta" de la firma.
  2. En Supabase > Edge Functions > Secrets, crear `MP_ACCESS_TOKEN` (access token de producción) y `MP_WEBHOOK_SECRET` (la clave del paso 1). `SITE_URL` es opcional; por defecto es https://ligum.netlify.app.
  3. Hacer un pago real pequeño o con credenciales de prueba y revisar que el plan se active. El formato de la firma se implementó según la documentación de Mercado Pago, que desde aquí no se pudo consultar: si el webhook responde 401, revisar los logs de `mp-webhook`.
  4. Precio de Premium: `insert into planes_precios (plan, precio_clp, dias, activo) values ('premium', <precio>, 30, true);` cuando lo decidas.
  5. Los textos legales (términos de cobro y reembolsos) siguen siendo borradores.

### 4. Bloquear usuarios desde la UI — HECHO
- **Falla corregida:** la política anterior de `publicaciones` quería ocultar en ambos sentidos, pero la RLS de `bloqueos` solo deja ver los bloqueos propios. Por eso, si alguien te bloqueaba, igual veías sus publicaciones. Además, los comentarios de cuentas bloqueadas seguían visibles y se podía comentar, reaccionar o seguir a quien te bloqueó.
- Migración `supabase/migrations/007_bloqueos.sql` (aplicada):
  - `bloqueo_con(otro)` (SECURITY DEFINER) solo responde por pares que incluyen a quien consulta.
  - `puede_interactuar(publicación)` decide si se puede comentar o reaccionar.
  - Con un bloqueo, en ambos sentidos: no se ven publicaciones ni comentarios, no se comenta, no se reacciona y no se sigue.
  - Al bloquear se borran los seguimientos entre ambos (trigger).
  - No se puede bloquear a uno mismo. `bloqueador_id` lo pone la base.
  - La persona bloqueada no ve quién la bloqueó.
- App:
  - Ícono de bloquear en cada publicación ajena y "Bloquear" en cada comentario ajeno. Piden confirmación con explicación.
  - Nueva pantalla `app/seguridad/bloqueados.tsx` (Perfil › Cuentas bloqueadas) con la lista y el botón "Desbloquear".
  - Lógica en `lib/bloqueos.ts` y `useSocialStore.blockAuthor`.
- Probado contra Supabase real con A, B y C: 31/31. Incluye el sentido que antes fallaba; los seguimientos se cortan; B no ve ni borra el bloqueo de A; C no se entera y sigue viendo a ambos; al desbloquear todo vuelve.
- En el navegador: bloquear desde el feed hace desaparecer la publicación, la lista muestra la cuenta y desbloquear la quita.
- Tests 23/23. Los datos de prueba se borraron.

### 5. Subida de fotos y cámara — HECHO en web; falta probar en un teléfono real
- **Fallas corregidas, encontradas al probar en vivo:**
  1. La subida de fotos fallaba siempre: usaba `upsert: true`, que Storage rechazaba por RLS.
  2. "Quitar foto" no borraba el archivo. Faltaba la política `select`, así que `list()` volvía vacío y la foto seguía publicada.
  3. Al eliminar la cuenta, las fotos quedaban en Storage, aunque la política de privacidad dice que se borran.
- Migración `supabase/migrations/008_fotos_select.sql` (aplicada): cada usuario puede listar solo su carpeta en `avatars` y `portadas`.
- `lib/media.ts` y `lib/photoUtils.ts`:
  - Galería o cámara. La cámara pide permiso y explica qué hacer si se niega.
  - En la web la foto se re-codifica con canvas: queda sin EXIF ni ubicación GPS y con un lado máximo de 1024 px (escudo) o 2048 px (portada). El PNG conserva la transparencia.
  - En el teléfono se sube con `base64`, que es más confiable que `Blob` en React Native, y con `exif: false`.
  - Se valida el tamaño (3 y 5 MB, igual que los buckets) y el tipo.
  - Al cambiar una foto se borra la anterior. "Quitar" borra el archivo. "Eliminar mi cuenta" borra las fotos antes de borrar la cuenta.
- Perfil: botones "Tomar foto del escudo" y "Tomar foto de portada". En la web solo aparecen en pantallas táctiles, donde abren la cámara del celular. Se agregó el aviso: "Las fotos son públicas: no subas cédulas, documentos ni fotos de menores."
- `app.json`: plugin `expo-image-picker` con los textos de permiso en español (fotos y cámara). El micrófono está desactivado (`RECORD_AUDIO` se quita en Android).
- Probado contra Supabase real (11/11):
  - En escritorio: subir, ver en el perfil, cambiar (la anterior se borra) y quitar (el archivo se borra). Un archivo que no es imagen muestra error y no sube nada.
  - Una foto de 3000×2000 con GPS en EXIF llega a Storage como 1024×683, sin EXIF ni GPS.
  - En móvil emulado (Pixel 7): aparecen los botones de cámara, "Tomar foto" abre el input con `capture=camera` y la portada se sube.
- Tests 26/26. Nunca se guardan fotos de cédulas: Ligum no tiene ningún flujo de documentos.
- **Pendiente del dueño (requiere un teléfono, no se puede desde aquí):** generar un build de desarrollo (`npx expo run:android` / `run:ios`, o EAS) y probar en el teléfono:
  - Permiso de cámara: aceptar, negar y volver a negar.
  - Tomar foto, recortar y subir.
  - Elegir de la galería, incluida una foto HEIC en iPhone.
  - Que la foto aparezca en el perfil.

  Expo Go sirve para probar la galería y la cámara, pero los textos de permiso de `app.json` solo se ven en un build propio.

### 6. Lanzamiento beta: fuera maquetas, moderación y datos legales (18–19 dic 2026) — HECHO
- **Sin datos falsos en cuentas reales.** Las maquetas quedan solo en el modo demo ("Ver demo").
  - Postular a una liga (`app/reserva/[id].tsx`): formulario con mensaje (10–500 caracteres) y consentimiento para compartir el correo. Sin pagos: Ligum no cobra inscripciones.
  - Panel de liga (`app/(tabs)/liga-panel.tsx`): cifras reales, postulaciones recibidas (aceptar o no aceptar; al aceptar, ambos ven el correo del otro) y sus campeonatos.
  - Mi equipo: plantel editable (`components/equipo/PlantelEditor.tsx`, solo nombre, posición y número), "Mis postulaciones" con opción de retirar, y una lista de primeros pasos con datos reales. Las herramientas futuras dicen "Pronto".
  - `dirigente/index` redirige a `dirigente/campeonatos`. Organización y Auspicios muestran "Próximamente" (`components/Proximamente.tsx`).
  - Barra lateral, inicio ("Descubre": ligas reales) y perfil (contadores reales) actualizados. Se quitó el "40% de seguridad" inventado.
- **Verificación sin documentos** (`app/seguridad/verificacion.tsx`): el usuario envía antecedentes públicos (redes, web, referencias). La solicitud llega como reporte tipo `verificacion` y un administrador marca `perfiles.verificado`. Nunca se piden fotos de cédula.
- **Moderación** (`app/admin/moderacion.tsx`, `lib/moderacion.ts`): reportes abiertos y todos. Permite ocultar o mostrar publicaciones y comentarios, suspender o reactivar cuentas, verificar y cerrar reportes. Solo la ven quienes están en la tabla `administradores`.
  - **Para nombrarte administrador** (Supabase › SQL Editor, con el correo de tu cuenta):
    `insert into public.administradores (usuario_id) select id from auth.users where email = 'TU_CORREO';`
  - No se asigna por correo automáticamente porque "Confirm email" está apagado y alguien podría registrarse con un correo ajeno.
- **Registro:** casilla obligatoria "Soy mayor de 18 años y responsable…", guardada como `mayor_de_edad`. Las cuentas antiguas siguen funcionando.
- **Textos legales:** se quitaron el RUT y el domicilio particular. Quedan el nombre y el correo de contacto. Un abogado debe completar los datos de la empresa antes de cobrar. Ojo: el primer commit del git local aún contiene esos datos; si el repositorio se sube a un lugar público, crear uno nuevo sin historial.
- **Migraciones aplicadas:**
  - `009_postulaciones_moderacion_plantel`: administradores, postulaciones, plantel, ficha pública de campeonatos, límites de reportes (10 por hora) y de postulaciones (10 por día).
  - `010_plantel_limite`: arregla la recursión de la política del plantel y pone el límite de 60 integrantes en un trigger.
- **Pruebas:**
  - 32/32 en `scripts/security.test.mjs`.
  - 48/48 pruebas de RLS en vivo contra Supabase: postulaciones, correos solo tras aceptar, plantel privado, nadie se verifica, se nombra administrador ni cambia su plan, y un administrador solo puede ocultar o suspender.
- **Capturas** en `capturas/`.

### 7. Verificación de identidad con Didit (19 dic 2026) — HECHO (faltan las claves de Didit)
- Proveedor: **Didit** (didit.me). Cobra por verificación completa (~US$0,33); el plan Free trae US$10 de crédito al mes si la cuenta se crea con correo de trabajo. Flujo alojado por Didit: la persona muestra su cédula y una selfie en la página de Didit. **Ligum no recibe ni guarda fotos ni números de documento**: solo el id de sesión y el estado.
- Migración `011_verificacion_identidad.sql` (aplicada): tabla `verificaciones_identidad` (usuario, session_id, estado). Cada usuario ve solo las suyas; nadie puede escribir desde la app.
- Edge Function `didit-crear-sesion` (con JWT): crea la sesión en Didit (máx. 3 por cuenta cada 24 h) y devuelve el enlace. Edge Function `didit-webhook` (sin JWT): valida la firma `X-Signature`/`X-Signature-V2` con `DIDIT_WEBHOOK_SECRET` y un timestamp de máx. 5 min, vuelve a leer el estado desde la API de Didit y, si es `Approved`, pone `perfiles.verificado = true`. Un rechazo no quita la insignia (eso lo decide un administrador). Ambas desplegadas.
- UI: `app/seguridad/verificacion.tsx` con botón "Verificar con Didit" y estado (`lib/identidad.ts`). La revisión manual sigue disponible como alternativa.
- **Para activarla (dueño):**
  1. Crear cuenta en https://business.didit.me (organización "Ligum").
  2. Workflows → New workflow → plantilla **KYC** (documento + prueba de vida pasiva + comparación facial; AML opcional). Copiar el `workflow_id`.
  3. Developers → Webhooks → URL `https://qdchcrcpshmmkmohfgxt.supabase.co/functions/v1/didit-webhook`, evento `status.updated`, versión v3. Copiar el signing secret.
  4. Developers → API keys → copiar la API key.
  5. En Supabase → Edge Functions → Secrets cargar `DIDIT_API_KEY`, `DIDIT_WORKFLOW_ID` y `DIDIT_WEBHOOK_SECRET`. (Primero con la app de Test mode para probar; luego cambiar a los de Live.)
  6. Data retention en la consola de Didit: dejar el plazo más corto que permita la operación y **no** activar retención de plantillas faciales.
  7. Probar con "Try Webhook" en Didit y luego una verificación real propia.

### 8. Crear cuenta con Google o Facebook (28 dic 2026) — HECHO en el código (faltan las credenciales de cada proveedor)
- Decisión del dueño: **solo Google y Facebook** (gratis). Apple queda fuera; no hay botón ni código de Apple. Ojo: si más adelante la app se publica en el App Store de iPhone con ingreso por Google/Facebook, Apple exige ofrecer también "Sign in with Apple" (o una alternativa equivalente); en ese momento se agrega.
- `lib/socialAuth.ts`: web redirige a `/auth/callback`; en la app abre el proveedor con `WebBrowser.openAuthSessionAsync` y vuelve por `ligum://auth/callback`. Antes de abrir nada consulta `/auth/v1/settings` y **solo muestra los botones de los proveedores activados** en Supabase, así nunca hay un botón roto. Hoy (28 dic) los dos están apagados, por eso la pantalla de ingreso no muestra botones sociales.
- Cuenta nueva por red social → `/auth/registro` con el tipo de cuenta ya elegido; no pide contraseña. Si Facebook no entrega el correo, la persona escribe uno de contacto.
- Política de privacidad (borrador) ya dice qué datos entregan Google y Facebook.
- **Para activarlos (dueño):**
  - URL de retorno que piden los dos: `https://qdchcrcpshmmkmohfgxt.supabase.co/auth/v1/callback`.
  - **Google:** console.cloud.google.com → crear proyecto "Ligum" → APIs y servicios › Pantalla de consentimiento de OAuth: tipo Externo, nombre Ligum, correo de soporte, dominio `ligum.netlify.app`, enlace a la política `https://ligum.netlify.app/legal/privacidad`; publicar la app ("En producción"). → Credenciales › Crear credenciales › ID de cliente OAuth › "Aplicación web"; en "URI de redireccionamiento autorizados" pegar la URL de retorno. Copiar Client ID y Client Secret en Supabase › Authentication › Sign In / Providers › Google y activar.
  - **Facebook:** developers.facebook.com → Mis apps › Crear app → caso de uso "Autenticar y solicitar datos a usuarios con el inicio de sesión con Facebook" → en el caso de uso, agregar permiso `email` (y `public_profile`). Facebook Login › Configuración: "URI de redireccionamiento de OAuth válidos" = la URL de retorno. Configuración de la app › Básica: URL de la política de privacidad `https://ligum.netlify.app/legal/privacidad`, URL de eliminación de datos `https://ligum.netlify.app/legal/privacidad`, categoría Deportes. Publicar la app (modo Activo). Copiar ID de la app y Clave secreta en Supabase › Providers › Facebook y activar.
  - Supabase › Authentication › URL Configuration: Site URL `https://ligum.netlify.app` y Redirect URLs `https://ligum.netlify.app/auth/callback`, `ligum://auth/callback` y `http://localhost:8081/auth/callback`.
  - Prueba: abrir la pantalla de ingreso; aparecen los botones activados. Crear una cuenta con cada uno y completar el registro.
- Aviso: el plan gratis de Supabase pausó el proyecto el 27–28 dic por 7 días sin uso; Claude lo reactivó. Con usuarios reales no vuelve a pasar, pero conviene revisar.

### 9. Una cuenta por equipo e invitaciones por enlace (29 dic 2026) — HECHO

A partir del comentario de Martín: solo el capitán o delegado tiene cuenta. Los jugadores se suman al plantel con un enlace, sin cuenta.
- Migración 012 (aplicada): tabla `invitaciones_plantel` (RLS, sin escritura desde la app), `invitacion_plantel(p_nuevo)` solo para cuentas de equipo, `ver_invitacion_plantel` y `unirse_plantel` para visitantes. Máximo 25 altas por hora por equipo y 60 integrantes (trigger de 010). Solo nombre, posición y número.
- Migración 013 (aplicada): un visitante sin cuenta ve la liga real en `/liga/<id>` (perfil y campeonatos públicos) con el botón "Crear cuenta y postular" (`/auth/registro?liga=<id>`, al terminar va a `/reserva/<id>`).
- Botones "Compartir por WhatsApp" (Mi equipo) e "Invitar equipos" (panel de la liga).
- Probado de punta a punta contra Supabase y en el navegador; pruebas 38/38.

### 10. Sitio publicado en Vercel (29 dic 2026)

La versión actual está en https://ligum-chi.vercel.app (plan gratis de Vercel, proyecto `ligum`). Se compila desde `main` con `vercel.json`. Tiene la URL y la clave publicable de Supabase como variables del proyecto. Producción es pública y las vistas previas piden inicio de sesión en Vercel. Pendiente: agregar `https://ligum-chi.vercel.app/**` a las Redirect URLs de Supabase Auth y cambiar el Site URL, para que los correos de confirmación lleven aquí y no a Netlify.

### Cierre
- Las cuentas de prueba `ligum.qa.*@example.com` y todos sus datos se borraron de Supabase. No quedó nada de prueba.
- Migraciones aplicadas: 005 (campeonatos), 006 (pagos), 007 (bloqueos), 008 (fotos), 009 (postulaciones, moderación, plantel), 010 (límite del plantel), 011 (verificación de identidad).
- El sitio publicado **todavía no tiene estos cambios**: hay que subir el `dist/` nuevo a Netlify (`npx expo export --platform web --clear` con el `.env` local).
- **Resumen de lo que queda para el dueño:**
  1. Subir `dist/` a Netlify.
  2. Supabase › Authentication › URL Configuration: agregar `https://ligum.netlify.app/auth/callback` y `ligum://auth/callback` a Redirect URLs.
  3. Mercado Pago: configurar el webhook y cargar `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET` en Supabase (ver punto 3). Luego hacer un pago de prueba.
  4. Probar la recuperación de contraseña con tu propio correo.
  5. Probar fotos y cámara en un teléfono con un build propio.
  6. Recomendado: activar "Confirm email" y la protección de contraseñas filtradas en Supabase Auth.
  7. Los textos legales siguen siendo borradores (sin RUT ni domicilio; un abogado debe completarlos).
  8. Nombrarte administrador con el SQL del punto 6 y revisar `/admin/moderacion` cada pocos días.
  9. Correos: el SMTP por defecto de Supabase envía muy pocos por hora. Crea una cuenta gratuita en Resend o Brevo y cárgala en Supabase › Authentication › SMTP.
  10. Plan gratis de Supabase: el proyecto se pausa tras 7 días sin uso y no tiene copias de seguridad automáticas; exporta la base de vez en cuando (Database › Backups o `pg_dump`).
  11. Didit: crear la cuenta y cargar sus 3 claves en Supabase (ver punto 7).
