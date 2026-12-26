import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkSeen, short } from '../src/format.js';
import { watchText } from '../src/watch.js';
const root = fileURLToPath(new URL('../', import.meta.url));

test('내가 본 가격: 비싸면 공식몰로, 절반도 안 되면 판매자 확인으로 안내한다', () => {
  assert.equal(checkSeen(70200, 70200, 40800).title, '공식몰과 거의 같은 가격이에요');
  const high = checkSeen(90000, 70200, 40800);
  assert.match(high.title, /비싸요/); assert.match(high.next, /공식몰의 지금 가격/);
  assert.match(checkSeen(30000, 70200, 40800).next, /절반도 안 돼요/);
  assert.equal(checkSeen(60000, 70200, 0).versus, '');
});
test('담아 둔 제품: 담은 뒤 AI 가격이 오르내린 만큼 알린다', () => {
  assert.match(watchText(40000, 45000, short), /5천원 올랐어요/);
  assert.match(watchText(40000, 40000, short), /그대로/);
  assert.match(watchText(40000, undefined, short), /없어요/);
});
test('API가 오류를 내면 세 번 해 보고, 지난 자료를 지키고, 실패했다고 남긴다', async () => {
  let calls = 0;
  const api = createServer((_, res) => { calls++; res.writeHead(500).end(); });
  await new Promise((r) => api.listen(0, '127.0.0.1', r));
  const before = readFileSync(join(root, 'data/ai-prices.json'), 'utf8'), file = join(mkdtempSync(join(tmpdir(), 'pg-')), 'status.json');
  try {
    await new Promise((ok, no) => execFile(process.execPath, ['scripts/update.mjs'], { cwd: root, env: { ...process.env, GENRANK_API_KEY: 'x', GENRANK_API_URL: `http://127.0.0.1:${api.address().port}`, RETRY_WAIT: '0', STATUS_FILE: file } }, (e) => (e ? no(e) : ok())));
  } finally { api.close(); }
  assert.equal(calls, 3);
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).ok, false);
  assert.equal(readFileSync(join(root, 'data/ai-prices.json'), 'utf8'), before);
});
test('하던 게임: 저장한 판을 이어 하고, 깨진 기록은 없는 것으로 본다', async () => {
  const { readGame, saveGame, dropGame } = await import('../src/store.js');
  const box = new Map(), old = globalThis.sessionStorage;
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) } });
  try {
    const g = { mode: 'all', day: '2026-12-26', ids: ['a', 'b'], round: 1, results: [[1000, 'win']], done: false };
    saveGame(g); assert.deepEqual(readGame(), g);
    for (const bad of [{ round: 9 }, { results: [[1000, '<img>']] }, { results: [['x', 'win']] }, { ids: 'ab' }, { done: true }]) { saveGame({ ...g, ...bad }); assert.equal(readGame(), null, JSON.stringify(bad)); }
    saveGame(g); dropGame(); assert.equal(readGame(), null);
  } finally { Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: old }); }
});
