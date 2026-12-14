import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, createHmac } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { contactSnapshotHash } from '../src/lib/results/contact-policy.ts'
import { brevoPayload } from '../src/lib/mail/brevo.ts'
import { recipientKey } from '../src/lib/mail/webhook-policy.ts'
import { monthMessage as followupBatchMessage, monthKey as followupKey, validateMonthBatch as validateFollowupBatch, MONTH_SCHEDULE as FOLLOWUP_SCHEDULE, MONTH_TEMPLATE, MONTH_TEXT_HASH, MONTH_TEXT_INTRO } from '../scripts/lib/month-followup-plan.mjs'
import { scheduleMonthBatch as scheduleFollowupBatch } from '../scripts/lib/month-followup-scheduler.mjs'
import { levelsAdvicePreview } from '../scripts/lib/expo-followup-levels-preview.mjs'
import { fictitiousRow } from '../scripts/previsualizar-seguimiento-expo.mjs'
import { readPrivate } from '../scripts/lib/daily-reminders.mjs'
function planFor() {
  const items = Array.from({ length: 78 }, (_, n) => {
    const datos = { ...structuredClone(fictitiousRow), bebe: `Bebé ficticio ${n}`, correo: `family-${n === 1 ? 0 : n}@example.test` }
    const message = followupBatchMessage(datos), evaluacionId = 'fake-followup-' + n
    return { evaluacionId, revision: 1, key: followupKey(evaluacionId, 1), hashDatos: 'a'.repeat(64), contexto: 'b'.repeat(64), correo: datos.correo, datos, message, hashMensajeSinProgramacion: contactSnapshotHash(message) }
  })
  const core = { version: 1, tipo: 'SEGUIMIENTO_MES_EXPO_APROBADO', batchId: randomUUID(), scheduledAt: FOLLOWUP_SCHEDULE, zona: 'America/Santiago', template: MONTH_TEMPLATE, textosHash: MONTH_TEXT_HASH, sourceWeekHash: 'b904ebb6224f57b641b54cde5164e1126cbdb504f49a226aabed53f72dda66da', sourceIds: items.map(i => i.evaluacionId), databaseFingerprint: 'c'.repeat(64), approval: { confirmed: true, source: 'USUARIA_EN_CHAT', count: 78, scope: 'SOLO_SEGUIMIENTO_MES_EXPO_20261218', declarationType: 'CONFIRMACION_INSTITUCIONAL_COMUNICADA_POR_USUARIA', individualConsentsModified: false, instruction: 'Programar únicamente el lote ficticio de prueba con78evaluaciones', confirmationHash: 'd'.repeat(64) }, items }
  return { ...core, hash: contactSnapshotHash(core) }
}
const seal = p => { const { hash, ...core } = p; void hash; p.hash = contactSnapshotHash(core); return p }
test('seguimiento mensual:78mensajes distintos,77correos,clave independiente y guía idéntica a la prueba', () => {
  const p = planFor(); validateFollowupBatch(p)
  assert(p.items.every(i => i.key.startsWith('expo-followup-month-20261218-')))
  const preview = levelsAdvicePreview(fictitiousRow), actual = followupBatchMessage({ ...fictitiousRow, correo: 'fake@example.test' })
  assert.equal(actual.html.replace('A un mes de la <strong>Expo Bebé-Niño Noviembre 2026</strong>, en Metropolitan Santiago, seguimos acompañando a tu familia.', 'Hace unos días nos acompañaste en <strong>Expo Bebé-Niño Noviembre 2026</strong>, en Metropolitan Santiago.'), preview.html); assert.equal(actual.text.replace(MONTH_TEXT_INTRO, 'Hace unos días nos acompañaste en Expo Bebé-Niño Noviembre 2026, en Metropolitan Santiago.'), preview.text)
  assert.equal((actual.html.match(/<h2>Orientación general de Casku/g) || []).length, 1)
  assert(!actual.text.includes('RUT')); assert(actual.html.includes('https://wa.me/56950013333'))
})
test('seguimiento mensual:solo normales y pendientes no pueden convertirse en mensajes', () => {
  assert.throws(() => followupBatchMessage({ ...fictitiousRow, indicadores: [{ nombre: 'CVA', valor: '1 mm', clasificacion: 'Normal' }] }), /NORMAL_ONLY/)
  const r = structuredClone(fictitiousRow); r.indicadores.push({ nombre: 'CI', valor: '87,5 %', clasificacion: 'Por confirmar' })
  assert.throws(() => followupBatchMessage(r), /UNCONFIRMED/)
  assert.throws(() => followupBatchMessage({ ...r, protocolo: 'casku-pdf-borrador-v1' }))
})
test('seguimiento mensual:rechaza aprobación ausente,otros lotes,destinatario alterado y horario diferente', () => {
  for (const mutate of [p => { p.approval.confirmed = false }, p => { p.approval.count = 95 }, p => { p.approval.scope = 'MES' }, p => { p.approval.individualConsentsModified = true }, p => { p.scheduledAt = '2026-11-30T12:00:00.000Z' }, p => { p.items[0].message.to = 'wrong@example.test' }, p => { p.items[0].key = 'expo-result-20261123-wrong' }, p => { p.sourceIds.pop() }]) { const p = planFor(); mutate(p); assert.throws(() => validateFollowupBatch(seal(p))) }
  const p = planFor(); p.items[0].datos.indicadores[0].valor = '99 %'; assert.throws(() => validateFollowupBatch(p), /APPROVAL/)
})
async function setup(t) {
  const frozen = Date.parse('2026-12-16T13:00:00Z'); t.mock.method(Date, 'now', () => frozen)
  const dir = await mkdtemp(join(tmpdir(), 'casku-followup-batch-')); t.after(() => rm(dir, { recursive: true, force: true }))
  const plan = planFor(), rows = new Map(), suppressed = new Set(), posts = [], config = { baseUrl: 'https://api.brevo.com', key: 'fake', secret: 'x'.repeat(40), suppressionSecret: 'y'.repeat(40), sender: { email: 'fake@example.test', name: 'Casku' }, testRecipients: ['operator@example.test'] }
  let uncertain = false
  const db = { supresionCorreo: { findUnique: async ({ where }) => suppressed.has(where.clave) ? {} : null }, envioTransaccional: { findUnique: async ({ where }) => rows.get(where.clave) || null, updateMany: async ({ where, data }) => { const row = rows.get(where.clave); if (!row || row.proveedorId !== where.proveedorId || row.estado !== where.estado) return { count: 0 }; Object.assign(row, data); return { count: 1 } } } }
  const fetcher = async (url, options) => { if (options.method === 'GET') return new Response(JSON.stringify({ status: 'queued', scheduledAt: plan.scheduledAt })); posts.push(JSON.parse(options.body)); if (uncertain) throw Error('MOCK_UNCERTAIN'); return new Response(JSON.stringify({ messageId: `<fake-followup-${posts.length}@example.test>` }), { status: 201 }) }
  const deliver = async (_db, message, key, purpose, cfg) => {
    const payload = brevoPayload(message, cfg, key), row = { estado: 'ENVIANDO', intentos: 1, proveedorId: null, finalidad: purpose, hashMensaje: createHmac('sha256', config.secret).update(JSON.stringify({ purpose, payload })).digest('hex'), destinatarioClave: recipientKey(message.to, config.suppressionSecret) }; rows.set(key, row)
    const response = await globalThis.fetch(config.baseUrl + '/v3/smtp/email', { method: 'POST', body: JSON.stringify(payload) }), result = await response.json()
    assert.equal((await readPrivate(join(dir, 'attempt-' + key + '.json'))).providerId, result.messageId)
    row.estado = 'ACEPTADO'; row.proveedorId = result.messageId; return result.messageId
  }
  const run = extra => scheduleFollowupBatch({ dir, plan, approval: plan.hash, db, config, deliver, payloadFor: brevoPayload, recipientFor: recipientKey, fetcher, revalidate: async () => {}, revalidateItem: async () => {}, now: () => frozen, ...extra })
  return { dir, plan, rows, suppressed, posts, config, run, uncertain: () => { uncertain = true } }
}
test('seguimiento mensual:programación exacta78,recibos durables,reintento sin otroPOST', async t => {
  const c = await setup(t), original = globalThis.fetch, first = await c.run()
  assert.equal(first.queued, 78); assert.equal(c.posts.length, 78); assert.equal(globalThis.fetch, original)
  assert(c.posts.every(p => p.scheduledAt === FOLLOWUP_SCHEDULE && p.batchId === c.plan.batchId && p.to.length === 1 && !p.cc && !p.bcc))
  assert([...c.rows.values()].every(r => r.motivo.startsWith('EXPO_SEGUIMIENTO_MES:')))
  const next = await c.run(); assert.equal(next.reused, 78); assert.equal(c.posts.length, 78)
})
test('seguimiento mensual:último destinatario suprimido o fuente cambiada impide todos losPOST', async t => {
  const c = await setup(t); c.suppressed.add(recipientKey(c.plan.items[77].correo, c.config.suppressionSecret))
  await assert.rejects(c.run(), /RECIPIENT_SUPPRESSED/); assert.equal(c.posts.length, 0)
  await assert.rejects(c.run({ revalidate: async () => { throw Error('SOURCE_CHANGED') } }), /SOURCE_CHANGED/); assert.equal(c.posts.length, 0)
})
test('seguimiento mensual:aceptación incierta bloquea reintento y no degrada el validador', async t => {
  const c = await setup(t); c.uncertain(); await assert.rejects(c.run()); assert.equal(c.posts.length, 1)
  await assert.rejects(c.run(), /ACCEPTANCE_UNCERTAIN/); assert.equal(c.posts.length, 1)
  const changed = structuredClone(c.plan); changed.items[0].evaluacionId = 'outside-cohort'; seal(changed)
  await assert.rejects(c.run({ plan: changed, approval: changed.hash, validate: () => {} }), /INVALID_ITEM/)
})

test('seguimiento mensual:14de diciembre queda fuera de ventana sin ningúnPOST', async t => {
  const c = await setup(t)
  await assert.rejects(c.run({ now: () => Date.parse('2026-12-14T20:00:00Z') }), /WINDOW/)
  assert.equal(c.posts.length, 0)
})
test('seguimiento mensual:subconjunto por nuevas exclusiones mantiene aprobación explícita', () => {
  const p = planFor(); p.items.pop(); p.approval.count = p.items.length
  validateFollowupBatch(seal(p)); assert.equal(p.items.length,77)
  p.approval.scope = 'SOLO_SEGUIMIENTO_SEMANA_EXPO_20261130'
  assert.throws(() => validateFollowupBatch(seal(p)), /SCOPED_APPROVAL/)
})
test('seguimiento mensual:conserva elDPOE corregido y no calcula índices del protocolo antiguo', () => {
  const row = structuredClone(fictitiousRow)
  row.indicadores = row.indicadores.filter(i => i.nombre !== 'DPOE'); row.indicadores.push({ nombre: 'DPOE', valor: '2,7 mm', clasificacion: 'Normal' })
  const corrected = followupBatchMessage(row)
  assert(corrected.text.includes('2,7 mm'))
  const legacy = { ...row, protocolo: 'casku-pdf-borrador-v1', indicadores: row.indicadores.filter(i=>['CI','CVA'].includes(i.nombre)) }
  const message = followupBatchMessage(legacy)
  assert(!message.text.includes('DPOE')); assert(!message.text.includes('CVAI'))
})
