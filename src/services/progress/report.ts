import type {ProgressState} from './types'

export type Report={device:string,at:number,rows:Record<string,[number,number,number,number]>}
let timer:number|undefined
let latest:ProgressState|undefined
let active=false
let pending=false

export function scheduleReport(state?:ProgressState){
  if(typeof window==="undefined")return
  if(state) latest=state
  if(!latest)return
  pending=true
  clearTimeout(timer)
  timer=window.setTimeout(upload,700)
}
if(typeof window!=="undefined")window.addEventListener('online',()=>scheduleReport())
if(typeof window!=="undefined")window.addEventListener('pagehide',()=>{if(pending)void upload()})

async function upload(){
  if(active||!latest||!pending)return
  active=true
  pending=false
  try{
    const rows:Report['rows']={}
    const add=(id:string,answers:{correct?:boolean|null}[],done=0)=>{
      const total=answers.filter(a=>typeof a.correct==='boolean').length
      if(answers.length||done)rows[id]=[total,answers.filter(a=>a.correct).length,done,answers.length-total]
    }
    for(const [id,u] of Object.entries(latest.units)){
      add(id,[...Object.values(u.answers),...Object.values(u.activities??{}).filter(a=>a.done),...Object.values(u.transferAnswers??{})],
        Object.values(u.stages).filter(s=>s?.status==='done').length)
    }
    const groups:Record<string,{correct:boolean|null}[]>={}
    for(const [id,a] of Object.entries(latest.exams)){
      const group=id.match(/^(ebsi-20\d{2}(?:0[1-9]|1[0-2]))-[1-9]\d*$/)?.[1]??id.match(/^practice-[a-z]+/)?.[0]??'official'
      ;(groups[group]??=[]).push(a)
    }
    for(const [id,answers] of Object.entries(groups))add(id,answers)
    const march=JSON.parse(localStorage.getItem('tonggwa:march:v1:'+latest.uid)??'null')
    if(march?.attempts) add('march',Object.values(Object.fromEntries(march.attempts.map((a:{questionId:string})=>[a.questionId,a]))))
    if(!Object.keys(rows).length)return
    const name='tonggwa.device.'+latest.uid
    const key=localStorage.getItem(name)??crypto.randomUUID()
    localStorage.setItem(name,key)
    const body=JSON.stringify({key,rows})
    if(localStorage.getItem(name+'.sent')===body)return
    const res=await fetch('/api/classroom/report',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true})
    if(!res.ok)throw Error()
    const {device}=await res.json()
    if(device){
      localStorage.setItem(name+'.sent',body)
      localStorage.setItem(name+'.label',device)
      window.dispatchEvent(new Event('report-saved'))
    }
  }catch{ /* 다음 학습 또는 재접속 때 로컬 기록으로 다시 전송한다. */ }
  finally{active=false;if(pending)scheduleReport()}
}
