// 교재 마크다운(content/source/교재)을 학생용 JSON(public/content)으로 변환한다.
// - 본문·문항은 units/<unitId>.json, 정답·해설은 answers/<unitId>.json 으로 분리한다.
// - 평가원 공식 예시 37문항은 exams/kice.json(원문) + exams/kice-solutions.json(해설)으로 분리한다.
// - 교재_구성과문항색인.json 과 대조하여 문항 ID 누락·중복이 있으면 실패한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFoundations } from './build-foundations.mjs';
import { preparePrerequisite } from './build-prerequisites.mjs';
import { buildVariants } from './build-variants.mjs';
import { attachExamples } from './study-examples.mjs';
import { renew } from './renew-assessments.mjs';
import { enrichUnit } from './enrich.mjs';
import { attachConceptJourney } from './concept-journey.mjs';
import { attachQuestionMedia } from './question-media.mjs';
import { attachFigures, loadFigurePlacements } from './figures.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'content', 'source', '교재');
const IDX = path.join(ROOT, 'content', 'source', 'index');
const OUT = path.join(ROOT, 'public', 'content');
const INTERACTIVES = path.join(ROOT, 'content', 'interactives');
const activityStats = { authored: 0, textOnly: 0 };
const FIGURES = JSON.parse(fs.readFileSync(path.join(IDX, 'figures.json'), 'utf8'));
const figureUse = new Set();
// 새 교과서 삽화 배치표. replaces 가 있으면 원고의 REF 원본 도판 자리를 새 그림으로 바꾼다.
const NEW_FIGURES = loadFigurePlacements(ROOT);
const figureStats = { replaced: 0, attached: 0 };

const STAGES = [
  { key: 'prerequisite', label: '선개념', heading: '1. 선개념', kind: 'read' },
  { key: 'concept', label: '개념', heading: '2. 개념', kind: 'read' },
  { key: 'concept_check', label: '개념평가', heading: '3. 개념평가', kind: 'check' },
  { key: 'advanced', label: '심화개념', heading: '4. 심화개념', kind: 'read' },
  { key: 'advanced_check', label: '심화평가', heading: '5. 심화평가', kind: 'check' },
  { key: 'strategy', label: '수능대비 전략', heading: '6. 수능대비 전략', kind: 'read' },
  { key: 'exam_check', label: '수능대비평가', heading: '7. 수능대비평가', kind: 'check' },
];

const CHAPTER_FILES = [
  { file: '01_과학의기초.md', chapter: 'ch1', semester: 1 },
  { file: '02_물질과규칙성.md', chapter: 'ch2', semester: 1 },
  { file: '03_시스템과상호작용.md', chapter: 'ch3', semester: 1 },
  { file: '04_변화와다양성.md', chapter: 'ch4', semester: 2 },
  { file: '05_환경과에너지.md', chapter: 'ch5', semester: 2 },
  { file: '06_과학과미래사회.md', chapter: 'ch6', semester: 2 },
  { file: '07_도판으로익히는풀이전략.md', chapter: 'ch7', semester: 1, extra: true },
];

const QID_RE = /^\*\*((?:T[12]-\d\d-\d\d-[PCAS]\d+)|(?:D-[PCAS]\d+))(?:(?:\s*·\s*|\.\s+)([^*.]{1,30}?))?\.\*\*\s*/;
const CIRCLED = ['①', '②', '③', '④', '⑤'];

const read = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const blocks = (md) => md.split(/\n[ \t]*\n/).map((b) => b.trim()).filter(Boolean);

function splitSections(md, level) {
  // returns { preamble, sections: [{ heading, body }] } for headings of the given level (## or ###)
  const marker = '#'.repeat(level) + ' ';
  const lines = md.split('\n');
  const sections = [];
  let preamble = [];
  let cur = null;
  for (const line of lines) {
    if (line.startsWith(marker)) {
      cur = { heading: line.slice(marker.length).trim(), lines: [] };
      sections.push(cur);
    } else if (line.startsWith('#') && /^#{1,6} /.test(line) && line.indexOf(' ') < level) {
      // higher-level heading: stop collecting into current section
      cur = null;
      preamble.push(line);
    } else if (cur) cur.lines.push(line);
    else preamble.push(line);
  }
  return {
    preamble: preamble.join('\n').trim(),
    sections: sections.map((s) => ({ heading: s.heading, body: s.lines.join('\n').trim() })),
  };
}

function rewriteImages(md) {
  return md
    .replace(/<!--\s*FIGURE:(REF-\d+)\s*-->/g, (_, id) => {
      const f = FIGURES[id];
      if (!f) throw new Error(`도판 등록표에 없는 그림 ${id}`);
      figureUse.add(id);
      const redrawn = NEW_FIGURES?.replaces[id];
      if (redrawn) { figureStats.replaced++; return `![${redrawn.caption}](${redrawn.src})`; }
      // alt = 제목|출처종류|ID → 렌더러가 '교과서/하이탑 원본 이미지 · 재제작 필요' 캡션을 그린다
      return `![${f.title}|${f.kind}|${id}](/content/images/references/${id}.png)`;
    })
    // 옛 자체 도해(SCI-AUTH-xx)를 다시 그린 새 그림이 있으면 그 자리에서 바꾼다.
    .replace(/!\[[^\]]*\]\(images\/authored\/(SCI-AUTH-\d+)[^)]*\)/g, (all, id) => {
      const redrawn = NEW_FIGURES?.authored?.[id];
      return redrawn ? `![${redrawn.caption}](${redrawn.src})` : all;
    })
    .replace(/\]\((images\/[^)]+)\)/g, (_, p) => `](/content/${p})`)
    // 편집자용 도해 기록·재구성 지시문은 학생 화면에 넣지 않는다.
    .split(/\n\n+/)
    .filter((block) => !/^\*\*(자료·도해 기록|도해 재구성 지시문)/.test(block.trim()))
    .join('\n\n');
}

function parseChoices(block) {
  if (!block.startsWith('①') || !block.includes('②')) return null;
  const parts = [];
  let rest = block;
  for (let i = 0; i < CIRCLED.length; i++) {
    const idx = rest.indexOf(CIRCLED[i]);
    if (idx < 0) break;
    const next = i + 1 < CIRCLED.length ? rest.indexOf(CIRCLED[i + 1]) : -1;
    const seg = next >= 0 ? rest.slice(idx + 1, next) : rest.slice(idx + 1);
    parts.push(seg.trim());
    if (next < 0) break;
  }
  return parts.length >= 2 ? parts : null;
}

function parseStage(body) {
  // returns { items: [{type:'md',md}|{type:'question',id}], questions: {id: {...}} }
  const bs = blocks(body);
  const items = [];
  const questions = {};
  let cur = null;
  let mdBuf = [];
  const flushMd = () => {
    if (mdBuf.length) {
      items.push({ type: 'md', md: rewriteImages(mdBuf.join('\n\n')) });
      mdBuf = [];
    }
  };
  for (const b of bs) {
    const m = b.match(QID_RE);
    if (m) {
      flushMd();
      cur = { id: m[1], label: m[2] ? m[2].trim() : undefined, prompt: [b.slice(m[0].length)], choices: null };
      questions[cur.id] = cur;
      items.push({ type: 'question', id: cur.id });
      continue;
    }
    if (cur && (b.startsWith('**막혔다면') || b.startsWith('#'))) {
      cur = null;
    }
    if (cur) {
      const ch = parseChoices(b);
      if (ch) cur.choices = ch;
      else if (/^[①②③④⑤]/.test(b)) (cur.choices ||= []).push(b.slice(1).trim()); // 선지가 문단마다 하나씩
      else if (cur.choices) {
        // 선지 뒤에 오는 문단은 문항이 아니라 보충 설명이다. 문항에 붙이면 제출 전에 답의 단서가 보인다.
        cur = null;
        mdBuf.push(b);
      } else cur.prompt.push(b);
    } else {
      mdBuf.push(b);
    }
  }
  flushMd();
  for (const q of Object.values(questions)) {
    q.prompt = rewriteImages(q.prompt.join('\n\n'));
    q.kind = q.choices ? 'choice' : 'short';
    if (!q.choices) delete q.choices;
  }
  return { items, questions };
}

function parseAnswers(body, fullIds) {
  // 형식: "**P1 — 답.** 해설" | "**D-P1. 답.** 해설" | "- **P1:** 답. 해설" | "- **S1 정답 ②.** 해설"
  const out = {};
  const notes = [];
  const lines = [];
  for (const b of blocks(body)) {
    if (/^[-*] /.test(b)) lines.push(...b.split('\n').map((l) => l.replace(/^[-*] /, '').trim()).filter(Boolean));
    else lines.push(b);
  }
  const add = (short, key, explanation) => {
    const full = fullIds.find((id) => id.endsWith('-' + short));
    if (!full) throw new Error(`정답 ${short} 에 해당하는 문항 ID 없음 (${fullIds[0]} …)`);
    key = key.trim().replace(/\.$/, '').trim();
    const circ = CIRCLED.findIndex((c) => key.startsWith(c));
    out[full] = { key, explanation: rewriteImages(explanation.trim()), ...(circ >= 0 ? { choiceIndex: circ } : {}) };
  };
  for (const l of lines) {
    let m = l.match(/^\*\*(?:D-)?([PCAS]\d+)\s*정답\s*([^*]*?)\s*\*\*\s*([\s\S]*)$/);
    if (m) { add(m[1], m[2], m[3]); continue; }
    m = l.match(/^\*\*(?:D-)?([PCAS]\d+):\*\*\s*([\s\S]*)$/);
    if (m) {
      const rest = m[2];
      const i = rest.search(/\.\s/);
      add(m[1], i >= 0 ? rest.slice(0, i) : rest, i >= 0 ? rest.slice(i + 1) : '');
      continue;
    }
    m = l.match(/^\*\*(?:D-)?([PCAS]\d+)(?:\s*[—–-]\s*|\.\s*|:\s*)([\s\S]*?)\*\*\s*([\s\S]*)$/);
    if (m) { add(m[1], m[2], m[3]); continue; }
    if (/^\*\*(?:D-)?[PCAS]\d+/.test(l)) throw new Error(`해석 못 한 정답 줄: ${l.slice(0, 60)}`);
    notes.push(l);
  }
  return { answers: out, notes: rewriteImages(notes.join('\n\n')) };
}

// 한 화면 = 한 스텝. 읽기 단계는 #### 소제목마다 한 카드, 소제목이 길면 몇 문단씩 나눈다(내용은 모두 보존).
// 평가 단계는 문항 하나가 한 카드, 앞뒤 설명(막혔다면 …)은 별도 카드.
const MAX_BLOCKS = { concept: 4, advanced: 4, strategy: 1, prerequisite: 3, concept_check: 3, advanced_check: 3, exam_check: 3 };

// 수능대비 전략의 굵은 표제는 편집 용어라 학생이 처음 보면 무슨 뜻인지 알기 어렵다(예: ‘왜 묻는가?’).
// 본문은 그대로 두고 카드 제목만 무엇을 다루는 카드인지 드러나게 바꾼다.
const STRATEGY_TITLES = {
  '왜 묻는가': '이 단원의 수능형 문항은 무엇을 확인할까?',
  '처음 볼 것': '문제를 받으면 먼저 확인할 것',
  '처음 볼 곳': '문제를 받으면 먼저 확인할 것',
  '적용 조건': '이 풀이 방법이 통하는 조건',
  '반례': '이 방법이 틀리는 경우(반례)',
  '힌트': '막혔을 때 쓰는 힌트',
  '막히면 쓰는 힌트': '막혔을 때 쓰는 힌트',
  '단계 힌트': '막혔을 때 쓰는 단계별 힌트',
};

function chunkBlocks(bs, max) {
  const out = [];
  for (let i = 0; i < bs.length; i += max) out.push(bs.slice(i, i + max));
  return out;
}

function toSteps(items, st, unitTitle) {
  const steps = [];
  const max = MAX_BLOCKS[st.key] ?? 4;
  const lastQuestion = items.map((it) => it.type).lastIndexOf('question');
  for (const [itemIndex, it] of items.entries()) {
    if (it.type === 'question') {
      steps.push({ type: 'question', id: it.id });
      continue;
    }
    // 평가 단계에서 마지막 문항 뒤에 오는 글은 표제가 없어도 보충 설명 카드다.
    const isRemed = it.md.startsWith('**막혔다면') || (st.kind === 'check' && lastQuestion >= 0 && itemIndex > lastQuestion);
    // #### 소제목 단위로 나눈다
    const sections = [];
    let cur = { title: null, blocks: [] };
    for (const b of blocks(it.md)) {
      const h = b.match(/^#### (.+)$/m);
      if (h && b.startsWith('#### ')) {
        if (cur.blocks.length || cur.title) sections.push(cur);
        const rest = b.replace(/^#### .+\n?/, '').trim();
        cur = { title: h[1].trim(), blocks: rest ? [rest] : [] };
      } else cur.blocks.push(b);
    }
    if (cur.blocks.length || cur.title) sections.push(cur);
    for (const sec of sections) {
      // 수능대비 전략의 새 형식(#### 이런 문제가 나와요 …)은 소제목 하나가 한 화면이다. 옛 형식(굵은 표제 문단)은 문단마다 한 화면.
      const parts = chunkBlocks(sec.blocks, st.key === 'strategy' && sec.title ? 4 : max);
      parts.forEach((p, i) => {
        let title = isRemed ? '막혔다면 여기부터 읽어요' : sec.title ?? null;
        let md = p.join('\n\n');
        let fromLabel = false;
        if (isRemed) md = md.replace(/^\*\*막혔다면 여기부터 읽어요\.?\*\*\s*/, '');
        if (!title) {
          // 소제목이 없으면 첫 문단의 굵은 표제(예: **왜 묻는가?**, **처음 볼 것:**)를 카드 제목으로 쓴다.
          // 표제는 문장부호로 끝나거나 뒤에 공백이 와야 한다. "**감염병의 진단**은 …"처럼 조사가 바로 붙으면 본문의 강조이므로 떼지 않는다.
          const lab = md.match(/^\*\*([^*\n]{2,40}?)\*\*(?=\s|$)/);
          if (lab) {
            title = lab[1].replace(/[:：]$/, '').trim();
            if (st.key === 'strategy') title = STRATEGY_TITLES[title.replace(/[?？]$/, '')] ?? title;
            md = md.slice(lab[0].length);
            fromLabel = true;
          } else title = unitTitle ?? st.label;
        }
        const numbered = parts.length > 1 && !fromLabel;
        steps.push({
          type: isRemed ? 'remediation' : 'concept',
          title,
          part: numbered ? i + 1 : undefined,
          parts: numbered ? parts.length : undefined,
          md,
        });
      });
    }
  }
  // 그림만 있는 카드는 다음 카드 앞에 붙인다. 앞뒤 공백도 정리한다.
  const merged = [];
  for (let i = 0; i < steps.length; i++) {
    const sp = steps[i];
    if (sp.type !== 'question') sp.md = sp.md.trim();
    const figOnly = sp.type !== 'question' && /^(!\[[^\]]*\]\([^)]*\)\s*)+$/.test(sp.md);
    const next = steps[i + 1];
    if (figOnly && next && next.type !== 'question') {
      next.md = sp.md + '\n\n' + next.md;
      continue;
    }
    merged.push(sp);
  }
  return merged;
}

function parseChapter(cfg, index, prereqIndex) {
  const md = read(path.join(SRC, cfg.file));
  const titleLine = md.split('\n').find((l) => l.startsWith('# '));
  const chapterTitle = titleLine.slice(2).trim();
  const { preamble, sections } = splitSections(md, 2);
  const units = [];
  let outro = null;
  for (const sec of sections) {
    if (sec.heading.startsWith('편집자')) continue; // 제작 메타데이터: 학생 화면 제외
    if (sec.heading.startsWith('이 영역을 마친 뒤')) {
      outro = rewriteImages(sec.body);
      continue;
    }
    const codeM = sec.heading.match(/\[(10통과\d-\d\d-\d\d)\]\s*$/);
    if (!codeM) throw new Error(`${cfg.file}: 성취기준 코드 없는 ## 제목: ${sec.heading}`);
    const code = codeM[1];
    const rawTitle = sec.heading.replace(/\s*\[10통과[^\]]+\]\s*$/, '').trim();
    const noM = rawTitle.match(/^(\d\d)\s+(.+)$/);
    const title = noM ? noM[2] : rawTitle;
    const no = noM ? Number(noM[1]) : null;
    const idxUnit = index.units.find((u) => u.standard === code && u.source_file === cfg.file);
    if (!idxUnit) throw new Error(`${cfg.file}: 색인에 없는 단원 ${code}`);
    const sub = splitSections(sec.body, 3);
    const goalM = sub.preamble.match(/\*\*도달 목표:\*\*\s*([\s\S]*)/);
    const goal = goalM ? goalM[1].trim() : '';
    const stages = [];
    const questions = {};
    for (const st of STAGES) {
      const s = sub.sections.find((x) => x.heading === st.heading);
      if (!s) throw new Error(`${cfg.file} ${code}: 단계 누락 ${st.heading}`);
      const parsed = parseStage(s.body);
      Object.assign(questions, parsed.questions);
      // The source still groups prerequisite illustrations under the old check headings.
      const sourceStage = st.key === 'prerequisite' ? { ...st, kind: 'check' } : st;
      stages.push({ key: st.key, label: st.label, kind: st.kind, steps: toSteps(parsed.items, sourceStage, title), questionIds: Object.keys(parsed.questions) });
    }
    const ansSec = sub.sections.find((x) => x.heading === '정답과 해설');
    if (!ansSec) throw new Error(`${cfg.file} ${code}: 정답과 해설 누락`);
    const { answers, notes: answerNotes } = parseAnswers(ansSec.body, idxUnit.question_ids);
    // 대조
    const parsedIds = Object.keys(questions).sort();
    const idxIds = [...idxUnit.question_ids].sort();
    if (JSON.stringify(parsedIds) !== JSON.stringify(idxIds)) {
      throw new Error(`${code}: 문항 ID 불일치\n 파싱=${parsedIds}\n 색인=${idxIds}`);
    }
    for (const id of idxIds) if (!answers[id]) throw new Error(`${code}: 정답 없음 ${id}`);
    for (const id of idxIds) {
      const q = questions[id];
      const a = answers[id];
      if (q.kind === 'choice' && a.choiceIndex === undefined) throw new Error(`${id}: 선택형인데 정답 번호 없음 (${a.key})`);
      if (q.kind === 'choice' && a.choiceIndex >= q.choices.length) throw new Error(`${id}: 정답 번호가 선지 범위를 벗어남`);
    }
    const pre = prereqIndex.integrated_science.find((p) => p.code === code) || null;
    units.push({
      id: idxUnit.id,
      code,
      no,
      title,
      goal,
      chapter: { id: cfg.chapter, title: chapterTitle },
      semester: cfg.semester,
      extra: !!cfg.extra,
      sourceFile: cfg.file,
      stages,
      questions,
      prerequisite: pre && { topic: pre.topic, middleUnits: pre.middle_units, summary: pre.prerequisites, boundary: pre.boundary_or_gap },
      answerNotes,
      _answers: answers,
    });
  }
  return { id: cfg.chapter, title: chapterTitle, semester: cfg.semester, extra: !!cfg.extra, intro: rewriteImages(preamble), outro, units };
}

function parseAnswerKey(text) {
  // "3번" | "③ — …" | "③ | 원문: …" → choiceIndex
  const circ = CIRCLED.findIndex((c) => text.includes(c));
  if (circ >= 0) return circ;
  const m = text.match(/([1-5])번/);
  return m ? Number(m[1]) - 1 : -1;
}

function parseKice() {
  const orig = read(path.join(SRC, '08_평가원공식예시원문.md'));
  const top = splitSections(orig, 2);
  const items = [];
  const byId = {};
  // 1) 문제 원문: 페이지 이미지 (2025는 한 페이지에 여러 문항)
  const origSec = top.sections.find((s) => s.heading === '문제 원문');
  for (const s of splitSections(origSec.body, 3).sections) {
    const ids = s.heading.split(',').map((x) => x.trim()).filter((x) => /^KICE-\d{4}-Q\d\d$/.test(x));
    if (!ids.length) continue;
    const img = s.body.match(/\]\((images\/[^)]+)\)/);
    const page = s.body.match(/원본 PDF (\d+)쪽/);
    for (const id of ids) {
      const m = id.match(/^KICE-(\d{4})-Q(\d\d)$/);
      const it = { id, year: Number(m[1]), number: Number(m[2]), image: img ? `/content/${img[1]}` : null, pdfPage: page ? Number(page[1]) : null, sharedPage: ids.length > 1 };
      items.push(it);
      byId[id] = it;
    }
  }
  // 2) 공식 정답과 풀이 출발점
  const solutions = {};
  const startSec = top.sections.find((s) => s.heading.startsWith('공식 정답'));
  for (const s of splitSections(startSec.body, 3).sections) {
    const id = s.heading.trim();
    if (!byId[id]) continue;
    const ans = s.body.match(/\*\*공식 정답:\s*([^*]*)\*\*\s*([^\n]*)/);
    if (!ans) throw new Error(`KICE ${id}: 공식 정답 줄 없음`);
    const choiceIndex = parseAnswerKey(ans[1]);
    if (choiceIndex < 0) throw new Error(`KICE ${id}: 정답 번호 해석 실패 (${ans[1]})`);
    byId[id].topic = ans[2].trim();
    solutions[id] = { key: CIRCLED[choiceIndex], choiceIndex, startMd: rewriteImages(s.body.replace(/\*\*공식 정답:[^\n]*\n?/, '').trim()), md: '' };
  }
  // 3) 09·10 문항별 심층 풀이
  for (const f of ['09_평가원2024_문항별풀이.md', '10_평가원2025_문항별풀이.md']) {
    const md = read(path.join(SRC, f));
    const { sections } = splitSections(md, 2);
    for (const s of sections) {
      const m = s.heading.match(/^(.*)\[(KICE-\d{4}-Q\d\d)\]\s*$/);
      if (!m) continue;
      const id = m[2];
      if (!byId[id]) throw new Error(`해설 ${id}: 08 원문에 없음`);
      byId[id].title = m[1].replace(/^\d\d\s*/, '').trim();
      const ans = s.body.match(/\*\*공식 정답:\s*([^*]*)\*\*/);
      if (ans) {
        const ci = parseAnswerKey(ans[1]);
        if (ci >= 0 && solutions[id] && ci !== solutions[id].choiceIndex) throw new Error(`KICE ${id}: 08과 ${f}의 공식 정답 불일치`);
      }
      solutions[id].md = rewriteImages(s.body);
    }
  }
  for (const it of items) {
    if (!solutions[it.id]) throw new Error(`KICE ${it.id}: 공식 정답 없음`);
    if (!solutions[it.id].md) throw new Error(`KICE ${it.id}: 심층 풀이 없음`);
    if (!it.title) throw new Error(`KICE ${it.id}: 제목 없음`);
  }
  if (items.length !== 37) throw new Error(`평가원 문항 수 ${items.length} ≠ 37`);
  items.sort((a, b) => a.year - b.year || a.number - b.number);
  return { items, solutions, intro: rewriteImages(top.preamble) };
}

function copyImages() {
  const srcImg = path.join(SRC, 'images');
  const dst = path.join(OUT, 'images');
  fs.cpSync(srcImg, dst, { recursive: true });
}

async function main() {
  const index = JSON.parse(read(path.join(IDX, '교재_구성과문항색인.json')));
  const prereqIndex = JSON.parse(read(path.join(IDX, '중학교과학_선수개념_연결색인.json')));
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'units'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'answers'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'exams'), { recursive: true });

  const chapters = CHAPTER_FILES.map((c) => parseChapter(c, index, prereqIndex));
  // 평가원 공식 예시 문항 해설의 ‘연결 학습’ 성취기준 코드로 단원과 문항을 잇는다(수능대비 전략에서 실제 예시를 보여 준다).
  const kice = parseKice();
  const kiceByCode = {};
  for (const it of kice.items) {
    const sol = kice.solutions[it.id];
    const text = [sol?.startMd ?? '', sol?.md ?? ''].join('\n');
    const line = text.split('\n').find((l) => l.includes('연결 학습:')) ?? '';
    for (const m of line.matchAll(/10통과[12]-\d\d-\d\d/g)) (kiceByCode[m[0]] ||= []).push({ id: it.id, year: it.year, number: it.number, title: it.title, topic: it.topic, image: it.image });
  }
  // 경기도교육청 평가문항 예시 자료집(2025.11) 40문항: 문항 원문은 싣지 않는다(이용 허락 표시 없음).
  // 분류·자체 요약·원문 PDF 쪽 번호·정답 번호만 content/goe/items.json 에 두고, 정답은 제출 뒤에만 받도록 파일을 나눈다.
  const goeFile = path.join(ROOT, 'content', 'goe', 'items.json');
  const goe = fs.existsSync(goeFile) ? JSON.parse(read(goeFile)) : null;
  const goeByCode = {};
  if (goe) {
    const knownCodes = new Set(chapters.flatMap((c) => c.units.map((u) => u.code)));
    const seen = new Set();
    if (goe.items.length !== goe.source.itemCount) throw new Error(`goe: 문항 수 ${goe.items.length} ≠ ${goe.source.itemCount}`);
    for (const it of goe.items) {
      if (!/^GOE-2025-Q\d\d$/.test(it.id) || seen.has(it.id)) throw new Error(`goe: 잘못되거나 중복된 ID ${it.id}`);
      seen.add(it.id);
      if (!Number.isInteger(it.answerIndex) || it.answerIndex < 0 || it.answerIndex > 4) throw new Error(`goe: 정답 번호 없음 ${it.id}`);
      if (!Number.isInteger(it.pdfPage) || !it.title || !it.summary || !it.codes?.length) throw new Error(`goe: 필수 항목 누락 ${it.id}`);
      for (const code of it.codes) {
        if (!knownCodes.has(code)) throw new Error(`goe: 단원에 없는 성취기준 ${it.id} ${code}`);
        (goeByCode[code] ||= []).push({ id: it.id, number: it.number, title: it.title, pdfPage: it.pdfPage });
      }
    }
  }
  let totalQ = 0;
  const allIds = new Set();
  const retired = new Set();
  const manifestChapters = [];
  const foundations = buildFoundations(OUT);
  const revisions = {};
  for (const ch of chapters) {
    const units = [];
    for (const u of ch.units) {
      attachQuestionMedia(u, path.join(INTERACTIVES, '..', 'lessons'), path.join(ROOT, 'public'));
      figureStats.attached += attachFigures(u, u._answers, NEW_FIGURES);
      // Match the source index and illustrations before replacing the old diagnostic.
      for (const id of preparePrerequisite(u, NEW_FIGURES)) retired.add(id);
      const st = enrichUnit(u, INTERACTIVES);
      attachConceptJourney(u, path.join(INTERACTIVES, '..', 'lessons'));
      revisions[u.id] = await renew(u, OUT);
      if (foundations[u.id]) u.foundations = foundations[u.id];
      attachExamples(u, OUT);
      activityStats.authored += st.authoredCount;
      for (const sg of u.stages) for (const sp of sg.steps) if (sp.type !== 'question' && !sp.activities) activityStats.textOnly++;
      const { _answers, ...pub } = u;
      if (ch.units[ch.units.length - 1] === u && ch.outro) pub.chapterOutro = ch.outro;
      if (kiceByCode[u.code]?.length) pub.kiceRefs = kiceByCode[u.code];
      if (goeByCode[u.code]?.length) pub.goeRefs = goeByCode[u.code];
      fs.writeFileSync(path.join(OUT, 'units', `${u.id}.json`), JSON.stringify(pub));
      fs.writeFileSync(path.join(OUT, 'answers', `${u.id}.json`), JSON.stringify(_answers));
      const qc = Object.keys(u.questions).length;
      totalQ += qc;
      for (const id of Object.keys(u.questions)) {
        if (allIds.has(id)) throw new Error(`중복 문항 ID ${id}`);
        allIds.add(id);
      }
      units.push({ id: u.id, code: u.code, no: u.no, title: u.title, goal: u.goal, questionCount: qc, extra: u.extra, stageCount: u.stages.length });
    }
    manifestChapters.push({ id: ch.id, title: ch.title, semester: ch.semester, extra: ch.extra, intro: ch.intro, units });
  }
  if (totalQ + retired.size !== index.question_count) throw new Error(`문항 수 ${totalQ} ≠ 색인 ${index.question_count}`);
  const idxSet = new Set(index.question_ids);
  for (const id of retired) if (!idxSet.delete(id)) throw new Error('색인에 없는 선개념 문항 ' + id);
  for (const id of allIds) if (!idxSet.has(id)) throw new Error(`색인에 없는 문항 ${id}`);

  fs.writeFileSync(path.join(OUT, 'exams', 'kice.json'), JSON.stringify({ intro: kice.intro, items: kice.items }));
  fs.writeFileSync(path.join(OUT, 'exams', 'kice-solutions.json'), JSON.stringify(kice.solutions));
  if (goe) {
    const unitByCode = {};
    for (const c of chapters) for (const u of c.units) unitByCode[u.code] ??= { id: u.id, title: u.title, chapter: c.title };
    fs.writeFileSync(path.join(OUT, 'exams', 'goe.json'), JSON.stringify({
      source: goe.source,
      items: goe.items.map(({ answerIndex, ...it }) => ({ ...it, units: it.codes.map((code) => ({ code, ...unitByCode[code] })) })),
    }));
    fs.writeFileSync(path.join(OUT, 'exams', 'goe-answers.json'), JSON.stringify(Object.fromEntries(goe.items.map((it) => [it.id, { choiceIndex: it.answerIndex }]))));
  }

  copyImages();
  // 이미지 경로 검사
  const allJson = fs.readdirSync(path.join(OUT, 'units')).map((f) => read(path.join(OUT, 'units', f))).join('') + read(path.join(OUT, 'exams', 'kice.json'));
  const imgRefs = [...allJson.matchAll(/\/content\/(images\/[^")]+)/g)].map((m) => m[1]);
  for (const r of new Set(imgRefs)) {
    if (!fs.existsSync(path.join(OUT, r))) throw new Error(`깨진 이미지 경로 ${r}`);
  }

  buildVariants(OUT);
  const manifest = {
    revisions,
    contentVersion: index.version,
    sourceDate: index.date,
    generatedAt: new Date().toISOString(),
    stageOrder: STAGES.map(({ key, label, kind }) => ({ key, label, kind })),
    semesters: [
      { id: 1, title: '1학기 · 통합과학1', chapters: manifestChapters.filter((c) => c.semester === 1) },
      { id: 2, title: '2학기 · 통합과학2', chapters: manifestChapters.filter((c) => c.semester === 2) },
    ],
    stats: { standards: index.standards.length, units: allIds.size && chapters.reduce((n, c) => n + c.units.length, 0), questions: totalQ, kiceQuestions: kice.items.length, images: new Set(imgRefs).size },
  };
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`figures used: ${figureUse.size}/${Object.keys(FIGURES).length}`);
  if (NEW_FIGURES) console.log(`new figures: ${NEW_FIGURES.list.length} · REF 대체 ${figureStats.replaced}곳 · 화면 배치 ${figureStats.attached}곳`);
  console.log(`activities: authored=${activityStats.authored} textOnly=${activityStats.textOnly}`);
  console.log(`content OK: units=${manifest.stats.units} standards=${manifest.stats.standards} questions=${totalQ} kice=${kice.items.length} images=${manifest.stats.images}`);
}

await main();
