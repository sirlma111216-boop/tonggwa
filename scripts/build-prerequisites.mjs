import first from '../content/bridges/basics-first.mjs'
import systems from '../content/bridges/basics-systems.mjs'
import applied from '../content/bridges/basics-applied.mjs'

const readings = {...first,...systems,...applied}

// Keep concept illustrations from the original reading, never question or answer media.
// Assign them to their matching topic, independently of their order in the old worksheet.
const secondPage = new Set([
  'FIG-0-2-01','FIG-0-2-02','FIG-3-1-03','FIG-3-4-08','FIG-1-2-08','FIG-1-3-02','FIG-2-4-05',
  'FIG-4-1-04','FIG-4-3-04','FIG-4-3-05','FIG-4-5-01','FIG-5-1-02','FIG-5-2-01','FIG-5-3-02',
])

// Use an introductory illustration also in units where the source offered only questions.
const introductions = {
  '0-1':[1,'FIG-0-1-01'], '0-4':[1,'FIG-0-4-01'], '1-1':[0,'FIG-1-1-01'],
  '1-4':[1,'FIG-1-4-05'], '2-1':[0,'FIG-2-1-02'], '3-2':[0,'FIG-3-2-06'],
  '2-6':[1,'FIG-2-6-03'], '4-2':[0,'FIG-4-2-01'], '4-6':[1,'FIG-4-6-01'], '5-4':[1,'FIG-5-4-03'],
}

export function preparePrerequisite(unit, figures) {
  const stage=unit.stages.find(s=>s.key==='prerequisite')
  const content=readings[unit.id.slice(5)]
  if(!content || content.length!==4 || content.some(s=>!s.trim())) throw Error(unit.id+' 선개념 본문 누락')
  const pictures=stage.steps.flatMap(s=>s.md?.match(/!\[[^\]]*\]\([^)]+\)/g)??[])
  const extra=introductions[unit.id.slice(5)]
  const retired=stage.questionIds
  for(const id of retired) {
    if(!/-P\d+$/.test(id)) throw Error('선개념 문항 ID 확인 '+id)
    delete unit.questions[id]
    delete unit._answers[id]
  }
  stage.questionIds=[]
  stage.steps=[0,1].map(i=>{
    const images=pictures.filter(img=>Number(secondPage.has(img.match(/(FIG-[\d-]+)\./)?.[1]))===i)
    if(extra?.[0]===i) {
      const fig=figures.list.find(f=>f.id===extra[1])
      if(!fig) throw Error('선개념 그림 누락 '+extra[1])
      images.push('!['+fig.caption+']('+fig.src+')')
    }
    return {type:'concept',title:content[2*i],md:[content[2*i+1],...images].join('\n\n')}
  })
  return retired
}
