import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { askAgain, grade, headline, plain, sheetHtml, span } from '../src/grade.js';
const { products, checkedAt } = JSON.parse(readFileSync(new URL('../data/products.json', import.meta.url), 'utf8'));
const P = [{ id: 'a', name: '에어팟 프로 3', match: '에어팟 프로 ?3', price: 369000, mall: '애플', url: 'https://a' }, { id: 'b', name: '버즈4 프로', match: '버즈 ?4 프로', price: 359000, mall: '삼성', url: 'https://b' }];
test('어림값은 그 폭 안에 들면 같은 가격으로 본다', () => {
  assert.deepEqual(span('30만 원대'), [300000, 400000]); assert.deepEqual(span('32만 원대'), [320000, 330000]); assert.deepEqual(span('31만 ~ 34만 원대'), [310000, 340000]);
});
test('맞은 가격, 다른 가격, 모르는 가격을 나눈다', () => {
  const g = grade('추천이에요\n- **에어팟 프로 3**: 32만 원대\n- 버즈4 프로: 35만 9천 원\n- 다른 이어폰: 4만 원대\n- 3만 원 이하도 있어요', P);
  assert.deepEqual([g.ok.length, g.bad.length, g.unknown, g.lines.length], [1, 1, 1, 3]);
  assert.match(headline(g), /에어팟 프로 3, 공식몰은 4만\s4천원 더 비싸요/);
  assert.match(askAgain(g, checkedAt), /32만 원대인데, 애플 공식몰은 369,000원/);
});
test('가격이 없거나 모르는 제품뿐이면 그렇게 말한다', () => {
  assert.match(headline(grade('안녕하세요', P)), /원 단위 가격이 없어요/); assert.match(headline(grade('모르는 제품 5만 원', P)), /모르는 제품/);
});
test('붙여 넣은 글의 태그는 글자로만 나온다', () => {
  const html = sheetHtml(grade('에어팟 프로 3 <img src=x onerror=alert(1)> 32만 원대', P), { checkedAt });
  assert.ok(!html.includes('<img')); assert.ok(html.includes('&lt;img'));
});
test('링크와 각주는 걷어 낸다', () => assert.equal(plain('값은 [공식몰](https://x.y) 5만 원 [1, 2]'), '값은 공식몰 5만 원 '));
test('아주 긴 글도 바로 채점한다', () => { const t = Date.now(); grade('에어팟 프로 3 32만 원대 1,2,3,4 '.repeat(3000), products); assert.ok(Date.now() - t < 1000); });
test('첫 화면의 실제 답에는 공식몰과 다른 가격이 있다', () => { for (const a of JSON.parse(readFileSync(new URL('../data/answers.json', import.meta.url), 'utf8'))) assert.ok(grade(a.text, products).bad.length); });
test('모든 제품이 화면에 적힌 이름과 띄어쓰기를 붙인 이름을 알아듣고, 다른 제품으로 잘못 읽지 않는다', () => {
  const wrong = [];
  for (const p of products) for (const name of [p.name, p.name.replace(/ (?=\d)/g, '')]) {
    const g = grade(`${name}${p.must ? ` ${p.must}` : ''}: ${p.price.toLocaleString('en-US')}원`, products), got = g.ok.map((m) => m.product.id).join();
    if (got !== p.id) wrong.push(`${name} → ${got || '모름'}`);
  }
  assert.deepEqual(wrong, []);
});
test('모르는 제품은 이름만 골라 찾아보게 하고, 분류 제목은 이름으로 보지 않는다', () => {
  const html = sheetHtml(grade('1. 데논 DP-400: 약 60만 원\n- 가성비 추천: 3만 원대\n| 아쉬운 점 | 10만 원대 |', products), { checkedAt: '2026-12-26' });
  assert.match(html, /google\.com\/search\?q=%EB%8D%B0%EB%85%BC%20DP-400%20/); assert.equal(html.match(/google\.com/g).length, 1);
  const own = sheetHtml(grade('갤럭시 Z 폴드8: 200만 원', products), { checkedAt: '2026-12-26' });
  assert.match(own, /p\/fold8\//); assert.doesNotMatch(own, /google/);
  assert.doesNotMatch(sheetHtml(grade('"><img src=x onerror=1> DP-400: 60만 원', products), { checkedAt: '2026-12-26' }), /<img/);
});
