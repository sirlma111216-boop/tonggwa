export { table, svg, graph } from '../renew/kit.mjs'

// Targets are the question slots, not their answers. A solution here is for a separate worked example.
export function lesson(slots, title, concept, problem, solution, check, figure) {
  const targets = slots.trim().split(/\s+/)
  if (!targets.every(slot => /^[CAS]\d+$/.test(slot)) || new Set(targets).size !== targets.length)
    throw Error('잘못된 연결 문항 ' + slots)
  const fields = [title, concept, problem, solution, check]
  if (fields.some(v => !v?.trim() || /undefined|NaN/.test(v)) || (figure && !figure.body?.startsWith('<svg')))
    throw Error('예제 내용 확인 ' + title)
  return { targets, title, concept, problem, solution, check, figure }
}
