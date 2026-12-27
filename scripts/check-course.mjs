import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {sets} from '../src/features/exams/practiceBank.ts'
const read=name=>JSON.parse(readFileSync('public/content/'+name+'.json','utf8'))
const manifest=read('manifest')
const units=manifest.semesters.flatMap(s=>s.chapters.flatMap(c=>c.units))
const ids=new Set()
const cases=readFileSync('src/features/learn/ExamExample.tsx','utf8')
const figures=readFileSync('src/features/exams/PracticeDiagram.tsx','utf8')
const check=(q,key,why)=>{
  assert(!ids.has(q.id),q.id)
  ids.add(q.id)
  assert(q.prompt.trim()&&why?.trim(),q.id)
  assert.equal(new Set(q.choices.map(s=>s.trim())).size,5,q.id)
  assert(q.choices.length===5&&Number.isInteger(key)&&q.choices[key],q.id)
  for(const m of q.media??[])assert(existsSync('public'+m.src),m.src)
}
for(const {id} of units){
  const u=read('units/'+id)
  const answers=read('answers/'+id)
  assert.deepEqual(u.stages.map(s=>s.key),manifest.stageOrder.map(s=>s.key))
  assert(cases.includes("'"+id.slice(5)+"':["),id)
  const refs=new Set()
  for(const s of u.stages){
    assert(s.steps.length,id)
    if(s.kind==='check')assert(s.questionIds.length,id)
    for(const step of s.steps){
      if(step.type==='question'){
        const q=u.questions[step.id]
        const a=answers[step.id]
        check(q,a.choiceIndex,a.explanation)
        refs.add(step.id)
      }else assert(step.md.trim()||step.activities?.length,id)
    }
  }
  assert.equal(refs.size,Object.keys(u.questions).length)
}
assert.equal(ids.size,manifest.stats.questions)
console.log(units.length,'units',ids.size,'course questions')
for(const s of sets){
  assert(units.some(u=>u.id===s.unit))
  assert(figures.includes('\n'+s.id+':[') || (s.id==='lines' && figures.includes('lines:spectra()')),s.id)
  for(const q of s.items)check(q,q.answer,q.why)
}
const catalog=JSON.parse(readFileSync('content/variants/catalog.json'))
for(const slug of Object.keys(catalog)){
  const answers=read('variants/'+slug+'-answers')
  for(const q of read('variants/'+slug)){
    check(q,answers[q.id].answer,answers[q.id].why)
    if(q.image)assert(existsSync('public'+q.image.src),q.id)
  }
}
console.log(sets.length+Object.keys(catalog).length,'practice sets',ids.size-manifest.stats.questions,'practice questions')
