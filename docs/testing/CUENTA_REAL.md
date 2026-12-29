# Prueba de cuenta real

Cuenta: `juanpeyre+ligumprueba@gmail.com` (alias que llega a la bandeja del propietario).
Equipo: Ligum Prueba FC.
Entorno de datos: aplicación Base44 `6a83ad82e658970ed9cf40f8`.

## Resultado comprobado

- Alta y verificación por código de correo.
- Contraseña generada aleatoriamente y renovada después de la verificación.
- Cuestionario ficticio guardado en el campo privado de cuenta `ligum_profile_json`.
- Recuperación del mismo equipo y sus categorías Senior y Supersenior desde una sesión independiente.
- Acceso anónimo al perfil rechazado.
- Contraseña incorrecta rechazada.
- La verificación de identidad permanece pendiente y la acreditación en cero.
- TypeScript y exportación web comprobados.

## Acceso local

La vista previa se sirve en `http://127.0.0.1:4173/auth/login`.
Las credenciales están únicamente en `.ligum-test/account-e0cd9e7fb8d6.json`, excluido de Git.
La prueba usa `node scripts/test-account.mjs check juanpeyre+ligumprueba@gmail.com`.
No imprimir objetos completos de errores del SDK: pueden contener el cuerpo de solicitudes de autenticación.

## Límites de esta entrega

Prueba de autenticación y persistencia de perfil en la web. No constituye una auditoría de seguridad ni habilita pagos, verificación de documentos, gestión compartida de competencias o persistencia de publicaciones. El cuestionario se valida para entrar al cliente; antes de acciones sensibles se necesitan validaciones y permisos de servidor específicos. La verificación de identidad no depende de campos editables de este perfil.
