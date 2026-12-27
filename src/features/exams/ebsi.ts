import source from '../../../content/ebsi/rounds.json'

import groups from '../../../content/bridges/foundation-index.json'
const home = new Map(Object.entries(groups).flatMap(([id,refs])=>refs.map(ref=>[ref,id] as const)))

export const rounds = source.map(({questions, ...round}) => ({
  ...round,
  label: round.code.slice(0, 4) + '년 ' + Number(round.code.slice(-2)) + '월',
  questions: questions.map((row, i) => {
    const [page, left, top, end, unit, title] = row as [number, number, number, number, string, string]
    return {
      id: 'ebsi-' + round.code + '-' + (i + 1),
      code: round.code, number: i + 1, title, unit, page,
      studyUnit:home.get(round.code+'/'+(i+1)) ?? unit,
      box: [left, top, end] as const,
    }
  }),
}))

export type Round = typeof rounds[number]
export type OfficialQuestion = Round['questions'][number]
export const questions = rounds.flatMap(r => r.questions)
export const indexPath = '/exams/ebsi'
export const questionPath = (q: OfficialQuestion) => indexPath + '/' + q.code + '/' + q.number
export const lookupQuestion = (code: string, no: number) => rounds.find(r => r.code === code)?.questions[no - 1]
export const ebsiSource = 'https://www.ebsi.co.kr/ebs/xip/xipc/previousPaperList.ebs?targetCd=D100'
