import type { Manifest } from '../../content/types'
import type { ProgressState } from './types'

// A question can keep its textbook slot while its conditions and choices change.
// Archive the prior attempt locally. Only the affected check stage needs another attempt.
export function reopenRevised(state: ProgressState, manifest: Manifest) {
  let changed = false
  for (const [unitId, revisions] of Object.entries(manifest.revisions ?? {})) {
    const unit = state.units[unitId]
    if (!unit) continue
    for (const {id, revision, stage, step} of revisions) {
      const old = unit.answers[id]
      if (!old || old.revision === revision) continue
      unit.previousAnswers ??= {}
      const history = unit.previousAnswers[id] ??= []
      history.push(old)
      delete unit.answers[id]
      const saved = unit.stages[stage]
      if (saved) {
        saved.step = Math.min(step, saved.status === 'done' ? step : saved.step ?? step)
        saved.status = 'in_progress'
      }
      delete unit.completedAt
      changed = true
    }
  }
  return changed
}

export function pendingRevisions(state: ProgressState | null, manifest: Manifest, only?: string) {
  return Object.entries(manifest.revisions ?? {}).flatMap(([unitId, items])=>{
    const unit = state?.units[unitId]
    if (!unit || (only && only !== unitId)) return []
    return items.filter(({id}) => unit.previousAnswers?.[id]?.length && !unit.answers[id])
      .map(item => ({...item, unitId}))
  })
}
