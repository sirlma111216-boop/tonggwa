import {RevisionNotice} from '../learn/RevisionNotice'
import {EbsiLink} from '../exams/EbsiPages'
import {PracticeUpdate} from '../exams/Practice'
import {practiceCount} from '../exams/practiceTopics'
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadManifest } from '../../content/loader';
import type { Manifest } from '../../content/types';
import { useAuthUser } from '../../services/auth';
import { unitSummary, useProgress } from '../../services/progress/store';
import { nextTarget } from './guide';

/** 시작 화면: 혼자 학습하는 학생이 ‘지금 할 일’ 버튼 하나만 따라가면 되도록 안내한다. */
export function StartPage() {
  const user = useAuthUser();
  const state = useProgress();
  const [manifest, setManifest] = useState<Manifest | null>(null);
  useEffect(() => {
    loadManifest().then(setManifest);
  }, []);
  if (!manifest) return <div className="center-msg">학습 순서를 불러오는 중이에요…</div>;

  const target = nextTarget(manifest, state);
  const stageKeys = manifest.stageOrder.map((s) => s.key);
  const unitTotal = manifest.semesters.reduce((n, s) => n + s.chapters.reduce((m, c) => m + c.units.length, 0), 0);
  const unitsDone = target ? target.unitsDone : unitTotal;
  const pct = Math.round((unitsDone / unitTotal) * 100);

  return (
    <div className="page page-narrow">
      <RevisionNotice manifest={manifest}/>
      <EbsiLink compact/>
      <PracticeUpdate/>
      <div className="start-hero">
        <section className="card guide-now" aria-labelledby="guide-now-title">
          <p className="muted" style={{ margin: 0 }}>안녕하세요, {user?.displayName}.</p>
          {target ? (
            <>
              <p className="guide-kicker">{target.fresh ? '첫 학습' : '지금 할 일'} · {target.unitNo}/{target.unitTotal}번째 단원</p>
              <h1 id="guide-now-title">{target.unitTitle}</h1>
              <p className="muted" style={{ margin: 0 }}>{target.chapterTitle}</p>
              <ol className="guide-stages" aria-label="이 단원의 일곱 단계">
                {target.stages.map((s, i) => (
                  <li key={s.key} className={s.key === target.stageKey ? 'now' : s.status === 'done' ? 'done' : ''}>
                    <span className="dot">{s.status === 'done' ? '✓' : i + 1}</span>
                    <span className="label">{s.label}</span>
                  </li>
                ))}
              </ol>
              <Link className="btn btn-primary btn-lg guide-go" to={`/learn/${target.unitId}/${target.stageKey}`}>
                {target.fresh ? '학습 시작하기' : `이어서 하기 · ${target.stageNo}단계 ${target.stageLabel}`} →
              </Link>
              <p className="small muted" style={{ margin: '10px 0 0' }}>
                이 버튼만 누르면 돼요. 단계가 끝나면 다음 단계로, 단원이 끝나면 다음 단원으로 이어져요.
              </p>
            </>
          ) : (
            <>
              <p className="guide-kicker">모든 단원 완료</p>
              <h1 id="guide-now-title">{unitTotal}개 단원을 모두 마쳤어요</h1>
              <Link className="btn btn-primary btn-lg guide-go" to="/exams">평가문제 풀기 →</Link>
            </>
          )}
        </section>
        <div className="start-image" aria-hidden="true">
          <img src="/images/home-science-studio.png" alt="" />
        </div>
      </div>

      <details className="card guide-how" open={!target || target.fresh}>
        <summary><h2>이렇게 진행해요</h2><span className="small muted">처음이라면 먼저 읽어 보세요</span></summary>
        <ol>
          <li><strong>초록색 큰 버튼만 따라가요.</strong> 한 화면에 설명 하나 또는 문제 하나만 나와요.</li>
          <li><strong>설명 화면</strong>은 읽고 ‘다음’을 눌러요. 굵은 낱말을 누르면 뜻이 옆에 열려요.</li>
          <li><strong>문제 화면</strong>은 번호를 고르고 ‘확인’을 눌러요. 바로 채점되고 해설이 열려요. 틀려도 괜찮아요. 해설을 읽고 ‘다음’으로 가요.</li>
          <li><strong>막히면</strong> 화면 위의 ‘도움 · 노트’를 눌러 중학교 때 배운 관련 개념을 확인해요.</li>
          <li><strong>그만하고 싶을 때</strong>는 ‘나가기’를 누르거나 창을 닫아도 돼요. 자동으로 저장되고, 같은 브라우저에서 다시 열면 이 화면의 버튼이 멈춘 곳으로 데려다줘요.</li>
        </ol>
        <p className="small muted" style={{ margin: 0 }}>
          한 단원은 <strong>선개념 → 개념 → 개념평가 → 심화개념 → 심화평가 → 수능대비 전략 → 수능대비평가</strong> 일곱 단계예요. 한 번에 다 하지 않아도 되고, 한두 단계씩 나누어 해도 돼요.
        </p>
      </details>

      <section className="card guide-road" aria-labelledby="guide-road-title">
        <div className="guide-road-head">
          <h2 id="guide-road-title">전체 학습 순서</h2>
          <span className="small muted">{unitTotal}개 단원 중 {unitsDone}개 완료</span>
        </div>
        <div className="guide-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
        {manifest.semesters.map((sem) => (
          <div key={sem.id}>
            {sem.chapters.map((c) => (
              <div key={c.id} className="guide-chapter">
                <h3>{c.title}{c.extra ? ' (보충)' : ''}</h3>
                <ul>
                  {c.units.map((u) => {
                    const sum = unitSummary(state?.units[u.id], stageKeys);
                    const now = target?.unitId === u.id;
                    return (
                      <li key={u.id} className={now ? 'now' : sum.status}>
                        <Link to={`/learn/${u.id}`}>
                          <span className="mark">{sum.status === 'done' ? '✓' : now ? '▶' : ''}</span>
                          <span className="title">{u.title}</span>
                          <span className="small muted">{now ? '지금 여기' : sum.status === 'done' ? '완료' : sum.status === 'in_progress' ? `${sum.done}/${sum.total}단계` : ''}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        ))}
        <p className="small muted" style={{ margin: '12px 0 0' }}>위에서 아래로 순서대로 공부하는 것을 권해요. 다시 보고 싶은 단원은 눌러서 열 수 있어요.</p>
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2>따로 해 볼 수 있는 것</h2>
        <ul className="guide-extra">
          <li><Link to="/march">3월 모의고사 대비</Link><span className="small muted"> · 중학 과학 기출 57문항을 5문제씩 풀고 복습해요</span></li>
          <li><Link to="/exams">내신 유형 변형 {practiceCount}문항 · 평가원 공식 예시 {manifest.stats.kiceQuestions}문항</Link><span className="small muted"> · 단원 학습을 마친 뒤 풀어 보세요</span></li>
          <li><Link to="/goe">경기도교육청 예시 40문항</Link><span className="small muted"> · 여러 단원을 묶은 수능형 문항을 원문에서 풀고 여기서 채점해요</span></li>
          <li><Link to="/record">내 학습 기록</Link><span className="small muted"> · 지금까지 푼 문제와 결과를 봐요</span></li>
        </ul>
      </section>

      <p className="small muted" style={{ marginTop: 18 }}>
        교재 검토본 {manifest.contentVersion} ({manifest.sourceDate}) · 성취기준 {manifest.stats.standards}개 · 학습 묶음 {manifest.stats.units}개 · 문항 {manifest.stats.questions}개 · 평가원 공식 예시 {manifest.stats.kiceQuestions}문항
      </p>
    </div>
  );
}
