import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createServer } from 'vite';

const json = async path => JSON.parse(await readFile(new URL('../' + path, import.meta.url), 'utf8'));
const rounds = await json('content/ebsi/rounds.json');
const keys = await json('content/ebsi/keys.json');

test('2018~2026 고1 학평 36회가 최신순이며 755문항에 모두 5지선다 정답이 있다', () => {
  const expected = [];
  for (let year = 2018; year <= 2026; year++) {
    for (const month of ['03', '06', '09', year < 2024 ? '11' : '10']) expected.push(year + month);
  }
  assert.deepEqual(Object.keys(keys).sort(), expected);
  assert.deepEqual(rounds.map(r => r.code), expected.reverse());
  assert.equal(rounds.flatMap(r => r.questions).length, 755);
  for (const { code, questions } of rounds) {
    assert.equal(questions.length, code < '202506' ? 20 : 25, code);
    assert.match(keys[code], /^[1-5]+$/, code);
    assert.equal(keys[code].length, questions.length, code);
  }
});

test('기존 해설 6회분과 EBSi 채점표가 문항별로 일치한다', async () => {
  const { exams } = await json('content/march/editorial.json');
  assert.deepEqual(exams.map(e => e.code).sort(), ['2503', '2506', '2509', '2603', '2606', '2609']);
  for (const exam of exams) assert.equal(keys['20' + exam.code], exam.keys, exam.code);
});

test('문제지·해설지·정답 이미지는 각 회차의 고유한 EBSi 공식 자료를 가리킨다', () => {
  assert.equal(new Set(rounds.map(r => r.paperId)).size, rounds.length);
  const files = {
    paper: /^go1\/g_sci_mun_\w+\.pdf$/,
    solution: /^go1\/g_sci_hsj_\w+\.pdf$/,
    answer: /^mobile\/h1_\w+\.(png|jpg)$/,
  };
  // 시험 명칭과 EBSi 자료의 시행 월이 다른 회차.
  const archiveMonth = { '202109': '202108', '202311': '202312' };
  const urls = new Set();
  for (const round of rounds) {
    const { code, paperId, title } = round;
    assert.match(paperId, /^\d+$/, code);
    assert.ok(title.startsWith('고1 ' + Number(code.slice(-2)) + '월 학평'), code);
    const date = new URL(round.paper).pathname.split('/')[3];
    assert.match(date, /^\d{8}$/, code);
    assert.equal(date.slice(0, 6), archiveMonth[code] ?? code, code);
    const prefix = 'https://wdown.ebsi.co.kr/W61001/01exam/' + date + '/';
    for (const [type, pattern] of Object.entries(files)) {
      const url = round[type];
      assert.ok(url.startsWith(prefix), code + ' ' + url);
      assert.match(url.slice(prefix.length), pattern, code + ' ' + url);
      assert.ok(!urls.has(url), url);
      urls.add(url);
    }
  }
});

test('문항은 원본 페이지 순서를 따르고 자르기 좌표는 페이지 안에 있다', () => {
  for (const { code, questions } of rounds) {
    const pages = code < '202506' ? 4 : 6;
    let previous = 0;
    for (const [index, row] of questions.entries()) {
      const id = code + ' ' + (index + 1) + '번';
      assert.equal(row.length, 6, id);
      const [page, left, top, bottom] = row;
      assert.ok([page, left, top, bottom].every(Number.isInteger), id);
      assert.ok(page >= 1 && page >= previous && page <= previous + 1 && page <= pages, id);
      assert.ok(0 <= left && left < 1000 && 0 <= top && top < bottom && bottom <= 1000, id);
      previous = page;
    }
    assert.equal(previous, pages, code);
  }
});

test('교육과정별 560·195문항을 단원·중학 복습·확장으로 분류하고 제목의 길이와 정답 표기를 검사한다', async () => {
  const manifest = await json('public/content/manifest.json');
  const units = new Set(manifest.semesters.flatMap(s => s.chapters.flatMap(c => c.units.map(u => u.id))));
  const counts = {
    2015: { middle: 0, unit: 0, extra: 0 },
    2022: { middle: 0, unit: 0, extra: 0 },
  };
  for (const { code, questions } of rounds) {
    const curriculum = code < '2025' ? 2015 : 2022;
    for (const [index, row] of questions.entries()) {
      const id = code + ' ' + (index + 1) + '번';
      const [, , , , unit, title] = row;
      assert.equal(unit === 'middle', code.endsWith('03'), id);
      const category = ['middle', 'extra'].includes(unit) ? unit : 'unit';
      if (category === 'unit') assert.ok(units.has('unit-' + unit), id + ' ' + unit);
      counts[curriculum][category]++;
      assert.equal(title.trim(), title, id);
      assert.ok(title.length >= 5 && title.length <= 15, id + ' ' + title);
      assert.doesNotMatch(title, /[①②③④⑤<>�\r\n]|정답\s*[:：]|TODO/, id);
    }
  }
  assert.deepEqual(counts[2015], { middle: 140, unit: 398, extra: 22 });
  assert.deepEqual(counts[2022], { middle: 45, unit: 150, extra: 0 });
});

test('755개 문항의 저장 ID와 학습 주소가 고유하고 같은 원문을 다시 찾는다', async () => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true }, logLevel: 'error',
  });
  try {
    const { questions, questionPath, lookupQuestion } = await server.ssrLoadModule('/src/features/exams/ebsi.ts');
    assert.equal(questions.length, 755);
    assert.equal(new Set(questions.map(q => q.id)).size, 755);
    assert.equal(new Set(questions.map(questionPath)).size, 755);
    for (const { code, questions: rows } of rounds) {
      for (const [index, row] of rows.entries()) {
        const number = index + 1;
        const q = lookupQuestion(code, number);
        assert.equal(q.id, 'ebsi-' + code + '-' + number);
        assert.equal(questionPath(q), '/exams/ebsi/' + code + '/' + number);
        assert.deepEqual([q.page, ...q.box, q.unit, q.title], row, q.id);
      }
      assert.equal(lookupQuestion(code, 0), undefined);
      assert.equal(lookupQuestion(code, rows.length + 1), undefined);
    }
    assert.equal(lookupQuestion('000000', 1), undefined);
  } finally {
    await server.close();
  }
});

test('모든 문항의 해설 시작 지점이 실제 해설지 범위에 있다', async () => {
  const positions=await json('content/ebsi/solutions.json');
  assert.deepEqual(Object.keys(positions), Object.keys(keys));
  const secondPage={'202510':21, '202603':16, '202610':18};
  for (const { code, questions } of rounds) {
    assert.equal(positions[code].length, questions.length);
    for (const [i,[page,x,y]] of positions[code].entries()) {
      assert.equal(page, i+1>=secondPage[code]?2:1);
      assert.ok(x>0&&y>0&&x<1000&&y<1000);
    }
  }
});

test('2026년 100문항에는 답을 미리 표시하지 않는 힌트와 풀이가 있다', async () => {
  const hints = new Set(), tips = new Set();
  for(const {code,questions} of rounds.filter(r=>r.code.startsWith('2026'))){
    const guide=await json('content/ebsi/guide-'+code+'.json');
    assert.equal(guide.length,questions.length);
    for(const [hint,tip] of guide) {
      assert.doesNotMatch(hint,/[①②③④⑤]|정답은|TODO/);
      assert.ok(hint.length>8 && tip.length>25);
      hints.add(hint);
      tips.add(tip);
    }
  }
  assert.equal(hints.size,100);
  assert.equal(tips.size,100);
});
