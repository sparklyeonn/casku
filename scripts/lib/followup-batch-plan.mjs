import { createHash } from 'node:crypto'
import { contactSnapshotHash } from '../../src/lib/results/contact-policy.ts'
import { followupPreview } from './expo-followup-preview.mjs'
import { levelsOrientationBlock, LEVELS_PREVIEW_VERSION, LEVELS_TEXT_HASH } from './expo-followup-levels-preview.mjs'
export const FOLLOWUP_SCHEDULE = '2026-11-30T13:00:00.000Z'
export const FOLLOWUP_KEY_PREFIX = 'expo-followup-20261130-'
const check = (ok, code) => { if (!ok) throw Error(code) }
export const followupKey = (id, revision) => FOLLOWUP_KEY_PREFIX + createHash('sha256').update(id).digest('hex') + '-r' + revision
export function followupBatchMessage(row) {
  check(row.indicadores?.some(i => /^(?:(?:Braquicefalia|Dolicocefalia) )?(?:Leve|Moderada|Severa|Muy severa)$/i.test(i.clasificacion)), 'NORMAL_ONLY_OR_UNKNOWN_RESULT')
  check(row.indicadores.every(i => !/confirmar|pendiente/i.test(i.clasificacion)), 'UNCONFIRMED_INDICATOR')
  const base = followupPreview(row), block = levelsOrientationBlock()
  check(base.html.includes('<h2>Estamos para acompañarte</h2>') && base.text.includes('Si tienes dudas sobre el resultado o las indicaciones,'), 'TEMPLATE_CHANGED')
  return { to: row.correo, subject: base.subject,
    html: base.html.replace('<h2>Estamos para acompañarte</h2>', block.html + '<h2>Estamos para acompañarte</h2>'),
    text: base.text.replace('Si tienes dudas sobre el resultado o las indicaciones,', block.text + '\n\nSi tienes dudas sobre el resultado o las indicaciones,'),
  }
}
export function validateFollowupBatch(plan, approval = plan.hash) {
  const { hash, ...core } = plan
  check(/^[a-f0-9]{64}$/.test(hash) && approval === hash && contactSnapshotHash(core) === hash, 'APPROVAL_MISMATCH')
  check(plan.version === 1 && plan.tipo === 'SEGUIMIENTO_SEMANA_EXPO_APROBADO' && plan.scheduledAt === FOLLOWUP_SCHEDULE && plan.zona === 'America/Santiago', 'INVALID_FOLLOWUP_PLAN')
  check(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(plan.batchId), 'INVALID_BATCH_ID')
  check(plan.template === LEVELS_PREVIEW_VERSION && plan.textosHash === LEVELS_TEXT_HASH, 'APPROVED_TEXT_CHANGED')
  check(plan.approval?.confirmed === true && plan.approval.source === 'USUARIA_EN_CHAT' && plan.approval.count === 78 && plan.approval.scope === 'SOLO_SEGUIMIENTO_SEMANA_EXPO_20261130' && plan.approval.declarationType === 'CONFIRMACION_INSTITUCIONAL_COMUNICADA_POR_USUARIA' && plan.approval.individualConsentsModified === false && typeof plan.approval.instruction === 'string' && plan.approval.instruction.length > 30 && /^[a-f0-9]{64}$/.test(plan.approval.confirmationHash), 'MISSING_SCOPED_APPROVAL')
  check(plan.items.length === 78 && new Set(plan.items.map(i => i.evaluacionId)).size === 78 && new Set(plan.items.map(i => i.key)).size === 78 && new Set(plan.items.map(i => i.correo)).size === 77, 'COHORT_CHANGED')
  for (const item of plan.items) {
    check(Number.isSafeInteger(item.revision) && item.revision > 0 && item.key === followupKey(item.evaluacionId, item.revision), 'INVALID_FOLLOWUP_KEY')
    check(/^[a-f0-9]{64}$/.test(item.hashDatos) && /^[a-f0-9]{64}$/.test(item.contexto), 'INVALID_SOURCE_FINGERPRINT')
    check(item.correo === item.message.to && !Object.hasOwn(item.message, 'scheduledAt') && !Object.hasOwn(item.message, 'batchId') && !Object.hasOwn(item.message, 'cc') && !Object.hasOwn(item.message, 'bcc'), 'RECIPIENT_OR_SCHEDULE_CHANGED')
    check(contactSnapshotHash(item.message) === item.hashMensajeSinProgramacion && contactSnapshotHash(item.message) === contactSnapshotHash(followupBatchMessage(item.datos)), 'SOURCE_OR_TEMPLATE_CHANGED')
    check(item.datos.correo === item.correo, 'RECIPIENT_CHANGED')
    if (item.datos.protocolo === 'casku-pdf-borrador-v1') check(item.datos.indicadores.every(i => ['CI', 'CVA'].includes(i.nombre)), 'UNAPPROVED_HISTORICAL_INDICATOR')
  }
  return plan
}
