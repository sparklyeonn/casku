import { scheduleApprovedBatch } from './result-batch-scheduler.mjs'
import { validateFollowupBatch } from './followup-batch-plan.mjs'
export function scheduleFollowupBatch(options) {
  return scheduleApprovedBatch({ ...options, validate: validateFollowupBatch, reasonPrefix: 'EXPO_SEGUIMIENTO_SEMANA' })
}
