import {useState} from 'react'
import {Link} from 'react-router-dom'
import {useProgress} from '../../services/progress/store'
import {practiceUrl, resumeUrl, variants} from './practiceTopics'
import './variants.css'

const sections=['과학의 기초','물질과 규칙성','시스템과 상호작용','변화와 다양성','환경과 에너지']

export function VariantShelf({unit}:{unit?:string}){
  const [chapter,select]=useState('')
  const [mode,filter]=useState('all')
  const records=useProgress()?.exams??{}
  const sets=variants.filter(s=>!unit||s.unit===unit)
  if(!sets.length)return null
  const visible=sets.filter(s=>(!chapter||s.unit.startsWith('unit-'+chapter+'-'))&&
    (mode==='all'||s.items.some(q=>mode==='new'?!records[q.id]:records[q.id]?.correct===false)))
  return <section className="variant-shelf">
    <div className="variant-bar">
      <h2>{unit?'이 단원 기출 변형':'학력평가 유형별 연습'}</h2>
      <span>{sets.length}유형 · {sets.flatMap(s=>s.items).length}문항</span>
    </div>
    {!unit && <>
      <p>1번은 기본 적용, 2번은 조건 바꾸기, 3번은 종합 추론이에요. 원하는 번호부터 풀 수 있어요.</p>
      <div className="variant-filters">
        <select aria-label="변형 단원" value={chapter} onChange={e=>select(e.target.value)}>
          <option value="">모든 단원</option>
          {sections.map((label,i)=><option key={label} value={i}>{label}</option>)}
        </select>
        <div role="group" aria-label="풀이 상태">
          {Object.entries({all:'전체',new:'미풀이',wrong:'오답'}).map(([key,label])=>
            <button className="btn" key={key} aria-pressed={mode===key} onClick={()=>filter(key)}>{label}</button>)}
        </div>
      </div>
    </>}
    <div className="variant-grid">
      {visible.map(s=>{
        const q=s.source
        const first=s.items.findIndex(item=>mode==='wrong'?records[item.id]?.correct===false:!records[item.id])
        const href=first<0?resumeUrl(s,records):practiceUrl(s,first)
        return <article className="variant-tile" key={s.id}>
          <div className="variant-meta">{q.code.slice(0,4)}년 {Number(q.code.slice(4))}월 {q.number}번 변형</div>
          <Link className="variant-title" to={href}>{s.title} →</Link>
          <div className="variant-buttons">
            {s.items.map((item,i)=>{
              const result=records[item.id]?.correct
              return <Link key={item.id} className="btn" to={practiceUrl(s,i)}
                data-score={result} aria-label={s.title+' '+(i+1)+'번 '+(result==null?'미풀이':result?'정답':'오답')}>
                {i+1}번 {result==null?'':result?'○':'×'}
              </Link>
            })}
          </div>
        </article>
      })}
    </div>
    {visible.length===0&&<p role="status">{mode==='new'?'이 단원에서 남은 새 문제가 없어요.':'이 범위에서 다시 풀 오답이 없어요.'}</p>}
  </section>
}
