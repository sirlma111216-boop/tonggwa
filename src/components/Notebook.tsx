import {useState,useRef,useEffect,type PointerEvent} from 'react'
import {useLocation} from 'react-router-dom'
import {loadUnit,loadManifest,orderedUnits} from '../content/loader'
import type {Unit} from '../content/types'
import {progress,useProgress} from '../services/progress/store'
import {ExampleList,FoundationList} from '../features/learn/WorkedExample'
import {Markdown} from '../features/learn/Markdown'
import {sets} from '../features/exams/practiceBank'
import {topics as practices} from '../features/exams/practiceTopics'
import {lookupQuestion} from '../features/exams/ebsi'
import {PracticeDiagram} from '../features/exams/PracticeDiagram'

type Stroke={d:string,color:string}
let connection:Promise<IDBDatabase>|undefined
function database(){
  return connection??=new Promise((resolve,reject)=>{
    const req=indexedDB.open('tonggwa-ink',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('pages')
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
}

function Paper({name}:{name:string}){
  const [lines,draw]=useState<Stroke[]>([])
  const [status,show]=useState('불러오는 중')
  const [color,pen]=useState('#173e69')
  const current=useRef<{id:number,d:string}|null>(null)
  const preview=useRef<SVGPathElement>(null)
  useEffect(()=>{
    database().then(db=>{
      const req=db.transaction('pages').objectStore('pages').get(name)
      req.onsuccess=()=>{draw(req.result??[]);show('기기에 자동 저장')}
      req.onerror=()=>show('읽기 실패')
    }).catch(()=>show('읽기 실패'))
  },[name])
  function save(next:Stroke[]){
    draw(next)
    show('저장 중')
    database().then(db=>{
      const tx=db.transaction('pages','readwrite')
      tx.objectStore('pages').put(next,name)
      tx.oncomplete=()=>show('기기에 자동 저장')
      tx.onabort=()=>show('저장 실패 · 공간 확인')
    }).catch(()=>show('저장 실패'))
  }
  function point(e:PointerEvent<SVGSVGElement>){
    const r=e.currentTarget.getBoundingClientRect()
    return Math.round((e.clientX-r.left)*500/r.width)+' '+Math.round((e.clientY-r.top)*540/r.height)
  }
  function finish(e:PointerEvent<SVGSVGElement>){
    if(current.current?.id!==e.pointerId)return
    save([...lines,{color,d:current.current.d}])
    current.current=null
    preview.current?.removeAttribute('d')
  }
  if(status==='불러오는 중'||status==='읽기 실패')return <p>{status}</p>
  return <>
    <div className="row">
      {['#173e69','#ba3249','#08766e'].map((v,i)=><button key={v} className="btn" aria-pressed={color===v} style={{color:v,borderColor:color===v?v:undefined}} onClick={()=>pen(v)}>{['남색','빨강','초록'][i]}</button>)}
      <button className="btn" disabled={!lines.length} onClick={()=>save(lines.slice(0,-1))}>한 획 취소</button>
    </div>
    <svg className="ink-paper" viewBox="0 0 500 540" aria-label="손글씨 연습장"
      onPointerDown={e=>{
        if(e.pointerType==='touch'||current.current)return
        e.currentTarget.setPointerCapture(e.pointerId)
        current.current={id:e.pointerId,d:'M'+point(e)+'l0.1 0'}
      }}
      onPointerMove={e=>{
        if(current.current?.id!==e.pointerId)return
        current.current.d+='L'+point(e)
        preview.current?.setAttribute('d',current.current.d)
      }} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
      <g fill="none" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
        {lines.map((line,i)=><path key={i} d={line.d} stroke={line.color}/>)}
        <path ref={preview} stroke={color}/>
      </g>
    </svg>
    <small>{status} · S펜이나 마우스로 쓰세요.</small>
  </>
}

export function Notebook(){
  const {pathname}=useLocation()
  const parts=pathname.split('/')
  const state=useProgress()
  const [id,select]=useState('')
  const last=useRef<{unit:string,page:number}|null>(null)
  const [page,turn]=useState(1)
  const [unit,load]=useState<Unit>()
  const [topics,list]=useState<{id:string,title:string}[]>([])
  const [side,flip]=useState(false)
  useEffect(()=>{
    if(!id)return
    loadManifest().then(m=>list(orderedUnits(m)))
    let active=true
    loadUnit(id).then(v=>{if(active)load(v)})
    return ()=>{active=false}
  },[id])
  if(!state)return null
  const practice=parts[1]==='exams'&&parts[2]==='practice'?practices.find(s=>s.id===parts[3]):undefined
  const exam=parts[1]==='exams'&&parts[2]==='ebsi'?lookupQuestion(parts[3],Number(parts[4])):
    practice && 'source' in practice ? practice.source : undefined
  const examUnit=exam?.studyUnit
  const suggested=['learn','workbook'].includes(parts[1])?parts[2]:
    examUnit&&/^\d+-\d+$/.test(examUnit)?'unit-'+examUnit:practice?.unit
  if(!id)return <button className="btn btn-primary jot" onClick={()=>{const target=suggested||last.current?.unit||state.lastPosition?.unitId||'unit-0-1';turn(last.current?.unit===target?last.current.page:1);select(target)}}>✎ 내 필기</button>
  return <aside className="notepad" aria-label="내 필기" style={side?{left:0,right:'auto'}:undefined}>
    <div className="row"><strong>내 필기</strong><button className="btn" onClick={()=>flip(!side)}>좌우 이동</button><button className="btn" onClick={()=>{last.current={unit:id,page};select('')}}>닫기</button></div>
    <select aria-label="필기 단원" value={id} onChange={e=>{select(e.target.value);turn(1)}}>
      {topics.map(u=><option key={u.id} value={u.id}>{u.title}</option>)}
    </select>
    <details key={id}>
      <summary>개념 다시 보기 · 빠뜨린 조건 찾기</summary>
      <div style={{maxHeight:'36dvh',overflow:'auto'}} className="step-read">
        {unit?.id===id && <>
          <ExampleList unit={unit} exam={suggested===id ? exam : undefined} practiceTopic={suggested===id ? practice?.id : undefined}/>
          <FoundationList unit={unit}/>
        </>}
        {sets.filter(s=>s.unit===id).map(s=><details key={s.id}><summary>{s.title}</summary><PracticeDiagram id={s.id}/>{s.tip}</details>)}
        {unit?.id===id&&unit.stages.filter(s=>s.key==='prerequisite'||s.key==='concept'||s.key==='advanced').map(s=><section key={s.key}><h3>{s.label}</h3>
          {s.steps.map((a,i)=>a.type==='question'?null:<details key={i}><summary>{a.title}</summary><Markdown md={a.md}/></details>)}
        </section>)}
      </div>
    </details>
    <textarea aria-label="개념 필기" rows={5} placeholder="내 말로 설명해 보세요. 막혔다면 빠뜨린 조건과 다음에 확인할 점을 덧붙여 보세요." value={state.units[id]?.note??''} onChange={e=>progress.setNote(id,e.target.value)}/>
    <small>{progress.saveStatus==='error'?'저장 실패 · 기기 공간을 확인하세요':'단원 메모 · 이 기기에 저장'}</small>
    <div className="row"><button className="btn" disabled={page===1} onClick={()=>turn(page-1)}>이전</button>손글씨 {page}쪽<button className="btn" onClick={()=>turn(page+1)}>다음 쪽</button></div>
    <Paper key={id+'-'+page} name={state.uid+'/'+id+'/'+page}/>
  </aside>
}
