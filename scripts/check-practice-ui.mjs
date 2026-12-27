import {preview} from 'vite'
import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {sets} from '../src/features/exams/practiceBank.ts'

const server=await preview({preview:{host:'127.0.0.1',port:4318,strictPort:true}})
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath,headless:true})
try {
  const page=await browser.newPage({baseURL:'http://127.0.0.1:4318',viewport:{width:800,height:1280}})
  page.setDefaultTimeout(4000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/api/classroom/report',route=>route.fulfill({json:{device:'test'}}))
  await page.goto('/')
  await page.getByText('새 문제만 풀기 →').first().click()
  await page.waitForURL('**/light/1?new=1')
  await page.locator('.choices label').first().click()
  await page.locator('.jot').click()
  await page.locator('.notepad textarea').fill('왕복 거리')
  const ink=page.locator('.ink-paper')
  await ink.scrollIntoViewIfNeeded()
  const bounds=await ink.boundingBox()
  await page.mouse.move(bounds.x+10,bounds.y+25)
  await page.mouse.down()
  await page.mouse.move(bounds.x+72,bounds.y+65,{steps:6})
  await page.mouse.up()
  await page.getByText('닫기',{exact:true}).first().click()
  assert(await page.locator('.choices input').first().isChecked())
  await page.reload()
  await page.locator('.jot').click()
  await page.locator('.ink-paper path[d]').first().waitFor()
  assert.equal(await page.locator('.notepad textarea').inputValue(),'왕복 거리')
  await page.getByText('닫기',{exact:true}).first().click()
  const ids=new Set()
  for(const s of sets){
    await page.setViewportSize(ids.size%2?{width:1280,height:800}:{width:800,height:1280})
    await page.goto('/exams/practice/'+s.id+'/1')
    for(const [i,q] of s.items.entries()){
      assert(!ids.has(q.id))
      ids.add(q.id)
      assert.equal(new Set(q.choices).size,5)
      await page.getByText(q.prompt,{exact:true}).waitFor()
      assert(await page.locator('svg[role=img]').count())
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      const graphic=page.locator('.practice-layout > svg')
      const overflow=await graphic.evaluate(el=>[...el.querySelectorAll('text')].filter(t=>{
        const b=t.getBoundingClientRect(),r=el.getBoundingClientRect()
        return b.left<r.left-1||b.right>r.right+1||b.bottom>r.bottom+1
      }).map(t=>t.textContent))
      assert.deepEqual(overflow,[],q.id)
      if(s.id==='lines'){
        const labels=await graphic.textContent()
        assert.equal(labels.includes('별빛'),i!==2)
        if(i===2){
          assert(labels.includes('저온 X저온 Y'))
          const positions=await graphic.locator('rect[width="5"]').evaluateAll(nodes=>nodes.map(n=>(Number(n.getAttribute('x'))+2.5-60)/50))
          assert.deepEqual(positions,[1,4,2,5,3,6])
          assert.equal(positions.slice(0,4).sort().join(', '),q.choices[q.answer])
          if(process.env.CHECK_SHOTS)await graphic.screenshot({path:'tmp/spectrum-test.png'})
        }
      }
      const submit=async j=>{
        await page.locator('.choices label').nth(j).click()
        await page.getByText('채점하기',{exact:true}).click()
        await page.getByText(q.why,{exact:true}).waitFor()
      }
      if(!i){
        await submit((q.answer+1)%5)
        await page.getByText('다시 확인해 보세요',{exact:false}).waitFor()
        await page.getByText('다시 풀기',{exact:true}).click()
      }
      await submit(q.answer)
      await page.getByText('정답이에요',{exact:false}).waitFor()
      if(i+1<s.items.length)await page.getByText('다음 문제 →').click()
    }
    console.log(s.title,'OK')
  }
  await page.goto('/exams')
  await page.getByText(ids.size+' 정답',{exact:false}).first().waitFor()
  const next=page.getByText('새 문제만 풀기 →')
  await next.waitFor()
  assert.equal(await next.getAttribute('href'),'/exams/practice/density/1?new=1')
  await page.evaluate(()=>{
    const key='tonggwa.progress.v1.student-local-001'
    const saved=JSON.parse(localStorage.getItem(key))
    delete saved.exams['practice-dna-combo']
    localStorage.setItem(key,JSON.stringify(saved))
  })
  await page.goto('/')
  await page.getByText('새 문제만 풀기 →').click()
  await page.waitForURL('**/dna/5?new=1')
  await page.goto('/learn/unit-1-5')
  await page.getByText('그림으로 개념 복습').first().click()
  await page.getByText('이 그림으로 연습하기 →').first().click()
  await page.waitForURL('**/exams/practice/crust/1')
  const manifest=await (await page.request.get('/content/manifest.json')).json()
  for(const u of manifest.semesters.flatMap(s=>s.chapters.flatMap(c=>c.units))){
    await page.goto('/learn/'+u.id+'/strategy?s=0')
    await page.getByText('원문에서 확인 ↗').waitFor()
  }
  console.log('32 strategy screens OK')
  await page.goto('/teacher')
  await page.locator('input[type=password]').waitFor()
  await page.route('**/api/classroom/view',route=>route.fulfill({json:[{device:'sample',at:Date.now(),rows:{'practice-dna':[5,3,0,0]}}]}))
  await page.locator('input[type=password]').fill('test')
  await page.getByText('통계 보기').click()
  await page.getByText(/복습할 오답 2건/).waitFor()
  await page.getByText('교사 화면 잠그기').click()
  await page.locator('input[type=password]').waitFor()
  assert.deepEqual(errors,[])
  console.log('OK teacher and updates')
} finally {
  await browser.close()
  server.httpServer.close()
}
