// 혼자 학습하는 학생에게 ‘지금 할 일’을 하나만 정해 준다.
// 마지막으로 보던 단원이 아직 끝나지 않았으면 그 단원, 아니면 교재 순서에서 처음 만나는 미완료 단원.
import { orderedUnits } from '../../content/loader';
import type { Manifest, StageKey } from '../../content/types';
import { unitStageStatus, unitSummary } from '../../services/progress/store';
import type { ProgressState, StageStatus } from '../../services/progress/types';

export interface GuideTarget {
  unitId: string;
  unitTitle: string;
  chapterTitle: string;
  /** 교재 순서에서 몇 번째 단원인지 (1부터) */
  unitNo: number;
  unitTotal: number;
  unitsDone: number;
  stageKey: StageKey;
  stageLabel: string;
  /** 단원 안에서 몇 번째 단계인지 (1부터) */
  stageNo: number;
  stages: { key: StageKey; label: string; status: StageStatus }[];
  /** 아무 기록도 없는 첫 방문 */
  fresh: boolean;
}

export function nextTarget(manifest: Manifest, state: ProgressState | null): GuideTarget | null {
  const units = orderedUnits(manifest);
  const stageKeys = manifest.stageOrder.map((s) => s.key);
  const isDone = (id: string) => unitSummary(state?.units[id], stageKeys).status === 'done';
  const unitsDone = units.filter((u) => isDone(u.id)).length;
  const last = state?.lastPosition;
  const target = (last && !isDone(last.unitId) && units.find((u) => u.id === last.unitId)) || units.find((u) => !isDone(u.id));
  if (!target) return null;
  const up = state?.units[target.id];
  const stages = manifest.stageOrder.map((s) => ({ key: s.key, label: s.label, status: unitStageStatus(up, s.key) }));
  const open = stages.find((s) => s.status !== 'done') ?? stages[0];
  return {
    unitId: target.id,
    unitTitle: target.title,
    chapterTitle: target.chapterTitle,
    unitNo: units.findIndex((u) => u.id === target.id) + 1,
    unitTotal: units.length,
    unitsDone,
    stageKey: open.key,
    stageLabel: open.label,
    stageNo: stages.indexOf(open) + 1,
    stages,
    fresh: !state || Object.keys(state.units).length === 0,
  };
}
