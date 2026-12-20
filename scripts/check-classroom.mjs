import {Miniflare,convertV4MiniflareOptions} from 'miniflare'
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import {randomBytes,pbkdf2Sync,createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const salt=randomBytes(32).toString('hex')
const password=randomBytes(12).toString('hex')
const init=salt+pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex')
const script=stripTypeScriptTypes(readFileSync('worker/classroom.ts','utf8')).replace(/[a-f0-9]{64}/,createHash('sha256').update(init).digest('hex'))
const mf=new Miniflare(convertV4MiniflareOptions({workers:[{name:"test",
  modules:true,compatibilityDate:'2026-09-01',
  script:script+"\nexport default {fetch(r,env){return env.CLASSROOM.getByName('home').fetch(r)}}",
  durableObjects:{CLASSROOM:{className:'Classroom',useSQLite:true}}
}]}))
const origin='https://local.test'
const post=(name,data)=>mf.dispatchFetch(origin+'/api/classroom/'+name,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(data)})
try {
  assert.equal((await post('enroll',{init:'invalid'})).status,403)
  assert.equal((await post('enroll',{init})).status,200)
  assert.equal((await post('enroll',{init})).status,403)
  const rows={'unit-0-1':[2,1,1,0]}
  assert.equal((await post('report',{key:crypto.randomUUID(),rows})).status,200)
  assert.equal((await post('view',{password:'invalid'})).status,403)
  const response=await post('view',{password})
  assert.equal(response.status,200)
  assert.deepEqual((await response.json())[0].rows,rows)
  for(let i=0;i<6;i++)await post('view',{password:'wrong'})
  assert.equal((await post('view',{password})).status,429)
  console.log('OK classroom')
}finally{await mf.dispose()}
