// 보안 검사: 키 노출, 외부 코드, 위험한 링크, AI 답변에 섞인 코드, 미리보기 서버의 파일 유출
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { request } from 'node:http';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { cleanQuote, esc } from '../src/format.js';

const root = fileURLToPath(new URL('../', import.meta.url)), dist = join(root, 'dist');
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const TEXT = /\.(html|css|m?js|json|md|yml|xml|txt|svg)$|^\.gitignore$/;
const LOOKS_LIKE_KEY = /\b(?:sk|grk?|genrank|ghp|gho|github_pat)[_-][A-Za-z0-9_-]{16,}|Bearer\s+[A-Za-z0-9_.-]{16,}|API_KEY["']?\s*[=:]\s*["']?[A-Za-z0-9_-]{16,}/i;
// 내 컴퓨터에 진짜 키가 있으면 그 값과도 직접 대조한다. 실패해도 키를 출력하지 않는다.
let realKey = process.env.GENRANK_API_KEY;
try { realKey ||= readFileSync(join(root, '.env'), 'utf8').match(/^GENRANK_API_KEY=["']?([^"'\r\n]+)/m)?.[1]; } catch { /* .env가 없으면 모양으로만 찾는다 */ }
const leaks = (s) => LOOKS_LIKE_KEY.test(s) || Boolean(realKey && s.includes(realKey));

let built, pages;
before(() => {
  execFileSync(process.execPath, ['scripts/build.mjs'], { cwd: root });
  built = readdirSync(dist, { recursive: true }).map(String).filter((f) => TEXT.test(f)).map((f) => [f, readFileSync(join(dist, f), 'utf8')]);
  pages = built.filter(([f]) => f.endsWith('.html'));
});

test('보안: 저장소 파일에 API 키가 없다', () => {
  const bad = git('ls-files', '-co', '--exclude-standard', '-z').split('\0').filter((f) => TEXT.test(f)).filter((f) => leaks(readFileSync(join(root, f), 'utf8')));
  assert.deepEqual(bad, []);
});
test('보안: 지난 커밋에도 API 키가 없다', () => assert.equal(leaks(git('log', '-p', '--all', '--no-color')), false));
test('보안: .env는 커밋되지 않는다', () => assert.equal(git('check-ignore', '.env').trim(), '.env'));
test('보안: 배포되는 파일에 키도, 키를 쓰는 코드도 없다', () => {
  assert.deepEqual(built.filter(([, s]) => leaks(s) || /GENRANK_API_KEY|Authorization/.test(s)).map(([f]) => f), []);
});
test('보안: 페이지가 다른 사이트의 스크립트·스타일·그림을 불러오지 않는다', () => {
  assert.ok(pages.length > 30);
  for (const [f, s] of pages) {
    for (const [, url] of s.matchAll(/<(?:script|img|iframe)[^>]*\ssrc="([^"]+)"/g)) assert.doesNotMatch(url, /^(?:https?:)?\/\//, f);
    for (const [tag] of s.matchAll(/<link[^>]*rel="(?:stylesheet|preload)"[^>]*>/g)) assert.doesNotMatch(tag, /href="(?:https?:)?\/\//, f);
  }
});
test('보안: 링크는 https나 사이트 안으로만 가고, 새 창은 noopener로 연다', () => {
  for (const [f, s] of pages) for (const [tag, url] of s.matchAll(/<a\s[^>]*href="([^"]*)"[^>]*>/g)) {
    assert.doesNotMatch(url, /^(?!https:)[a-z][a-z0-9+.-]*:/i, `${f}: ${url}`);
    if (tag.includes('target="_blank"')) assert.match(tag, /rel="noopener"/, f);
  }
});
test('보안: AI 답변에 코드가 섞여 있어도 글자로만 보인다', () => {
  assert.equal(esc(cleanQuote('<img src=x onerror="alert(1)">')), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
});
test('보안: 미리보기 서버가 dist 밖의 파일을 내주지 않고, 깨진 주소에도 멈추지 않는다', async () => {
  const port = 5900 + Math.floor(Math.random() * 90);
  const server = spawn(process.execPath, ['scripts/serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(port) } });
  const get = (path) => new Promise((ok, no) => request({ host: '127.0.0.1', port, path }, (r) => { r.resume(); ok(r.statusCode); }).on('error', no).end());
  try {
    await new Promise((ok, no) => { server.stdout.once('data', ok); server.once('exit', () => no(new Error('서버가 켜지지 않았어요'))); });
    for (const path of ['/..%2f.env', '/..%2fpackage.json', '/%2e%2e%5cpackage.json', '/%']) assert.equal(await get(path), 404, path);
    assert.equal(await get('/'), 200);
  } finally { server.kill(); }
});

// ---- 해커처럼 해 보기 ----
import { grade } from '../src/grade.js';
import { priceDate, parsePrice } from '../src/read.js';
import { questionUrl, safeUrl } from '../src/format.js';
import { readDaily, readRecord, readSeen, readWatch } from '../src/store.js';
import { cleanNames, cleanResults } from '../scripts/validate.mjs';
const { products } = JSON.parse(readFileSync(join(root, 'data/products.json'), 'utf8'));
const EVIL = '"><img src=x onerror=alert(1)>';

test('보안: 진짜 키와 같은 모양(grk_)을 알아본다', () => { assert.ok(LOOKS_LIKE_KEY.test('grk' + '_' + 'a1B2'.repeat(6))); });
test('보안: 일부러 만든 긴 글을 넣어도 화면이 멈추지 않는다', () => {
  const N = 30000;
  for (const t of ['1' + ' '.repeat(N), '1만' + ' '.repeat(N) + 'x', '['.repeat(N), '(['.repeat(N / 2), '[a]('.repeat(N / 4), '1~'.repeat(N / 2), '1,'.repeat(N / 2), '에어팟 프로 3\n'.repeat(N / 9), '2026년 1월 '.repeat(N / 9), '| '.repeat(N / 2)]) {
    const t0 = performance.now(); grade(t, products); priceDate(t + '5만 원'); parsePrice(t); cleanQuote(t);
    assert.ok(performance.now() - t0 < 1500, JSON.stringify(t.slice(0, 12)));
  }
});
test('보안: GenRank.com 응답이 오염돼도 이상한 값은 버린다', () => {
  const now = Date.parse('2026-12-26'), good = { question: { slug: 'a-b', text: '질문', categories: ['c-d'] }, models: [{ model_id: 'm', name: 'AI' }], responses: [{ model_id: 'm', week_start: '2026-12-20', measured_at: '2026-12-19T01:00:00Z', response_text: '답\u202e\u0000' }] };
  const kept = cleanResults([good], ['a-b'], now); assert.equal(kept[0].responses[0].response_text, '답');
  const bad = [{ ...good, question: { ...good.question, slug: EVIL } }, { ...good, question: { ...good.question, categories: [EVIL] } }, { ...good, responses: [{ ...good.responses[0], week_start: EVIL }] }, { ...good, responses: [{ ...good.responses[0], week_start: '9999-01-01' }] }, { ...good, responses: [{ ...good.responses[0], model_id: '모르는 것' }] }, { ...good, models: null }, null, 5, {}];
  for (const b of bad) assert.throws(() => cleanResults([b], ['a-b', EVIL], now), undefined, JSON.stringify(b));
  for (const b of [null, {}, 'x', []]) assert.throws(() => cleanResults(b, ['a-b'], now));
  assert.deepEqual(cleanNames([{ key: 'c-d', name_ko: '분야' }, { key: EVIL, name_ko: 'x' }, null], new Set(['c-d'])), { 'c-d': '분야' });
});
test('보안: 링크 주소에 코드를 넣어도 따옴표 밖으로 나오지 않는다', () => {
  assert.doesNotMatch(questionUrl(EVIL), /["<>]/);
  for (const u of ['javascript:alert(1)', 'data:text/html,x', 'http://a.b', '//a.b', EVIL, 'https://a.b/" onclick="x']) assert.equal(safeUrl(u), '#', u);
  for (const p of products) assert.equal(safeUrl(p.url), p.url, p.id);
});
test('보안: 저장된 기록이 깨졌거나 남이 바꿔도 쓸 수 있는 값만 읽는다', () => {
  for (const v of [null, 5, 'x', true, [], {}, { date: 1, days: 7, streak: {} }, { date: '2026-12-25', streak: EVIL, line: EVIL, days: [EVIL, 3] }, { games: EVIL, best: -1 }, { [EVIL]: 1, 'lamy-safari': EVIL }]) {
    const all = [readDaily(v), readRecord(v), readSeen(v), readWatch(v)]; assert.ok(!JSON.stringify(all.filter((x) => !Array.isArray(x))).includes('onerror'), JSON.stringify(v));
    assert.ok(Number.isInteger(readRecord(v).games)); assert.ok(Array.isArray(readSeen(v)));
  }
  assert.deepEqual(readDaily({ date: '2026-12-25', line: '3승 2패', streak: 4, days: ['2026-12-25'] }), { date: '2026-12-25', line: '3승 2패', streak: 4, days: ['2026-12-25'] });
  assert.deepEqual(readWatch({ 'lamy-safari': 45000 }), { 'lamy-safari': 45000 });
});
test('보안: 모든 페이지가 다른 곳으로 자료를 보내지 못하게 막혀 있고, 태그에 코드를 직접 쓰지 않는다', () => {
  for (const [f, s] of pages) {
    const csp = s.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? '';
    for (const rule of ["default-src 'none'", "script-src 'self'", "connect-src 'self'", "form-action 'self'", "base-uri 'none'"]) assert.ok(csp.split('; ').includes(rule), `${f}: ${rule}`);
    assert.doesNotMatch(s, /<[^>]+\son[a-z]+=/i, f); assert.doesNotMatch(s, /<script(?![^>]*(?:src=|ld\+json))/, f);
  }
  for (const [f, s] of built) if (f.endsWith('.js')) assert.doesNotMatch(s, /\seval\(|new Function|document\.write|\son(?:click|load|error)="/, f);
});
test('보안: 배포 도구는 커밋 번호로 고정하고, 권한은 일마다 필요한 만큼만 준다', () => {
  const y = readFileSync(join(root, '.github/workflows/site.yml'), 'utf8');
  for (const [, v] of y.matchAll(/uses: \S+@(\S+)/g)) assert.match(v, /^[0-9a-f]{40}$/);
  assert.match(y, /^permissions: \{\}$/m); assert.doesNotMatch(y, /pull_request/);
});
