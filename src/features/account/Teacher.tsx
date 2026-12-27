import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {loadManifest,orderedUnits} from '../../content/loader'
import type {Report} from '../../services/progress/report'
import {topics} from '../exams/practiceTopics'
import {rounds} from '../exams/ebsi'

export function Teacher(){
  const [reports,set]=useState<Report[]|null>(null)
  const [message,msg]=useState('')
  const [busy,wait]=useState(false)
  const [titles,label]=useState<Record<string,string>>({})
  useEffect(()=>{loadManifest().then(m=>label(Object.fromEntries([
    ...orderedUnits(m).map(u=>[u.id,u.title]),...topics.map(s=>['practice-'+s.id,'변형 · '+s.title]),
    ...rounds.map(r=>['ebsi-'+r.code,r.label+' 전국연합학력평가']),
    ['march','3월 모의고사 대비'],['official','평가원·교육청 예시']
  ])))},[])
  useEffect(()=>{
    if(!reports)return
    const close=()=>set(null)
    const timer=setTimeout(close,10*60*1000)
    window.addEventListener('pagehide',close)
    return ()=>{clearTimeout(timer);window.removeEventListener('pagehide',close)}
  },[reports])
  return <main className="page page-narrow">
    <Link to="/">← 학생 학습실</Link>
    <h1>교사용 학습 통계</h1>
    {!reports?<form className="card stack" onSubmit={async e=>{
      e.preventDefault()
      const form=e.currentTarget
      const password=new FormData(form).get('password')
      form.reset()
      wait(true);msg('')
      try{
        const res=await fetch('/api/classroom/view',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})})
        if(res.ok)set(await res.json())
        else msg(res.status===429?'5분 뒤 다시 시도해 주세요.':res.status===403?'비밀번호를 확인해 주세요.':'통계 서버에 연결할 수 없습니다.')
      }catch{msg('통계 서버에 연결할 수 없습니다.')}finally{wait(false)}
    }}>
      <label>교사 비밀번호 <input required type="password" name="password" autoComplete="current-password" style={{padding:12,fontSize:18,maxWidth:'100%'}}/></label>
      <button disabled={busy} className="btn btn-primary">{busy?'확인 중…':'통계 보기'}</button>
      <span role="alert">{message}</span>
    </form>:<>
      <button className="btn" onClick={()=>set(null)}>교사 화면 잠그기</button>
      <p>학생의 ‘내 학습 기록’에서 기기 번호를 확인하세요. 마지막 채점 결과를 기준으로 집계하며 10분 후 화면이 잠깁니다.</p>
      {!reports.length&&<p>아직 받은 기록이 없습니다. 학생이 문제를 제출하거나 단계를 마치면 집계됩니다.</p>}
      {reports.map(r=>{
        const entries=Object.entries(r.rows)
        const [total,correct,steps,other]=entries.reduce<number[]>((sum,[,v])=>sum.map((a,i)=>a+v[i]),[0,0,0,0])
        return <section className="card" key={r.device}>
          <h2>기기 {r.device}</h2>
          <p>최근 집계 변경 {new Date(r.at).toLocaleString('ko-KR')}</p>
          <strong>완료 {steps}단계 · 자동 채점 {total}건 · 정답 {correct}건 {total?'('+Math.round(100*correct/total)+'%)':''} · 그 외 활동 {other}건</strong>
          {entries.sort((a,b)=>(b[1][0]-b[1][1])-(a[1][0]-a[1][1])).map(([k,[n,c,d,o]])=><div key={k} style={{padding:'14px 0',borderBottom:'1px solid var(--border)'}}>
            <strong>{titles[k]??k}</strong>
            <div>{d>0&&d+'단계 완료 · '}{o>0&&'기타 활동 '+o+'건 · '}정답 {c}/{n} · 복습할 오답 {n-c}건</div>
            {n>0&&<progress value={c} max={n} style={{width:'100%',accentColor:'var(--accent)'}}/>}
          </div>)}
        </section>
      })}
    </>}
  </main>
}
