
import { useState, useEffect } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { progress, useProgress } from '../../services/progress/store'
import { mockCases, sets } from './practiceBank'
import { EbsiLink } from './EbsiPages'
import { PracticeDiagram } from './PracticeDiagram'

import {levels, topics, remaining, practiceUrl as url, type Topic, type VariantSeries} from './practiceTopics'
import {VariantShelf} from './VariantShelf'
import {questionPath} from './ebsi'
import {Markdown} from '../learn/Markdown'
import {ExampleList,WorkedExample} from '../learn/WorkedExample'
import {loadUnit,loadVariants,loadVariantAnswers,type VariantQuestion,type VariantSolution} from '../../content/loader'
import type {Unit} from '../../content/types'

export function ConceptReview({unit}:{unit:string}) {
  const topics=sets.filter(s=>s.unit===unit)
  if (!topics.length) return null
  return <details className="card">
    <summary style={{cursor:'pointer'}}><strong>그림으로 개념 복습</strong> · 변형 문제 {topics.reduce((n,s)=>n+s.items.length,0)}문항</summary>
    {topics.map(s=><section key={s.id}>
      <h3>{s.title}</h3>
      <PracticeDiagram id={s.id}/>
      <p>{s.tip}</p>
      <Link className="btn btn-primary" to={url(s)}>이 그림으로 연습하기 →</Link>
    </section>)}
  </details>
}

export function PracticeIndex(){
  const records=useProgress()?.exams ?? {}
  const all=topics.flatMap(s=>s.items.map(q=>q.id))
  const missed=topics.filter(s=>s.items.some(q=>records[q.id]?.correct===false))
  return <>
    <h1>평가문제</h1><EbsiLink/><PracticeUpdate/><RecentExams/>
    <p><strong>내신·수능 유형 변형 {all.length}문항</strong> · {all.filter(id=>records[id]?.correct).length} 정답 · <a href="#practice-basics">기초·물질 단원별 연습 ↓</a> · <a href="#official">평가원 공식 예시 ↓</a></p>
    {missed.length>0&&<details className="card"><summary style={{cursor:'pointer'}}>오답 다시 풀기</summary>
      {missed.map(s=><p key={s.id}>{s.title} {s.items.map((q,i)=>records[q.id]?.correct===false&&<Link className="btn" key={q.id} to={url(s,i)}> {i+1}번 </Link>)}</p>)}
    </details>}
    <VariantShelf/>
    {['Ⅰ 과학의 기초','Ⅱ 물질과 규칙성'].map((label,n)=><section key={label} id={n===0?'practice-basics':undefined}>
      <h2 style={{fontSize:20}}>{label}</h2>
      <div className="exam-grid">{sets.filter(s=>s.unit.startsWith('unit-'+n)).map(s=>{
        const unsolved=s.items.findIndex(q=>!records[q.id])
        const first=unsolved<0?s.items.findIndex(q=>!records[q.id]?.correct):unsolved
        return <Link className="exam-tile" key={s.id} to={url(s,Math.max(0,first))}>
          <div className="t">{s.title}</div>
          <span className="small muted">{s.items.filter(q=>records[q.id]?.correct).length} / {s.items.length} 정답 · {first<0?'다시 풀기':first===0?'시작하기':'이어서 풀기'} →</span>
        </Link>
      })}</div>
    </section>)}
  </>
}

export function PracticePage(){
  const {topic,num}=useParams()
  const s=topics.find(a=>a.id===topic)
  const i=Number(num)-1
  if(!s?.items[i]) return <Link to="/exams">평가문제 목록으로</Link>
  if('source' in s) return <VariantLoader key={s.id} s={s} i={i}/>
  return <Exercise key={s.items[i].id} s={s} i={i} q={s.items[i]}/>
}

function VariantLoader({s,i}:{s:VariantSeries;i:number}){
  const [items,set]=useState<VariantQuestion[]>()
  const [error,fail]=useState(false)
  const [attempt,retry]=useState(0)
  useEffect(()=>{
    let active=true
    loadVariants(s.id).then(list=>{if(active)set(list)}).catch(()=>{if(active)fail(true)})
    return ()=>{active=false}
  },[s,attempt])
  if(error)return <div className="page" role="alert">문제를 불러오지 못했어요. <button className="btn" onClick={()=>{fail(false);retry(attempt+1)}}>다시 불러오기</button></div>
  if(!items)return <p className="center-msg">문제를 준비하고 있어요…</p>
  return <Exercise key={items[i].id} s={s} i={i} q={items[i]}/>
}

function VariantHelp({series}:{series:VariantSeries}){
  const [open,setOpen]=useState(false)
  const [unit,setUnit]=useState<Unit>()
  const [failed,setFailed]=useState(false)

  useEffect(()=>{
    if(!open||unit)return
    let active=true
    loadUnit(series.unit).then(value=>{if(active)setUnit(value)}).catch(()=>{if(active)setFailed(true)})
    return ()=>{active=false}
  },[open,series,unit])

  const example=unit?.examples?.find(ex=>ex.practiceTopic===series.id)
  return <details className="variant-help" onToggle={e=>{
    setOpen(e.currentTarget.open)
    setFailed(false)
  }}>
    <summary>막히면 비슷한 그림 예제 보기</summary>
    {open && (example?<div>
      <h3>{example.title}</h3>
      <WorkedExample example={example} embedded hideExam/>
    </div>:failed||unit?<p>예제를 열지 못했어요. 닫았다가 다시 열어 보세요.</p>:<p>예제를 불러오는 중이에요…</p>)}
  </details>
}

function Exercise({s,i,q}:{s:Topic;i:number;q:VariantQuestion}){
  const [choice,choose]=useState<number|null>(null)
  const [marks,mark]=useState<string[]>([])
  const [stem,statements]=q.prompt.split('**<보기>**')
  const combination=q.choices.every(option=>/^[ㄱㄴㄷ, ]+$/.test(option))
  const picked=marks.slice().sort().join(', ')
  const [solution,setSolution]=useState<VariantSolution>()
  const [busy,wait]=useState(false)
  const [error,fail]=useState(false)
  const [review,show]=useState<Unit>()
  const records=useProgress()?.exams ?? {}
  const [params]=useSearchParams()
  const fresh=params.has('new')
  const source='source' in s?s.source:undefined
  const upcoming=fresh?remaining(records,params.get('unit'))[0]:undefined
  const ok=choice===solution?.answer
  const reference=mockCases.find(([id,m,n])=>id===s.id&&q.id.endsWith("-2026-"+m+"-"+n))
  const next=topics[topics.indexOf(s)+1]
  const go=(href:string)=>fresh?href+'?'+params:href
  async function submit(){
    if(choice===null||busy||solution)return
    wait(true)
    fail(false)
    try{
      const result='source' in s ? (await loadVariantAnswers(s.id))[q.id] : s.items[i]
      if(!result||!q.choices[result.answer])throw Error('채점 자료 확인')
      progress.recordExam(q.id,{value:choice,correct:choice===result.answer,submittedAt:new Date().toISOString()})
      setSolution(result)
      if(source)loadUnit(s.unit).then(show).catch(()=>{})
    } catch {fail(true)}
    finally {wait(false)}
  }
  return <div className={'page page-narrow practice-page'+(source?' variant-page':'')}>
    <p className="crumbs"><Link to="/exams">평가문제</Link> › <Link to={'/learn/'+s.unit}>단원 복습</Link></p>
    {source&&<div className="variant-meta">{source.code.slice(0,4)}년 {Number(source.code.slice(4))}월 {source.number}번 변형 · {levels[i]}</div>}
    <h1 style={{fontSize:23}}>{s.title}</h1>
    <nav className="row" style={{flexWrap:"wrap"}} aria-label="문항 선택">{s.items.map((item,j)=><Link key={item.id} className={'btn '+(i===j?'btn-primary':'')} aria-current={i===j?'step':undefined} to={go(url(s,j))}>{j+1}번 {records[item.id]?(records[item.id].correct?'○':'×'):''}</Link>)}</nav>
    <div className="card" style={{marginTop:16}}>
      {!source&&<h2 style={{fontSize:19,lineHeight:1.55,whiteSpace:"pre-line"}}>{q.prompt}</h2>}
      <div className="practice-layout">
      {source?<div className="variant-material">
        <Markdown md={stem} plain/>
        {q.image&&<figure>
          <a href={q.image.src} target="_blank" rel="noreferrer" title="그림 크게 보기"><img src={q.image.src} alt={q.image.caption}/></a>
          <figcaption>{q.image.caption}</figcaption>
        </figure>}
        {statements&&<div className="variant-statements">
          <strong>〈보기〉</strong>
          <Markdown md={statements} plain/>
        </div>}
      </div>:<PracticeDiagram id={s.id} index={i}/>}
      <div>
      {'source' in s&&!solution&&<VariantHelp series={s}/>}
      {source&&combination&&!solution&&<div className="variant-marks" role="group" aria-label="옳다고 본 보기 표시">
        <div>옳다고 본 보기를 표시해 보세요.</div>
        <div className="row">{['ㄱ','ㄴ','ㄷ'].map(letter=><button className="btn" key={letter} aria-pressed={marks.includes(letter)}
          disabled={busy} onClick={()=>mark(marks.includes(letter)?marks.filter(v=>v!==letter):[...marks,letter])}>{letter}</button>)}</div>
      </div>}
      <ul className="choices">{q.choices.map((a,j)=><li key={a}>
        <label className={solution?.answer===j?'correct':choice===j?solution?'wrong':'selected':''}><input type="radio" name="practice" checked={choice===j} disabled={!!solution||busy} onChange={()=>choose(j)}/>
          <span><span className="circ">{'①②③④⑤'[j]}</span> {a}</span></label>
      </li>)}</ul>
      {picked&&choice!==null&&!solution&&<p role="status" className="variant-compare">
        {picked===q.choices[choice]?'표시와 선택이 일치해요.':'표시한 보기와 답 번호를 다시 비교하세요.'}
        <br/>내 표시 {picked} · 선택한 {'①②③④⑤'[choice]} {q.choices[choice]}
      </p>}
      {error&&<p role="alert">채점 자료를 열지 못했어요. 연결을 확인한 뒤 다시 눌러 주세요.</p>}
      {!solution?<button className="btn btn-primary" disabled={choice===null||busy} onClick={submit}>{busy?'채점 중…':'채점하기'}</button>:<>
        <div role="status" className={'notice '+(ok?'notice-ok':'notice-bad')}>
          <strong>{ok?'정답이에요':'다시 확인해 보세요'} · {'①②③④⑤'[solution.answer]} {q.choices[solution.answer]}</strong>
          {source?<Markdown md={solution.why} plain/>:<p>{solution.why}</p>}
        </div>
        {'tip' in s&&<details><summary>핵심 개념</summary><p>{s.tip}</p></details>}
        {source&&review&&<ExampleList unit={review} exam={source} exactOnly practiceTopic={s.id}/>}
        {source&&<p><Link to={questionPath(source)}>원래 학력평가 문제 풀기 · {source.code.slice(0,4)}년 {Number(source.code.slice(4))}월 {source.number}번 →</Link></p>}
        {reference&&<p><Link to={'/exams/ebsi/2026'+String(reference[1]).padStart(2,'0')+'/'+reference[2]}>관련 기출 풀기 · 2026년 {reference[1]}월 {reference[2]}번 →</Link></p>}
        <div className="row" style={{marginTop:16}}>
          <button className="btn" onClick={()=>{choose(null);mark([]);setSolution(undefined)}}>다시 풀기</button>
          {fresh?<Link className="btn btn-primary" to={upcoming?go(upcoming):"/exams"}>{upcoming?"다음 새 문제 →":"새 문제 완료 →"}</Link>:i+1<s.items.length?<Link className="btn btn-primary" to={url(s,i+1)}>다음 문제 →</Link>:<>
            <Link className="btn" to="/exams">목록</Link>
            {next&&<Link className="btn btn-primary" to={url(next)}>다음 주제 →</Link>}
          </>}
        </div>
      </>}
      </div></div>
    </div>
  </div>
}

export function PracticeUpdate({unit}:{unit?:string}){
  const records=useProgress()?.exams??{}
  const pending=remaining(records,unit)
  const first=topics.find(s=>(!unit||unit===s.unit)&&s.items.some(q=>!records[q.id]))
  if(!first)return null
  return <aside className="notice notice-info" style={{marginBlock:14}}>
    <strong>새 평가문제가 추가됐어요 · 미풀이 {pending.length}문항</strong>
    <div className="row">{first.title} <Link className="btn btn-primary" to={pending[0]+'?new=1'+(unit?'&unit='+unit:'')}>새 문제만 풀기 →</Link></div>
  </aside>
}

export function RecentExams(){
  return <details className="card">
    <summary style={{cursor:'pointer'}}><strong>2026년 고1 학력평가 · 6월, 9월, 10월 실전 연습</strong></summary>
    <p>6월 7번과 9월 4번은 모두 별빛의 선을 기체의 선과 비교해요. 먼저 같은 위치에 표시해 보세요. 그림이 달라도 같은 방법으로 풀 수 있어요.</p>
    <p>왼쪽은 교육청 시험 원문이고 오른쪽은 조건을 바꿔 만든 연습 문제예요.</p>
    {mockCases.map(([id,m,n])=>{
      const s=sets.find(a=>a.id===id)!
      return <div key={id} className="row" style={{marginBlock:8,flexWrap:'wrap'}}>
        <Link to={'/exams/ebsi/2026'+String(m).padStart(2,'0')+'/'+n}>{m}월 {n}번 기출 풀기</Link>
        <Link className="btn" to={url(s,s.items.findIndex(q=>q.id.endsWith('-2026-'+m+'-'+n)))}>{s.title} 풀기</Link>
      </div>
    })}
  </details>
}
