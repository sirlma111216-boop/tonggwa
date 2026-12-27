import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {preview} from 'vite'

const rounds=JSON.parse(readFileSync('content/ebsi/rounds.json'))
const keys=JSON.parse(readFileSync('content/ebsi/keys.json'))
const live=process.env.EBSI_SITE
const server=live?null:await preview({preview:{host:'127.0.0.1',port:4326,strictPort:true}})
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath,headless:true})
try{
  const page=await browser.newPage({baseURL:live||'http://127.0.0.1:4326',viewport:{width:1280,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(0,300))})
  page.setDefaultTimeout(15000)
  const reports=[]
  await page.route('**/api/classroom/report',route=>{
    reports.push(route.request().postDataJSON().rows)
    return route.fulfill({json:{device:'sample'}})
  })
  function local(route){
    const url=route.request().url()
    const name=rounds.find(r=>r.paper===url)?'paper':'solution'
    return route.fulfill({path:'output/pdf/ebsi/'+url.split('/')[5]+'-'+name+'.pdf',contentType:'application/pdf',headers:{'Access-Control-Allow-Origin':'*'}})
  }
  if(process.env.EBSI_LOCAL)await page.route('https://wdown.ebsi.co.kr/**',local)
  await page.goto('/exams')
  await page.locator('.eb-intro .btn-primary').click()
  await page.locator('.eb-round').first().waitFor()
  assert.equal(await page.locator('.eb-round').count(),rounds.length)
  await page.locator('.eb-filters select').first().selectOption('2026')
  await page.waitForFunction(()=>document.querySelectorAll('.eb-round').length===4)
  assert.equal(await page.locator('.eb-round').count(),4)
  await page.locator('.eb-search').fill('시간 측정')
  await page.waitForURL(url=>url.searchParams.get('q')==='시간 측정')
  await page.locator('.eb-row .btn-primary').first().click()
  const sheet=page.locator('.eb-work canvas')
  await sheet.waitFor()
  await page.screenshot({path:'tmp/ebsi-preview.png'})
  const button=name=>page.getByRole('button',{name,exact:true})
  await button('전체 쪽').click()
  await button('문항만').click()
  await button('확대').click()
  await button('폭 맞춤').click()
  const guide=JSON.parse(readFileSync('content/ebsi/guide-202610.json'))[0]
  await page.locator('.eb-guide summary').click()
  await page.getByText(guide[0],{exact:false}).first().waitFor()
  assert.equal(await page.getByText(guide[1],{exact:true}).count(),0)
  const correct=Number(keys['202610'][0])
  async function submit(n){
    await button(n+'번 선택').click()
    await button('채점하기').click()
  }
  await submit(correct%5+1)
  await page.locator('.notice-bad').waitFor()
  await page.getByText(guide[1],{exact:true}).waitFor()
  await button('공식 해설 보기').click()
  await page.locator('#official-explanation canvas').waitFor()
  await page.waitForFunction(()=>document.querySelector('.eb-answer-sheet')?.scrollTop>200)
  await page.screenshot({path:'tmp/ebsi-explanation.png'})
  await page.waitForFunction(()=>localStorage.getItem('tonggwa.device.student-local-001.sent'))
  await page.goto('/exams/ebsi?mode=wrong')
  await page.locator('.eb-topics a').first().click()
  await sheet.waitFor()
  await submit(correct)
  await page.locator('.notice-ok').waitFor()
  await button('다시 풀기').click()
  await page.setViewportSize({width:800,height:1280})
  await page.goto('/learn/unit-0-1')
  await page.locator('.eb-compact').first().click()
  await page.waitForURL('**/ebsi?unit=0-1')
  await page.locator('.eb-row .btn-primary').first().click()
  await sheet.waitFor()
  await page.screenshot({path:'tmp/ebsi-portrait.png'})
  await page.locator('.jot').click()
  await page.locator('.notepad textarea').waitFor()
  await page.getByText('닫기',{exact:true}).first().click()
  assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))
  assert(reports.some(r=>r['ebsi-202610']?.[0]===1))
  console.log('OK filters, PDF, zoom, grading, official solution, wrong answers, notebook, report',live||'local')
  if(process.env.EBSI_ALL){
    if(!process.env.EBSI_LOCAL)await page.route('https://wdown.ebsi.co.kr/**',local)
    await page.goto('/exams/ebsi/'+rounds[0].code+'/1')
    let count=0
    for(const {code,questions} of rounds){
      for(const [i,[p]] of questions.entries()){
        await page.waitForURL('**/'+code+'/'+(i+1))
        await sheet.waitFor()
        const previous=await sheet.elementHandle()
        assert.equal(await sheet.getAttribute('aria-label'),'문제지 '+p+'쪽')
        assert(await sheet.evaluate(c=>{
          const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
          let ink=0
          for(let i=0;i<pixels.length;i+=40)if(pixels[i]<130)ink++
          return ink>300
        }),code+' '+(i+1))
        count++
        if(count<rounds.reduce((sum,r)=>sum+r.questions.length,0)){
          await page.locator('.eb-sheet-side a.btn-primary').click()
          await previous.waitForElementState('hidden')
        }
        await previous.dispose()
      }
      console.log(code,count)
    }
    console.log('OK all papers',count)
  }
  if(process.env.EBSI_SOLUTIONS){
    const positions=JSON.parse(readFileSync('content/ebsi/solutions.json'))
    for(const {code,questions} of rounds){
      const n=questions.length
      await page.goto('/exams/ebsi/'+code+'/'+n)
      await sheet.waitFor()
      await submit(Number(keys[code][n-1]))
      await page.locator('.notice-ok').waitFor()
      await button('공식 해설 보기').click()
      const [p,x,y]=positions[code][n-1]
      await page.locator('#official-explanation canvas[aria-label="해설지 '+p+'쪽"]').waitFor()
      await page.waitForFunction(([x,y])=>{
        const el=document.querySelector('.eb-answer-sheet')
        const dx=x*el.scrollWidth/1000-el.scrollLeft
        const dy=y*el.scrollHeight/1000-el.scrollTop
        return dx>0&&dy>0&&dx<el.clientWidth&&dy<el.clientHeight
      },[x,y])
      console.log('OK solution',code)
    }
  }
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  server?.httpServer.close()
}
