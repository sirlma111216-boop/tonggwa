import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import chem from '../content/variants/chem.mjs'
import earth from '../content/variants/earth.mjs'
import life from '../content/variants/life.mjs'

const read = name=>JSON.parse(readFileSync(new URL('../content/'+name+'.json',import.meta.url)))

// A topic slug is also the permanent progress and classroom key. Do not renumber it.
export function buildVariants(out) {
  const catalog = read('variants/catalog')
  const refs = new Set(read('ebsi/rounds').flatMap(r=>r.questions.map((_,i)=>r.code+'/'+(i+1))))
  const groups = new Map()
  for(const bank of [earth,chem,life]) for(const [ref,items] of Object.entries(bank)){
    if (!refs.has(ref) || groups.has(ref) || items.length!==3) throw Error('변형 묶음 확인 '+ref)
    groups.set(ref,items)
  }
  const dir = join(out,'variants')
  mkdirSync(dir,{recursive:true})
  const prompts = new Set()
  const figures = new Set()
  for(const [slug,ref] of Object.entries(catalog)){
    const items = groups.get(ref)
    if (!items || !/^[a-z]+$/.test(slug)) throw Error('변형 출처 확인 '+slug)
    const answers = {}
    const questions = items.map(({ref:source,prompt,choices,key,explanation,figure},index)=>{
      const id = 'practice-'+slug+'-'+(index+1)
      if(source!==ref || prompts.has(prompt) || new Set(choices).size!==5 || choices.some(v=>!v) ||
        ![1,2,3,4,5].includes(key) || !explanation || !prompt) throw Error('변형 문항 확인 '+id)
      prompts.add(prompt)
      let image
      if(figure){
        const hash = createHash('sha256').update(figure.body).digest('hex').slice(0,12)
        if(figures.has(hash)) throw Error('변형 그림 중복 '+id)
        figures.add(hash)
        const name = slug+'-'+hash+'.svg'
        writeFileSync(join(dir,name),figure.body)
        image = {src:'/content/variants/'+name,caption:figure.caption}
      } else if (!/^\|[-: ]+\|/m.test(prompt)) throw Error('그림 또는 표 확인 '+id)
      answers[id] = {answer:key-1,why:explanation}
      return {id,prompt,choices,image}
    })
    writeFileSync(join(dir,slug+'.json'),JSON.stringify(questions))
    writeFileSync(join(dir,slug+'-answers.json'),JSON.stringify(answers))
    groups.delete(ref)
  }
  if(groups.size) throw Error('목록 누락 '+[...groups.keys()].join(', '))
  console.log('기출 변형',prompts.size,'문항 / 그림',figures.size,'개')
}
