import { scheduleApprovedBatch } from './result-batch-scheduler.mjs'
import { validateMonthBatch } from './month-followup-plan.mjs'
export function scheduleMonthBatch(options) {
  return scheduleApprovedBatch({ ...options, validate: validateMonthBatch, reasonPrefix: 'EXPO_SEGUIMIENTO_MES' })
}
