import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {sets} from '../src/features/exams/practiceBank.ts'

const read=p=>JSON.parse(readFileSync(p+'.json','utf8'))
const ids=new Set()
let figures=0, official=0, march=0
function check(q,key,why) {
  assert(!ids.has(q.id),q.id)
  ids.add(q.id)
  assert(q.prompt?.trim() && why?.trim(),q.id)
  assert.equal(q.choices.length,5,q.id)
  assert.equal(new Set(q.choices.map(c=>c.trim())).size,5,q.id)
  assert(Number.isInteger(key)&&q.choices[key]?.trim(),q.id)
  for(const block of [q.prompt,why]) {
    let width
    for(const row of block.split('\n')) {
      if(!row.trim().startsWith('|')) {width=undefined;continue}
      const n=row.trim().split('|').length
      width??=n
      assert.equal(n,width,q.id)
    }
  }
  for(const m of q.media??(q.image?[q.image]:[])) {
    const path='public'+m.src
    assert(existsSync(path),q.id+' '+path)
    figures++
    const visible=[m.caption,m.alt,path.endsWith('.svg')?readFileSync(path,'utf8').replace(/<[^>]*>/g,' '):''].join(' ')
    assert(!/정답\s*(?:은|:|[①-⑤])|해설\s*:|[ㄱㄴㄷ]은 (?:옳다|틀리다)/.test(visible),q.id)
  }
}
for(const s of sets) for(const q of s.items) check(q,q.answer,q.why)
for(const id of Object.keys(read('public/content/manifest').revisions)){
  const a=read('public/content/answers/'+id)
  for(const q of Object.values(read('public/content/units/'+id).questions))
    check(q,a[q.id].choiceIndex,a[q.id].explanation)
}
for(const slug of Object.keys(read('content/variants/catalog'))){
  const p='public/content/variants/'+slug
  const a=read(p+'-answers')
  for(const q of read(p)) check(q,a[q.id].answer,a[q.id].why)
}
const keys=read('content/ebsi/keys'), solutions=read('content/ebsi/solutions')
for(const {code,questions} of read('content/ebsi/rounds')){
  assert.equal(keys[code].length,questions.length,code)
  questions.forEach(([page,x,y,end],i)=>{
    assert(page>0&&x>=0&&end>y&&/^[1-5]$/.test(keys[code][i]),code+' '+i)
    assert(solutions[code][i]?.length>=3,code+' '+i)
    official++
  })
}
for(const [id,a] of Object.entries(read('public/march/answers'))){
  const [,code,n]=id.split('-')
  assert.equal(a.answer,+keys['20'+code][n-1],id)
  march++
}
for(const name of ['kice','goe']){
  const p='public/content/exams/'+name
  const answers=read(p+(name==='kice'?'-solutions':'-answers'))
  for(const q of read(p).items){
    const a=answers[q.id]
    assert([0,1,2,3,4].includes(a.choiceIndex),q.id)
    if(name==='kice'){
      assert(existsSync('public'+q.image)&&a.startMd&&a.md,q.id)
      assert.equal(a.key,'①②③④⑤'[a.choiceIndex],q.id)
    }
    official++
  }
}
console.log({authored:ids.size,figures,official,march})
