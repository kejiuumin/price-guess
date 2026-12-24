// AI 답변 문장에서 "이 제품의 가격"만 골라내는 규칙. 테스트: tests/extract.test.mjs

// 할인 조건이 붙은 가격은 공식 판매가와 비교하지 않는다.
const DISCOUNT = /최저가|할인가|혜택가|쿠폰|카드/;
const N = String.raw`(\d{1,3}(?:,\d{3})+|\d+)`;
const EXACT = new RegExp(String.raw`(?:${N}\s*만\s*${N}\s*(천)?|${N}\s*만|(\d{1,3}(?:,\d{3})+))\s*원(대)?(?!대|\s*(?:이상|이하|미만|안쪽|예산))`);
const RANGE = /(\d+)\s*만?\s*원?\s*\\?[~～]\s*(\d+)\s*만\s*원/;
const num = (s) => Number(s.replaceAll(',', ''));

/** 글에서 첫 번째 가격을 원 단위로 읽는다. 없으면 null */
export function parsePrice(text) {
  // "70만 원대(708,890원)"처럼 정확한 값이 괄호로 따라오면 그 값을 쓴다.
  const paren = text.match(/\d+\s*만\s*원대\s*\((\d{1,3}(?:,\d{3})+)원\)/);
  if (paren) return num(paren[1]);
  const range = text.match(RANGE);
  const exact = text.match(EXACT);
  if (range && (!exact || range.index <= exact.index)) return ((num(range[1]) + num(range[2])) / 2) * 10000;
  if (!exact) return null;
  const [, man, rest, cheon, manOnly, won, dae] = exact;
  if (man) return num(man) * 10000 + num(rest) * (cheon ? 1000 : 1);
  if (won) return num(won);
  const base = num(manOnly);
  // "31만 원대" = 31만~32만의 가운데, "30만 원대" = 30만~40만의 가운데
  const width = dae ? (base % 10 === 0 ? 10 : 1) : 0;
  return (base + width / 2) * 10000;
}

/** 답변 한 편에서 제품 가격을 찾는다. 줄의 첫 번째 제품이 이 제품일 때만 인정한다. */
export function findPrice(answer, product, allProducts) {
  const text = answer.replace(/\(https?:\/\/[^)]*\)/g, '');
  const me = new RegExp(product.match);
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    // 제품 이름만 있고 설명이 바로 아랫줄에 이어지는 답변은 한 줄로 붙여서 읽는다.
    let line = lines[i];
    const next = lines[i + 1]?.trim();
    if (next && !/^([-*#|>]|\d+\.)/.test(next) && !line.trim().startsWith('|')) line += ' ' + next;
    const at = line.search(me);
    if (at < 0 || DISCOUNT.test(line)) continue;
    if (product.must && !line.includes(product.must)) continue;
    const others = allProducts.filter((p) => p.id !== product.id).map((p) => line.search(new RegExp(p.match)));
    if (others.some((i) => i >= 0 && i < at)) continue;
    const isTable = line.trim().startsWith('|');
    const price = parsePrice(isTable ? line : line.slice(at));
    if (price) return { price, quote: line.replace(/\*\*|\\|\(\[[^\]]*\]\)/g, '').trim() };
  }
  return null;
}
