import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const read = path=>JSON.parse(readFileSync(new URL('../'+path+'.json',import.meta.url)))
const unitIds = Object.keys(read('public/content/manifest').revisions)
const units = new Map(unitIds.map(id=>[id.slice(5),read('public/content/units/'+id)]))
const rounds = read('content/ebsi/rounds')
const papers = new Map(rounds.flatMap(r=>r.questions.map((q,i)=>[r.code+'/'+(i+1),q])))

test('모든 단원의 개념·심화 학습과 평가 문항에 예제를 연결한다',()=>{
  assert.equal(units.size,32)
  const seen = new Set()
  const totals = {concept_check:0,advanced_check:0,exam_check:0}
  for(const unit of units.values()){
    const examples = unit.examples
    for(const ex of examples){
      assert(!seen.has(ex.title),ex.title)
      seen.add(ex.title)
      assert(ex.questionIds.length || ex.relatedExam)
      if(ex.relatedExam) assert(papers.has(ex.relatedExam),ex.relatedExam)
      assert(unit.stages.find(s=>s.key===ex.stage)?.steps.length>0,ex.title)
      for(const qid of ex.questionIds) assert(unit.questions[qid],qid)
      for(const text of [ex.concept,ex.problem,ex.solution,ex.check]){
        assert(text.trim().length>10,ex.title)
        assert.doesNotMatch(text,/undefined|NaN|\[object Object\]|�/)
      }
      assert.notEqual(ex.solution,ex.problem)
      if(ex.image){
        assert(ex.image.caption.trim())
        const svg = readFileSync(new URL('../public'+ex.image.src,import.meta.url),'utf8')
        assert.match(svg,/^<svg .*viewBox="0 0 600 \d+(\.\d+)?"/)
        assert.doesNotMatch(svg,/NaN|undefined|<script|foreignObject/i)
      }
    }
    for(const s of unit.stages.filter(s=>Object.hasOwn(totals,s.key))){
      totals[s.key]+=s.questionIds.length
      for(const id of s.questionIds){
        const matches=examples.filter(e=>e.questionIds.includes(id))
        assert(matches.length && matches.every(e=>e.stage===(s.key==='concept_check'?'concept':'advanced')),id)
      }
    }
  }
  assert.deepEqual(totals,{concept_check:97,advanced_check:65,exam_check:64})
})

test('학력평가 문항별로 단원 예제 또는 선개념 복습을 제공한다',()=>{
  const counts = {middle:0,extra:0,unit:0}
  for(const [key,q] of papers){
    const [round,number]=key.split('/')
    if(units.has(q[4])){
      assert(units.get(q[4]).examples.some(e=>e.examTopics?.includes(q[5])),key+' '+q[5])
      counts.unit++
    }else{
      assert(['middle','extra'].includes(q[4]),key)
      const notes=read('public/content/foundations/'+round)
      assert(notes[number].trim().length>30,key)
      counts[q[4]]++
    }
  }
  for(const [id,u] of units){
    for(const e of u.examples.filter(e=>!e.questionIds.length)){
      const q=papers.get(e.relatedExam)
      assert.equal(q[4],id,e.title)
      assert(e.examTopics.includes(q[5]),e.title)
    }
  }
  assert.deepEqual(counts,{unit:548,middle:185,extra:22})
})

test('학습 자료용 도표가 평가용 그림과 분리되어 있다',()=>{
  for(const id of ['0-3','1-6','2-3']){
    const u=units.get(id)
    const path='/images/figures/CHART-'+id+'-09.svg'
    assert(u.stages.flatMap(s=>s.steps).some(t=>t.md?.includes(path)),path)
    assert(!JSON.stringify(u.questions).includes(path))
    assert.match(readFileSync(new URL('../public'+path,import.meta.url),'utf8'),/<svg/)
  }
})
