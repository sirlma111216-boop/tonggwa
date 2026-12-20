// 교과서 삽화(public/images/figures/FIG-*.png)를 배치표(content/figures/placements.json)대로 화면에 붙인다.
// - replaces: 원고의 <!-- FIGURE:REF-xx --> 자리(출판사 원본 참고 도판)를 새 그림으로 바꾼다.
// - card: 해당 단계의 카드 본문 끝에 그림을 붙인다.
// - question: 문항의 자료 그림으로 붙인다(제출 전에 보인다. 정답 단서가 없는 그림만 배치표에 넣는다).
// - explanation: 문항 해설 끝에 붙인다(제출 뒤에만 보인다).
import fs from 'node:fs';
import path from 'node:path';

const clean = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').replace(/[[\]]/g, '').trim();

export function loadFigurePlacements(root) {
  const file = path.join(root, 'content', 'figures', 'placements.json');
  if (!fs.existsSync(file)) return null;
  const list = JSON.parse(fs.readFileSync(file, 'utf8'));
  const publicDir = path.join(root, 'public');
  const byId = new Map();
  const replaces = {};
  const authored = {};
  for (const fig of list) {
    if (!/^(FIG|CHART)-\d-\d-\d\d$/.test(fig.id) || byId.has(fig.id)) throw new Error(`figures: 잘못되거나 중복된 ID ${fig.id}`);
    if (!clean(fig.caption)) throw new Error(`figures: 캡션 없음 ${fig.id}`);
    // FIG = 이미지 생성기로 만든 삽화(png), CHART = 수치가 정확해야 해서 코드로 그린 그래프·도식(svg)
    const src = `/images/figures/${fig.id}.${fig.id.startsWith('CHART') ? 'svg' : 'png'}`;
    if (!fs.existsSync(path.join(publicDir, src))) throw new Error(`figures: 그림 파일 없음 ${src}`);
    if (!fig.replaces && !fig.placements?.length) throw new Error(`figures: 배치 없음 ${fig.id}`);
    if (fig.replaces) {
      if (replaces[fig.replaces]) throw new Error(`figures: ${fig.replaces}를 두 그림이 대체함`);
      replaces[fig.replaces] = { src, caption: clean(fig.caption) };
    }
    if (fig.replacesAuthored) authored[fig.replacesAuthored] = { src, caption: clean(fig.caption) };
    for (const p of fig.placements ?? []) {
      if (p.kind === 'question' && p.image) {
        const q = `/images/figures/${p.image}`;
        if (!fs.existsSync(path.join(publicDir, q))) throw new Error(`figures: 문항용 그림 없음 ${q}`);
      }
    }
    byId.set(fig.id, { ...fig, src, caption: clean(fig.caption) });
  }
  return { list: [...byId.values()], replaces, authored };
}

/** 단원 하나에 카드·문항·해설 배치를 적용한다. 자리를 못 찾으면 빌드를 멈춘다. */
export function attachFigures(unit, answers, figures) {
  if (!figures) return 0;
  let n = 0;
  const md = (src, caption) => `![${caption}](${src})`;
  for (const fig of figures.list) {
    for (const p of fig.placements ?? []) {
      if (p.unit !== unit.id) continue;
      const where = `${fig.id} → ${p.unit}/${p.kind}`;
      if (p.kind === 'card') {
        const stage = unit.stages.find((s) => s.key === p.stage);
        if (!stage) throw new Error(`figures: 단계 없음 ${where} ${p.stage}`);
        const matches = stage.steps.filter((s) => s.type !== 'question' && s.title === p.title && (p.part === undefined || p.part === null || s.part === p.part));
        if (matches.length === 0) throw new Error(`figures: 카드 없음 ${where} ${p.stage} "${p.title}" part ${p.part ?? '-'}`);
        const step = matches[0];
        if (step.md.includes(fig.src)) continue;
        step.md = `${step.md.trimEnd()}\n\n${md(fig.src, fig.caption)}`;
        n++;
      } else if (p.kind === 'question') {
        const q = unit.questions[p.qid];
        if (!q) throw new Error(`figures: 문항 없음 ${where} ${p.qid}`);
        const src = p.image ? `/images/figures/${p.image}` : fig.src;
        const caption = clean(p.caption) || fig.caption;
        q.media = [...(q.media ?? []), { src, alt: caption, caption }];
        n++;
      } else if (p.kind === 'explanation') {
        const a = answers[p.qid];
        if (!a) throw new Error(`figures: 해설 없음 ${where} ${p.qid}`);
        if ((a.explanation ?? '').includes(fig.src)) continue;
        a.explanation = `${(a.explanation ?? '').trimEnd()}\n\n${md(fig.src, fig.caption)}`;
        n++;
      } else {
        throw new Error(`figures: 알 수 없는 배치 종류 ${where} ${p.kind}`);
      }
    }
  }
  return n;
}
