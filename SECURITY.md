# Seguridad e identidad en Ligum

## Objetivo

Reducir suplantaciones, ligas falsas, cobros fraudulentos y acceso indebido sin exponer documentos de identidad ni recolectar más información de la necesaria.

## Principio principal

Ligum no debe almacenar fotografías de cédulas en perfiles, publicaciones, chats, registros de actividad ni almacenamiento público. La captura debe ocurrir en una sesión cifrada de un proveedor especializado de verificación. Ligum conserva únicamente:

- identificador aleatorio de la revisión;
- estado: pendiente, aprobada, rechazada o requiere revisión;
- controles aprobados, sin datos biométricos;
- fecha de revisión y vencimiento;
- motivo interno codificado cuando corresponda;
- registro de consentimiento y versión de la política aceptada.

## Flujo de verificación

1. Confirmar correo mediante enlace de un solo uso.
2. Confirmar teléfono mediante código temporal con límites de reintentos.
3. Capturar frente y reverso de una cédula vigente dentro del proveedor.
4. Ejecutar prueba de vida y comparación de titularidad dentro del proveedor.
5. Para una liga, revisar al menos un respaldo de representación, sede, organización o relación contractual.
6. Enviar casos dudosos a revisión humana con acceso limitado y auditado.
7. Activar doble factor antes de pagos, cambios de dueño, cambios bancarios o recuperación de cuenta.
8. Publicar solamente una insignia que indique qué controles fueron aprobados.

## Restricciones por estado

Una cuenta pendiente puede completar su perfil y crear borradores. No puede publicar una competencia, recibir pagos, cambiar datos de cobro, aceptar equipos ni aparecer como verificada. Una cuenta suspendida queda sin acciones públicas mientras se investiga.

## Protección de documentos

- Canal TLS autenticado y cifrado en reposo.
- Archivos privados, sin URL pública y con acceso temporal firmado.
- Nombres aleatorios generados por el sistema.
- Lista cerrada de formatos, límite de tamaño, validación de firma y análisis antimalware.
- Acceso únicamente para personal autorizado, con registro de cada consulta.
- Eliminación automática de imágenes cuando termine el período mínimo de revisión.
- Prohibición de incluir RUT completo, número de documento o imágenes en logs y analítica.
- Proceso visible para retirar consentimiento y solicitar eliminación cuando corresponda.

## Prevención de fraude

- Detección de cuentas duplicadas y cambios anómalos de dispositivo.
- Límites de intentos, protección contra automatización y bloqueo progresivo.
- Revisión adicional ante cambios de responsable, teléfono, correo o datos bancarios.
- Historial inalterable de decisiones de moderación y cambios sensibles.
- Canal de reportes para suplantación, cobros falsos y abuso.
- Pausa preventiva de pagos y publicaciones durante una investigación.

## Privacidad y cumplimiento

Antes de habilitar la captura real debe existir una evaluación de impacto de privacidad, consentimiento explícito, finalidad informada, plazos de retención, contrato con el encargado de tratamiento, procedimiento de incidentes y proceso de eliminación. La implementación debe considerar la Ley chilena 21.719, las pautas de identidad digital NIST SP 800-63A y las prácticas de carga segura de archivos de OWASP.

## Estado de implementación

La aplicación incluye el Centro de Seguridad, los estados públicos de confianza, el flujo de consentimiento, la separación entre información pública y privada y los puntos de acceso desde cuentas de equipo y liga. La captura de documentos permanece bloqueada hasta conectar y auditar un proveedor especializado; aceptar fotografías reales antes de ese paso sería inseguro.

