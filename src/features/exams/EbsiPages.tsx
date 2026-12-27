import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { loadManifest, orderedUnits, loadUnit } from '../../content/loader'
import type {Unit} from '../../content/types'
import { ExampleList } from '../learn/WorkedExample'
import { progress, useProgress } from '../../services/progress/store'
import type { ProgressState } from '../../services/progress/types'
import { rounds, questions, questionPath, indexPath, ebsiSource, type Round, type OfficialQuestion } from './ebsi'
import {variants,resumeUrl} from './practiceTopics'
import './ebsi.css'

const Paper = lazy(() => import('./EbsiPaper'))
const guides = import.meta.glob<[string,string][]>('../../../content/ebsi/guide-*.json', { import: 'default' })
const numbers = '①②③④⑤'
const years = [...new Set(rounds.map(r => r.code.slice(0, 4)))]
type Scores = ProgressState['exams']

function summary(pool: OfficialQuestion[], scores: Scores) {
  const tried = pool.filter(q => scores[q.id])
  return { done: tried.length, wrong: tried.filter(q => scores[q.id].correct === false).length }
}

export function EbsiLink({ unit, compact = false }: {unit?: string; compact?: boolean}) {
  const scores = useProgress()?.exams ?? {}
  const pool = unit ? questions.filter(q => 'unit-' + q.unit === unit) : questions
  if (!pool.length) return null
  const {done, wrong} = summary(pool, scores)
  const url = indexPath + (unit ? '?unit=' + unit.slice(5) : '')
  const modeUrl = url + (unit ? '&mode=' : '?mode=')
  if (compact) return <Link className="eb-compact" to={url}>
    <span>{unit ? '이 단원 전국연합 기출' : '전국연합학력평가 기출'} · {pool.length}문항</span>
    <strong>{pool.length === done ? '다시 풀기' : '미풀이 ' + (pool.length - done)} →</strong>
  </Link>
  return <section className="eb-intro">
    <span>고1 통합과학 · {years.at(-1)}–{years[0]} · {rounds.length}회</span>
    <h2>전국연합학력평가 기출</h2>
    <p>EBSi 원문 {pool.length}문항 중 {done}문항을 풀었어요. 회차를 고르거나 지금 공부하는 단원으로 찾아보세요.</p>
    <div className="row">
      <Link className="btn btn-primary" to={url}>기출문제 찾기 →</Link>
      {done < pool.length && <Link className="btn" to={modeUrl+'new'}>미풀이 {pool.length-done}</Link>}
      {wrong > 0 && <Link className="btn" to={modeUrl+'wrong'}>오답 {wrong}</Link>}
    </div>
  </section>
}

function useUnitNames() {
  const [names, set] = useState<Record<string,string>>({})
  useEffect(() => {
    loadManifest().then(m => set(Object.fromEntries(orderedUnits(m).map(u => [u.id.slice(5), u.title]))))
  }, [])
  return { ...names, middle: '중학교 과학 복습', extra: '이전 교육과정·확장' } as Record<string,string>
}

function matches(params: URLSearchParams, q: OfficialQuestion, scores: Scores) {
  const word = (params.get('q') ?? '').replace(/\s/g, '').toLowerCase()
  return (!params.get('unit') || q.unit === params.get('unit')) &&
    (!params.get('year') || q.code.startsWith(params.get('year')!)) &&
    (!word || q.title.toLowerCase().replace(/\s/g, '').includes(word)) &&
    (params.get('mode') === 'new' ? !scores[q.id] :
     params.get('mode') === 'wrong' ? scores[q.id]?.correct === false : true)
}

export function EbsiIndex() {
  const [params, setParams] = useSearchParams()
  const scores = useProgress()?.exams ?? {}
  const names = useUnitNames()
  const results = rounds.map(r => ({...r, questions:r.questions.filter(q => matches(params,q,scores))})).filter(r => r.questions.length)
  function filter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, {replace:true})
  }
  const pool = results.flatMap(r => r.questions)
  const next = pool.find(q => !scores[q.id]) ?? pool[0]
  return <div className="page page-narrow ebsi">
    <Link to="/exams">← 평가문제</Link>
    <h1>전국연합학력평가 기출</h1>
    <p>고1 통합과학 · {years.at(-1)}~{years[0]}년 {rounds.length}회 · 총 {questions.length}문항</p>
    <p className="muted small">3월 시험은 중학교 과학을 다뤄요. 2024년까지의 시험은 현재 배우는 범위와 일부 달라요. 문제와 해설은 <a target="_blank" rel="noreferrer" href={ebsiSource}>EBSi ↗</a>에서 직접 불러와요. 2026년 문제에는 첫 힌트와 짧은 풀이도 있어요.</p>
    <section className="card">
      <div className="eb-filters">
        <label>연도<select value={params.get('year') ?? ''} onChange={e=>filter('year', e.target.value)}>
          <option value="">전체 연도</option>
          {years.map(y=><option key={y} value={y}>{y}년</option>)}
        </select></label>
        <label>단원<select value={params.get('unit') ?? ''} onChange={e=>filter('unit',e.target.value)}>
          <option value="">전체 단원</option>
          {Object.entries(names).filter(([id])=>questions.some(q=>q.unit===id)).map(([id,title])=><option key={id} value={id}>{title}</option>)}
        </select></label>
        <label>풀이 상태<select value={params.get('mode') ?? ''} onChange={e=>filter('mode',e.target.value)}>
          <option value="">전체</option><option value="new">미풀이</option><option value="wrong">오답</option>
        </select></label>
      </div>
      <input className="eb-search" type="search" placeholder="주제 검색 (예: 스펙트럼, DNA, 충격량)" aria-label="기출 주제 검색" value={params.get('q')??''} onChange={e=>filter('q',e.target.value)}/>
      <div className="eb-row"><strong aria-live="polite">{results.length}회 · {pool.length}문항</strong>
        <button className="btn btn-text" onClick={()=>setParams({})}>초기화</button>
        {next && <Link className="btn btn-primary" to={questionPath(next)+'?'+params}>이 조건으로 풀기 →</Link>}
      </div>
    </section>
    {!pool.length && <div className="center-msg">해당하는 문제가 없어요. 검색 조건을 바꿔 보세요.</div>}
    {results.map(r=>{
      const {done,wrong}=summary(r.questions,scores)
      const start=r.questions.find(q=>!scores[q.id])??r.questions[0]
      const roundParams=new URLSearchParams(params)
      roundParams.set('round',r.code)
      return <section className="card eb-round" key={r.code}>
        <div className="eb-row">
          <h2>{r.label}</h2>
          <span className="muted small">{r.title}</span>
          <Link className="btn" to={questionPath(start)+'?'+roundParams}>{done && done < r.questions.length?'이어서':'회차'} 풀기 →</Link>
        </div>
        <div className="eb-row">
          <progress value={done} max={r.questions.length} aria-label={r.label+' 진행률'}/>
          <span>{done} / {r.questions.length} 풀이 · 오답 {wrong}</span>
        </div>
        <details open={!!params.size || results[0]===r}>
          <summary>문항별 주제 보기</summary>
          <div className="eb-topics">{r.questions.map(q=><Link key={q.id} to={questionPath(q)+'?'+params}>
            <b>{q.number}</b> {q.title}
            {scores[q.id]&&<span className={scores[q.id].correct?'eb-ok':'eb-no'}>{scores[q.id].correct?'정답':'오답'}</span>}
          </Link>)}</div>
        </details>
        <div className="eb-row small"><a href={r.paper} target="_blank" rel="noreferrer">EBSi 문제지 ↗</a>
          <a href={r.solution} target="_blank" rel="noreferrer">정답 및 해설 ↗</a>
        </div>
      </section>
    })}
  </div>
}

export function EbsiQuestion() {
  const {code,num}=useParams()
  const round=rounds.find(r=>r.code===code)
  const q=round?.questions[Number(num)-1]
  if(!round || !q)return <div className="page"><Link to={indexPath}>기출 목록으로</Link></div>
  return <Player round={round} q={q}/>
}

function Player({round,q}:{round:Round;q:OfficialQuestion}){
  const [params]=useSearchParams()
  const scores=useProgress()?.exams??{}
  const names=useUnitNames()
  const practice=variants.find(s=>s.source.id===q.id)
  const scope=params.get('round')===q.code?round.questions:questions
  const pool=scope.filter(item=>item.id===q.id||matches(params,item,scores))
  const i=pool.indexOf(q)
  const next=pool[i+1]
  const path=(item:OfficialQuestion)=>questionPath(item)+'?'+params
  const filters=new URLSearchParams(params)
  filters.delete('round')
  const back=indexPath+'?'+filters
  const [explaining,explain]=useState(false)
  useEffect(()=>{explain(false);window.scrollTo(0,0)},[q.id])
  return <div className="page ebsi eb-player">
    <div className="eb-row">
      <Link to={back}>← 기출 목록</Link>
      <span className="small muted">{round.title} · EBSi 제공</span>
      <span>{i+1} / {pool.length}</span>
    </div>
    <h1>{round.label} · {q.number}번</h1>
    <div className="eb-work">
      <Suspense fallback={<div className="center-msg">문제지를 여는 중이에요…</div>}>
        <Paper page={q.page} box={q.box} url={round.paper} label="문제지"/>
      </Suspense>
      <section className="card eb-sheet-side">
        <Mark key={q.id} q={q} round={round} onExplain={()=>explain(!explaining)} explaining={explaining} />
        <ReviewConcepts key={q.id+'-review'} q={q}/>
        {practice&&<Link className="btn" to={resumeUrl(practice,scores)}>같은 유형 변형 {practice.items.length}문항 풀기 →</Link>}
        <div className="eb-row">
          {i>0&&<Link className="btn" to={path(pool[i-1])}>← 이전</Link>}
          <Link className="btn btn-primary" to={next?path(next):back}>{!next?'목록으로':next.code===round.code?'다음 문제 →':'다음 회차 →'}</Link>
        </div>
        <details>
          <summary>이 회차 문항 이동</summary>
          <div className="eb-numbers">{round.questions.map(item=><Link
            key={item.id} to={path(item)} aria-current={item===q?'step':undefined}
            className={scores[item.id]?(scores[item.id].correct?'eb-ok':'eb-no'):''}>
            {item.number}{scores[item.id]?(scores[item.id].correct?'○':'×'):''}
          </Link>)}</div>
        </details>
        {names[q.unit]&&<p className="small muted">{q.unit.includes('-')?
          <Link to={'/learn/unit-'+q.unit+'/concept'}>{names[q.unit]} 복습</Link>:names[q.unit]}</p>}
      </section>
    </div>
    {explaining && scores[q.id]&&<Solution key={q.id} round={round} q={q}/>}
  </div>
}

function ReviewConcepts({q}:{q:OfficialQuestion}){
  const [open, setOpen] = useState(false)
  const [support, setSupport] = useState<Unit|string>()
  const localUnit = /^\d+-\d+$/.test(q.unit)
  useEffect(()=>{
    if (!open || support) return
    let active=true
    const content = loadUnit('unit-'+q.studyUnit)
    content.then(v=>{ if(active) setSupport(v) }).catch(()=>{
      if(active) setSupport('복습 자료를 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.')
    })
    return ()=>{active=false}
  },[q, open, support])
  const key=q.code+'/'+q.number
  return <details className="eb-review" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>{localUnit?'이 단원 개념과 예제 보기':'선개념 복습과 예시'}</summary>
    {open && <div>{typeof support==='string'?support:support?<>
      {!localUnit && <p>{support.foundations?.find(card=>card.refs.includes(key))?.text}</p>}
      <ExampleList unit={support} exam={q} exactOnly={!localUnit}/>
      <a href={'/learn/'+support.id} target="_blank" rel="noreferrer">{support.title} 복습하기 ↗</a>
    </>: '자료를 불러오는 중이에요.'}</div>}
  </details>
}

function Mark({q,round,onExplain,explaining}:{q:OfficialQuestion;round:Round;onExplain:()=>void;explaining:boolean}){
  const [choice,set]=useState<number|null>(null)
  const [graded,grade]=useState(false)
  const [key,answer]=useState<number>()
  const [message,msg]=useState('')
  const scores=useProgress()?.exams??{}
  const [guide,setGuide]=useState<[string,string]>()
  useEffect(()=>{
    const load=guides['../../../content/ebsi/guide-'+q.code+'.json']
    if(load) load().then(list=>setGuide(list[q.number-1])).catch(()=>{})
  },[q])
  async function submit(){
    if(choice===null)return
    try{
      const keys:Record<string,string>=(await import('../../../content/ebsi/keys.json')).default
      const correct=Number(keys[q.code][q.number-1])-1
      if(!numbers[correct])throw Error()
      progress.recordExam(q.id,{value:choice,correct:choice===correct,submittedAt:new Date().toISOString()})
      answer(correct)
      grade(true)
      msg('')
    }catch{msg('정답표를 열지 못했어요. 연결을 확인하고 다시 채점해 주세요.')}
  }
  return <>
    <strong>{q.number}번 답 고르기</strong>
    <div className="eb-options">{[...numbers].map((value,i)=><button key={i} aria-label={(i+1)+'번 선택'}
      aria-pressed={choice===i} disabled={graded} onClick={()=>set(i)}>{value}</button>)}</div>
    {graded&&key!==undefined?<div role="status" className={'notice '+(key===choice?'notice-ok':'notice-bad')}>
      <strong>{key===choice?'정답이에요':'다시 살펴보세요'} · 정답 {numbers[key]}</strong>
      <p>{guide?.[1]??q.title}</p>
      <button className="btn" onClick={onExplain}>{explaining?'해설 닫기':'공식 해설 보기'}</button>
      <button className="btn btn-text" onClick={()=>{if(explaining)onExplain();grade(false);set(null)}}>다시 풀기</button>
    </div>:<>
      <button className="btn btn-primary" disabled={choice===null} onClick={submit}>채점하기</button>
      {guide&&<details className="eb-guide"><summary>막혔을 때 첫 힌트</summary>{guide[0]}</details>}
      {message&&<p role="alert">{message}</p>}
      {scores[q.id]&&<p className="small muted">지난 풀이 · {scores[q.id].correct?'정답':'오답'} <a href={round.solution} target="_blank" rel="noreferrer">해설 ↗</a></p>}
    </>}
  </>
}

function Solution({round,q}:{round:Round;q:OfficialQuestion}){
  useEffect(()=>{document.getElementById('official-explanation')?.scrollIntoView({block:'start'})},[])
  return <section id="official-explanation">
    <div className="eb-row"><h2>{q.number}번 · 공식 해설</h2><a href={round.answer} target="_blank" rel="noreferrer">정답표 ↗</a>
      <button className="btn" onClick={()=>window.scrollTo(0,0)}>문제로 ↑</button></div>
    <p className="muted small">초록색 막대가 {q.number}번의 시작이에요. 설명이 끊기면 다음 단이나 다음 쪽으로 이어서 읽으세요.</p>
    <Suspense fallback={<p>해설을 여는 중이에요…</p>}><Paper url={round.solution} label="해설지" solution={q}/></Suspense>
  </section>
}
