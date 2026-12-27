import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const rounds=JSON.parse(readFileSync(new URL('../content/ebsi/rounds.json',import.meta.url)))
const catalog=new Set(rounds.flatMap(r=>r.questions.map((_,i)=>r.code+'/'+(i+1))))

export async function renew(unit, out) {
  const {default: items}=await import('../content/renew/'+unit.id.slice(5)+'.mjs')
  const revisions=[]
  const slots=Object.fromEntries(Object.keys(unit.questions).map(id=>[id.split('-').at(-1),id]))
  for(const [slot,item] of Object.entries(items)){
    const id=slots[slot]
    if(!id || !/^[CAS]\d+$/.test(slot)) throw Error('잘못된 평가 위치 '+unit.id+' '+slot)
    const stage=unit.stages.find(s=>s.questionIds.includes(id))
    const {ref,prompt,choices,key,explanation,figure}=item
    if(ref && !catalog.has(ref)) throw Error(id+' 기출 연결 확인 '+ref)
    const revision=createHash('sha256').update(JSON.stringify([prompt,choices,key,figure])).digest('hex').slice(0,12)
    const question={id,kind:'choice',prompt,choices,revision}
    if(ref) question.relatedExam=ref
    if(figure?.reuse) {
      if(!unit.questions[id].media?.length) throw Error('기존 그림 누락 '+id)
      question.media=unit.questions[id].media
    } else if(figure){
      const name=id+'-'+revision+'.svg'
      mkdirSync(path.join(out,'assessments'),{recursive:true})
      writeFileSync(path.join(out,'assessments',name),figure.body)
      question.media=[{src:'/content/assessments/'+name,caption:figure.caption,alt:figure.caption}]
    }
    unit.questions[id]=question
    unit._answers[id]={choiceIndex:key-1, key:'①②③④⑤'[key-1], explanation}
    revisions.push({id,revision,stage:stage.key,step:stage.steps.findIndex(t=>t.type==='question' && t.id===id)})
  }
  return revisions
}
