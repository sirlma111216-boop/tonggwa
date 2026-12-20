import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { loadGoe, loadGoeAnswers } from '../../content/loader';
import type { GoeIndex, GoeItem } from '../../content/types';
import { progress, useProgress } from '../../services/progress/store';

const CIRCLED = ['①', '②', '③', '④', '⑤'];

/**
 * 경기도교육청 평가문항 예시 자료집 40문항.
 * 자료집에 이용 허락 표시가 없어 문항 원문·그림은 싣지 않는다. 문항마다 원문 PDF의 해당 쪽으로 연결하고,
 * 앱에는 분류(단원·행동 영역·자료 형태), 직접 쓴 요약과 힌트, 답 입력·채점만 둔다.
 */
export function GoePage() {
  const [goe, setGoe] = useState<GoeIndex | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>('전체');
  const { hash } = useLocation();
  useEffect(() => {
    loadGoe().then(setGoe).catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  useEffect(() => {
    if (!goe || !hash) return;
    document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: 'start' });
  }, [goe, hash]);

  const behaviors = useMemo(() => (goe ? ['전체', ...new Set(goe.items.map((i) => i.behavior))] : []), [goe]);
  if (error) return <div className="page"><div className="notice notice-bad">{error}</div></div>;
  if (!goe) return <div className="center-msg">문항 목록을 불러오는 중이에요…</div>;

  const shown = goe.items.filter((i) => filter === '전체' || i.behavior === filter);
  // 첫 성취기준의 영역(대단원)별로 묶는다.
  const groups = new Map<string, GoeItem[]>();
  for (const it of shown) {
    const key = it.units[0]?.chapter ?? '기타';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(it);
  }

  return (
    <div className="page page-narrow">
      <p className="crumbs"><Link to="/">시작</Link> › 교육청 예시 문항</p>
      <h1>경기도교육청 예시 {goe.source.itemCount}문항</h1>
      <div className="card">
        <p style={{ marginTop: 0 }}>
          {goe.source.publisher}이 펴낸 「{goe.source.title}」의 수능형 문항이에요. 여러 단원을 한 문제에 묶은 문항이 많아서, 단원 학습을 마친 뒤 실전 연습으로 풀기 좋아요.
        </p>
        <ol className="goe-how">
          <li><strong>원문 열기</strong>를 눌러 자료집의 해당 쪽에서 문제를 풀어요.</li>
          <li>돌아와서 답을 고르고 <strong>채점</strong>을 눌러요. 정답 번호는 채점한 뒤에 보여요.</li>
          <li>틀렸으면 ‘힌트’와 연결된 단원을 다시 봐요.</li>
        </ol>
        <p className="small muted" style={{ margin: 0 }}>
          이 자료집에는 이용 허락 표시가 없어서 문제와 그림은 앱에 싣지 않고 원문으로 연결해요. 아래의 요약·힌트는 이 앱에서 따로 쓴 설명이에요. 원문 파일이 열리지 않으면 ‘경기도교육청 통합과학 평가문항 예시 자료집’으로 검색해 보세요.
        </p>
      </div>

      <div className="goe-filter" role="group" aria-label="행동 영역으로 고르기">
        {behaviors.map((b) => (
          <button key={b} className={`btn${filter === b ? ' btn-primary' : ''}`} onClick={() => setFilter(b)}>
            {b}{b !== '전체' ? ` ${goe.items.filter((i) => i.behavior === b).length}` : ` ${goe.items.length}`}
          </button>
        ))}
      </div>

      {[...groups].map(([chapter, items]) => (
        <section key={chapter} style={{ marginTop: 24 }}>
          <h2 style={{ fontSize: 20 }}>{chapter} · {items.length}문항</h2>
          {items.map((it) => <GoeCard key={it.id} item={it} url={goe.source.url} />)}
        </section>
      ))}
    </div>
  );
}

function GoeCard({ item, url }: { item: GoeItem; url?: string }) {
  const state = useProgress();
  const rec = state?.exams[item.id];
  const [choice, setChoice] = useState<number | null>(null);
  const [answer, setAnswer] = useState<number | null>(null);
  useEffect(() => {
    if (rec) loadGoeAnswers().then((a) => setAnswer(a[item.id]?.choiceIndex ?? null));
  }, [rec, item.id]);

  async function submit() {
    if (choice === null) return;
    const a = await loadGoeAnswers();
    progress.recordExam(item.id, { value: choice, submittedAt: new Date().toISOString(), correct: choice === a[item.id]?.choiceIndex });
  }

  return (
    <article className="card goe-card" id={item.id}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}>{item.number}번 · {item.title}</h3>
        {rec && <span className={`badge ${rec.correct ? 'badge-done' : 'badge-bad'}`}>{rec.correct ? '정답' : '오답'}</span>}
      </div>
      <p className="goe-tags">
        <span className="badge">{item.behavior}</span>
        <span className="badge">{item.dataForm}</span>
        <span className="badge">{item.askForm}</span>
      </p>
      <p style={{ margin: '8px 0' }}>{item.summary}</p>
      <p className="small muted" style={{ margin: 0 }}>
        연결 단원:{' '}
        {item.units.map((u, i) => (
          <span key={u.code}>
            {i > 0 && ' · '}
            {u.id ? <Link to={`/learn/${u.id}`}>{u.title}</Link> : u.code}
          </span>
        ))}
      </p>
      <details className="goe-hint">
        <summary>힌트 보기</summary>
        <p style={{ margin: '8px 0 4px' }}>{item.tip}</p>
        <p className="small muted" style={{ margin: 0 }}>필요한 개념: {item.keyConcepts.join(' · ')}</p>
      </details>
      <div className="goe-answer">
        {url ? (
          <a className="btn" href={`${url}#page=${item.pdfPage}`} target="_blank" rel="noopener noreferrer">원문 열기 (PDF {item.pdfPage}쪽, {item.number}번) ↗</a>
        ) : (
          <span className="small muted">자료집 PDF {item.pdfPage}쪽의 {item.number}번</span>
        )}
        {!rec ? (
          <>
            <span className="goe-choices" role="radiogroup" aria-label={`${item.number}번 답`}>
              {CIRCLED.map((c, i) => (
                <button key={i} role="radio" aria-checked={choice === i} className={`goe-choice${choice === i ? ' on' : ''}`} onClick={() => setChoice(i)}>{c}</button>
              ))}
            </span>
            <button className="btn btn-primary" disabled={choice === null} onClick={submit}>채점</button>
          </>
        ) : (
          <span className={`notice ${rec.correct ? 'notice-ok' : 'notice-bad'}`} style={{ padding: '6px 12px' }}>
            내 답 {CIRCLED[rec.value as number]} · {rec.correct ? '정답이에요' : `정답은 ${answer === null ? '…' : CIRCLED[answer]}`}
          </span>
        )}
      </div>
    </article>
  );
}
