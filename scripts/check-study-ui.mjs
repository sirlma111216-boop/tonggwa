import assert from 'node:assert/strict'
import {existsSync,readFileSync,mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {preview} from 'vite'

const read = p=>JSON.parse(readFileSync('public/content/'+p+'.json'))
const live = process.env.COURSE_SITE
const server = live ? null : await preview({preview:{host:'127.0.0.1',port:4342,strictPort:true}})
const executablePath = ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser = await chromium.launch({executablePath,headless:true})
mkdirSync('tmp/bridges',{recursive:true})
try {
  const page = await browser.newPage({baseURL:live||'http://127.0.0.1:4342',hasTouch:true})
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(12000)
  await page.route('**/api/classroom/report',r=>r.fulfill({json:{device:'test'}}))
  // Exercise our review UI with the archived official PDFs without writing a grade.
  await page.route('https://wdown.ebsi.co.kr/**',r=>r.fulfill({
    path:'output/pdf/ebsi/'+r.request().url().split('/')[5]+'-paper.pdf',
    contentType:'application/pdf', headers:{'Access-Control-Allow-Origin':'*'}
  }))
  await page.goto('/')
  const scenes=read('units/unit-1-1').conceptJourney.scenes
  await page.evaluate(scenes=>{
    localStorage.setItem('tonggwa.coach.v1',JSON.stringify(['student-local-001']))
    const unit={stages:{},answers:{},activities:{},activityDrafts:{}}
    for(const s of scenes){
      unit.activities[s.id]={done:true,correct:true,firstCorrect:true}
      unit.activityDrafts[s.id]={submitted:true,choice:s.question.answer,lab:{explored:true}}
    }
    localStorage.setItem('tonggwa.progress.v1.student-local-001',JSON.stringify({
      uid:'student-local-001',version:1,exams:{},units:{'unit-1-1':unit}
    }))
  },scenes)
  await page.reload()
  await page.addStyleTag({content:'*{scroll-behavior:auto!important;transition:none!important;animation:none!important}'})
  const visit = path=>page.evaluate(path=>{
    history.pushState({},'',path)
    window.dispatchEvent(new PopStateEvent('popstate'))
  },path)
  const click = locator=>locator.evaluate(el=>el.click())
  let seen=0
  const ids=Object.keys(read('manifest').revisions)
  for(const [i,id] of ids.entries()){
    if(live && !['unit-1-1','unit-1-5','unit-2-1','unit-2-3','unit-3-4','unit-4-1','unit-5-3'].includes(id)) continue
    const unit=read('units/'+id)
    await page.setViewportSize(i%2?{width:800,height:1280}:{width:1280,height:800})
    await visit('/learn/'+id)
    const index=page.locator('.example-index')
    await click(index.locator(':scope > summary'))
    await index.locator('.worked-list').waitFor()
    assert.equal(await index.locator('.worked').count(),unit.examples.length,id)
    if(unit.foundations?.length){
      const drawer=page.locator('.foundation-index')
      await click(drawer.locator(':scope > summary'))
      const cards=drawer.locator('.worked-list > details')
      assert.equal(await cards.count(),unit.foundations.length,id)
      await click(cards.first().locator('summary'))
      await cards.first().locator('.worked').waitFor()
      const links=await cards.first().locator('a').evaluateAll(els=>els.map(el=>el.getAttribute('href')))
      assert.deepEqual(links,unit.foundations[0].refs.map(k=>'/exams/ebsi/'+k))
    }
    const pre=unit.stages.find(s=>s.key==='prerequisite')
    await visit('/learn/'+id+'/prerequisite?s=0')
    for(const step of pre.steps){
      const screen=page.locator('.lesson-card .step-read')
      await screen.getByRole('heading',{name:step.title,exact:true}).waitFor()
      assert.equal(await page.locator('.lesson-card :is(.step-q,.activity,.worked,textarea,input,.feedback)').count(),0,id)
      const layout=await screen.evaluate(async el=>{
        await Promise.all([...el.querySelectorAll('img')].map(im=>im.decode()))
        return el.scrollWidth<=el.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth
      })
      assert(layout,id+' 선개념')
      await click(page.locator('.lesson-actions .btn-primary:enabled'))
    }
    await page.locator('.lesson-card .summary').waitFor()
    assert.equal(await page.locator('.summary-grid').count(),0,id)
    await click(page.locator('.lesson-actions .btn-primary'))
    await page.waitForURL(url=>url.pathname==='/learn/'+id+'/concept' && url.searchParams.has('s'))
    await page.goto('/learn/'+id)
    await index.waitFor()
    for(const stage of unit.stages.filter(s=>['concept','advanced'].includes(s.key))){
      const path='/learn/'+id+'/'+stage.key+'?s='
      const journey=stage.key==='concept' && unit.conceptJourney
      if(journey){
        await visit(path+(scenes.length-1))
        await page.locator('.cj-bottom .cj-primary:enabled').click()
      }else{
        await visit(path+stage.steps.length)
      }
      const examples=unit.examples.filter(e=>e.stage===stage.key)
      for(const [j,ex] of examples.entries()){
        const card=page.locator('article.worked').filter({has:page.getByRole('heading',{name:ex.title,exact:true})})
        await card.waitFor()
        if(ex.choicePractice){
          const choices=card.locator('.worked-choices')
          const boxes=choices.getByRole('checkbox')
          assert.equal(await boxes.count(),3)
          assert.equal(await choices.locator('.worked-options span').count(),5)
          let last=0
          // Each step toggles one box. Exercise all seven subsets, then clear the last mark.
          for(const mask of [1,3,2,6,7,5,4,0]){
            await click(boxes.nth(Math.log2(last^mask)))
            last=mask
            const group=['ㄱ','ㄴ','ㄷ'].filter((_,i)=>mask & (1<<i)).join('')
            const index=ex.choicePractice.options.indexOf(group)
            const matches=await choices.locator('[data-match="true"]').allTextContents()
            assert.deepEqual(matches,index<0?[]:['①②③④⑤'[index]+' '+[...group].join(', ')],ex.title)
            const status=await choices.getByRole('status').innerText()
            assert(status.includes(!mask?'표시한 조합':index<0?'선택지에 없어요':'①②③④⑤'[index]),status)
            assert(!(await card.locator('.worked-check').isVisible()))
          }
        }
        await click(card.locator('.worked-solution > summary'))
        await card.locator('.worked-check').waitFor()
        const actual=await card.evaluate(async el=>{
          const images=[...el.querySelectorAll('img')]
          await Promise.all(images.map(im=>im.decode()))
          return [images.length,el.querySelectorAll('table').length,
            el.querySelector('.worked-exam')?.getAttribute('href')??null,
            document.documentElement.scrollWidth<=innerWidth,el.scrollWidth<=el.clientWidth+1]
        })
        const tables=[ex.concept,ex.problem,ex.solution].join('\n').match(/^\|\s*:?-{3}/gm)?.length??0
        assert.deepEqual(actual,[Number(!!ex.image),tables,ex.relatedExam?'/exams/ebsi/'+ex.relatedExam:null,true,true],ex.title+' '+actual)
        if(ex.focusExams?.length>1){
          await click(card.locator('.worked-more > summary'))
          const links=await card.locator('.worked-exam').evaluateAll(els=>els.map(el=>el.getAttribute('href')))
          assert.deepEqual(links,ex.focusExams.map(ref=>'/exams/ebsi/'+ref))
        }
        seen++
        if(['202409/13','202409/9','202406/5','202610/23','201906/14','202603/14'].includes(ex.relatedExam)){
          await page.screenshot({path:'tmp/bridges/'+ex.relatedExam.replace('/','-')+'.png',fullPage:true})
        }
        if(!journey && j+1<examples.length) await click(page.locator('.lesson-actions .btn-primary'))
      }
    }
  }
  const unit=read('units/unit-2-3')
  const stage=unit.stages.find(s=>s.key==='exam_check')
  await visit('/learn/unit-2-3/exam_check?s='+stage.steps.findIndex(t=>t.type==='question'))
  await page.locator('.step-q label').first().click()
  await page.locator('.lesson-actions .btn-primary').click()
  const related=page.locator('.lesson-card .worked-list > details').first()
  await related.waitFor()
  assert((await related.innerText()).includes(unit.examples.find(e=>e.questionIds.includes(stage.questionIds[0])).title))
  await page.locator('.jot').click()
  await page.locator('aside.notepad > details > summary').click()
  await click(page.locator('aside.notepad .step-read > .worked-list > details > summary').first())
  await page.locator('aside.notepad .worked-task').first().waitFor()
  for(const ref of ['201803/1','202410/1','202610/1','202409/9','202409/13','202603/14','202610/18','202610/23','201906/14']){
    const [code,num]=ref.split('/')
    await page.goto('/exams/ebsi/'+ref)
    await page.locator('.eb-review > summary').click()
    const home=ids.find(id=>read('units/'+id).foundations?.some(card=>card.refs.includes(ref)))
    if(home){
      await page.getByText(read('foundations/'+code)[num],{exact:true}).first().waitFor()
      await page.locator('.jot').click()
      await page.locator('aside.notepad select option[value="'+home+'"]').waitFor({state:'attached'})
      assert.equal(await page.locator('aside.notepad select').inputValue(),home)
      if(ref==='202603/14'){
        await page.locator('aside.notepad > details > summary').click()
        const first=page.locator('aside.notepad .step-read > .worked-list > details > summary').first()
        await first.waitFor()
        assert((await first.innerText()).includes('스위치를 닫으면'))
      }
      await page.locator('aside.notepad').getByRole('button',{name:'닫기',exact:true}).click()
    }
    if(!home || ref==='202603/14'){
      const summary=page.locator('.eb-review .worked-list > details > summary').first()
      await summary.waitFor()
      assert((await summary.innerText()).includes('이 주제'))
      const link=await page.locator('.eb-review > div > a').getAttribute('href')
      const unit=read('units/'+link.split('/').at(-1))
      const target=[...unit.examples,...unit.examExtras??[]].filter(e=>e.focusExams?.includes(ref))
        .sort((a,b)=>Number(!!b.choicePractice)-Number(!!a.choicePractice))
      const labels=await page.locator('.eb-review .worked-list > details > summary').allTextContents()
      target.forEach((e,i)=>assert(labels[i].includes(e.title),ref+' '+e.title))
      if(ref==='202610/18')assert(target.length>=2)
      await click(summary)
      await page.locator('.eb-review .worked-task').first().waitFor()
    }
  }
  assert.deepEqual(errors,[])
  if(!live) assert.equal(seen,ids.reduce((n,id)=>n+read('units/'+id).examples.length,0))
  console.log('OK worked examples, tablet layouts, note, graded feedback, EBSi review',seen,live||'local')
} finally {
  await browser.close()
  server?.httpServer.close()
}
