import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'

const read = path=>JSON.parse(readFileSync(new URL('../'+path+'.json',import.meta.url)))
const catalog = read('content/variants/catalog')
// 그림과 표를 직접 풀어 기록한 번호. 자료와 선지가 달라지면 해당 문항을 재검산한다.
const solved = {
  density:322, spectrum:234, nuclei:434, starlight:214, layers:345, abundance:215,
  families:243, shells:152, solutions:315, octet:431, pairs:253, compounds:412,
  bases:325, polymers:153, carbon:152, plates:351, gravity:414, cushion:234, impulse:153,
  enzyme:512, codons:435, fossils:512, redox:524, ratio:341, neutral:534, leaves:514, fronts:123,
}
const bank = slug=>read('public/content/variants/'+slug)
const rounds = read('content/ebsi/rounds')
const groups = read('content/bridges/foundation-index')

test('재풀이한 기출마다 기본·응용·종합 세 문제와 연결된 단원 예제가 있다',()=>{
  const report=readFileSync(new URL('../docs/학력평가-풀이점검.md',import.meta.url),'utf8')
  const diagrams=new Set()
  const refs=[...report.matchAll(/^\| \[(\d{6}\/\d+)\]/gm)].map(m=>m[1])
  assert.equal(refs.length,27)
  for(const ref of refs)assert(Object.values(catalog).includes(ref),ref)
  for(const [slug,ref] of Object.entries(catalog)){
    const [code,n]=ref.split('/')
    const paper=rounds.find(r=>r.code===code)?.questions[n-1]
    assert(paper,ref)
    const unitId=Object.entries(groups).find(([,refs])=>refs.includes(ref))?.[0]??paper[4]
    const unit=read('public/content/units/unit-'+unitId)
    assert([...unit.examples,...unit.examExtras??[]].some(e=>e.focusExams?.includes(ref)),slug)
    const cards=unit.examples.filter(e=>e.practiceTopic===slug)
    assert.equal(cards.length,1,slug)
    const [card]=cards
    assert.equal(card.stage,'advanced',slug)
    assert.equal(card.relatedExam,ref)
    assert.deepEqual(card.focusExams,[ref])
    assert(!diagrams.has(card.image.src),slug)
    diagrams.add(card.image.src)
    const contents=readFileSync(new URL('../public'+card.image.src,import.meta.url),'utf8')
    const items=bank(slug)
    for(const q of items){
      assert.notEqual(card.problem,q.prompt)
      if(q.image)assert.notEqual(contents,readFileSync(new URL('../public'+q.image.src,import.meta.url),'utf8'))
    }
    assert.equal(items.length,3,slug)
    assert(items.some(q=>q.image),slug)
  }
})

test('변형 지문과 그림을 중복하지 않고 정답과 해설은 채점 파일로 분리한다',()=>{
  const prompts=new Set(), images=new Set()
  const tally=[0,0,0,0,0]
  for(const slug of Object.keys(catalog)){
    assert.match(slug,/^[a-z]+$/)
    const items=bank(slug)
    const answers=bank(slug+'-answers')
    assert.deepEqual(Object.keys(answers),items.map(q=>q.id))
    items.forEach(({id,prompt,choices,image,...rest},i)=>{
      assert.equal(id,'practice-'+slug+'-'+(i+1))
      assert.deepEqual(rest,{})
      assert(!prompts.has(prompt),id)
      prompts.add(prompt)
      const {answer,why}=answers[id]
      assert.equal(choices.length,5,id)
      assert.equal(new Set(choices).size,5,id)
      assert(choices[answer] && why.length>=20,id)
      if(slug in solved)assert.equal(answer+1,Number(String(solved[slug])[i]),id)
      tally[answer]++
      assert.doesNotMatch([prompt,...choices,why].join(' '),/undefined|NaN|�|\\n/)
      if(!image)return assert.match(prompt,/^\|[-: ]+\|/m)
      const svg=readFileSync(new URL('../public'+image.src,import.meta.url),'utf8')
      assert.match(svg,/^<svg .*viewBox="0 0 600 \d+/)
      assert.doesNotMatch(svg,/undefined|NaN|<script|foreignObject/i)
      assert(image.caption.trim().length>0)
      assert(!images.has(svg),id)
      images.add(svg)
    })
  }
  assert(tally.every(n=>n>0))
  console.log('문항',prompts.size,'그림',images.size,'정답 분포',tally)
})
