import assert from 'node:assert/strict'
import {existsSync,readFileSync,mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {preview} from 'vite'

const read=path=>JSON.parse(readFileSync('public/content/'+path+'.json'))
const manifest=read('manifest')
const live=process.env.COURSE_SITE
const server=live?null:await preview({preview:{host:'127.0.0.1',port:4339,strictPort:true}})
const executablePath=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath,headless:true})
mkdirSync('tmp/renew',{recursive:true})
try{
 const page=await browser.newPage({baseURL:live||'http://127.0.0.1:4339'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(12000)
 await page.route('**/api/classroom/report',r=>r.fulfill({json:{device:'test'}}))
 const key='tonggwa.progress.v1.student-local-001'
 await page.goto('/')
 await page.addStyleTag({content:'*{scroll-behavior:auto!important;transition:none!important;animation:none!important}'})
 await page.evaluate(k=>{
   localStorage.setItem('tonggwa.coach.v1',JSON.stringify(['student-local-001']))
   const old={value:0,correct:true,submittedAt:'before'}
   const done={step:3,status:'done',updatedAt:'before'}
   const unit={stages:{concept:done,concept_check:done},answers:{'T1-02-01-C1':old,'T1-02-01-C2':old},note:'원래 필기'}
   localStorage.setItem(k,JSON.stringify({uid:'student-local-001',version:1,exams:{},units:{'unit-1-1':unit}}))
 },key)
 await page.reload()
 await page.getByText('바뀐 문제 풀기 →').click()
 await page.locator('.step-q.revised input:enabled').first().waitFor()
 const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).units['unit-1-1'],key)
 assert(saved.previousAnswers['T1-02-01-C1'].length===1&&saved.answers['T1-02-01-C2'].correct)
 assert.equal(saved.note,'원래 필기')
 assert.equal(saved.stages.concept.status,'done')
 await page.locator('.step-q label').first().click()
 await page.locator('.lesson-actions .btn-primary').click()
 await page.locator('.feedback.no a[href*="ebsi"]').waitFor()
 await page.reload()
 await page.locator('.feedback.no').waitFor()
 await page.evaluate(k=>localStorage.removeItem(k),key)
 // Leave the migration exercise before switching routes in the test loop.
 await page.goto('/')
 await page.addStyleTag({content:'*{scroll-behavior:auto!important;transition:none!important;animation:none!important}'})
 let count=0
 const units=Object.keys(manifest.revisions)
 for(const [u,id] of units.entries()){
   if(live&&!['unit-1-1','unit-2-3','unit-5-3'].includes(id)) continue
   const unit=read('units/'+id)
   const keys=read('answers/'+id)
   await page.setViewportSize(u%2?{width:800,height:1280}:{width:1280,height:800})
   for(const stage of unit.stages.filter(s=>['concept_check','advanced_check','exam_check'].includes(s.key))){
     const path='/learn/'+id+'/'+stage.key
     await page.evaluate(path=>{
       history.pushState({},'',path)
       window.dispatchEvent(new PopStateEvent('popstate'))
     },path+'?s='+stage.steps.findIndex(t=>t.type==='question'))
     for(const [i,qid] of stage.questionIds.entries()){
       const q=unit.questions[qid]
       const section=page.locator('.step-q')
       await page.locator('input[name="'+qid+'"]').first().waitFor()
       const actual=await section.evaluate(async el=>{
         const imgs=[...el.querySelectorAll('figure img')]
         await Promise.all(imgs.map(im=>im.decode()))
         return [el.querySelectorAll('input:enabled').length,imgs.length,el.querySelectorAll('table').length,document.documentElement.scrollWidth<=innerWidth]
       })
       assert.deepEqual(actual,[5,q.media?.length??0,(q.prompt.match(/^\|\s*:?-{3}/gm)?.length??0),true],qid+' '+actual)
       if(qid==='T1-02-01-S1'||qid==='T2-03-03-C1'||qid==='T1-03-03-S1')await page.screenshot({path:'tmp/renew/'+qid+'.png',fullPage:true})
       await section.locator('label').nth(keys[qid].choiceIndex).evaluate(el=>el.click())
       const primary=page.locator('.lesson-actions .btn-primary')
       await primary.evaluate(el=>el.click())
       await section.locator('.feedback.ok').waitFor()
       if(q.relatedExam)assert.equal(await section.locator('.feedback a[href*="ebsi"]').getAttribute('href'),'/exams/ebsi/'+q.relatedExam)
       count++
       if(i<stage.questionIds.length-1) await primary.evaluate(el=>el.click())
     }
   }
   console.log(id,count)
 }
 assert.deepEqual(errors,[])
 if(!live)assert.equal(count,226)
 console.log('OK migration, grading, linked exams, tablet layouts',count,live||'local')
}finally{
 await browser.close()
 server?.httpServer.close()
}
