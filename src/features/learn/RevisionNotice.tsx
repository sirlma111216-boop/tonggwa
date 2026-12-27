import { Link } from 'react-router-dom'
import type { Manifest } from '../../content/types'
import { findUnitInManifest } from '../../content/loader'
import { useProgress } from '../../services/progress/store'
import { pendingRevisions } from '../../services/progress/revisions'

export function RevisionNotice({manifest,unitId}:{manifest:Manifest;unitId?:string}) {
  const pending = pendingRevisions(useProgress(),manifest,unitId)
  if (!pending.length) return null
  const first = pending[0]
  const title = findUnitInManifest(manifest,first.unitId)?.unit.title
  return <aside className="notice notice-info">
    <strong>전에 풀었던 평가문제 중 {pending.length}문항이 바뀌었어요.</strong>
    <p>이전 답안과 필기를 보관했어요. 새 조건을 읽고 다시 풀어 보세요.</p>
    <div className="row">{title}
      <Link className="btn btn-primary" to={`/learn/${first.unitId}/${first.stage}?s=${first.step}`}>바뀐 문제 풀기 →</Link>
    </div>
  </aside>
}
