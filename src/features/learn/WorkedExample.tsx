import { useState } from 'react'
import type { StudyExample, Unit } from '../../content/types'
import { Markdown } from './Markdown'
import { lookupQuestion, questionPath } from '../exams/ebsi'
import {practiceUrl, variants} from '../exams/practiceTopics'
import './WorkedExample.css'

type Props = {example:StudyExample; embedded?:boolean; hideExam?:boolean}

// The selected statements determine only the option number, never whether it is correct.
function ChoicePractice({statements,options}:NonNullable<StudyExample['choicePractice']>) {
  const [marks,setMarks]=useState<boolean[]>([])
  const letters=['ㄱ','ㄴ','ㄷ']
  const picked=letters.filter((_,i)=>marks[i]).join('')
  const index=options.indexOf(picked)
  const numbers='①②③④⑤'
  return <fieldset className="worked-choices">
    <legend>옳다고 생각한 문장을 모두 표시하세요.</legend>
    {statements.map((text,i)=><label key={i}>
      <input type="checkbox" checked={!!marks[i]} onChange={()=>
        setMarks(prev=>letters.map((_,j)=>i===j?!prev[j]:prev[j]))}/>
      <span>{letters[i]}. {text}</span>
    </label>)}
    <div className="worked-options">{options.map((o,i)=>
      <span key={o} data-match={index===i}>{numbers[i]} {[...o].join(', ')}</span>)}</div>
    <p role="status">{!picked?'표시한 조합이 어느 번호인지 확인할 수 있어요.':
      index<0?'이 조합은 선택지에 없어요. 문장을 다시 살펴보세요.':
        [...picked].join(', ')+' 조합은 '+numbers[index]+'이에요. 맞는지는 풀이에서 확인하세요.'}</p>
  </fieldset>
}

export function WorkedExample({example, embedded, hideExam}:Props) {
  const {stage, title, concept, problem, image, solution, check, relatedExam} = example
  const practice = !hideExam && example.practiceTopic ? variants.find(s=>s.id===example.practiceTopic) : undefined
  const [code, no] = relatedExam?.split('/') ?? []
  const ref = code && lookupQuestion(code, Number(no))
  const more = hideExam ? [] : example.focusExams?.slice(1) ?? []
  return <article className="worked">
    {!embedded && <>
      <div className="worked-level">{stage==='concept'?'개념 적용':'심화 예제'}</div>
      <h2>{title}</h2>
    </>}
    <Markdown md={concept} plain/>
    <div className="worked-task">
      <strong className="worked-label">먼저 생각해 봐요</strong>
      <Markdown md={problem} plain/>
      {image && <figure>
        <a href={image.src} target="_blank" rel="noreferrer" title="그림 크게 보기">
          <img src={image.src} alt={image.caption}/>
        </a>
        <figcaption>{image.caption}</figcaption>
      </figure>}
      {example.choicePractice && <ChoicePractice key={title} {...example.choicePractice}/>}
    </div>
    <details className="worked-solution">
      <summary>풀이 과정 확인하기</summary>
      <Markdown md={solution} plain/>
      <p className="worked-check"><strong>필기할 때 꼭 짚을 점</strong>{check}</p>
      {practice && <p><a href={practiceUrl(practice)} className="btn" target="_blank" rel="noreferrer">이 방법으로 변형 3문항 풀기 ↗</a></p>}
      {ref && !hideExam && <a href={questionPath(ref)} className="worked-exam" target="_blank" rel="noreferrer">
        비슷한 학력평가 풀기 ↗<span>{code.slice(0,4)}년 {Number(code.slice(4))}월 {no}번 · {ref.title}</span>
      </a>}
      {more.length>0 && <details className="worked-more">
        <summary>같은 개념으로 더 풀기 · {more.length}문항</summary>
        {more.map(key=>{
          const [yearMonth,n]=key.split('/')
          const q=lookupQuestion(yearMonth,Number(n))
          return q && <a className="worked-exam" key={key} href={questionPath(q)} target="_blank" rel="noreferrer">
            {yearMonth.slice(0,4)}년 {Number(yearMonth.slice(4))}월 {n}번 ↗<span>{q.title}</span>
          </a>
        })}
      </details>}
    </details>
  </article>
}

export function ExampleList({unit, questionId, exam, exactOnly, practiceTopic}:{unit:Unit; practiceTopic?:string; exactOnly?:boolean; questionId?:string; exam?:{title:string;code:string;number:number}}) {
  const ref = exam && exam.code+'/'+exam.number
  const pool = [...(unit.examples ?? [])]
  if (ref) pool.push(...(unit.examExtras?.filter(e=>e.focusExams?.includes(ref)) ?? []))
  const examples = pool.filter(e=>{
    if (exactOnly && ref) return e.focusExams?.includes(ref)
    return !questionId || e.questionIds.includes(questionId)
  })
  if (!examples?.length) return null
  const priority = (e:StudyExample) => {
    if (practiceTopic && e.practiceTopic===practiceTopic) return 5
    if (!exam || !ref) return 0
    if (e.focusExams?.includes(ref)) return e.choicePractice ? 4 : 3
    if (e.relatedExam===ref) return 2
    return e.examTopics?.includes(exam.title) ? 1 : 0
  }
  if (exam) examples.sort((a,b)=>priority(b)-priority(a))
  return <div className="worked-list">
    {examples.map(ex=><details key={ex.title}>
      <summary><span>{priority(ex)===5?'그림 예제':priority(ex)?'이 주제':questionId?'비슷한 예제':ex.choicePractice?'보기 연습':ex.stage==='concept'?'개념':'심화'}</span>{ex.title}</summary>
      <WorkedExample example={ex} embedded hideExam={!!exam}/>
    </details>)}
  </div>
}

export function FoundationList({unit}:{unit:Unit}) {
  if (!unit.foundations?.length) return null
  return <details className="foundation-index">
    <summary>기출 전에 짚어 볼 중학·확장 개념 · {unit.foundations.length}개</summary>
    <div className="worked-list">
      {unit.foundations.map(card=>{
        const refs=card.refs.map(key=>{
          const [code,no]=key.split('/')
          return lookupQuestion(code,Number(no))
        })
        const first=refs[0]!
        return <details key={first.id}>
          <summary><span>{first.code.slice(0,4)}년 {Number(first.code.slice(4))}월</span>{card.title}</summary>
          <div className="worked">
            {card.text}
            <div className="row">{refs.map(q=>q && <a className="worked-exam" key={q.id} href={questionPath(q)} target="_blank" rel="noreferrer">
              {q.code.slice(0,4)}년 {Number(q.code.slice(4))}월 {q.number}번 풀기 ↗
            </a>)}</div>
          </div>
        </details>
      })}
    </div>
  </details>
}
