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
  // 누구 가격인지 헷갈리는 줄은 주인공 제품이라도 쓰지 않는다
  assert.equal(findPrice(line, B, [A, B]), null);
  assert.equal(findPrice('- 소니 WF-1000XM6: 시세는 42만 원대입니다.', B, [A, B]).price, 425000);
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
import { priceDate } from '../scripts/extract.mjs';
test('언제 가격인지: 확인한 날짜만 세고, 출시일·마감일·날짜 없는 말은 세지 않는다', () => {
  const dated = (t) => Boolean(priceDate(t)?.quote);
  assert.equal(priceDate('가격은 확인해 보세요'), null);
  assert.ok(dated('미니5 103만 원\n*가격·재고는 2026년 12월 19일 DJI 한국 공식 스토어 기준입니다.*'));
  assert.ok(dated('밴드 5만 원. 가격은 **2026년 11월 28일 확인 기준**이라 바뀔 수 있습니다.'));
  assert.ok(dated('가격: 499,000원 * 가격 25년 7월 기준*'));
  assert.ok(dated('캐논은 2026년 1월 5일부터 키트를 115만 9천 원으로 안내했지만'));
  assert.ok(!dated('국내 출시가 7만 6,800원이고, 오늘(10월 25일)까지 5천 원 할인 행사가 안내돼 있어요.'));
  assert.ok(!dated('가격은 확인 시점의 공식몰 기준 5만 원입니다.'));
  assert.ok(!dated('2024년 4월 국내에 출시됐으며 공식 출시 가격은 8만9,000원입니다.'));
  assert.ok(!dated('정가 29만 9천 원입니다. 일부 색상은 2026년 12월 28일까지 할인 표시가 있어요.'));
  assert.ok(!dated('2026년 12월 기준으로는 갤럭시 S26 울트라를 추천해요. 값은 170만 원이에요.'));
});
test('다른 제품의 가격, 가격 차이, 다른 가게 가격을 이 제품 가격으로 읽지 않는다', () => {
  for (const t of ['에어팟 프로 3가 무난해요. 예산이 적으면 3만 원대 이어폰도 있어요', '에어팟 프로 3보다 15만 원 저렴합니다', '에어팟 프로 3, 낫싱 이어, 갤럭시 버즈: 5만 원, 20만 원', '에어팟 프로 3 (다나와 291,000원)', '에어팟 프로 3 같은 1~3만 원대 모델']) assert.equal(findPrice(t, A, [A]), null, t);
  assert.equal(findPrice('에어팟 프로 3: 노이즈캔슬링, 8시간, 369,000원', A, [A]).price, 369000);
  // "A, 30만 원대 대화면은 B"의 30만 원은 B의 값이다. 쉼표 뒤라도 그 제품의 값이면 읽는다
  assert.equal(findPrice('저렴한 무선은 에어팟 프로 3, 30만 원대 대화면과 긴 배터리는 다른 제품이 좋아요', A, [A]), null);
  assert.equal(findPrice('에어팟 프로 3: 성능이 기준으로 꼽히며, 36만 원대 수준으로 소개돼요', A, [A]).price, 365000);
  assert.equal(parsePrice('10만 원 후반대'), 150000);
});
test('설명이 길어도 가격 바로 앞이 "공식몰 가격은"이면 읽고, 다른 제품 이야기면 읽지 않는다', () => {
  const read = (t) => findPrice(t, A, [A])?.price ?? null;
  assert.equal(read('에어팟 프로 3 — 아이폰과 연동이 편하고, 소음 차단도 좋아서 두루 쓰기 무난해요. 귀를 막는 이어팁이 괜찮다면 먼저 추천해요. 애플 공식 가격은 36만 9천 원입니다.'), 369000);
  assert.equal(read('에어팟 프로 3를 추천해요. 연동이 편하고 소음 차단도 좋습니다. 예산이 적으면 큐씨와이 이어폰의 가격은 3만 원입니다.'), null);
  assert.equal(read('에어팟 프로 3가 좋아요. 이전 모델은 공식몰 가격은 29만 원입니다.'), null);
  assert.equal(read('에어팟 프로 3가 좋아요. 두루 쓰기 무난하고 소음 차단도 뛰어나요. 공식 가격은 36만 9천 원이고 할인하면 29만 원입니다.'), null);
});
