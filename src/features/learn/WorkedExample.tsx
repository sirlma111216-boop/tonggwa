import type { StudyExample, Unit } from '../../content/types'
import { Markdown } from './Markdown'
import { lookupQuestion, questionPath } from '../exams/ebsi'
import './WorkedExample.css'

type Props = {example:StudyExample; embedded?:boolean; hideExam?:boolean}

export function WorkedExample({example, embedded, hideExam}:Props) {
  const {stage, title, concept, problem, image, solution, check, relatedExam} = example
  const [code, no] = relatedExam?.split('/') ?? []
  const ref = code && lookupQuestion(code, Number(no))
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
    </div>
    <details className="worked-solution">
      <summary>풀이 과정 확인하기</summary>
      <Markdown md={solution} plain/>
      <p className="worked-check"><strong>필기할 때 꼭 짚을 점</strong>{check}</p>
      {ref && !hideExam && <a href={questionPath(ref)} className="worked-exam" target="_blank" rel="noreferrer">
        비슷한 학력평가 풀기 ↗<span>{code.slice(0,4)}년 {Number(code.slice(4))}월 {no}번 · {ref.title}</span>
      </a>}
    </details>
  </article>
}

export function ExampleList({unit, questionId, exam}:{unit:Unit; questionId?:string; exam?:{title:string;code:string;number:number}}) {
  const examples = unit.examples?.filter(e=>!questionId || e.questionIds.includes(questionId))
  if (!examples?.length) return null
  const priority = (e:StudyExample) => {
    if (!exam) return 0
    if (e.relatedExam===exam.code+'/'+exam.number) return 2
    return e.examTopics?.includes(exam.title) ? 1 : 0
  }
  if (exam) examples.sort((a,b)=>priority(b)-priority(a))
  return <div className="worked-list">
    {examples.map(ex=><details key={ex.title}>
      <summary><span>{priority(ex)?'이 주제':questionId?'비슷한 예제':ex.stage==='concept'?'개념':'심화'}</span>{ex.title}</summary>
      <WorkedExample example={ex} embedded hideExam={!!exam}/>
    </details>)}
  </div>
}
