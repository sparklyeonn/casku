# Incidencias y calidad de datos por evento

## Acceso y alcance

La opción «Incidencias y calidad de datos» aparece en el menú del equipo. Elegir evento en este panel no cambia el evento de atención ni la fila. La consulta es manual, paginada a veinte incidencias y muestra su fecha de actualización.

| Perfil | Registros visibles | Restricciones |
| --- | --- | --- |
| Administración | Contactos y permisos de inscripciones; estados operativos de correos del evento | Sin evaluaciones, mediciones, diagnósticos ni recomendaciones |
| Recepción | Contactos y permisos de inscripciones; bloqueo del correo de esos contactos | Sin evaluaciones ni historial operativo de mensajes clínicos |
| Kinesiología | Evaluaciones de autoría propia, contactos y permisos de su contexto | No muestra registros de otras profesionales ni el conjunto de inscripciones |
| Familias y visitantes | Sin acceso | La sesión familiar no habilita las API del equipo |

La API vuelve a comprobar el acceso y la visibilidad de la referencia al consultar historial y al registrar una acción. Cambiar filtros o enviar una clave de otro perfil no concede acceso. Una referencia no visible devuelve404. Las acciones revalidan cuenta, perfil, versión, clave temporal y sesión dentro de la transacción.

## Detección de incidencias

- Contacto: nombre ausente o marcador histórico, correo ausente, sintaxis sospechosa o advertencias del módulo compartido de contacto. Las direcciones originales se muestran sin sustituir dominios.
- Posible coincidencia: inscripciones activas de pacientes diferentes con el mismo nombre normalizado y fecha de nacimiento en ese evento. Compartir correo por sí solo no marca duplicados. La coincidencia no prueba identidad y nunca fusiona fichas.
- Permisos: se comprueba el contexto de paciente, evento y cuenta, la versión del texto y los permisos registrados. La falta de registro no acredita que el apoderado haya rechazado un permiso fuera de la plataforma; requiere contrastar el respaldo correspondiente.
- Revisión clínica propia: ausencia de publicación en cuenta familiar, publicación retirada o un indicador con señal de confirmación pendiente en los textos originales. No se recalculan medidas, no se convierten protocolos y no se inventa una clasificación conjunta. La ausencia de publicación familiar no implica que nunca se haya enviado un correo por otro flujo.
- Entrega: administración consulta estados ya registrados en la proyección de gestión de correos, incluidos fallos, revisión, rebotes y quejas. Los contactos con una supresión vigente muestran su bloqueo. Si falta la clave local de supresión, se indica que no pudo comprobarse; no se presume un destinatario habilitado. No se consulta Brevo ni se accede a sus credenciales desde el navegador.

Los contadores son de incidencias, no de bebés, direcciones elegibles ni familias únicas. Una misma ficha puede producir varios avisos y una revisión cerrada puede conservar una advertencia activa. Los resultados antiguos sin evento y sin fila no se asignan por fecha, nombre o correo: administración ve solo su cantidad global, kinesiología la cantidad propia y recepción no recibe ese agregado clínico. Para esos históricos siguen siendo necesarias decisiones de vinculación explícitas fuera del panel.

## Revisión e historial

La consulta calcula incidencias sin crear filas de gestión. Solo una acción explícita escribe en GestionIncidencia y CambioIncidencia; las lecturas se registran en AccesoPrivado.

- Marcar en revisión: la persona que actúa asume el seguimiento y queda identificada con su cuenta real.
- Cerrar revisión: exige motivo predefinido y confirmación. No corrige datos, concede consentimientos, aprueba consejos, publica resultados, levanta supresiones ni modifica el estado de entrega.
- Reabrir revisión: conserva las revisiones anteriores y registra la nueva actuación.

No hay notas libres: se usan motivos acotados para evitar guardar datos clínicos, direcciones o credenciales en el historial de gestión. La evidencia se conserva como una huella del estado revisado, junto con actor, perfil, fecha y estados de revisión. El historial es inmutable mediante un disparador de base.

Una revisión cerrada cuyo origen cambia y mantiene la advertencia aparece como «Cambio posterior al cierre», sin reescribir automáticamente el cierre. Si la advertencia desaparece se conserva su historial. Las pestañas obsoletas reciben409; dos acciones concurrentes sobre una revisión no se pisan. El identificador de operación permite repetir una solicitud idéntica sin duplicar el historial. Si falla la auditoría, la gestión y el historial se revierten juntos.

Los vínculos permiten abrir las herramientas ya autorizadas de ficha, resultado propio o gestión de correos. Este panel no tiene acciones de envío, programación, publicación, corrección o fusión. No es una aprobación de destinatarios para un lote.

## API y activación

- GET /api/incidencias/eventos: eventos disponibles para la revisión del equipo.
- GET /api/incidencias?eventoId=…&tipo=…&estado=…&pagina=…: listado y resumen según perfil.
- GET /api/incidencias?eventoId=…&clave=…&pagina=…: historial de una referencia visible.
- POST /api/incidencias: acción con UUID propio, evento, clave, huella, revisión, motivo y confirmación cuando corresponde. Exige origen configurado, JSON y un cuerpo de hasta4096bytes. No acepta actor ni permisos desde el cliente.

Las respuestas son privadas y no se almacenan en caché. Para evitar recortes silenciosos, eventos con más de5000registros de una fuente devuelven un aviso de revisión por bloques; no se muestran totales parciales.

La migración20261128000100_revision_incidencias añade únicamente tablas e historial de gestión, su índice y el disparador de inmutabilidad. No contiene backfill ni actualizaciones de pacientes, evaluaciones, inscripciones, autorizaciones o envíos. Está preparada y ensayada en bases temporales; NO se aplicó a la base operativa durante esta entrega. Antes de usar el panel en el despliegue habrá que aplicar las migraciones pendientes sobre el destino previamente verificado y generar el cliente Prisma. No tomar una conexión implícita para esa operación: .env.vercel-ensayo es la base operativa pese a su nombre.

## Validación

- npm test incluye los criterios de contacto, señales clínicas originales, filtros, cierre, cambios posteriores y contexto de permisos.
- npm run check integra las pruebas HTTP de perfiles, autoría, evento, paginación, datos originales intactos, cero correos, concurrencia, reintentos, historial inmutable y rollback auditado.
- node tests/production-http.mjs --incidents-only prepara una base temporal y la compilación; prueba la interfaz en Chromium y WebKit con administración en computador, recepción en Android y kinesiología en iPad/pantalla pequeña. Este comando focalizado no sustituye la batería completa.

El contenido clínico y el respaldo de autorización para los seguimientos siguen pendientes de Casku. Esta entrega no cambia ni programa esos lotes.

Validación final de esta entrega: npm run check completo aprobado (250 pruebas unitarias, integrales, compilación y TypeScript). Recorridos nuevos de navegador aprobados en cinco perfiles Chromium/WebKit, sin datos ni correos reales. La migración operativa sigue pendiente.
