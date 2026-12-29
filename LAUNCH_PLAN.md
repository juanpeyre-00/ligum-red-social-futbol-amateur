# Plan de lanzamiento de Ligum

## Estado actual

Ligum ya tiene una aplicación Expo que funciona en web y que comparte la base visual con iPhone y Android. También existe una publicación web en Base44 y un respaldo privado en GitHub.

La configuración inicial para generar aplicaciones móviles está preparada con estos identificadores:

- iPhone: `cl.ligum.app`
- Android: `cl.ligum.app`

El registro, los perfiles, el feed y otras pantallas todavía deben conectarse completamente a un backend de producción antes de abrir una beta pública. Hoy parte de la experiencia usa datos locales o de demostración.

## Camino recomendado

### 1. Probar en un teléfono

1. Crear o usar una cuenta de Expo.
2. Instalar Expo Go en el teléfono para la primera revisión visual.
3. En el proyecto, ejecutar `npx expo start` y escanear el QR con el teléfono conectado a la misma red.
4. Para probar inicio de sesión nativo, cámara, notificaciones y una versión cercana a tienda, crear un development build con EAS en vez de depender solamente de Expo Go.

### 2. Convertirla en una red social real

Antes de invitar usuarios reales se necesita una única base de datos de producción y conectar:

- cuentas reales y sesiones persistentes;
- perfiles separados de equipo y organizador de liga;
- publicaciones, comentarios, reacciones y seguimiento;
- carga segura de imágenes;
- notificaciones;
- reportar publicaciones y usuarios;
- bloquear usuarios;
- panel de moderación y registro de acciones;
- eliminación de cuenta y de datos;
- términos de uso, política de privacidad y canal público de soporte.

El proyecto ya contiene la base de conexión con Supabase, pero faltan las credenciales y construir las tablas y políticas definitivas. Base44 puede seguir alojando la web; los datos no deben dividirse entre dos sistemas sin una decisión de arquitectura.

### 3. Beta privada

1. Crear el proyecto EAS: `npx eas-cli@latest init`.
2. Generar una versión de prueba: `npx eas-cli@latest build --profile preview --platform all`.
3. Probar con organizadores y equipos seleccionados.
4. Corregir errores, revisar seguridad y validar el flujo completo de registro.

### 4. Publicar en tiendas

Para Apple se necesita una cuenta Apple Developer. Si la startup se inscribe como organización, Apple solicita una entidad legal y normalmente un número D-U-N-S. La primera versión se prueba por TestFlight y luego se envía a revisión.

Para Google se necesita una cuenta de Play Console. Las cuentas personales nuevas pueden estar obligadas a completar una prueba cerrada antes de solicitar acceso a producción.

Comandos finales, una vez configuradas las cuentas y fichas de tienda:

- iPhone: `npx eas-cli@latest build --platform ios --profile production`
- Android: `npx eas-cli@latest build --platform android --profile production`
- Envío: `npx eas-cli@latest submit --platform ios` o `--platform android`

## Material que falta preparar

- nombre legal y titular de la aplicación;
- correo y sitio de soporte;
- política de privacidad y términos;
- texto de la ficha de tienda;
- icono final y capturas de iPhone y Android;
- clasificación de edad y declaración de recopilación de datos;
- cuenta demo para revisión de Apple/Google;
- proceso humano de moderación y atención de denuncias.

## Criterio para abrir al público

No publicar Ligum como red social abierta hasta que registro, almacenamiento, reportes, bloqueo, moderación, eliminación de cuenta y respaldo de datos hayan sido probados de punta a punta con datos reales.
