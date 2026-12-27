
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { progress, useProgress } from '../../services/progress/store'
import { mockCases, sets, type PracticeSet } from './practiceBank'
import { EbsiLink } from './EbsiPages'
import { PracticeDiagram } from './PracticeDiagram'

const url=(s:PracticeSet,i=0)=>`/exams/practice/${s.id}/${i+1}`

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
  const all=sets.flatMap(s=>s.items)
  const missed=sets.filter(s=>s.items.some(q=>records[q.id]?.correct===false))
  return <>
    <h1>평가문제</h1><EbsiLink/><PracticeUpdate/><RecentExams/>
    <p><strong>내신·수능 유형 변형 {all.length}문항</strong> · {all.filter(q=>records[q.id]?.correct).length} 정답 · <a href="#official">평가원 공식 예시 ↓</a></p>
    {missed.length>0&&<details className="card"><summary style={{cursor:'pointer'}}>오답 다시 풀기</summary>
      {missed.map(s=><p key={s.id}>{s.title} {s.items.map((q,i)=>records[q.id]?.correct===false&&<Link className="btn" key={q.id} to={url(s,i)}> {i+1}번 </Link>)}</p>)}
    </details>}
    {['Ⅰ 과학의 기초','Ⅱ 물질과 규칙성'].map((label,n)=><section key={label}>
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
  const s=sets.find(a=>a.id===topic)
  const i=Number(num)-1
  if(!s?.items[i]) return <Link to="/exams">평가문제 목록으로</Link>
  return <Exercise key={s.items[i].id} s={s} i={i}/>
}

function Exercise({s,i}:{s:PracticeSet,i:number}){
  const [choice,choose]=useState<number|null>(null)
  const [graded,grade]=useState(false)
  const records=useProgress()?.exams ?? {}
  const q=s.items[i]
  const [params]=useSearchParams()
  const fresh=params.has("new")
  const scope=params.get("unit")
  const upcoming=fresh?sets.filter(a=>!scope||a.unit===scope).flatMap(a=>a.items.map((b,j)=>({a,b,j}))).find(({b})=>!records[b.id]):undefined
  const ok=choice===q.answer
  const reference=mockCases.find(([id,m,n])=>id===s.id&&q.id.endsWith("-2026-"+m+"-"+n))
  const next=sets[sets.indexOf(s)+1]
  return <div className="page page-narrow practice-page">
    <p className="crumbs"><Link to="/exams">평가문제</Link> › <Link to={'/learn/'+s.unit}>단원 복습</Link></p>
    <h1 style={{fontSize:23}}>{s.title}</h1>
    <nav className="row" style={{flexWrap:"wrap"}} aria-label="문항 선택">{s.items.map((item,j)=><Link key={item.id} className={'btn '+(i===j?'btn-primary':'')} aria-current={i===j?'step':undefined} to={url(s,j)}>{j+1}번 {records[item.id]?(records[item.id].correct?'○':'×'):''}</Link>)}</nav>
    <div className="card" style={{marginTop:16}}>
      <h2 style={{fontSize:19,lineHeight:1.55,whiteSpace:"pre-line"}}>{q.prompt}</h2>
      <div className="practice-layout"><PracticeDiagram id={s.id}/>
      <div><ul className="choices">{q.choices.map((a,j)=><li key={a}>
        <label className={choice===j?'selected':''}><input type="radio" name="practice" checked={choice===j} disabled={graded} onChange={()=>choose(j)}/>
          <span><span className="circ">{'①②③④⑤'[j]}</span> {a}</span></label>
      </li>)}</ul>
      {!graded?<button className="btn btn-primary" disabled={choice===null} onClick={()=>{
        if(choice===null)return
        progress.recordExam(q.id,{value:choice,correct:ok,submittedAt:new Date().toISOString()})
        grade(true)
      }}>채점하기</button>:<>
        <div role="status" className={'notice '+(ok?'notice-ok':'notice-bad')}>
          <strong>{ok?'정답이에요':'다시 확인해 보세요'} · {'①②③④⑤'[q.answer]} {q.choices[q.answer]}</strong>
          <p>{q.why}</p>
        </div>
        <details><summary>핵심 개념</summary><p>{s.tip}</p></details>
        {reference&&<p><Link to={'/exams/ebsi/2026'+String(reference[1]).padStart(2,'0')+'/'+reference[2]}>관련 기출 풀기 · 2026년 {reference[1]}월 {reference[2]}번 →</Link></p>}
        <div className="row" style={{marginTop:16}}>
          <button className="btn" onClick={()=>{choose(null);grade(false)}}>다시 풀기</button>
          {fresh?<Link className="btn btn-primary" to={upcoming?url(upcoming.a,upcoming.j)+"?"+params:"/exams"}>{upcoming?"다음 새 문제 →":"새 문제 완료 →"}</Link>:i+1<s.items.length?<Link className="btn btn-primary" to={url(s,i+1)}>다음 문제 →</Link>:<>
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
  const state=useProgress()
  const pending=sets.filter(s=>!unit||s.unit===unit).flatMap(s=>s.items.map((q,i)=>({s,q,i}))).filter(({q})=>!state?.exams[q.id])
  if(!pending.length)return null
  const {s,i}=pending[0]
  return <aside className="notice notice-info" style={{marginBlock:14}}>
    <strong>새 평가문제가 추가됐어요 · 미풀이 {pending.length}문항</strong>
    <div className="row">{s.title} <Link className="btn btn-primary" to={url(s,i)+'?new=1'+(unit?'&unit='+unit:'')}>새 문제만 풀기 →</Link></div>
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
