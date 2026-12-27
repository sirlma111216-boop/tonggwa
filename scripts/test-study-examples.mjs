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
        assert.doesNotMatch(text,/undefined|NaN|\\n|\[object Object\]|�/)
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
    for(const e of u.examples.filter(e=>!e.questionIds.length && !e.focusExams)){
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

const index=read('content/bridges/foundation-index')
const home=new Map(Object.entries(index).flatMap(([id,refs])=>refs.map(ref=>[ref,id])))
const reviewFor=ref=>{
  assert(papers.has(ref),ref)
  const id=home.get(ref) ?? papers.get(ref)[4]
  assert(units.has(id),id+' '+ref)
  const {examples,examExtras=[]}=units.get(id)
  return [...examples,...examExtras].filter(e=>e.focusExams?.includes(ref))
}

test('중학·확장 복습을 단원 학습에서 한 번씩 읽을 수 있고 같은 기출로 돌아간다',()=>{
  const linked=new Set()
  for(const [id,u] of units) for(const {title,text,refs} of u.foundations??[]){
    assert(title && refs.length,id)
    for(const ref of refs){
      const [code,n]=ref.split('/')
      assert(!linked.has(ref),ref)
      linked.add(ref)
      assert.equal(home.get(ref),id,ref)
      assert.equal(read('public/content/foundations/'+code)[n],text,ref)
    }
  }
  assert.deepEqual(linked,new Set([...papers].filter(([,q])=>!units.has(q[4])).map(([ref])=>ref)))
})

test('문항별 힌트는 다른 단원에 실린 예제도 원래 그림과 풀이로 연결한다',()=>{
  for(const u of units.values()) for(const e of u.examples){
    for(const ref of e.focusExams??[]){
      const copy=reviewFor(ref).find(x=>x.title===e.title)
      assert(copy,ref+' '+e.title)
      assert.equal(copy.solution,e.solution)
      assert.deepEqual(copy.image,e.image)
    }
  }
  assert(reviewFor('202610/18').length>=2)
})

test('첫 풀이에서 다시 살펴본 27문항에 해당 문항용 예제가 있다',()=>{
  const missed=[
    '201806/13','201906/14','201906/18','201909/7','202011/8','202103/18','202106/18',
    '202109/18','202111/15','202111/16','202306/6','202306/14','202403/8','202406/11',
    '202406/19','202409/20','202410/5','202410/16','202503/19','202506/15','202506/23',
    '202603/14','202606/13','202606/23','202606/24','202610/6','202610/23',
  ]
  for(const ref of missed) assert(reviewFor(ref).length,ref)
})

test('독립 풀이에서 보완한 기출은 그림으로 복습하고 오답은 직접 보기 조합을 연습한다',()=>{
  const missed='201903/20 201909/17 201911/19 202006/17 202011/8 202103/18 202203/20 202206/9 202303/9 202306/14 202406/15 202409/20 202503/2 202509/9 202603/22 202606/12 202606/13 202606/24 202610/18'.split(' ')
  const gaps='201803/19 201809/2 201809/4 201903/11 201906/11 201906/15 201909/15 201911/4 202006/12 202011/1 202011/9 202106/1 202106/19 202111/7 202203/11 202209/10 202209/2 202403/16 202406/1 202409/11 202506/19 202506/21 202509/15 202509/5 202510/4 202603/16 202603/6'.split(' ')
  for(const ref of [...missed,...gaps]){
    const cards=reviewFor(ref).filter(e=>e.image && e.check && e.solution)
    assert(cards.length,ref)
    if(missed.includes(ref)) assert(cards.some(e=>e.choicePractice),ref)
  }
  for(const u of units.values()) for(const e of u.examples){
    if(!e.choicePractice) continue
    const {statements,options}=e.choicePractice
    assert.equal(new Set(statements).size,3,e.title)
    assert.equal(new Set(options).size,5,e.title)
    const labels=['ㄱ','ㄴ','ㄷ']
    const valid=labels.filter(l=>e.solution.includes(l+' ○'))
    assert(valid.length && labels.every(l=>valid.includes(l)!==e.solution.includes(l+' ×')),e.title)
    const index=options.indexOf(valid.join(''))
    assert(index>=0 && e.solution.includes('이 예제에서는 **'+'①②③④⑤'[index]+'**'),e.title)
  }
})
