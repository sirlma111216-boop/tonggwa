import {preview} from 'vite'
import {chromium} from 'playwright-core'
import {existsSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {sets} from '../src/features/exams/practiceBank.ts'

const read=path=>JSON.parse(readFileSync(path+'.json','utf8'))
const catalog=read('content/variants/catalog')
const legacy=sets.flatMap(s=>s.items)
const total=3*Object.keys(catalog).length
const live=process.env.COURSE_SITE
const server=live?null:await preview({preview:{host:'127.0.0.1',port:4357,strictPort:true}})
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath,headless:true})
try {
  const page=await browser.newPage({baseURL:live||'http://127.0.0.1:4357',viewport:{width:800,height:1280},hasTouch:true,serviceWorkers:'block'})
  const errors=[],reports=[],keys=[]
  page.setDefaultTimeout(live?25000:8000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(r.url().endsWith('-answers.json'))keys.push(r.url())})
  await page.route('**/api/classroom/report',route=>{
    reports.push(route.request().postDataJSON().rows)
    return route.fulfill({json:{device:'sample'}})
  })
  if(existsSync('output/pdf/ebsi/20261020-paper.pdf')){
    await page.route('https://wdown.ebsi.co.kr/**',r=>r.fulfill({path:'output/pdf/ebsi/20261020-paper.pdf',contentType:'application/pdf',headers:{'Access-Control-Allow-Origin':'*'}}))
  }
  await page.addInitScript(exams=>{
    if(localStorage.getItem('tonggwa.progress.v1.student-local-001'))return
    localStorage.setItem('tonggwa.coach.v1',JSON.stringify(['student-local-001']))
    localStorage.setItem('tonggwa.progress.v1.student-local-001',JSON.stringify({uid:'student-local-001',version:1,exams,units:{}}))
  },Object.fromEntries(legacy.map(q=>[q.id,{correct:true,value:q.answer,submittedAt:new Date().toISOString()}])))
  const text=s=>page.getByText(s,{exact:true})
  await page.goto('/exams')
  await page.getByText('미풀이 '+total+'문항').waitFor()
  const tiles=page.locator('.variant-tile')
  assert.equal(await tiles.count(),total/3)
  await page.getByLabel('변형 단원').selectOption('3')
  assert(await tiles.count()>0&&await tiles.count()<total/3)
  await page.getByLabel('변형 단원').selectOption('')
  await text('오답').click()
  assert.equal(await tiles.count(),0)
  await text('미풀이').click()
  assert.equal(await tiles.count(),total/3)
  await text('새 문제만 풀기 →').click()
  const manifest=read('public/content/manifest')
  const examples=manifest.semesters.flatMap(s=>s.chapters.flatMap(c=>c.units.flatMap(
    u=>read('public/content/units/'+u.id).examples.filter(e=>e.practiceTopic))))
  let n=0,marked=0
  for(const [slug,ref] of Object.entries(catalog)){
    const file='public/content/variants/'+slug
    const rows=read(file),answers=read(file+'-answers')
    for(const [i,q] of rows.entries()){
      await page.waitForURL('**/practice/'+slug+'/'+(i+1)+'?new=1')
      const {answer}=answers[q.id]
      await page.setViewportSize(n%2?{width:1280,height:800}:{width:800,height:1280})
      const material=page.locator('.variant-material')
      await material.waitFor()
      assert.equal(await material.locator('del').count(),0,q.id)
      if(q.image)await material.locator('img').evaluate(element=>element.decode())
      if(q.prompt.includes('|'))assert(await material.locator('table').count(),q.id)
      const labels=page.locator('.choices label')
      assert.equal(await labels.count(),5,q.id)
      assert.equal(await page.locator('.variant-page .notice, .choices .correct').count(),0)
      const example=examples.find(e=>e.practiceTopic===slug)
      assert(example,slug)
      const guide=page.locator('.variant-help')
      assert.equal(await guide.locator('article').count(),0)
      await labels.first().click()
      await guide.locator(':scope > summary').click()
      await guide.locator('h3').waitFor()
      assert.equal(await guide.locator('h3').textContent(),example.title)
      assert.equal(await guide.locator('img').getAttribute('src'),example.image.src)
      await guide.locator('img').evaluate(el=>el.decode())
      await guide.locator('.worked-solution summary').click()
      await guide.locator('.worked-check').waitFor()
      assert(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth+1),slug)
      if(process.env.CHECK_SHOTS && !i && ['nuclei','spectrum','carbon','leaves','neutral','density'].includes(slug))
        await guide.screenshot({path:'tmp/closed/'+slug+'.png'})
      await guide.locator(':scope > summary').click()
      assert(await page.locator('.choices input').first().isChecked())
      if(!i)assert(!keys.some(x=>x.endsWith('/'+slug+'-answers.json')),slug)
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
        [...document.querySelectorAll('.variant-material table')].every(t=>t.offsetWidth<=t.parentElement.clientWidth+2)),q.id)
      if(process.env.CHECK_SHOTS&&[0,1,3,25,72].includes(n)){
        await page.screenshot({path:'tmp/retry/shot'+n+'.png',fullPage:true})
      }
      if(await page.locator('.variant-marks').count()&&!marked++){
        await page.locator('.variant-marks button').first().click()
        await labels.nth(4).click()
        await page.locator('.variant-compare').getByText(/다시 비교/).waitFor()
      }
      if(!n){
        await labels.nth((answer+1)%5).click()
        await page.locator('.jot').click()
        const note=page.locator('.notepad')
        await note.locator('select option[value="unit-0-2"]').waitFor({state:'attached'})
        assert.equal(await note.locator('select').inputValue(),'unit-0-2')
        await note.locator(':scope > details > summary').click()
        const firstNote=note.locator('.worked-list summary').first()
        await firstNote.waitFor()
        assert((await firstNote.innerText()).includes(example.title))
        await note.getByText('닫기',{exact:true}).click()
        assert(await page.locator('.choices input').nth((answer+1)%5).isChecked())
        await text('채점하기').click()
        await page.locator('.notice-bad').waitFor()
        await page.goto('/exams')
        await text('오답').click()
        assert.equal(await tiles.count(),1)
        assert.equal(await tiles.locator('.variant-title').getAttribute('href'),'/exams/practice/density/1')
        await page.goto('/exams/practice/density/1?new=1')
        await labels.nth((answer+1)%5).click()
        await text('채점하기').click()
        await page.locator('.notice-bad').waitFor()
        await text('다시 풀기').click()
      }
      await labels.nth(answer).click()
      await text('채점하기').click()
      await page.locator('.variant-page .notice-ok').waitFor()
      const firstReview=page.locator('.variant-page .worked-list > details > summary').first()
      await firstReview.waitFor()
      assert((await firstReview.textContent()).includes(example.title),slug)
      assert((await page.getByText(/원래 학력평가 문제 풀기/).getAttribute('href')).startsWith('/exams/ebsi/'+ref))
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),q.id)
      n++
      await text(n===total?'새 문제 완료 →':'다음 새 문제 →').click()
    }
    console.log(n,slug)
  }
  await page.waitForURL('**/exams')
  await page.getByText((legacy.length+total)+' 정답').first().waitFor()
  assert.equal(await text('새 문제만 풀기 →').count(),0)
  assert.equal(await page.locator('.variant-buttons [data-score=true]').count(),total)
  // Reports are debounced. Wait for the complete batch before leaving the page.
  await page.waitForFunction(slugs=>{
    const saved=JSON.parse(localStorage.getItem('tonggwa.device.student-local-001.sent')||'null')
    return slugs.every(slug=>saved?.rows['practice-'+slug]?.[0]===3)
  },Object.keys(catalog))
  for(const slug of Object.keys(catalog))
    assert.deepEqual(reports.at(-1)['practice-'+slug],[3,3,0,0],slug)
  await page.goto('/learn/unit-3-4')
  await page.locator('.variant-shelf a[href="/exams/practice/neutral/1"]').first().waitFor()
  await page.goto('/exams/ebsi/202610/23')
  await text('같은 유형 변형 3문항 풀기 →').click()
  await page.waitForURL('**/practice/neutral/1')
  assert(marked>0)
  assert.deepEqual(errors,[])
  console.log(total,'variants, illustrated hints, notes, matching, scoring and original exam links OK')
}finally{
  await browser.close()
  server?.httpServer.close()
}
