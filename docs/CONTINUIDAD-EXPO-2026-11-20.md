# Continuidad de Casku — Expo Bebé, 20 de noviembre de 2026

Este documento permite retomar el trabajo si termina la sesión. No contiene claves ni datos identificables de familias. Actualizar el estado antes de cerrar el trabajo.

## Reglas de trabajo y carpeta correcta

- Repositorio activo: `/Users/constanzagonzalezlizama/Downloads/casku` (la carpeta Documents/ChatGPT/casku es una copia antigua de iCloud).
- El usuario hace TODOS los commits y push manualmente. Nunca ejecutar git add/commit/push, reset ni reescribir historial.
- Sitio publicado: https://casku-craneometrias.vercel.app/ . La base cuyo archivo local se llama `.env.vercel-ensayo` YA TIENE DATOS REALES del uso en Expo: tratarla como base operativa, no como fixture. No borrar ni restablecer datos.
- `.env.local` contiene proveedor Brevo y PAT Calendly; su DATABASE_URL es otra base y NO debe usarse por omisión para operaciones del sitio publicado.
- Guard de conexión histórica: `/private/tmp/casku-ensayo-verified.json` contiene SHA de la conexión publicada. Compararlo antes de cualquier operación autorizada; no imprimir conexiones.
- Node 22.14: `/Users/constanzagonzalezlizama/.nvm/versions/node/v22.14.0/bin/node`. Ante npm, agregar su carpeta al PATH.
- Leer AGENTS.md y documentación instalada de Next antes de cambios. No hay candidatos pendientes de feedback de Next en este trabajo.

## Solicitud actual y decisiones confirmadas

1. Fórmulas: CVA = abs(diagonal izquierda - derecha); CVAI = CVA / diagonal MAYOR * 100; CI = biparietal/AP *100, mostrar UN decimal; DPOE = abs(distancia POE-trago derecho - izquierdo), REEMPLAZA max de desviaciones anterior.
2. Usar tabla FINAL de Casku para plagiocefalia: CVA <3 /3–6 /7–12 /13–18 />18; CVAI <1,5 /1,5–3,5 /3,6–6 /6,1–8 />8; DPOE 0–5 /5–10 /10–15 /15–20 />20. NO usar la otra escala de interpretación habitual citada antes por la usuaria.
3. Clasificar indicadores separados; límites compartidos, huecos decimales y clasificación conjunta NO quedaron definidos. No inventar criterios ni tratamientos.
4. Conservar todos los históricos. Nuevo protocolo `casku-craneometria-v2`: nuevos campos de distancias completas; v1 conserva desviaciones y usa su interpretación original. No copiar v1 automáticamente a v2.
5. Resultados: editar borradores y poder enviarlos. ÚLTIMA DECISIÓN DEL USUARIO: permitir ENVÍO SIN CUENTA FAMILIAR, con CONFIRMACIÓN DEL DESTINATARIO Y AUTORIZACIÓN DEL APODERADO. ESTA AMPLIACIÓN AÚN ESTÁ PENDIENTE. Lo implementado hasta este checkpoint sigue exigiendo cuenta verificada para publicación actual. No darla por resuelta.
6. Crear Día 2, 21/11/2026, 150 cupos, Metropolitan Santiago: YA HECHO Y SINCRONIZADO, 31 reservas activas protegidas, 119 libres, cero evaluaciones anteriores alteradas. Disponible para seleccionar en administración, recepción y kinesiología. No crear duplicado.
7. Administración puede inscribir presencialmente sin adquirir permisos clínicos ni los otros accesos de recepción: implementado, pendiente comprobaciones finales y despliegue.
8. Recordatorios autorizados para sábado 21 y domingo 22 a las 09:00 America/Santiago (12:00 UTC), cada familia solo su día y horas. No requieren nueva aprobación del usuario para programar esos lotes exactos. Nunca convertir una fecha vencida en envío inmediato.
9. Brevo: usuario guardó variables en Vercel paso a paso, SIN redeploy todavía. Se le pidió mantener CASKU_MAIL_AUTOMATION=0. Seguimientos de semana/mes siguen apagados.

## Estado del código (sin commit)

- Fórmulas y snapshots v2, campos y vistas con separación histórica, CI1decimal, CVAI real y DPOE diferencia: implementados.
- `src/lib/results/protocol.ts` conserva compatibilidad de históricos de CUATRO medidas: editables/publicables/corregibles con fórmulas originales, sin inventar DPOE ni etiquetarlos v2. Seis medidas v1 requieren recaptura para adoptar v2.
- `ResultEditor`, resultados/listas, respuesta publicar, estado y reintentos de correo: mejoras implementadas. Correo presencial SIN cuenta todavía pendiente por nueva decisión del usuario.
- ADMIN/RECEPCION permiso exclusivo presencial: `onsite-access.ts`, API presencial GET/POST con origen validado, revalidación interna y `AdminOnsiteRegistration` integrado en EventManager. KINESIOLOGO no tenía inscripción presencial; no se le amplió sin autorización adicional.
- Propósito RESULTADO en `mail/brevo.ts`: sustituido bloqueo permanente por `CASKU_CLINICAL_MAIL_ENABLED=1` explícito, conservando consentimiento y restricciones de destinatario. Automatización sigue 0.
- `scripts/configurar-brevo.mjs`: prepara archivo privado, inspecciona remitente/cuenta/webhooks y permite crear/verificar webhook autenticado. Respuesta Brevo 400 document_not_found al listar webhooks significa que aún no hay ninguno; script ya la reconoce.
- `scripts/programar-recordatorios-jornadas.mjs`, `scripts/lib/daily-reminders.mjs`, `src/lib/event-reminders/daily.mjs`: nueva programación segura independiente del lote histórico18, planes por día, agrupación por correo, revalidación de TODAS las citas antes del primer POST, claves estables, supresión, recibos nativos durables antes de aceptación DB y protección ante resultados inciertos. 17 pruebas focales correctas.
- npm test ampliado a tests/*.test.ts y tests/*.test.mjs; no se eliminaron pruebas.

## Recordatorios: ESTADO CRÍTICO AL RETOMAR

- Plan sábado: 30 correos, 31 reservas. Hash `a63312c1229224fc7f81e407e80a722c838d8e4723b61b3f50d48d746dae7cb6`.
- Plan domingo: 26 correos, 26 reservas. Hash `9d3525e0ed89939987ffc33bf5612faa68649b2d99560bd791a130d0edd41b51`.
- Planes privados y recibos: `test-results/event-reminders-daily/` (ignorado por Git/Vercel, modo privado).
- SÁBADO COMPLETADO: 30 aceptados y 30 en cola VERIFICADA en Brevo, programados 21/11/2026 09:00 Santiago. Log `/private/tmp/casku-daily-saturday-schedule.log`. No volver a programarlos.
- DOMINGO COMPLETADO: 26 aceptados y 26 en cola VERIFICADA en Brevo, programados 22/11/2026 09:00 Santiago. Log `/private/tmp/casku-daily-sunday-schedule.log`. No volver a programarlos.
- Si el proceso termina, revisar log final. Si se interrumpe, revisar recibos antes de reintentar: ATTEMPTING sin aceptación nativa requiere revisión, NO repetir POST a ciegas. El CLI bloquea ese caso.
- Programación (tras verificar estado, no ejecutar paralelamente mismo lote):
  `node --experimental-strip-types scripts/programar-recordatorios-jornadas.mjs --schedule --approve HASH --database-env .env.vercel-ensayo`
- El CLI revalida el día completo antes de enviar; si cambió una reserva, detener y preparar/revisar plan nuevo, sin cambiar el payload de una clave ya aceptada.
- La programación usa la clave local y una excepción de destinatarios LIMITADA al lote aprobado. No convierte .env.local a modo producción ni abre otros envíos locales.

## Brevo y Vercel

- Remitente real contacto@casku.cl verificado activo.
- La clave inicialmente devolvía403 permission_denied en cuenta/remitentes/webhooks, mientras SMTP daba200. La usuaria editó permisos en Brevo: transaccional Todo, webhooks Lectura/escritura, cuenta Lectura. Comprobado después: senders200 activo, account200, webhooks400 document_not_found (sin webhooks).
- Archivo privado `.env.brevo-activacion`, modo600, contiene SOLO variables de correo y nunca DATABASE_URL/AUTH_URL. No imprimirlo ni incorporarlo al commit. .env.local no se cambió de modo pruebas.
- Variables que se indicó guardar para Production: CASKU_MAIL_ENABLED=1; BREVO_SENDER_EMAIL=contacto@casku.cl; BREVO_SENDER_VERIFIED=1; CASKU_MAIL_MODE=produccion; CASKU_CLINICAL_MAIL_ENABLED=1; CASKU_MAIL_DELIVERY_SECRET; CASKU_MAIL_SUPPRESSION_SECRET; BREVO_WEBHOOK_SECRET; BREVO_WEBHOOK_ENABLED=1; BREVO_API_KEY. Las cuatro claves se copian del archivo privado, jamás al chat.
- BREVO_SENDER_NAME es opcional: valor por defecto Casku.
- CASKU_MAIL_AUTOMATION debe seguir0; no activar seguimientos pendientes.
- NO hay acceso por CLI/conector de Vercel. El usuario debe subir manualmente el código y comprobar Ready. Solo después verificar el webhook con --verify y crear con --create. No fingir despliegue ni webhook activo antes.
- Configuración del webhook propuesta: POST https://casku-craneometrias.vercel.app/api/webhooks/brevo, Bearer secreto privado, eventos delivered/hardBounce/softBounce/spam, sin claves en URL. Prueba inocua {event:casku.health} con autorización válida debe200, inválida401; no crea correo ni evento clínico.

## Pruebas y continuación

- Pruebas focales de clínica, UI y permisos pasan; primera npm test con nuevos *.mjs:125 correctas (se añadieron más después, repetir al finalizar).
- Primer `npm run check`: log `/private/tmp/casku-expo-day2-check.log`, sesión6932; FALLÓ linking-checks:68 por una nueva guarda que bloqueaba legacy4. Corregido DESPUÉS en protocolo/helper. No afirmar todavía check completo aprobado.
- Correcciones de fixtures nuevas capturas: `privacy-checks.mjs`, browser-queue inputs v2. Mantener históricos4 y snapshots reales sin convertir.
- Reejecutar `npm run check` tras integración final. Probar PostgreSQL real temporal y navegadores para administración, resultados y clínica; nunca ejecutar tests contra base operativa.
- Runner temporal existente `/private/tmp/casku-hooks-postgres.mjs` arranca PostgreSQL local independiente. Adaptar copias con flags; no utilizar por omisión DATABASE_URL real. Puerto3180, cleanup de su propio clúster.
- Evitar compilar dos procesos a la vez en .next-production-tests. Los agentes no hacen builds ni sirven la app; el agente principal coordina.
- Agentes auxiliares actuales (se pueden retomar): Harvey presencial `01a1fbba-6ae2-7d12-877c-41e942840f10`; Darwin resultados UI `01a1fbba-903f-7bd0-9855-cbecc072a54c`; Heisenberg protocolo/resultados store `01a1fbbb-2148-7410-9909-e654c5bbef0f`; Chandrasekhar recordatorios `01a1fbbc-07bb-7300-b57e-7f3eef503e70`. Todos terminaron la fase asignada antes de este checkpoint.

Siguiente prioridad: terminar programación sábado/domingo y registrar evidencia; implementar envío de resultados SIN cuenta con confirmación y autorización; pruebas completas; usuario commit/push; verificar Brevo real tras despliegue. No tocar datos clínicos previos ni activar seguimientos.

## Actualización posterior al primer checkpoint

- Envío sin cuenta fue asignado a Darwin para IMPLEMENTAR, no solo documentar: nueva tabla aditiva ResultadoContacto/flujo separado, snapshot de revisión, correo de contacto guardado (nunca destino arbitrario), repetir correo y dos confirmaciones del apoderado, consentimiento específico versionado, autoría clínica, datos autorizados, envío Brevo idempotente. Sin crear cuenta ni afectar publicaciones familiares. Pendiente implementación y pruebas. No desplegar hasta integrarlo.
- Agente clínico fue informado para revisar seguridad después; no hay nuevas tareas de cálculo.

- Estado confirmado de ambos lotes: SÁBADO30 y DOMINGO26 en COLA_VERIFICADA; no volver a ejecutar envíos salvo conciliación explícita sin nuevo POST.
- Última npm test (antes de nuevo flujo contacto): 170 pruebas correctas, log /private/tmp/casku-day2-unit-final-stage.log. El check completo sigue pendiente de repetición por el fix legacy4 y nuevo flujo contacto.

## Retomado el 21 de noviembre de 2026, madrugada de Santiago

- Se verificó el checkpoint y se retomaron los archivos sin repetir recordatorios ni crear otro Día 2.
- UI y API de envío sin cuenta ya existen: `ResultContactMail`, `contact-store/policy/http/message`, ruta `/api/kinesiologia/resultados/[id]/contacto`. Las casillas y repetición del correo se exigen con contexto de revisión/contacto/autorización vigente; solo destino guardado y autor clínico.
- Nueva migración aditiva `20261121000100_resultados_contacto`: tabla ResultadoContacto y triggers de copia/consentimiento inmutables. TODAVÍA NO APLICADA a la base operativa. Prisma Client local generado.
- Correcciones de integración: soltar transacción de evaluación antes de llamar al ledger independiente (funciona con un solo slot); clave única evaluación/revisión/contexto permite correo corregido con nueva autorización y motivo; `contact-publication.ts` evita duplicado al publicar posteriormente para una cuenta familiar, incluyendo aceptación recuperada del ledger.
- Contenido de correo directo usa encuadre explícito CONTACTO en `resultMessage`; no reemplaza cadenas dentro de datos del bebé, ni promete cuenta ni enlace.
- `previousContactMail` incorporado al publicar: si ya fue aceptada copia idéntica (misma revisión, correo y snapshot), registra evidencia y no envía otro correo; aceptación incierta impide duplicado automático.
- Segunda ejecución de check completo (`/private/tmp/casku-expo-resume-check.log`, sesión25400) encontró un error en el reset de la clave del límite de pruebas: faltaba prefijo `limit:`. CORREGIDO en el test, sin cambiar el límite real12/10min. No declarar check completo aprobado todavía.
- Se ejecuta de nuevo `npm run test:families`: `/private/tmp/casku-contact-families-http.log`, sesión94962. Después ejecutar check completo y PostgreSQL real temporal con navegadores; no compilar simultáneamente.
- Pruebas focales: 19 de store/migración/protocolo y10 de UI correctas; npm test previo182 correctas (antes de últimas pruebas adicionales).
- Harvey mantiene `tests/result-contact-checks.mjs` y su integración; Darwin terminó UI; principal tiene ownership de contact-store/schema/migración y deduplicación familiar. Heisenberg revisión de seguridad terminada con3 hallazgos corregidos por principal.
- Vercel sigue pendiente de commit/push MANUAL del usuario y Ready. Webhook Brevo externo NO creado ni verificado aún tras despliegue. Variables ya guardadas por usuario; no volver a pedirlas salvo fallo real. Los recordatorios NO dependen de ese despliegue.

### Últimos ajustes de verificación (21/11)

- Se corrigió el índice de `RevisionEvaluacion`, que por una sustitución local había recibido contexto por error. Solo ResultadoContacto usa único evaluación/revisión/contexto. Prisma generate terminó correctamente DESPUÉS del arreglo. Ningún esquema incorrecto fue aplicado a la base operativa.
- HTTP focal `node tests/families-http.mjs --result-contact-only` aprobado, incluyendo copia sin cuenta, solicitud doble sin duplicados y posterior cuenta familiar sin correo adicional. El flag no reemplaza la batería completa.
- Migración y store focos19 correctos, UI10 correctas, última npm test193 correctas antes de agregar el formato de fecha estable.
- Primer check final (`/private/tmp/casku-final-expo-check.log`, sesión74164) compiló pero falló Safari WebKit con React418. Causa COMPROBADA: Intl devuelve hora/literales distintos entre Node y Safari ("21 de noviembre de 2026, 6:00 a. m." frente a "21 de noviembre de 2026 a las 6:00 a.m."). Se resolvió con `results/date-format.ts` construyendo texto estable desde partes, hora24 y zona Santiago. No se ocultaron errores ni se desactivaron aserciones.
- Nueva ejecución completa en curso: `/private/tmp/casku-final-verified-check.log`, sesión70703. No afirmar éxito final hasta exit0.
- `ResultList` distingue copia de contacto aceptada, copia anterior y envío por confirmar; conserva estado de publicación familiar separado.
- Runner PostgreSQL nativo aislado listo `/private/tmp/casku-expo-native-final.mjs` (usa --skip-build, puerto3180). EJECUTAR SOLO después de que el build actualizado esté listo. No compilar simultáneamente.
- Base operativa: todavía SIN aplicar migración ResultadoContacto. Recordatorios56 siguen programados y no se repiten. Deploy/Ready y alta/verificación de webhook Brevo siguen pendientes de acción manual del usuario tras entregar código probado.

### Verificación final retomada (21/11, mañana)

- Los runs `/private/tmp/casku-final-verified-check.log` y `/private/tmp/casku-expo-native-final.log` fallaron al crear el quinto caso de navegador: la sesión API original había sido revocada al superar el límite real de sesiones. Los cuatro perfiles anteriores, incluido Safari/iPad, pasaron. Se corrigió SOLO la preparación: crear los cinco casos antes de abrir sesiones de navegador. No se debilitó la seguridad ni se eliminó ningún perfil.
- Nuevo `npm run check` en curso: `/private/tmp/casku-expo-complete-check.log`, sesión28721.
- Nuevo PostgreSQL nativo temporal con dispositivos: `/private/tmp/casku-expo-native-complete.log`, sesión73351. No toca la base operativa.
- Migración operativa sigue pendiente de aplicar con el guard `/private/tmp/casku-contact-migrate.mjs --apply`, únicamente tras ambas comprobaciones completas exitosas. El guard verifica el destino previamente marcado y compara siete tablas antes/después.

- PostgreSQL nativo de sesión73351 pasó todos los casos nuevos de contacto y concurrencia entre instancias, pero falló después en WebKit fila: la interceptación de Playwright para perder una respuesta afectaba un fetch RSC `/evaluacion`. Se reemplazaron las dos interceptaciones por un wrapper fetch que ejecuta el POST real, consume su respuesta y lanza el fallo una sola vez. Mantiene la prueba de respuesta perdida/idempotencia sin interceptar otras navegaciones. Repetir native completo después del build en curso.

- `npm run check` sesión28721 TERMINÓ exit0: `/private/tmp/casku-expo-complete-check.log`. Incluye build producción/TypeScript y recorridos completos, cinco perfiles de contacto y recuperación, y Calendly. Unit194/194. Se retiró después solo import sin uso en test; lint limpio (`/private/tmp/casku-final-lint.log`) y unit194/194 de nuevo (`/private/tmp/casku-final-194-unit.log`).
- Native sesión26435 falló antes de la ausencia en WebKit tras recargar: no apareció respuesta/estado y la atención continuaba activa. Se agregó esperar networkidle tras reload y afirmar explícitamente HTTP200 del POST de ausencia. Nuevo native completo `/private/tmp/casku-expo-native-confirmed.log`, sesión62431. Mantiene todos los perfiles, sin reintentar acciones a ciegas ni relajar aserciones.

- Safari quedó estable al restaurar window.fetch inmediatamente después del único fallo simulado (y no envolver peticiones posteriores). Native `/private/tmp/casku-expo-native-clean-fetch.log` PASÓ los cinco perfiles completos de fila y los cinco de contacto. Luego falló la preparación de administración por HTTP429 de acceso familiar: más de20 familias distintas simuladas compartían la misma IP local.
- `family()` ahora asigna direcciones documentales198.51.100.x a clientes ficticios independientes, solo al solicitar su código. `challenge()` sin dirección alternativa permanece igual para los casos explícitos de límites. No cambia ningún límite ni código de producción.
- Native completo final en curso: `/private/tmp/casku-expo-native-isolated-families.log`, sesión51287. Esperar exit0 antes de migrar/entregar.

## ESTADO FINAL VERIFICADO — 21/11/2026, mañana (prevalece sobre pendientes anteriores)

- IMPLEMENTACIÓN TERMINADA y cambios sin commit. El usuario hace commit/push manualmente; nunca hacerlo por él.
- Clínica v2: CVA diferencia absoluta, CVAI diferencia/diagonal mayor×100, CI un decimal, DPOE diferencia absoluta de distancias completas POE–tragus. Se preservan evaluaciones históricas y no se inventan datos para convertirlas. Clasificación separada; bordes ambiguos y clasificación conjunta siguen pendientes de validación clínica.
- Borradores editables y copia clínica sin cuenta: autoría, destinatario guardado/repetido, dos confirmaciones explícitas, consentimiento versionado, motivo de nuevas copias, snapshots inmutables, idempotencia y protección frente a aceptación incierta. Vincular/publicar después no duplica una copia idéntica ya aceptada.
- Administración permite inscripción presencial; conserva restricciones clínicas y de otros permisos.
- Día2 YA creado:21/11/2026,150cupos, Metropolitan Santiago, sincronizado con Calendly. NO duplicarlo.
- Recordatorios YA programados y verificados en Brevo: sábado21 a09:00 Santiago30correos/31reservas; domingo22 a09:00 Santiago26correos/26reservas. NO repetir ni reprogramar. Recibos privados en test-results/event-reminders-daily.
- `npm run check` EXIT0: /private/tmp/casku-expo-complete-check.log (lint,194unitarias,seguridad,correo ficticio,HTTP,familias,build producción,TypeScript,Calendly y perfiles de contacto/recuperación).
- Última limpieza de importación: unit194/194 EXIT0 en /private/tmp/casku-final-194-unit.log. Lint final limpio EXIT0 en /private/tmp/casku-final-clean-lint.log. git diff --check limpio.
- PostgreSQL NATIVO temporal completo EXIT0: /private/tmp/casku-expo-native-isolated-families.log, sesión51287. Dos instancias, concurrencia real, llegada/QR/ausencias/reincorporación/guardado/resultados/contacto/administración/recuperación; cinco perfiles Chrome,Android,WebKit escritorio,iPad y320oscuro. Base/clúster temporal eliminados. Sin datos ni envíos reales. Emulación no sustituye hardware físico.
- Fallos previos fueron corregidos en fixtures sin bajar controles: precrear casos antes de revocación por máximo de sesiones; restaurar fetch inmediatamente tras un fallo simulado; esperar carga tras recarga y afirmar POST200 de ausencia; direcciones documentales distintas para familias ficticias, conservando los casos explícitos de límites.
- MIGRACIÓN OPERATIVA APLICADA EXIT0:20261121000100_resultados_contacto mediante guard de destino/SQL revisado. Resultado: siete tablas previas comparadas e INTACTAS, tabla nueva vacía,0correos. No repetir. Prisma Client ya generado; ninguna migración clínica destructiva.

### Próximo paso manual del usuario

1. Usuario commit/push; Vercel despliega la rama. Esperar Ready con el código nuevo. Variables Brevo YA copiadas por usuario; no volver a pedirlas. Mantener CASKU_MAIL_AUTOMATION=0.
2. Tras Ready: verificar receptor autenticado con `node scripts/configurar-brevo.mjs --verify`; después crear/configurar webhook real con `--create`. Todavía NO creado ni verificado contra el despliegue actualizado. Estas acciones no mandan correos. No afirmar Brevo totalmente activado antes de eso.
3. Prueba controlada de edición/envío con autorización del apoderado; los correos clínicos son acción manual explícita. No activar seguimiento semanal/mensual automáticamente ni repetir recordatorios.
4. Subdominio Wix sigue pendiente de permisos. El dominio actual de Vercel continúa.

Todo lo necesario para retomar está en este documento. No guardar secretos en Git ni copiar .env locales al commit.

## Actualización22/11 — resumen administrativo, selector y conteos (terminado, pendiente push manual)

- Día3 existente fue sincronizado con Calendly usando el servicio real y comprobación de integridad:28reservas activas,100cupos,72libres, automático=true. No se crearon fichas ni enviaron correos ni se alteraron evaluaciones/reservas de otros días.
- Hallazgo de SOLO LECTURA en base publicada: Día1 tiene22reservas activas y24evaluaciones/24bebés SIN inscripción; Día2 tiene34reservas y42evaluaciones/42bebés SIN inscripción; Día3 tiene28reservas y0evaluaciones sin inscripción. Los tres eventos tienen0inscripciones formalizadas y0presenciales. No inferir que las66evaluaciones sean66presenciales: pueden incluir personas de Calendly. No asignarlas automáticamente por fecha/nombre/correo.
- Código nuevo: `listEventsFor` cuenta inscripciones vigentes reales, presenciales y reservas activas aún sin vínculo, sin duplicar las ya vinculadas; no modifica contadores ni datos. El resumen añade participación y agregado separado de evaluaciones/bebés sin inscripción por fecha Santiago, sin atribuirlos a un evento. Mantiene los estados operativos originales de fila.
- UI: selector «Jornada de Casku» habilitado en administración y cambia el evento de trabajo/resumen; lista se actualiza cada15segundos y al volver a la ventana. Evita que una consulta antigua sobrescriba una selección/operación nueva. Lista muestra inscritos+reservas/cupos y desglose de formalizados, reservas y presenciales. Resumen muestra presenciales vigentes/canceladas y evaluaciones sin inscripción del día por separado.
- Pruebas nuevas: reservas vinculadas/canceladas sin duplicados, contador auxiliar desactualizado, privacidad, lectura sin envíos, límite local de fechas en Santiago; navegador cambia jornada y ve una inscripción de otra pantalla aparecer automáticamente.
- Verificación EXIT0: lint `/private/tmp/casku-admin-summary-lint-final.log`;194unitarias `/private/tmp/casku-admin-summary-unit-final.log`; HTTP focal `/private/tmp/casku-admin-summary-http.log`; build producción+TypeScript+HTTP y administración en Chrome/Android/WebKit/iPad/320oscuro `/private/tmp/casku-admin-summary-production.log`; recorrido COMPLETO familias/recepción/fila/clínica/resultados/privacidad/cuentas `/private/tmp/casku-admin-summary-families-utc-final.log`. git diff --check limpio.
- Dos ajustes SOLO DE PRUEBAS: reloj de recordatorios ficticios fijado antes de las fechas del lote (validación Brevo real sigue bloqueando fechas vencidas); runner familias usaUTC para sincronizar PGlite con Date.now. Diagnóstico previo: estado transitorio REVISION en doble envío con reloj SQL desfasado; focal UTC y posterior recorrido completo pasaron, sin modificar la lógica de correo productiva. El primer intento paralelo compartió puerto3120 y se corrigió ejecutando familias en3140.
- No hay migración nueva. Se conservaron todos los datos reales y no se enviaron correos. NO se hizo commit/push. Usuario debe subir cambios y esperar Ready.
- Webhook Brevo sigue PENDIENTE: usuario había pedido verificar/configurar tras el despliegue anterior, pero priorizó sincronizar Día3 y estos ajustes. No asumirlo creado ni activar seguimientos; no repetir lotes programados.

## Lote de95 resultados — revisión previa, domingo22 por la noche (NO PROGRAMADO)

- Usuario aprobó plantilla con logo oficial, valores y clasificación por indicador; conservar cierre desde «Si tienes dudas…». Dos pruebas ficticias enviadas inmediatamente a connygonzalezlizama@gmail.com y cons.gonzalezl@duocuc.cl: ambas ENTREGADAS según API Brevo. No se usaron pacientes reales para pruebas. Vista previa en carpeta de visualizaciones de este chat, archivo casku-correo-resultados-expo-2026.html. Recibos privados /private/tmp/casku-result-preview-v2-20261122. No reenviar las pruebas automáticamente.
- Nuevo preparador SOLO LECTURA: scripts/preparar-resultados-expo.mjs y src/lib/results/expo-batch-review.ts. Conexión explícita, conteo esperado95, transacción repeatable-read READ ONLY, consulta bloqueos/destinatarios/versiones/supresiones, informes privados0600 en carpeta0700 excluida de Git/Vercel. NO tiene función de enviar ni programar ni aceptar autorizaciones.
- Cohorte verificada:95bebés,95evaluaciones,94correos distintos (un correo compartido por dos bebés),95con autoría clínica y permiso de datos;0autorizaciones específicas de envío guardadas y0nombres reales de apoderado identificados en esas declaraciones (placeholders históricos).0copias previas aceptadas detectadas. No inferir consentimiento de correo a partir del check de evaluación.
- Usuario confirmó: «Sí. Los apoderados saben que se hará el envío, ya que eso se incluye en la craneometría». Identificó responsable como «Equipo Casku, Administración». Esa declaración GENERAL está guardada privadamente como antecedente pendiente de incorporación al registro del lote; NO se escribieron95consentimientos ni se inventaron nombres/firmas. No seguir pidiendo la misma confirmación general como si no hubiera sido dada.
- Distribución:24protocolo casku-pdf-borrador-v1 (viernes20) y71protocolo v2. Las24historias se conservan; CVAI original pendiente y DPOE usa máximo de desviaciones históricas, no diferencia de distancias completas v2. Usuario preguntó qué significa protocolo anterior; explicar y acordar si se conservan solo resultados históricos disponibles, sin recalcular ni inventar indicadores. Decisión todavía PENDIENTE.
- En18evaluaciones v2 hay20indicadores «por confirmar»:16CI y4DPOE (dos casos coinciden). Usuario instruyó OMITIR SOLO EL INDICADOR pendiente del correo; conservar al bebé y sus demás indicadores. Aplicado al borrador con --omit-unconfirmed; no cambia los cálculos ni los datos guardados.
- Horario PROPUESTO: lunes23/11/2026 a10:00 America/Santiago =2026-11-23T13:00:00.000Z. No se ha programado ni enviado el lote.
- Informe final: /Users/constanzagonzalezlizama/Downloads/casku/test-results/resultados-expo-20261123/revision-2026-11-23T01-50-37-473Z-90efa5b3b548.html
- Resumen con confirmación general: /Users/constanzagonzalezlizama/Downloads/casku/test-results/resultados-expo-20261123/resumen-90efa5b3b548.html
- Huella: 90efa5b3b548b4c0396fff1ef3381c4b7971a82e83885eb9f2d8e6068df95969
- Resultado de preparación:95bloqueados en el control actual (falta incorporación de autorización de envío por revisión y nombres de apoderado),24también requieren política histórica. Omitir pendientes resolvió ese criterio en18sin eliminar casos. Preparar registro del lote con declaración colectiva distinguida de cada consentimiento original; no tratar la declaración en chat como si hubiera sido una firma individual en la atención.
- Pruebas:206unitarias aprobadas /private/tmp/casku-expo-batch-final-unit.log;12focales incluyendo esquema completo/SQL de solo lectura y escape HTML /private/tmp/casku-expo-batch-omit-tests.log; TypeScript y lint finales en /private/tmp/casku-expo-batch-final-types.log y /private/tmp/casku-expo-batch-final-lint.log. No hace falta build Next para este preparador sin rutas nuevas.
- No se hizo commit/push. Webhook Brevo sigue pendiente por decisión del usuario; completar antes de cerrar el lote real. No repetir recordatorios ya enviados/programados.

## PROGRAMACIÓN REAL EN CURSO — lote95 del lunes23/11/2026 10:00 Santiago

- Usuario AUTORIZÓ expresamente programar los95: «De acuerdo, para esas24 enviemos solo CI y CVA con los resultados originales. Mantén omitidos los indicadores “por confirmar” y sigamos con la programación de los95correos para mañana lunes a las10:00». No volver a pedir esa autorización ni programar un lote distinto.
- Lote congelado privado: test-results/resultados-expo-20261123/programacion/plan.json; hash31fc38b2af57bfe872b5c3ba2dced563aa01f15cff75b7ee8e91329242dc497f.95mensajes/94direcciones;24históricos soloCI/CVA originales. En los históricos aparecieron2CI adicionales por confirmar: también omitidos. Total22indicadores omitidos en20evaluaciones; se mantienen los95bebés. Ninguna recalificación ni conversión de históricos.
- Declaración colectiva Equipo Casku, Administración incluida en aprobación del lote con cita literal y referencia a la revisión previa; NO se forjaron95firmas individuales ni se cambiaron los consentimientos de evaluación. Saludo «Hola, familia» por falta de nombres reales de apoderados; correo personalizado con bebé, fecha y profesional.
- Infraestructura nueva: expo-scheduled-message.ts, expo-delivery.ts, scripts/programar-resultados-expo.mjs, scripts/lib/result-batch-scheduler.mjs. Preflight completo, destinoDB verificado por huella, revalidación por registro, supresiones, plan sellado, UUID por intención, recibo nativo fsync antes del registro de aceptación, metadata EnvioTransaccional finalidadRESULTADO y AccesoPrivado con actor de operación autorizada (no suplantar kinesiólogas), verificación de cola por messageId. Excepción de destinatarios SOLO en el objeto local del lote; .env y automatizaciones no se abren globalmente.
- Protecciones nuevas de app (pendientes push/deploy del usuario): impedir copia individual duplicada, conservar aceptación al publicar luego en cuenta si coinciden copia/destinatario, reflejar lote en Mis resultados y bloquear edición de una revisión mientras su correo futuro esté protegido. Cancelación individual disponible por script bajo aprobación explícita si se solicita después; no se ejecutó ninguna cancelación real. Usa RECHAZADO con motivo CANCELADO_EXPO para respetar constraint existente de EnvioTransaccional (CANCELADO no está permitido ahí).
- `npm run check` EXIT0: /private/tmp/casku-result-batch-full-check.log (223unitarias en ese momento + build producción + recorridos HTTP/navegadores/Calendly). Focales finales17/17 en /private/tmp/casku-result-batch-latest-tests.log incluyen cancelación simulada posterior. Lint final /private/tmp/casku-result-batch-final-lint.log EXIT0. No cambios de fórmulas ni migraciones.
- Brevo leído antes de actuar: remitente contacto@casku.cl activo, relay activo,19249créditos disponibles; no se contrató ni activó un plan nuevo.
- OPERACIÓN REAL iniciada con --schedule --database-env .env.vercel-ensayo --approve31fc... . Sesión73761, log /private/tmp/casku-result-batch-scheduling-real.log. Al primer control existían17recibos nativos ACCEPTED. TODAVÍA ESPERAR FINAL EXIT0/95QUEUED antes de afirmar éxito.
- Directorio privado de recibos: test-results/resultados-expo-20261123/programacion/attempt-*.json. NEVER repetir POST si hay intento incierto. Si se interrumpe, conciliar recibos/ledger antes de reintentar. Un rerun del MISMO lote antes de la hora reutiliza las aceptaciones verificadas, sin volver a enviar. No regenerar plan ni batchId.
- Objetivo horario:2026-11-23T13:00:00.000Z, lunes23a10:00 America/Santiago. Brevo ejecuta programación independientemente de Vercel y del computador local.
- Webhook Brevo sigue pendiente por decisión previa del usuario; NO fue creado durante esta operación. Consultar estado nativo para verificar cola y entregas.
- No se hizo commit/push. El usuario debe subir cambios para activar las nuevas protecciones en la web, pero la programación nativa de Brevo no depende del deploy.

## PROGRAMACIÓN REAL COMPLETADA — 95 correos verificados

- Operación anterior finalizó EXIT0 el 23/11/2026 02:25:35 UTC (domingo22a23:25 Santiago). Brevo aceptó95/95, cola verificada95/95 para lunes23/11/2026a10:00 America/Santiago (13:00 UTC). No volver a programar ni reenviar el lote.
-95 recibos ACCEPTED,95 providerId únicos y95 claves únicas; resumen privado test-results/resultados-expo-20261123/programacion/programacion-verificada.json. Hash del plan31fc38b2af57bfe872b5c3ba2dced563aa01f15cff75b7ee8e91329242dc497f. Log /private/tmp/casku-result-batch-scheduling-real.log.
- Revalidación final confirmó fuentes clínicas intactas; cero cuentas familiares creadas y cero autorizaciones individuales modificadas. Declaración colectiva del lote conservada por separado.
-95 correos/94 direcciones.24 históricos soloCI/CVA originales disponibles;22 indicadores por confirmar omitidos en20 evaluaciones.
- Estado: PROGRAMADOS, aún no entregados. Brevo ejecuta el envío nativo aunque el computador esté apagado. Webhook pendiente; no afirmar entrega hasta consultar el proveedor.
- npm run check pasó completo; pruebas focales finales30/30 y lint final aprobados. Sin commits ni push. Usuario debe subir el código nuevo para activar en web protecciones de edición y duplicados; esto no condiciona la programación ya aceptada.

## PUNTO DE RETOMA — webhook aplazado al lunes 23/11/2026

Esta sección actualiza los estados históricos anteriores.

- El usuario confirmó que hizo commit y push y que Vercel está Ready. Las protecciones nuevas contra duplicados y edición forman parte del despliegue reportado por el usuario; no se verificó independientemente el despliegue en esta pausa. Nunca hacer commits ni push: los realiza el usuario manualmente.
- Por instrucción expresa del usuario, dejar la configuración del webhook de Brevo para mañana. En esta pausa no se modifican servicios, no se envían mensajes y no se reprograma el lote.
- ÚLTIMA VERIFICACIÓN REAL:95 correos aceptados y en cola nativa de Brevo para lunes23/11/2026a10:00 America/Santiago (2026-11-23T13:00:00.000Z),95 providerId únicos,94 direcciones. No es una confirmación de entrega. La programación no depende del webhook, del computador ni de un nuevo despliegue.
- REGLA DE RETOMA: NO ejecutar otra programación, regenerar plan, cambiar claves/batchId, reenviar pruebas ni reenviar los95. Usar las pruebas existentes: test-results/resultados-expo-20261123/programacion/plan.json, programacion-verificada.json y attempt-*.json. Hash31fc38b2af57bfe872b5c3ba2dced563aa01f15cff75b7ee8e91329242dc497f. Son archivos privados; no imprimir destinatarios, datos clínicos ni secretos.
- Primer paso mañana: leer este punto de retoma, revisar código/configuración existente del webhook y consultar en modo lectura si ya existe una suscripción en Brevo antes de crearla. Si se revisa el lote, consultar sus identificadores nativos existentes; antes de la hora corresponde estado programado, después consultar evidencia real sin inferir entregas.
- Pendientes del webhook: comprobar permisos de la clave; confirmar endpoint HTTPS desplegado y autenticación admitida por el código/proveedor; configurar una única suscripción para entregas, rebotes y quejas; comprobar procesamiento, asociación por identificador, idempotencia y rechazo de avisos no autenticados con pruebas simuladas, sin generar correos reales. No exponer credenciales en el chat o en archivos versionados.
- Los eventos que ocurrieron antes de activar el webhook pueden requerir conciliación por los registros/API de Brevo. No asumir que el webhook los reproducirá ni reenviar mensajes para conseguir eventos.
- Mantener automatizaciones generales de seguimiento desactivadas; no cambiar Calendly, Wix, reglas clínicas, consentimientos individuales ni datos clínicos. La conexión .env.vercel-ensayo es la base operativa REAL pese a su nombre: nunca resetearla ni usarla para pruebas destructivas.
- Después: informar entregas/rebotes/quejas según evidencia del proveedor, con cualquier pendiente explícito. No repetir envíos por un estado incierto; conciliar primero.

## WEBHOOK BREVO ACTIVADO Y LOTE CONCILIADO — lunes 23/11/2026

Esta sección reemplaza el pendiente anterior del webhook y la incertidumbre de entrega.

- Usuario autorizó retomar configuración del webhook y comprobar envíos. Aclaración: el lote se había aprobado para las10:00 Santiago, no las09:00.
- Verificación real de los95 identificadores nativos:95 processed. API autenticada de actividad Brevo registra95 requests entre2026-11-23T10:00:03.389-03:00 y10:00:05.934-03:00. Resultado comprobado:90 ENTREGADO,3 REBOTE_TEMPORAL,2 REBOTE; ninguna queja en esa consulta. No inferir que processed equivale a entregado.
- Webhook transaccional creado:2695616, único para https://casku-craneometrias.vercel.app/api/webhooks/brevo, eventos delivered,hardBounce,softBounce,spam. Autenticación Bearer verificada contra el secreto privado existente, sin imprimirlo; receptor válido200, inválido401. Una segunda ejecución de configuración confirmó WEBHOOK_EXISTENTE_VERIFICADO sin crear otro.
- Código existente del receptor y registro ya estaba desplegado y no requirió cambios. No fue necesario nuevo deploy ni migración. Las variables existentes respondieron correctamente; no se abrieron automatizaciones de correo ni se cambiaron otras integraciones.
- Como los95 estados precedían la activación, se conciliaron desde GET autenticado /v3/smtp/statistics/events, limitando a los95 providerId de los recibos del plan congelado. Antes de escribir: hash del plan, huella de conexión operativa,95 recibos ACCEPTED, finalidad RESULTADO, estado ACEPTADO y destinatarios HMAC coincidieron. Se usó el receptor desplegado para incorporar esos eventos auténticos; no son correos ni entregas ficticias. Fuente de la conciliación documentada como BREVO_AUTHENTICATED_EVENTS_API.
- Resultado final:95 NotificacionCorreo del lote;90 entregados,3 rebotes temporales,2 permanentes reflejados en EnvioTransaccional. Estado de aceptación, identificadores y destinatarios intactos. Repetición de un evento real dejó el mismo total95, confirmando idempotencia. Cero correos nuevos, cero reprogramaciones. No se alteraron evaluaciones ni autorizaciones.
- Prueba privada durable: test-results/resultados-expo-20261123/programacion/conciliacion-verificada.json. Comprobada2026-11-24T00:50:46.720Z =lunes23/11a21:50 Santiago. Hash del plan31fc38b2af57bfe872b5c3ba2dced563aa01f15cff75b7ee8e91329242dc497f. Conservar plan, recibos y resúmenes; NO ejecutar programación de nuevo.
- Pruebas:4/4 unitarias webhook aprobadas (/private/tmp/casku-webhook-final-unit.log); integración con base aislada y Brevo simulado aprobada (/private/tmp/casku-webhook-final-store.log), incluyendo aviso temprano, IDs con/sin corchetes, duplicados concurrentes, orden de severidad, privacidad y supresiones. No hubo cambios de código que requirieran nueva compilación; npm run check había pasado antes del despliegue actual.
- Pendientes de operación: revisar con Casku las2 direcciones con rebote permanente y3 con rebote temporal desde administración, sin reenvíos automáticos ni correcciones de contacto sin verificar. Los rebotes temporales pueden evolucionar; el webhook ya recibirá nuevos eventos. No confundir ENTREGADO con lectura.
- No commits ni push por el asistente. Único cambio versionado de esta sesión: este registro de continuidad; la configuración real se realizó en Brevo. Claves y evidencias privadas no se incluyen en Git.

## SEGUIMIENTO DEL 30/11 — SOLO PREPARADO, SIN APROBACIÓN NI ENVÍO

- Pedido del usuario: revisión de destinatarios y estructura independiente para lunes30/11/2026a10:00 America/Santiago (13:00 UTC). PROHIBIDO programar, enviar, modificar la base operativa, reutilizar claves anteriores o inventar consentimientos. WhatsApp oficial para uso posterior: +56 9 5001 3333.
- Añadidos scripts/preparar-seguimiento-expo.mjs, scripts/lib/expo-followup-review.mjs y tests/expo-followup-review.test.mjs. El CLI solo acepta --database-env .env.vercel-ensayo; no tiene transporte, llamada a Brevo ni opciones de envío/programación. La conexión se valida por huella frente al plan anterior; todas las consultas en una transacción RepeatableRead READ ONLY, comprobada con SHOW transaction_read_only. No se crean registros de auditoría en la base durante este preparador porque el usuario prohibió toda modificación.
- Resultado:95 evaluaciones/95 bebés/94 direcciones;24 del20,42 del21,29 del22.90 casos técnicamente disponibles/89 direcciones;5 bloqueados (2 rebotes permanentes con supresión,3 temporales). Disponibles por día21,40,29. Sin versiones/contenidos cambiados ni evaluaciones anteriores ausentes. No se interpreta técnicamente disponible como aprobado: elegibles para envío0, destinatarios aprobados0.
- Autorización de seguimiento respaldada:0 de95. La declaración colectiva y la autorización de resultados del23 NO se transfieren. Se conserva por separado la incidencia de nombre de apoderado no registrado en95casos. Contenido clínico, autorización aplicable y regla de inclusión (incluido tratamiento de resultados normales) pendientes para95. No se inventaron firmas ni permisos.
- Indicadores tomados del contenido original conservado en el plan anterior, verificando hash de snapshot, revisión, contacto y contexto contra las fuentes actuales. NO se ejecutan cálculos clínicos al preparar el seguimiento.24 históricos conservan soloCI/CVA originales disponibles;71 protocolo v2 conservan sus indicadores originales disponibles.22 indicadores pendientes omitidos en20evaluaciones, manteniendo los demás resultados y bebés. Si cambian revisión/contenido/destinatario/permiso, se bloquea para revisión, sin adaptar históricos.
- Los registros de entrega y las supresiones se consultan en PostgreSQL, ya conciliados por el webhook; este preparador no consulta ni altera Brevo. Se comprueban los recibos y el ledger del23. Una entrega inicial se registra como antecedente, no como duplicado de esta nueva etapa; órdenes SEMANA existentes o envíos inciertos sí bloquean para revisión.
- Informe privado vigente: /Users/constanzagonzalezlizama/Downloads/casku/test-results/seguimiento-expo-20261130/revision-04920d73-983b-4915-9d38-08dd4b7ae1af.html. JSON privado: /Users/constanzagonzalezlizama/Downloads/casku/test-results/seguimiento-expo-20261130/revision-04920d73-983b-4915-9d38-08dd4b7ae1af.json. Índice privado: test-results/seguimiento-expo-20261130/ultima-revision.json. Huella 4aff026acdd498a06d3bf2bca66a64460b71ebe880ffca71a33c3eaaeeb5e7e4. Directorio0700 y archivos0600; ignorados por Git y Vercel. No copiar nombres, correos, mediciones ni conexiones en documentación pública o respuestas.
- draftId nuevo 04920d73-983b-4915-9d38-08dd4b7ae1af; candidateId nuevos para todas las filas, independientes de claves/proveedor/batchId del23. El horario es PROPUESTO como metadato, no scheduledAt ejecutable. Aprobaciones null y capacidades enviar/programar/modificarBase false. El lote no contiene mensajes listos para transporte ni indicaciones clínicas nuevas.
- Pruebas: npm test234/234 aprobadas (/private/tmp/casku-followup-all-tests.log); ajuste final que distingue rebotes conocidos de incertidumbre revalidado10/10 (/private/tmp/casku-followup-final-tests.log); lint final aprobado. Las pruebas verifican SQL contra todo el esquema en una base aislada y rechazo de UPDATE en modo solo lectura. No se modificaron Next/rutas; no se ejecutó nueva compilación.
- Siguiente paso: Casku debe aprobar el contenido e indicaciones, confirmar el criterio clínico de destinatarios y resolver respaldo específico de seguimiento; revisar los cinco bloqueados con identidad/contacto verificados. Después hace falta otra revisión de vigencia y aprobación explícita antes de cualquier programación. No reenviar el lote anterior ni activar seguimiento general.
- No se hizo commit ni push; los realiza únicamente el usuario.

## VISTA PREVIA DEL SEGUIMIENTO DEL30/11 — CONTENIDO PROPUESTO, NO APROBADO

- Usuario pidió vista previa con resultados originales y WhatsApp oficial, sin programación/envíos. Se añadieron scripts/lib/expo-followup-preview.mjs, scripts/previsualizar-seguimiento-expo.mjs y tests/expo-followup-preview.test.mjs. No se modificaron los archivos ya preparados o staged del usuario ni se hizo commit/push.
- Asunto propuesto: Seguimiento de la evaluación de tu bebé | Casku · Expo Bebé-Niño. Encabezado: Seguimos acompañando a tu familia. Recuerda evento, fecha y profesional originales, muestra indicadores originales disponibles y conserva el cierre de agradecimiento y contacto. No añade consejos, tratamiento, casco, nueva medición ni una afirmación de revisión clínica inexistente. Incluye posibilidad de solicitar no recibir seguimiento por los canales de contacto.
- WhatsApp +56 9 5001 3333; botón https://wa.me/56950013333, sin nombres, datos clínicos ni mensajes prellenados en la URL. Remitente/contacto textual contacto@casku.cl; el generador no lee configuración de correo ni transporta mensajes.
- El renderer copia valores y categorías de la revisión; no recalcula, omite indicadores pendientes y limita históricos aCI/CVA originales disponibles. Mantiene aprobado=false, sin destinatario de transporte ni scheduledAt.
- Generador --ficticia crea una muestra con identidades ficticias; --privadas verifica la huella del informe anterior y renderiza en memoria los90 casos técnicamente disponibles. Validación90/90 conservaron exactamente sus indicadores; guarda solo2 muestras privadas (histórico yv2), sin alterar cohortes, permisos, informe anterior o plan inicial.
- Muestra ficticia HTML y capturas de escritorio/celular: .codex/visualizations/2026/10/24/01a16e0e-a19f-76e3-b546-8c6950778854/casku-seguimiento-30-noviembre-vista-previa*. La copia compartible solo contiene datos ficticios. Vistas reales solo en test-results/seguimiento-expo-20261130/vistas-privadas.html y vista-privada-protocolo-1.html /2.html. No mostrar datos de esas muestras en chat ni copiarlos a artefactos públicos.
- Evidencia privada: test-results/seguimiento-expo-20261130/validacion-vistas-previas.json,90 casos verificados, aprobaciónfalse, envíos0 yprogramados0. Archivos privados0600 en directorio0700, ignorados porGit/Vercel.
- Pruebas:15/15 conjuntas de revisión y preview aprobadas;5/5 finales de preview después del ajuste visual; lint limpio. Capturas ficticias verificadas a800px y390px, logo cargado y sin desbordamiento. No se hicieron pruebas de envío real.
- Pendientes sin cambios: aprobación del contenido y criterio clínico de inclusión, respaldo aplicable al seguimiento, revisión de cinco rebotes y revalidación antes de cualquier programación. Ninguna vista previa autoriza el envío. Cero consultas o modificaciones de la base durante esta etapa; cero correos/programaciones.

## PRUEBA REAL DEL SEGUIMIENTO — DOS DESTINATARIOS AUTORIZADOS, DATOS FICTICIOS

- Usuario autorizó únicamente dos pruebas inmediatas a sus dos correos de prueba habituales; NO autorizó el lote familiar, su programación ni su contenido clínico definitivo.
- Se enviaron dos muestras de la propuesta, con asunto [PRUEBA] y aviso visible DATOS FICTICIOS. Solo Bebé de ejemplo y Profesional de ejemplo, con valores de la fixture; no se usaron fichas reales. WhatsApp oficial y plantilla propuestos conservados.
- Brevo aceptó las dos pruebas y la consulta posterior de actividad confirmó requests y delivered para ambas. No confundir estas dos entregas con el lote familiar pendiente.
- Configuración limitada a los dos correos, modo pruebas y automatización0 únicamente dentro del proceso; sin cambios a .env, Vercel o configuración global. Consulta de supresiones solo en lectura antes de enviar. No se tocaron evaluaciones, permisos o destinatarios del informe.
- Recibos privados ACCEPTED con providerId, huella del contenido y claves únicas en test-results/seguimiento-expo-20261130/prueba-datos-ficticios/. No imprimirlos ni añadirlos a Git. No repetir esos envíos: el recibo aceptado se reutiliza y un intento incierto detiene el proceso antes de otro POST. No se programaron mensajes ni se enviaron correos a familias.
- El seguimiento del30/11 sigue con autorización aplicable, criterio de inclusión y contenido clínico pendientes de aprobación. Verificar la revisión de destinatarios antes de programar cualquier lote futuro. No se hizo commit ni push.

## CONSEJOS CLÍNICOS Y ALCANCE DECLARADO DE AUTORIZACIÓN — PENDIENTES

- Usuario indicó que faltan consejos según severidad. Aclaró que Casku NO tiene textos escritos/aprobados. No se insertaron consejos nuevos en la plantilla ni se enviaron nuevas pruebas; hacen falta revisión profesional y criterio para indicadores discordantes.
- Usuario respondió literalmente sobre autorización de semana/mes: «Sí, incluía expresamente ambos seguimientos; indicaré el respaldo». Conservado como declaración separada, NO como permiso individual ni respaldo verificado, en test-results/seguimiento-expo-20261130/declaracion-alcance-seguimiento-pendiente.json. Referencia y responsable del respaldo siguen null. Ningún permiso o autorización de la base cambió.
- Revisión actualizada mediante preparador READ ONLY:95 evaluaciones/94 direcciones,90 técnicamente disponibles/89 direcciones,5 bloqueos (2 permanentes con supresión,3 temporales),0 elegibles para enviar. Consulta agregada adicional:95 datos autorizados,0 correoResultados,0 seguimiento,0 aceptaciones de seguimiento históricas y0 retiradas;95 recomendaciones contienen texto pendiente. La ausencia de registro no acredita ausencia de autorización fuera del sistema.
- Se creó propuesta privada de orientaciones generales por normal/leve/moderada/severa/muy severa, con notas de validación para braquicefalia, dolicocefalia y plagiocefalia. Fuentes generales RCH y AAP; no sustituyen la aprobación de Casku ni validan los límites de los índices. Sin prescripciones de casco, ejercicios dirigidos, dosis o nueva clasificación global. Asignación automáticafalse y aprobadofalse.
- Revisar test-results/seguimiento-expo-20261130/revision-contenido-y-autorizaciones.html y orientaciones-propuesta-no-aprobada.json (privados0600). No modificar el renderer para usar estos borradores hasta validación clínica. Previews anteriores no se cambiaron; dos pruebas anteriores ya entregadas NO se repiten.
- Falta respaldo de autorización, aprobación clínica de textos por condición/categoría, criterio de discrepancias e inclusión de normales, revalidación y aprobación explícita de programación. Lote del30a10:00 sigue SIN PROGRAMAR y SIN ENVIAR. No se hizo commit/push.

## ASOCIACIÓN DE NUEVAS EVALUACIONES A EVENTO Y ORIGEN — CÓDIGO COMPLETO, MIGRACIÓN OPERATIVA PENDIENTE

- Pedido: toda evaluación nueva debe quedar asociada a evento y origen; NO vincular automáticamente evaluaciones anteriores ni programar correos. No commit ni push por el asistente.
- Campos nuevos opcionales en Prisma para mantener históricos intactos: Evaluacion.eventoId (FK restrict a Evento) y origen (enum CALENDLY, WEB, PRESENCIAL, DIRECTA_SIN_INSCRIPCION). Migración aditiva20261127000100_contexto_evaluaciones: sin backfill, UPDATE de históricos ni defaults. Constraint de pares completos y trigger validan coincidencia de evento/bebé/origen con la fila e impiden cambiar un contexto ya registrado desde edición clínica. Los campos siguen nullable por compatibilidad de históricos/importaciones; las dos rutas de creación de la aplicación los escriben obligatoriamente.
- Formulario independiente: consulta eventos mediante endpoint de kinesiología existente, exige elegir evento explícitamente al abrir y lo muestra junto al origen fijo Atención directa sin inscripción. No deduce que la familia llegó sin reserva de Calendly, no crea inscripción, no descuenta cupo ni cambia la selección de trabajo global. Valida evento en servidor y lo bloquea FOR SHARE durante la transacción, registra consentimiento de datos con ese evento y guarda evaluación/autoría/origen en una transacción. Un evento inexistente no crea paciente parcial. El origen enviado por cliente no prevalece.
- Desde fila: evento y origen se toman de la inscripción almacenada; referencia completa de Calendly -> CALENDLY, PREVIA sin referencia -> WEB, PRESENCIAL -> PRESENCIAL. Filtros, borradores y contacto muestran el evento directo; la comprobación de autorización usa ese contexto. No se alteraron fórmulas, límites clínicos, medidas, consejos ni envío/publicación.
- Origen visible en formulario asignado, Mis resultados y editor. Históricos conservan origen null y etiqueta explícita sin origen registrado; filas históricas mantienen su evento ya conocido a través de la inscripción. Los resultados publicados conservan snapshots/versiones existentes.
- Resumen: incluye evaluaciones por evento explícito y fallback SOLO de filas históricas ya vinculadas. Muestra cantidades por origen y número histórico sin origen. Cuenta directas en atendidos/resultados, sin sumarlas a inscritos ni producir sinLlegada negativo. El agregado diario sin inscripción solo conserva registros sin fila y sin evento; no usa nombre/correo/fecha para vincularlos. Una jornada con evaluaciones nuevas queda protegida ante cambios de fecha y conserva ese indicador después de ediciones y apertura/cierre de inscripciones.
- Pruebas nuevas: tests/evaluation-context.test.ts y tests/evaluation-context-checks.mjs; verifican migración conservadora, asociaciones inconsistentes, contexto inmutable, permisos, eventos requeridos, guardado atómico, origen no falsificable, snapshot de contacto y estadísticas. Fixtures antiguas de API ahora indican eventos explícitos. Las comprobaciones de históricos en families-http/events-http comparan los datos originales y además comprueban que eventoId/origen siguen null. El harness del editor usa el módulo real de etiquetas. events-http conserva su estado de fallo hasta después de cerrar la base para que un error no termine como éxito.
- npm run check EXIT0 completo: /private/tmp/casku-evaluation-context-check-verified.log.241 pruebas unitarias aprobadas, lint, suites de correo simulado, eventos, seguridad, HTTP/familias, build producción y TypeScript; recorridos de navegador y Calendly completados. Prueba focal de migración2/2 y recorrido HTTP de contexto aprobados. git diff --check limpio.
- NO se conectó ni migró la base operativa. prisma generate solo actualizó cliente local. Todas las migraciones y recorridos se ensayaron en bases temporales con proveedor de correo ficticio. No se enviaron correos reales ni se programó seguimiento del30.
- ACTIVACIÓN PENDIENTE: aplicar la migración nueva en la base del despliegue, verificando expresamente el destino, ANTES de desplegar el código. No ejecutar comandos de migración tomando una conexión implícita de .env.local; .env.vercel-ensayo es la base operativa real pese al nombre. No inferir ni rellenar contexto de las evaluaciones anteriores. El usuario hace commit y push manualmente; no se realizó ninguno.
- Siguen pendientes los consejos clínicos y respaldo de autorización de seguimiento de semana/mes, los cinco rebotes y programación explícita del lote. Este cambio no habilita ninguno de esos envíos.

## MIGRACIÓN DE EVENTO Y ORIGEN APLICADA EN BASE OPERATIVA — 28/11/2026

Esta sección reemplaza el pendiente anterior de aplicar la migración de contexto.

- Usuario autorizó explícitamente aplicar la migración, conservando evaluaciones anteriores y sin programar correos. Se confirmó el destino de .env.vercel-ensayo contra la huella del lote operativo del23/11; no se imprimieron conexiones ni credenciales.
- Preflight de solo lectura:95 evaluaciones y95 pacientes; única pendiente20261127000100_contexto_evaluaciones; todas las migraciones aplicadas coincidían con los checksums locales, sin migraciones fallidas. No estaban las columnas eventoId/origen.
- Se aplicó mediante el comando estándar Prisma migrate deploy, con DATABASE_URL explícita en el entorno del proceso, sin modificar .env. El subproceso tuvo correo, automatizaciones y Calendly desactivados; no se importó ni ejecutó transporte de correo o procesadores de colas. No se modificó el archivo SQL aprobado.
- Resultado:20261127000100_contexto_evaluaciones terminada y checksum verificado; cero migraciones pendientes. Columnas eventoId/origen presentes, opcionales y sin defaults; FK, check de contexto y trigger habilitados comprobados.
- Verificación antes/después por huellas de filas completas, excluyendo solo los dos campos añadidos en Evaluacion:95 evaluaciones,95 pacientes, AutorizacionPrivacidad, CambioPrivacidad, ResultadoPublicado, VersionResultado, RevisionEvaluacion y ResultadoContacto exactamente iguales. Las95 evaluaciones anteriores siguen con eventoId/origen null. No se asociaron por fecha, nombre, correo o supuesto origen ni se recalcularon resultados.
- Contadores de EnvioTransaccional y OrdenCorreo intactos; cero envíos y cero programaciones. Sigue pendiente la aprobación clínica y el respaldo aplicable al seguimiento del30; esta migración no los habilita.
- Evidencia privada sin pacientes en claro: test-results/contexto-evaluaciones-20261128/antes.json, prisma-migrate-deploy.log y verificacion.json; directorio0700 y archivos0600, ignorados por Git/Vercel. Verificada a2026-11-28T12:31:01.155Z. No volver a aplicar manualmente el SQL ni reescribir el historial de migraciones.
- La base operativa ya admite guardar evento/origen con el código preparado. No se hizo un registro ficticio en producción ni se verificó una nueva sesión del equipo. No se hizo commit/push ni se cambió configuración de Vercel, Wix, Brevo o Calendly.
