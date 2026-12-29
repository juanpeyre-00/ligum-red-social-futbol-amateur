# Programa inicial de seguridad de Ligum

Estado: hoja de ruta operativa. Responsable provisorio: fundadores de Ligum.

## Principios

1. Recolectar el mínimo de datos.
2. No almacenar fotografías de cédula ni biometría en la base principal.
3. Negar acceso por defecto y separar equipo, liga, moderación y administración.
4. Exigir una acción adicional para pagos, cambio de responsables, exportaciones y publicación de competencias.
5. Registrar decisiones críticas sin registrar secretos ni documentos completos.
6. Diseñar desde ahora para la Ley N.º 21.719, vigente desde el 1 de diciembre de 2026.

## Prioridad 0 — antes de usuarios reales

- Definir razón social, responsable de privacidad y correos `seguridad@` y `privacidad@`.
- Activar autenticación real; impedir que las cuentas incompletas eviten el cuestionario obligatorio.
- Creación e inicio de sesión con Google y Facebook vía Supabase (hecho en el código; se activan al cargar las credenciales). Apple no se usa por ahora.
- Implementar autorización del lado servidor y reglas por fila para toda entidad.
- Mantener secretos sólo en el gestor del proveedor, nunca en GitHub ni en la aplicación cliente.
- Añadir rate limiting, bloqueo gradual, recuperación segura y cierre de todas las sesiones.
- Registrar versión y evidencia de términos, privacidad y consentimientos independientes.
- Contratar proveedor de verificación que procese cédula y prueba de vida directamente.
- Crear canal de denuncia, bloqueo, apelación y moderación con tiempos internos.
- Probar restauración de respaldos y preparar un procedimiento de incidentes.

## Matriz mínima de permisos

| Recurso | Equipo | Liga | Moderación | Administrador |
| --- | --- | --- | --- | --- |
| Perfil público | Edita el propio | Edita el propio | Oculta por denuncia | Acceso excepcional auditado |
| Plantel | Sólo su equipo | Sólo participantes necesarios | Sin acceso habitual | Acceso excepcional auditado |
| Competencia | Postula y consulta | Crea y administra la propia | Suspende publicación | Acceso excepcional auditado |
| Verificación | Ve su estado | Ve requisitos/estado permitido | Ve estado, no documento | Sólo referencia y auditoría |
| Pagos | Ve los propios | Ve cobros propios | Ve disputa necesaria | Conciliación auditada |

## Antifraude

- Indicadores: cuentas duplicadas, cambios frecuentes de identidad, cobros fuera de plataforma, sedes inexistentes, denuncias repetidas y discrepancias de titularidad.
- Respuesta escalonada: aviso, limitación temporal, revisión humana, suspensión y cierre.
- Las ligas pueden exigir 0 %, 25 %, 50 %, 75 % o 100 % de acreditación; “Postulación libre” no elimina los controles antifraude ni la aprobación final.
- Nunca presentar una insignia como garantía absoluta.

## Documentos e identidad

- Carga directa al proveedor mediante enlace de uso único.
- Cifrado, expiración corta, acceso mínimo y registros sin contenido sensible.
- Conservar en Ligum sólo `verification_id`, estado, nivel, proveedor y fechas.
- Prohibir envío por chat, correo o formularios genéricos.
- Definir alternativa y revisión manual antes de usar biometría.

## Respuesta a incidentes

1. Recibir y clasificar el reporte.
2. Contener credenciales, claves, sesiones o funciones comprometidas.
3. Preservar evidencia y registrar decisiones.
4. Determinar datos, personas, duración y posibles efectos.
5. Corregir, restaurar y vigilar recurrencia.
6. Evaluar notificación legal y comunicación clara a afectados.
7. Realizar retrospectiva y cerrar acciones correctivas.

## Controles mensuales

- Revisar permisos y cuentas administrativas.
- Verificar dependencias, vulnerabilidades y secretos expuestos.
- Probar respaldo y recuperación.
- Revisar reportes de fraude y tiempos de respuesta.
- Auditar accesos a verificaciones y exportaciones.
- Eliminar datos vencidos conforme a la tabla de retención.

## Comprobación del 28 de octubre de 2026

Alcance autorizado: pruebas y demo; Base44 es el backend principal. Este registro no declara que el producto esté listo para producción.

- Base44 rechazó con HTTP 401 la consulta anónima del perfil actual y de la lista de usuarios; no se imprimieron registros personales.
- Se confirmó bloqueo de iframes y se activó la restricción de funciones del navegador en la configuración de Base44.
- El cuestionario usa una lista de campos admitidos, límites de tamaño y tipos; el correo procede de la sesión autenticada. Los campos de contraseña, permisos, documentos y acreditación suministrados por el cliente no se conservan como autoridad.
- El cierre de sesión limpia identidad y datos locales; en web pasa por el logout del servidor también al salir de demo. La restauración de una petición anterior no debe reabrir una sesión cerrada.
- La demo identifica sus controles como simulados. No equivale a validación de correo, teléfono, documento, prueba de vida o MFA.
- Google y Facebook usan Supabase Auth (web y app). Los botones aparecen solo si el proveedor está activado en Supabase. Apple no se usa por ahora.
- Las pruebas de regresión se ejecutan con `npm run test:security`. Las funciones de pagos, moderación, postulaciones y documentos siguen sin un backend operativo y no deben tratar datos reales.

### Pendientes antes de una beta con datos reales

1. Resolver los avisos restantes de dependencias y sus rutas alcanzables. No aplicar `npm audit fix --force` ni cambiar la versión mayor de Expo sin una migración probada.
2. Probar con dos cuentas de ensayo la separación de perfiles, roles y cualquier nueva entidad. La prueba anónima no sustituye la prueba entre usuarios.
3. Configurar MFA y recuperación en los servicios administrativos, y validar límites/expiración de OTP con Base44. No hay un ajuste documentado de MFA de usuarios en la API de administración consultada.
4. Conectar un proveedor de identidad mediante backend autenticado, credenciales en el gestor de secretos, capturas directas al proveedor y validación de resultados del lado servidor. No confiar en un estado enviado por el navegador. Verificar reintentos, caducidad, duplicados y decisiones de revisión humana.
5. Implementar autorización, auditoría, reportes, bloqueo y eliminación de datos en cada operación persistente antes de habilitarla. No basta con ocultar botones.
6. Completar responsable legal, contactos corporativos, retención, contrato del proveedor y documentos revisados. El propietario decidió posponer estos datos; no publicar su correo personal.
7. Ejecutar y documentar una restauración de datos y un ejercicio de respuesta a incidentes.

### Proveedor de identidad: investigación inicial

ClaveÚnica no es una API de libre integración para cualquier startup: el Ministerio de Hacienda limita su uso a organismos del Estado y entidades privadas expresamente autorizadas mediante convenio. No solicitar credenciales de ClaveÚnica desde Ligum ni implementar scraping.

Candidatos técnicos para evaluar en sandbox, sin contratación ni conexión realizada:

- Incode: documentación de documentos admitidos para Chile y alternativas de onboarding alojado; requiere confirmar cobertura del documento concreto, contrato, retención y precio.
- Veridas: documentación de cobertura chilena, validación documental, comparación facial y prueba de vida; requiere confirmar un flujo de captura que no pase fotografías por Ligum y las condiciones comerciales.

Fuentes oficiales consultadas:

- https://www.hacienda.cl/noticias-y-eventos/noticias/gobierno-digital-entrega-recomendaciones-para-un-correcto-uso-de-claveunica
- https://developer.incode.com/general-reference/supported-ids-south-america/
- https://developer.incode.com/features-and-modules/
- https://docs.veridas.com/digital-onboarding-general-information/cloud/2026.7/document/ID-document-coverage/
- https://docs.veridas.com/digital-onboarding-general-information/cloud/2026.7/

