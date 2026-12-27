import { useEffect, useRef, useState } from 'react'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import solutionOffsets from '../../../content/ebsi/solutions.json'

GlobalWorkerOptions.workerSrc = pdfWorker

// Keep a single paper open while moving between questions in the same exam.
function openPaper(url: string) {
  return getDocument({ url, withCredentials: false, disableRange: true })
}

function solutionPosition(code: string, no: number) {
  return (solutionOffsets as Record<string, number[][]>)[code][no - 1]
}

export default function EbsiPaper({ url, page: initialPage, box, label, solution }: {
  url: string
  page?: number
  box?: readonly [number, number, number]
  label: string
  solution?: {code:string;number:number}
}) {
  const position = solution && solutionPosition(solution.code, solution.number)
  const page = position?.[0] ?? initialPage ?? 1
  const [whole, setWhole] = useState(false)
  const [zoom, setZoom] = useState(!!position)
  const [attempt, retry] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [currentPage, turn] = useState(page)
  const [pages, count] = useState(0)
  const doc = useRef<ReturnType<typeof openPaper> | null>(null)
  const holder = useRef<HTMLDivElement>(null)
  const number = box ? page : currentPage
  const [left, top, bottom] = !whole && box ? box : [0, 0, 1000]
  const x = position?.[1], y = position?.[2]
  useEffect(() => {
    const task = openPaper(url)
    doc.current = task
    return () => { void task.destroy() }
  }, [url, attempt])
  useEffect(() => {
    let canceled = false
    let cancelRender: (() => void) | undefined
    setStatus('loading')
    holder.current?.replaceChildren()
    async function show() {
      const pdf = await doc.current!.promise
      if (canceled) return
      count(pdf.numPages)
      const sheet = await pdf.getPage(number)
      if (canceled) return
      const sheetWidth = sheet.getViewport({scale: 1}).width
      const width = left ? 0.418 : 1
      const viewport = sheet.getViewport({scale: (left ? 1440 : 2000) / (width * sheetWidth)})
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(width * viewport.width)
      canvas.height = Math.ceil((bottom - top) * viewport.height / 1000)
      canvas.setAttribute('aria-label', label + ' ' + number + '쪽')
      canvas.setAttribute('role', 'img')
      const task = sheet.render({
        canvas, viewport,
        transform: [1, 0, 0, 1, -left * viewport.width / 1000, -top * viewport.height / 1000],
      })
      cancelRender = () => task.cancel()
      await task.promise
      if (canceled) return
      if (number === page && x && y) {
        const context = canvas.getContext('2d')!
        context.fillStyle = '#05836c'
        context.fillRect(x * canvas.width / 1000 - 18, y * canvas.height / 1000 - 4, 10, 32)
      }
      holder.current?.replaceChildren(canvas)
      holder.current?.scrollTo(0, 0)
      setStatus('ready')
    }
    show().catch(() => { if (!canceled) setStatus('failed') })
    return () => { canceled = true; cancelRender?.() }
  }, [url, number, left, top, bottom, attempt, page, x, y])

  function focusExplanation() {
    const el = holder.current
    if (!el || !x || !y) return
    el.scrollTo(x * el.scrollWidth / 1000 - Math.max(26, (el.clientWidth - 540) / 2),
      y * el.scrollHeight / 1000 - 24)
  }
  useEffect(() => {
    if (status === 'ready' && number === page && position) focusExplanation()
    else holder.current?.scrollTo(0, 0)
  }, [status, number, page, position, zoom])
  return <section className="eb-paper" aria-label={label}>
    <div className="eb-tools">
      <span>{number}쪽</span>
      {box ? <button onClick={() => setWhole(!whole)}>{whole ? '문항만' : '전체 쪽'}</button> :
        <><button disabled={number === 1} onClick={() => turn(number - 1)}>이전 쪽</button>
          <button disabled={number >= pages} onClick={() => turn(number + 1)}>다음 쪽</button></>}
      {position && <button onClick={() => {turn(page); setZoom(true); focusExplanation()}}>해설 위치로</button>}
      <button aria-pressed={zoom} onClick={() => setZoom(!zoom)}>{zoom ? '폭 맞춤' : '확대'}</button>
      <a href={url + '#page=' + number} target="_blank" rel="noreferrer">EBSi 원문 ↗</a>
    </div>
    {status === 'loading' && <p className="center-msg" role="status">EBSi에서 {label}를 불러오고 있어요…</p>}
    {status === 'failed' && <div className="notice notice-warn" role="alert">
      <p>자료를 불러오지 못했어요. <a href={url + '#page=' + number} target="_blank" rel="noreferrer">원문 {number}쪽 열기 ↗</a></p>
      <button className="btn" onClick={() => retry(attempt + 1)}>다시 불러오기</button>
    </div>}
    <div ref={holder} className={'eb-sheet' + (zoom ? ' enlarged' : '') + (position ? ' eb-answer-sheet' : '')} />
  </section>
}
