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
const LOOKS_LIKE_KEY = /\b(?:sk|gr|genrank|ghp|gho|github_pat)[_-][A-Za-z0-9_-]{16,}|Bearer\s+[A-Za-z0-9_.-]{16,}|API_KEY["']?\s*[=:]\s*["']?[A-Za-z0-9_-]{16,}/i;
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
