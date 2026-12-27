import { DurableObject } from 'cloudflare:workers'

const encoder=new TextEncoder()
const digest=async (value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))),n=>n.toString(16).padStart(2,'0')).join('')
const send=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}})
const deny=()=>send({error:'denied'},403)
type Report={device:string,at:number,rows:Record<string,number[]>}

export class Classroom extends DurableObject {
  async fetch(request:Request){
    const url=new URL(request.url)
    if(request.method!=='POST'||request.headers.get('Origin')!==url.origin||
      request.headers.get('content-type')!=='application/json'||Number(request.headers.get('content-length')??Infinity)>16000)return deny()
    const db=this.ctx.storage
    const data=await request.json<Record<string,unknown>>().catch(()=>null)
    if(!data)return deny()
    const now=Date.now()
    if(url.pathname==='/api/classroom/report'){
      if(typeof data.key!=='string'||!/^[-a-f0-9]{36}$/.test(data.key)||!data.rows||typeof data.rows!=='object')return deny()
      const device=(await digest(data.key)).slice(0,12)
      const rows:Report['rows']={}
      for(const [name,v] of Object.entries(data.rows)){
        if(!/^(unit-\d+-\d+|practice-[a-z]+|ebsi-20\d{2}(?:0[1-9]|1[0-2])|march|official)$/.test(name)||!Array.isArray(v)||v.length!==4||
          !v.every(n=>Number.isInteger(n)&&n>=0&&n<=10000)||v[1]>v[0]||v[0]+v[2]===0&&v[3]===0)return deny()
        rows[name]=v
      }
      if(!Object.keys(rows).length)return deny()
      const name='report:'+device
      const old=await db.get<Report>(name)
      if(!old&&(await db.list({prefix:'report:',limit:100})).size>=100)return send({},429)
      await db.put(name,{device,rows,at:now})
      return send({device})
    }
    const verifier=await db.get<string>('verifier')
    // Only the fingerprint of a one-time enrollment payload is in source control.
    if(url.pathname==='/api/classroom/enroll'&&!verifier&&typeof data.init==='string'&&
      await digest(data.init)==='ba6a07205375be8add7ff15a5ec29092fc180af32adcd4081dc385f372c32bd3'){
      await db.put('verifier',data.init)
      return send({ok:true})
    }
    if(!verifier||url.pathname!=='/api/classroom/view'||typeof data.password!=='string'||data.password.length>128)return deny()
    const ip=await digest(request.headers.get('CF-Connecting-IP')??'local')
    const bucket='attempt:'+ip
    const prev=await db.get<{start:number,count:number}>(bucket)
    const rate=prev&&now-prev.start<300000?prev:{start:now,count:0}
    if(rate.count>=6)return send({},429)
    await db.put(bucket,{...rate,count:rate.count+1})
    const key=await crypto.subtle.importKey('raw',encoder.encode(data.password),'PBKDF2',false,['deriveBits'])
    const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:100000,salt:encoder.encode(verifier.slice(0,64))},key,256)
    const expected=Uint8Array.from(verifier.slice(64).match(/../g)!,v=>parseInt(v,16))
    if(!crypto.subtle.timingSafeEqual(bits,expected))return deny()
    await db.delete(bucket)
    return send(Array.from((await db.list<Report>({prefix:'report:'})).values()))
  }
}
