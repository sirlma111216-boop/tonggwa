import catalog from '../../../content/variants/catalog.json'
import {lookupQuestion} from './ebsi'
import {sets} from './practiceBank'
import type {ProgressState} from '../../services/progress/types'

export const levels = ['기본 적용','조건 바꾸기','종합 추론']
export const variants = Object.entries(catalog).map(([id,ref])=>{
  const [code,n]=ref.split('/')
  const source=lookupQuestion(code,Number(n))!
  return {
    id, source, title:source.title, unit:'unit-'+source.studyUnit,
    items:levels.map((_,i)=>({id:'practice-'+id+'-'+(i+1)})),
  }
})
export type VariantSeries = typeof variants[number]
export const topics = [...sets,...variants]
export type Topic = typeof topics[number]
export const practiceCount=topics.reduce((n,s)=>n+s.items.length,0)
export const practiceUrl=(s:Topic,i=0)=>`/exams/practice/${s.id}/${i+1}`

export function resumeUrl(s:Topic, records:ProgressState['exams']){
  const fresh=s.items.findIndex(q=>!records[q.id])
  const missed=s.items.findIndex(q=>records[q.id]?.correct===false)
  return practiceUrl(s,fresh>=0?fresh:Math.max(0,missed))
}

export function remaining(records:ProgressState['exams'],unit?:string|null){
  return topics.filter(s=>!unit||s.unit===unit).flatMap(s=>
    s.items.flatMap((q,i)=>records[q.id]?[]:[practiceUrl(s,i)]))
}
