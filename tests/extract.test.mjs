import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePrice, findPrice } from '../scripts/extract.mjs';
import { judge } from '../src/game-rules.js';

const cases = [
  ['약 31만 원대로 확인', 315000], ['30만 원대이며', 350000], ['31만 \\~ 34만 원대', 325000],
  ['42만 9천 원입니다', 429000], ['52만 9,000원부터', 529000], ['1,104,310원', 1104310],
  ['259,000원', 259000], ['70만 원대(708,890원)', 708890], ['FE: 가격은 70만 원대(708,890원)', 708890], ['가격 정보 없음', null],
];
for (const [text, want] of cases) test(`가격 읽기: ${text}`, () => assert.equal(parsePrice(text), want));

const A = { id: 'a', match: '에어팟 프로 3' }, B = { id: 'b', match: 'WF-1000XM6' };
test('줄의 주인공이 다른 제품이면 그 가격을 가져오지 않는다', () => {
  const line = '- 소니 WF-1000XM6: 에어팟 프로 3와 함께 꼽혔고 시세는 42만 원대입니다.';
  assert.equal(findPrice(line, A, [A, B]), null);
  assert.equal(findPrice(line, B, [A, B]).price, 425000);
});
test('할인가라고 말한 가격은 쓰지 않는다', () => assert.equal(findPrice('에어팟 프로 3 최저가 29만 원', A, [A]), null));
test('승패: 더 가까운 쪽이 이기고, 차이가 정답의 1% 이내면 무승부', () => {
  assert.equal(judge(470000, 315000, 480000), 'win');
  assert.equal(judge(100000, 315000, 480000), 'lose');
  assert.equal(judge(261000, 259000, 259000), 'draw');
});
test('"이상·안쪽" 같은 어림값은 가격으로 보지 않는다', () => {
  assert.equal(parsePrice('100만 원 이상'), null);
  assert.equal(parsePrice('4만 원 안쪽'), null);
  assert.equal(parsePrice('40만 원대 예산이면 44만 9천 원'), 449000);
});
test('제품 이름 아랫줄에 이어진 가격을 읽는다', () => {
  assert.equal(findPrice('**에어팟 프로 3**\n공식몰 가격은 36만 9천 원', A, [A]).price, 369000);
  assert.equal(findPrice('에어팟 프로 3 추천\n- 다른 제품 5만 원', A, [A]), null);
});
import { pickDeck, dailyDeck, today } from '../src/game-rules.js';
import { saysOfficial } from '../src/format.js';
const pool = Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, x: i < 4 }));
test('한 판에 AI가 맞힌 제품은 하나, 모자라면 채워서 5문제', () => {
  assert.equal(pickDeck(pool, (p) => p.x, [], 5).filter((p) => p.x).length, 1);
  assert.equal(pickDeck(pool.slice(0, 6), (p) => p.x, [], 5).length, 5);
});
test('오늘의 5문제는 같은 날이면 같고, 날이 바뀌면 달라진다', () => {
  const ids = (d) => dailyDeck(pool, (p) => p.x, d, 5).map((p) => p.id).join();
  assert.equal(ids('2026-12-24'), ids('2026-12-24'));
  assert.ok(new Set(['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'].map(ids)).size > 1);
  assert.equal(today(0, Date.UTC(2026, 11, 24, 15, 30)), '2026-12-25');
});
test('"공식 제품에는"은 공식 가격이라는 말이 아니다', () => {
  assert.equal(saysOfficial('공식몰 기준 44만 9천 원'), true);
  assert.equal(saysOfficial('공식 제품에는 카트리지가 포함'), false);
});
