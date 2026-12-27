import {mkdirSync, writeFileSync, readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import path from 'node:path'
import first from '../content/bridges/first.mjs'
import systems from '../content/bridges/systems.mjs'
import change from '../content/bridges/change.mjs'
import applied from '../content/bridges/applied.mjs'

import soloMiddle from '../content/bridges/solo-middle.mjs'
import soloFirst from '../content/bridges/solo-first.mjs'
import soloSystems from '../content/bridges/solo-systems.mjs'
import soloChange from '../content/bridges/solo-change.mjs'
import soloApplied from '../content/bridges/solo-applied.mjs'
import space from '../content/bridges/topic-space.mjs'
import carbon from '../content/bridges/topic-carbon.mjs'
import earth from '../content/bridges/topic-earth.mjs'
import physics from '../content/bridges/topic-physics.mjs'
import reading from '../content/bridges/practice-reading.mjs'
import life from '../content/bridges/practice-life.mjs'
import matter from '../content/bridges/practice-matter.mjs'
import sky from '../content/bridges/practice-sky.mjs'
import reviewMatter from '../content/bridges/revisit-matter.mjs'
import reviewSpace from '../content/bridges/revisit-space.mjs'
import reviewMotion from '../content/bridges/revisit-motion.mjs'
import reviewLight from '../content/bridges/revisit-light.mjs'
import reviewClimate from '../content/bridges/revisit-climate.mjs'
import reviewEarth from '../content/bridges/revisit-earth.mjs'
import reviewLife from '../content/bridges/revisit-life.mjs'
import reviewExam from '../content/bridges/revisit-exam.mjs'

const rounds = JSON.parse(readFileSync(new URL('../content/ebsi/rounds.json',import.meta.url)))
const papers = rounds.flatMap(r=>r.questions.map((q,i)=>({key:r.code+'/'+(i+1), unit:q[4], title:q[5]})))
// One new example for each reviewed set. The catalog resolves its original
// exam as well as the unit where the learner can find it in the notebook.
const catalog = JSON.parse(readFileSync(new URL('../content/variants/catalog.json',import.meta.url)))
const foundations = JSON.parse(readFileSync(new URL('../content/bridges/foundation-index.json',import.meta.url)))
const practice = {}
const seenTopics = new Set()
for(const bank of [reading,life,matter,sky]) {
  for(const [topic,card] of Object.entries(bank)) {
    const ref = catalog[topic]
    const unit = Object.keys(foundations).find(id=>foundations[id].includes(ref)) ?? papers.find(p=>p.key===ref)?.unit
    if (!unit || seenTopics.has(topic) || !card.figure) throw Error('변형 예제 확인 '+topic)
    seenTopics.add(topic)
    practice[unit] ??= []
    practice[unit].push({...card,practiceTopic:topic,papers:[ref]})
  }
}

const supplements = {...space, ...carbon, ...earth, ...physics}

// Extra ways the same concept is named across different years of the exam.
const topicsByPaper = {
  '202506/3': /길이의 측정/,
  '202610/5': /기본량|기본 단위/,
  '202506/1': /어림/,
  '202610/7': /정보 변환|정보의 변환|정보와 신호|발생하는 신호/,
  '202606/12': /별의 진화|별의 탄생|별의 내부|질량과 내부|원소의 기원|생명체의 기원|지구의 구성 물질/,
  '202606/8': /원소의 주기성|같은 족|원소의 성질|전자 배치와|반응과 이용|물리적 성질|규칙성과 이용/,
  '202609/8': /주기율표/,
  '202606/15': /공유 결합|공유 전자쌍|결합 모형|이온 결합의|화학 결합|비금속|물질의 결합/,
  '202606/24': /물질 분류|종류 구분|결합의 종류/,
  '202610/16': /생명체.*물질|핵산/,
  '202610/4': /물질 분류|소재의 전기적|소재의 활용|반도체와 규산염/,
  '202610/12': /탄소 순환|물질 순환|기권과 수권의 상호작용|권역.*작용/,
  '202610/15': /경계|지진과 판/,
  '202609/16': /판의 이동|판 구조론|판의 운동|지권 변화의 영향/,
  '202609/18': /중력과 물체|중력을 받는|작용하는 중력|중력에 의한|진공|물체의 운동 비교/,
  '202406/20': /자유 낙하|낙하 시간|낙하.*비교/,
  '202609/19': /관성|안전|충격|운동량|받은 힘/,
  '202610/11': /세포막/,
  '202609/21': /유전 정보|유전자와 단백질|DNA와 RNA/,
  '202610/22': /화석|지질 시대별|기온 변화|초기 생명/,
  '202610/14': /집단의 진화|생물의 진화|자연선택 탐구/,
  '202311/10': /산화와 환원|산화 환원 반응/,
  '202311/16': /산과 염기의 혼합|산과 염기의 성질/,
  '202610/23': /중화 반응의 자료|중화 반응과 용액/,
  '202410/20': /힘.*시간|충돌 그래프|힘의 변화/,
  '202606/10': /농도|밀도/,
  '202610/1': /시간 측정/,
  '202606/7': /스펙트럼|별빛/,
  '202610/6': /초기|헬륨|우주.*생성|우주.*순서|우주.*진화|우주.*원소/,
  '202509/7': /이온의 전자/,
  '202609/10': /전도성|물질 실험|결합 물질 탐구|결합.*성질/,
  '202510/18': /규산염/,
  '202609/12': /DNA|염기/,
  '202606/20': /단백질/,
  '202609/14': /물의 순환|물 순환/,
  '202606/21': /화산/,
  '202509/18': /수평/,
  '202610/25': /두 물체/,
  '202609/20': /효소|감자즙|과산화 수소/,
  '202610/21': /염기서열/,
  '202609/24': /대멸종/,
  '202211/13': /전자 이동/,
  '202011/18': /이온 수|중화 반응과 이온/,
  '202211/19': /엘니뇨/,
  '202311/5': /열효율|열기관/,
  '202106/20': /벽과 충돌/,
}

// An assessment can combine two topics. The worked example may focus on just one of them.
const examplePapers = {
  '0-1': {C1:'202609/1', C2:'202606/2'},
  '1-2': {A1:'202606/13', S1:'202106/17'},
  '1-5': {C1:'202610/16', S2:'202609/12'},
  '2-1': {A1:'202609/14', A2:'202606/17'},
  '3-2': {A1:'202509/24', A2:'202609/25'},
}

const examples = {...first, ...systems, ...change, ...applied}
const extensions = [soloFirst,soloSystems,soloChange,soloApplied,soloMiddle,practice,
  reviewMatter,reviewSpace,reviewMotion,reviewLight,reviewClimate,reviewEarth,reviewLife,reviewExam]
const phase = {concept_check: 'concept', advanced_check: 'advanced', exam_check: 'advanced'}

// Keep the original reading indices (and their saved activities) stable.
// A student can also open these examples independently from their notes.
export function attachExamples(unit, out) {
  const code = unit.id.slice(5)
  const lessons = examples[code]
  if (!lessons?.length) throw Error('보충 예제 누락 ' + unit.id)
  const bySlot = new Map()
  for (const stage of unit.stages) if (phase[stage.key]) {
    for (const id of stage.questionIds) {
      bySlot.set(id.split('-').at(-1), {id, phase:phase[stage.key]})
    }
  }
  const linked = new Set()
  const titles = new Set()
  const refs = new Set()
  const topics = supplements[code] ?? []
  const additions = extensions.flatMap(group=>group[code] ?? [])
  // If a paper needs two units, show both explanations in its review panel.
  // The cross-unit copy is never appended to the student's reading sequence.
  const refsHere = new Set(papers.filter(p=>p.unit===code).map(p=>p.key))
  for(const card of unit.foundations ?? []) for(const ref of card.refs) refsHere.add(ref)
  const related = extensions.flatMap(group=>Object.entries(group).flatMap(([id,items])=>
    id===code ? [] : items.filter(e=>e.papers?.some(key=>refsHere.has(key))).map(e=>({...e,owner:id}))))
  const compile = ({targets, figure, exam, pattern, papers:focusExams, owner, ...example}) => {
    for(const ref of focusExams ?? []) if(!papers.some(p=>p.key===ref)) throw Error('예제 출처 확인 '+ref)
    if (titles.has(example.title)) throw Error('예제 중복 ' + example.title)
    titles.add(example.title)
    const stage = targets[0].startsWith('C') ? 'concept' : 'advanced'
    // Paper-only supplements use C1/A1 to place the card in a reading stage.
    // Only explicitly targeted advanced assessment slots get extra feedback.
    const paperOnly = focusExams?.length && !targets.some(slot=>slot.startsWith('S'))
    const questionIds = owner || exam || paperOnly ? [] : targets.map(slot => {
      const target = bySlot.get(slot)
      if (!target || stage !== target.phase) throw Error([unit.id,stage,slot,'평가 연결 오류'].join(' '))
      linked.add(target.id)
      return target.id
    })
    const candidates = [...targets.map(slot=>examplePapers[code]?.[slot]), ...questionIds.map(id => unit.questions[id].relatedExam)]
    const relatedExam = focusExams?.[0] ?? exam ?? candidates.find(ref => ref && !refs.has(ref))
    const source = papers.find(p=>p.key===relatedExam)
    const focus = pattern ?? topicsByPaper[relatedExam]
    const examTopics = focusExams?.length ? [] : [...new Set(papers.filter(p=>p.unit===code && (p.title===source?.title || focus?.test(p.title))).map(p=>p.title))]
    if (relatedExam) {
      if (!source || (!focusExams && refs.has(relatedExam))) throw Error('기출 연결 오류 '+relatedExam)
      refs.add(relatedExam)
    }
    if (exam && !examTopics?.length) throw Error('기출 주제 누락 '+exam)
    let image
    if (figure) {
      const slug = createHash('sha256').update(figure.body).digest('hex').slice(0,12)
      const name = 'unit-'+(owner??code)+'-'+slug+'.svg'
      mkdirSync(path.join(out,'examples'), {recursive:true})
      writeFileSync(path.join(out,'examples',name),figure.body)
      image = {src:'/content/examples/'+name, caption:figure.caption}
    }
    return {...example, focusExams, stage, questionIds, image, relatedExam, examTopics: examTopics.length ? examTopics : undefined}
  }
  unit.examples = [...lessons, ...topics, ...additions].map(compile)
  if (related.length) unit.examExtras = related.map(compile)
  for (const {id} of bySlot.values()) if (!linked.has(id)) throw Error('풀이 예제 연결 누락 ' + id)
}
