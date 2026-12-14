import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash, randomUUID } from 'node:crypto'
import { parse } from 'dotenv'
import { Client, types as pgTypes } from 'pg'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { FOLLOWUP_SQL, FOLLOWUP_ORDERS_SQL } from './preparar-seguimiento-expo.mjs'
import { reviewFollowup } from './lib/expo-followup-review.mjs'
import { validateFollowupBatch } from './lib/followup-batch-plan.mjs'
import { MONTH_SCHEDULE, MONTH_PREFIX, MONTH_TEMPLATE, MONTH_TEXT_HASH, monthKey, monthMessage, validateMonthBatch } from './lib/month-followup-plan.mjs'
import { scheduleMonthBatch } from './lib/month-followup-scheduler.mjs'
import { contactSnapshotHash } from '../src/lib/results/contact-policy.ts'
import { mailConfig, brevoPayload } from '../src/lib/mail/brevo.ts'
import { deliverOnce } from '../src/lib/mail/delivery-store.ts'
import { recipientKey } from '../src/lib/mail/webhook-policy.ts'
import { withLock, readPrivate, durableWrite, privateDir, assertWindow, queued } from './lib/daily-reminders.mjs'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const weekDir = resolve(root, 'test-results/seguimiento-expo-20261130/programacion')
const folder = resolve(root, 'test-results/seguimiento-expo-20261130')
const dir = resolve(root, 'test-results/seguimiento-expo-20261218/programacion')
const args = process.argv.slice(2), mode = args[0]
const check = (v, c) => { if (!v) throw Error(c) }
check(mode === '--prepare' && args.length === 1 || ['--check', '--schedule', '--verify'].includes(mode) && args.length === 2 && /^[a-f0-9]{64}$/.test(args[1]), 'INVALID_ARGUMENTS')
let step = 'INICIO', orm
const env = parse(await readFile(resolve(root, '.env.vercel-ensayo')))
const fingerprint = createHash('sha256').update(env.DATABASE_URL).digest('hex')
const week = await readPrivate(resolve(weekDir, 'plan.json')); validateFollowupBatch(week)
check(fingerprint === week.databaseFingerprint, 'DATABASE_TARGET_CHANGED')
const priorDir = resolve(root, 'test-results/resultados-expo-20261123/programacion'), prior = await readPrivate(resolve(priorDir, 'plan.json'))
const priorMap = new Map(prior.items.map(i => [i.evaluacionId, i]))
const oldReceipts = await Promise.all((await readdir(priorDir)).filter(f => /^attempt-.*\.json$/.test(f)).map(f => readPrivate(resolve(priorDir, f))))
const oldReceiptMap = new Map(oldReceipts.map(r => [r.key, r]))
const weekReceipts = await Promise.all(week.items.map(i => readPrivate(resolve(weekDir, 'attempt-' + i.key + '.json'))))
for (let n = 0; n < weekReceipts.length; n++) check(weekReceipts[n].status === 'ACCEPTED' && weekReceipts[n].key === week.items[n].key && weekReceipts[n].planHash === week.hash, 'WEEK_RECEIPT_MISMATCH')
const correction = await readPrivate(resolve(folder, 'recibo-correccion-dpoe-20261129.json'))
const activation = parse(await readFile(resolve(root, '.env.brevo-activacion'))), local = parse(await readFile(resolve(root, '.env.local')))
const secret = activation.CASKU_MAIL_SUPPRESSION_SECRET || local.CASKU_MAIL_SUPPRESSION_SECRET
check(secret?.length >= 32, 'MISSING_SUPPRESSION_KEY')
const pg = new Client({ connectionString: env.DATABASE_URL, types: { getTypeParser: (oid, format) => oid === 1114 && format !== 'binary' ? v => new Date(v.replace(' ', 'T') + 'Z') : pgTypes.getTypeParser(oid, format) }, connectionTimeoutMillis: 15000, application_name: 'casku_seguimiento_mes_aprobado' })
async function reviewCurrent(items, id) {
  await pg.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY')
  try {
    await pg.query("SET LOCAL statement_timeout='20s'")
    check((await pg.query('SHOW transaction_read_only')).rows[0].transaction_read_only === 'on', 'READ_ONLY_REQUIRED')
    const intended = id ? items.filter(i => i.evaluacionId === id) : items
    const sources = (await pg.query(id ? 'SELECT * FROM (' + FOLLOWUP_SQL + ') scope WHERE id=$1' : FOLLOWUP_SQL, id ? [id] : undefined)).rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString() }))
    const keys = intended.flatMap(i => [priorMap.get(i.evaluacionId).key, week.items.find(w => w.evaluacionId === i.evaluacionId).key])
    const ledger = (await pg.query('SELECT clave,finalidad,estado,"proveedorId","destinatarioClave",entrega FROM "EnvioTransaccional" WHERE clave=ANY($1::text[])', [keys])).rows
    const orders = (await pg.query(FOLLOWUP_ORDERS_SQL.replace("o.etapa='SEMANA'", "o.etapa='MES'"), [intended.map(i => i.evaluacionId)])).rows
    const existing = (await pg.query('SELECT clave FROM "EnvioTransaccional" WHERE clave LIKE $1', [MONTH_PREFIX + '%'])).rows
    check(existing.every(r => items.some(i => monthKey(i.evaluacionId, i.revision) === r.clave)), 'ANOTHER_MONTH_BATCH_EXISTS')
    const report = []
    for (const item of intended) {
      const row = sources.find(r => r.id === item.evaluacionId), problems = []
      if (!row) { report.push({ evaluacionId: item.evaluacionId, problems: ['EVALUATION_MISSING'] }); continue }
      const previous = priorMap.get(row.id), recipient = recipientKey(item.correo, secret)
      const suppression = (await pg.query('SELECT clave FROM "SupresionCorreo" WHERE clave=$1', [recipient])).rows[0]
      const reviewed = reviewFollowup({ row, previous, receipt: oldReceiptMap.get(previous.key), mail: ledger.find(m => m.clave === previous.key), suppression, recipientHash: recipient, orders: orders.filter(o => o.evaluacionId === row.id), draftId: 'MONTH_REVIEW' })
      if (reviewed.revision !== item.revision || reviewed.hashDatosActual !== item.hashDatos || reviewed.contextoActual !== item.contexto || reviewed.correo !== item.correo) problems.push('SOURCE_OR_RECIPIENT_CHANGED')
      let blocks = [...reviewed.bloqueos]
      if (item.reconciliacionVersion) {
        const h = (await pg.query('SELECT anterior,nueva,"autorId",revision FROM "RevisionEvaluacion" WHERE id=$1', [correction.revisionId])).rows[0]
        const valid = row.id === correction.evaluacionId && row.revision === 2 && row.medicionesComplementarias.distanciaPOEtragusIzq === 102.7 && h?.revision === 2 && h.autorId === correction.actor && h.nueva.correccion?.motivo === correction.motivo && h.anterior.medidas.distanciaPOEtragusIzq === 1027 && h.nueva.medidas.distanciaPOEtragusIzq === 102.7
        if (!valid) problems.push('CORRECTION_PROOF_CHANGED')
        else { blocks = blocks.filter(c => c !== 'VERSION_O_DATOS_CAMBIADOS'); reviewed.indicadores = reviewed.indicadores.map(i => i.nombre === 'DPOE' ? { nombre: 'DPOE', valor: '2,7 mm', clasificacion: 'Normal' } : i) }
      }
      problems.push(...blocks)
      if (contactSnapshotHash(reviewed.indicadores) !== contactSnapshotHash(item.datos.indicadores)) problems.push('ORIGINAL_RESULTS_CHANGED')
      const weekItem = week.items.find(w => w.evaluacionId === row.id), weekReceipt = weekReceipts[week.items.indexOf(weekItem)], sent = ledger.find(m => m.clave === weekItem.key)
      if (!sent || sent.proveedorId !== weekReceipt.providerId || sent.estado !== 'ACEPTADO' || sent.destinatarioClave !== recipient || sent.entrega !== 'ENTREGADO') problems.push('WEEK_DELIVERY_NOT_CURRENTLY_CONFIRMED')
      report.push({ evaluacionId: row.id, problems: [...new Set(problems)], correo: item.correo })
    }
    await pg.query('ROLLBACK'); return report
  } catch (e) { await pg.query('ROLLBACK'); throw e }
}
async function requireCurrent(plan, id) {
  const report = await reviewCurrent(plan.items, id)
  check(report.length === (id ? 1 : plan.items.length) && report.every(r => !r.problems.length), 'CURRENT_REVIEW_BLOCKED')
}
function configForSend() {
  for (const name of ['BREVO_SENDER_EMAIL', 'BREVO_SENDER_NAME', 'BREVO_SENDER_VERIFIED', 'CASKU_MAIL_DELIVERY_SECRET', 'CASKU_MAIL_SUPPRESSION_SECRET', 'CASKU_CLINICAL_MAIL_ENABLED', 'BREVO_WEBHOOK_ENABLED', 'BREVO_WEBHOOK_SECRET']) process.env[name] = activation[name] ?? local[name] ?? ''
  process.env.BREVO_API_KEY = local.BREVO_API_KEY || activation.BREVO_API_KEY
  Object.assign(process.env, { CASKU_MAIL_ENABLED: '1', CASKU_MAIL_MODE: 'pruebas', CASKU_MAIL_TEST_RECIPIENTS: 'connygonzalezlizama@gmail.com,cons.gonzalezl@duocuc.cl', CASKU_MAIL_AUTOMATION: '0' })
  const config = mailConfig('RESULTADO')
  check(config.baseUrl === 'https://api.brevo.com' && config.sender.email === 'contacto@casku.cl' && process.env.CASKU_TEST_MODE !== '1' && process.env.CASKU_PRODUCTION_TEST !== '1', 'INVALID_PROVIDER_RUNTIME')
  return config
}
async function providerPreflight(config, count) {
  for (const path of ['/account', '/senders']) {
    const r = await fetch(config.baseUrl + '/v3' + path, { method: 'GET', headers: { 'api-key': config.key, Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(15000) }); check(r.ok, 'BREVO_GET_' + r.status)
    const b = await r.json()
    if (path === '/account') check(b.relay?.enabled === true && b.plan?.some(p => p.creditsType === 'sendLimit' && p.type !== 'sms' && Number(p.credits) >= count), 'INSUFFICIENT_CONFIRMED_CAPACITY')
    else check(b.senders?.some(s => s.email === config.sender.email && s.active), 'SENDER_NOT_ACTIVE')
  }
}
try {
  await privateDir(dir); await pg.connect()
  if (mode === '--prepare') {
    step = 'READ_ONLY_REVIEW'
    const review = await reviewCurrent(week.items), eligibleIds = new Set(review.filter(r => !r.problems.length).map(r => r.evaluacionId))
    const items = week.items.filter(i => eligibleIds.has(i.evaluacionId)).map(old => { const message = monthMessage(old.datos); return { ...old, key: monthKey(old.evaluacionId, old.revision), message, hashMensajeSinProgramacion: contactSnapshotHash(message) } })
    check(items.length > 0, 'NO_MONTH_CANDIDATES')
    const confirmation = { tipo: 'CONFIRMACION_INSTITUCIONAL_COMUNICADA_POR_USUARIA', fuente: 'USUARIA_EN_CHAT', recordedAt: new Date().toISOString(), scope: 'SOLO_SEGUIMIENTO_MES_EXPO_20261218', instruction: 'Dejemos programado el envío del18de diciembre a las10:00hrs. Será el mismo correo solo que diga que ya pasó1mes de la Expo Bebé-Niño.', previousScopeClarification: 'La usuaria confirmó previamente que la autorización presencial comprendía seguimientos de semana y mes.', count: items.length, noIndividualConsentsCreatedOrModified: true }
    const core = { version: 1, tipo: 'SEGUIMIENTO_MES_EXPO_APROBADO', batchId: randomUUID(), scheduledAt: MONTH_SCHEDULE, zona: 'America/Santiago', template: MONTH_TEMPLATE, textosHash: MONTH_TEXT_HASH, sourceWeekHash: week.hash, sourceIds: week.items.map(i => i.evaluacionId), databaseFingerprint: fingerprint, createdAt: new Date().toISOString(), approval: { confirmed: true, source: 'USUARIA_EN_CHAT', count: items.length, scope: confirmation.scope, individualConsentsModified: false, instruction: confirmation.instruction, confirmationHash: contactSnapshotHash(confirmation) }, review, exclusionesAnteriores: { normales: 9, rebotes: 5, incompletos: 3 }, items }
    const plan = { ...core, hash: contactSnapshotHash(core) }; validateMonthBatch(plan)
    await withLock(dir, async () => {
      let existing; try { existing = await readPrivate(resolve(dir, 'plan.json')) } catch (e) { if (e.code !== 'ENOENT') throw e }
      if (existing) { validateMonthBatch(existing); check(contactSnapshotHash(existing.items) === contactSnapshotHash(items), 'FROZEN_MONTH_BATCH_CHANGED'); console.log(JSON.stringify({ estado: 'PLAN_EXISTENTE', hash: existing.hash, mensajes: existing.items.length, scheduledAt: existing.scheduledAt })); return }
      await durableWrite(resolve(dir, 'confirmacion-lote.json'), confirmation); await durableWrite(resolve(dir, 'plan.json'), plan)
      console.log(JSON.stringify({ estado: 'MES_PREPARADO_AUN_NO_EN_BREVO', hash: plan.hash, mensajes: items.length, correos: new Set(items.map(i => i.correo)).size, excludedSinceWeek: review.filter(r => r.problems.length).length, scheduledAt: plan.scheduledAt, programados: 0, envios: 0 }))
    })
  } else {
    step = 'VALIDAR_FROZEN_PLAN'
    const plan = await readPrivate(resolve(dir, 'plan.json')), confirmation = await readPrivate(resolve(dir, 'confirmacion-lote.json'))
    validateMonthBatch(plan, args[1]); check(plan.databaseFingerprint === fingerprint && contactSnapshotHash(confirmation) === plan.approval.confirmationHash, 'MONTH_APPROVAL_CHANGED')
    if (mode === '--schedule') assertWindow(plan)
    await requireCurrent(plan)
    const config = configForSend(); await providerPreflight(config, plan.items.length)
    if (mode === '--check') console.log(JSON.stringify({ estado: 'PRECHECK_CORRECTO_SIN_PROGRAMAR', mensajes: plan.items.length, scheduledAt: plan.scheduledAt, dentroVentanaBrevo: Date.parse(plan.scheduledAt) - Date.now() <= 72 * 3600000, envios: 0, programados: 0 }))
    else {
      if (mode === '--schedule') {
        step = 'PROGRAMAR_MES'
        orm = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }), transactionOptions: { maxWait: 15000, timeout: 20000 } }); await orm.$connect()
        await orm.accesoPrivado.create({ data: { actorId: 'operacion:seguimiento-mes-expo-20261218', perfilActor: 'OPERACION_AUTORIZADA_CASKU', accion: 'PROGRAMAR_SEGUIMIENTO_MES_APROBADO', recurso: 'LOTE_SEGUIMIENTO', recursoId: plan.batchId } })
        const result = await scheduleMonthBatch({ dir, plan, approval: args[1], db: orm, config, deliver: deliverOnce, payloadFor: brevoPayload, recipientFor: recipientKey, fetcher: fetch, revalidate: () => requireCurrent(plan), revalidateItem: item => requireCurrent(plan, item.evaluacionId), onProgress: ({ verified, total }) => { if (verified % 10 === 0 || verified === total) console.log(JSON.stringify({ estado: 'PROGRAMANDO_MES', verificados: verified, total })) } })
        await requireCurrent(plan); await durableWrite(resolve(dir, 'aceptaciones-programacion.json'), { ...result, verifiedAt: new Date().toISOString() })
      }
      step = 'VERIFY_NATIVE_QUEUE'
      const rows = (await pg.query('SELECT clave,estado,"proveedorId","disponibleAt",motivo FROM "EnvioTransaccional" WHERE clave=ANY($1::text[])', [plan.items.map(i => i.key)])).rows
      check(rows.length === plan.items.length, 'MONTH_LEDGER_INCOMPLETE')
      for (const item of plan.items) {
        const receipt = await readPrivate(resolve(dir, 'attempt-' + item.key + '.json')), row = rows.find(r => r.clave === item.key)
        check(receipt.status === 'ACCEPTED' && receipt.planHash === plan.hash && receipt.providerId === row.proveedorId && row.estado === 'ACEPTADO' && row.disponibleAt.toISOString() === plan.scheduledAt, 'MONTH_RECEIPT_OR_LEDGER_MISMATCH')
        await queued(receipt.providerId, plan, config, fetch)
      }
      const final = { estado: 'MES_PROGRAMADO_COLA_VERIFICADA', mensajes: plan.items.length, correos: new Set(plan.items.map(i => i.correo)).size, scheduledAt: plan.scheduledAt, planHash: plan.hash, verifiedAt: new Date().toISOString(), consentimientosModificados: 0, evaluacionesModificadas: 0, lotesPreviosReenviados: false }
      await durableWrite(resolve(dir, 'programacion-verificada.json'), final); console.log(JSON.stringify(final))
    }
  }
} catch (e) { console.error(JSON.stringify({ estado: 'DETENIDO_REVISAR_EVIDENCIA_SIN_REENVIAR', paso: step, motivo: e instanceof assert.AssertionError ? 'VALIDACION_INCONSISTENTE' : e.code || e.message || e.name })); process.exitCode = 1 } finally { await orm?.$disconnect(); await pg.end() }
