import { createHash } from 'node:crypto'
import { contactSnapshotHash } from '../../src/lib/results/contact-policy.ts'
import { followupBatchMessage } from './followup-batch-plan.mjs'
import { LEVELS_TEXT_HASH } from './expo-followup-levels-preview.mjs'
export const MONTH_SCHEDULE = '2026-12-18T13:00:00.000Z'
export const MONTH_PREFIX = 'expo-followup-month-20261218-'
export const MONTH_TEMPLATE = 'expo-seguimiento-mes-20261218-v1'
export const MONTH_TEXT_INTRO = 'A un mes de la Expo Bebé-Niño Noviembre 2026, en Metropolitan Santiago, seguimos acompañando a tu familia.'
export const MONTH_HTML_INTRO = 'A un mes de la <strong>Expo Bebé-Niño Noviembre 2026</strong>, en Metropolitan Santiago, seguimos acompañando a tu familia.'
export const MONTH_TEXT_HASH = contactSnapshotHash({ levels: LEVELS_TEXT_HASH, textIntro: MONTH_TEXT_INTRO, htmlIntro: MONTH_HTML_INTRO })
const check = (v, c) => { if (!v) throw Error(c) }
export const monthKey = (id, revision) => MONTH_PREFIX + createHash('sha256').update(id).digest('hex') + '-r' + revision
export function monthMessage(row) {
  const base = followupBatchMessage(row)
  const textIntro = 'Hace unos días nos acompañaste en Expo Bebé-Niño Noviembre 2026, en Metropolitan Santiago.'
  const htmlIntro = 'Hace unos días nos acompañaste en <strong>Expo Bebé-Niño Noviembre 2026</strong>, en Metropolitan Santiago.'
  check(base.text.split(textIntro).length === 2 && base.html.split(htmlIntro).length === 2, 'ORIGINAL_INTRO_CHANGED')
  return { ...base, text: base.text.replace(textIntro, MONTH_TEXT_INTRO), html: base.html.replace(htmlIntro, MONTH_HTML_INTRO) }
}
export function validateMonthBatch(plan, approval = plan.hash) {
  const { hash, ...core } = plan
  check(/^[a-f0-9]{64}$/.test(hash) && hash === approval && contactSnapshotHash(core) === hash, 'MONTH_APPROVAL_MISMATCH')
  check(plan.version === 1 && plan.tipo === 'SEGUIMIENTO_MES_EXPO_APROBADO' && plan.scheduledAt === MONTH_SCHEDULE && plan.zona === 'America/Santiago', 'INVALID_MONTH_SCHEDULE')
  check(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(plan.batchId), 'INVALID_MONTH_BATCH')
  check(plan.sourceWeekHash === 'b904ebb6224f57b641b54cde5164e1126cbdb504f49a226aabed53f72dda66da' && Array.isArray(plan.sourceIds) && plan.sourceIds.length === 78 && new Set(plan.sourceIds).size === 78, 'MONTH_SOURCE_CHANGED')
  check(plan.template === MONTH_TEMPLATE && plan.textosHash === MONTH_TEXT_HASH, 'MONTH_TEXT_CHANGED')
  const a = plan.approval
  check(a?.confirmed === true && a.source === 'USUARIA_EN_CHAT' && a.scope === 'SOLO_SEGUIMIENTO_MES_EXPO_20261218' && a.individualConsentsModified === false && a.count === plan.items.length && typeof a.instruction === 'string' && a.instruction.length > 30 && /^[a-f0-9]{64}$/.test(a.confirmationHash), 'MONTH_SCOPED_APPROVAL_MISSING')
  check(plan.items.length > 0 && plan.items.length <= 78 && new Set(plan.items.map(i => i.evaluacionId)).size === plan.items.length && new Set(plan.items.map(i => i.key)).size === plan.items.length, 'MONTH_COHORT_CHANGED')
  for (const i of plan.items) {
    check(plan.sourceIds.includes(i.evaluacionId) && Number.isSafeInteger(i.revision) && i.revision > 0 && i.key === monthKey(i.evaluacionId, i.revision), 'MONTH_INVALID_ITEM')
    check(/^[a-f0-9]{64}$/.test(i.hashDatos) && /^[a-f0-9]{64}$/.test(i.contexto), 'MONTH_SOURCE_FINGERPRINT_MISSING')
    check(i.message.to === i.correo && i.datos.correo === i.correo && !Object.hasOwn(i.message, 'scheduledAt') && !Object.hasOwn(i.message, 'batchId') && !Object.hasOwn(i.message, 'cc') && !Object.hasOwn(i.message, 'bcc'), 'MONTH_RECIPIENT_CHANGED')
    check(contactSnapshotHash(i.message) === i.hashMensajeSinProgramacion && contactSnapshotHash(i.message) === contactSnapshotHash(monthMessage(i.datos)), 'MONTH_MESSAGE_CHANGED')
  }
  return plan
}
