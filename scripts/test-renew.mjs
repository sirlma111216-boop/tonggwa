import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'

const read = p => readFileSync(new URL('../'+p, import.meta.url),'utf8')
const content = p => JSON.parse(read('public/content/'+p+'.json'))
const manifest = content('manifest')
const units = manifest.semesters.flatMap(s=>s.chapters.flatMap(c=>c.units.map(u=>u.id)))
const catalog = JSON.parse(read('content/ebsi/rounds.json'))
const checks = ['concept_check','advanced_check','exam_check']

test('모든 단원의 세 평가에 중복 없는 5지선다, 단일 정답, 해설과 읽을 수 있는 자료가 있다',()=>{
  const totals = [0,0,0]
  const seen = new Set()
  for (const id of units) {
    const unit = content('units/'+id)
    const answers = content('answers/'+id)
    const revised = manifest.revisions[id]
    assert.ok(revised.length>0,id)
    const revisionMap = new Map(revised.map(r=>[r.id,r]))
    assert.equal(revisionMap.size,revised.length)
    for (const [i,key] of checks.entries()) {
      const stage=unit.stages.find(s=>s.key===key)
      assert.ok(stage.questionIds.length>=2,id+' '+key)
      totals[i]+=stage.questionIds.length
      for (const qid of stage.questionIds) {
        const q=unit.questions[qid], a=answers[qid]
        assert.equal(q.kind,'choice',qid)
        assert.equal(q.choices.length,5,qid)
        assert.ok(q.choices.every(c=>c.trim().length),qid)
        assert.equal(new Set(q.choices.map(c=>c.trim())).size,5,qid)
        assert.ok(Number.isInteger(a.choiceIndex)&&a.choiceIndex>=0&&a.choiceIndex<5,qid)
        assert.equal(a.key,'①②③④⑤'[a.choiceIndex],qid)
        assert.ok(a.explanation.trim().length>10,qid)
        assert.ok(!seen.has(q.prompt),qid)
        seen.add(q.prompt)
        assert.ok(!q.explanation&&!q.key&&q.choiceIndex===undefined,qid)
        for(const figure of q.media??[]) {
          assert.ok(figure.alt&&figure.caption,qid)
          if(figure.src.startsWith('/content/assessments/')){
            assert.equal(figure.src,'/content/assessments/'+qid+'-'+q.revision+'.svg')
            const svg=read('public'+figure.src)
            assert.match(svg,/^<svg .*viewBox="0 0 600 /,qid)
            assert.doesNotMatch(svg,/undefined|NaN|<script|<foreignObject/i,qid)
          }
        }
        if(q.relatedExam){
          const [code,no]=q.relatedExam.split('/')
          const ref=catalog.find(r=>r.code===code)?.questions[Number(no)-1]
          assert.ok(ref,qid+' '+q.relatedExam)
        }
        assert.equal(revisionMap.has(qid),!!q.revision,qid)
        if(!q.revision) continue
        assert.ok(q.prompt.endsWith('?'),qid)
        const r=revisionMap.get(qid)
        assert.equal(r.revision,q.revision)
        assert.equal(r.stage,key)
        assert.equal(stage.steps[r.step].id,qid)
        revisionMap.delete(qid)
      }
    }
    assert.equal(revisionMap.size,0,id)
  }
  assert.ok(units.length>=32&&totals.every((n,i)=>n>=[97,65,64][i]))
})

test('이미 완료한 학생에게 개정된 문항만 한 번 열고 기존 답안·필기는 보관한다',async()=>{
  const src=stripTypeScriptTypes(read('src/services/progress/revisions.ts'))
  const {reopenRevised,pendingRevisions}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))
  const state={units:{}}
  let revised=0
  for(const id of units){
    const u=content('units/'+id)
    const answers=Object.fromEntries(Object.keys(u.questions).map(k=>[k,{correct:true,value:0}]))
    const stages=Object.fromEntries(u.stages.map(s=>[s.key,{status:'done',step:s.steps.length}]))
    state.units[id]={answers,stages,completedAt:'old',note:'내 노트'}
    revised+=manifest.revisions[id].length
  }
  assert.equal(reopenRevised(state,manifest),true)
  assert.equal(reopenRevised(state,manifest),false)
  assert.equal(pendingRevisions(state,manifest).length,revised)
  for(const id of units){
    const unit=state.units[id]
    assert.equal(unit.note,'내 노트')
    assert.equal(unit.completedAt,undefined)
    for(const [key,stage] of Object.entries(unit.stages)){
      const changes=manifest.revisions[id].filter(r=>r.stage===key)
      assert.equal(stage.status,changes.length?'in_progress':'done')
      if(changes.length)assert.equal(stage.step,Math.min(...changes.map(c=>c.step)))
    }
    for(const [qid,q] of Object.entries(content('units/'+id).questions)){
      if(!q.revision){ assert.equal(unit.answers[qid].correct,true); continue }
      assert.equal(unit.previousAnswers[qid].length,1)
      assert.equal(unit.answers[qid],undefined)
      unit.answers[qid]={correct:false,value:1,revision:q.revision}
    }
  }
  assert.equal(reopenRevised(state,manifest),false)
  assert.equal(pendingRevisions(state,manifest).length,0)
})
