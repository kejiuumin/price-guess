// AI 답변 문장에서 "이 제품의 가격"만 골라내는 규칙. 테스트: tests/extract.test.mjs

// 할인 조건이 붙은 가격은 공식 판매가와 비교하지 않는다.
/** 복사할 때 딸려 온 안 보이는 글자를 지우고 빈칸을 하나로 줄인다. 빈칸 수만 개가 든 글에 가격 찾기가 멈추는 것도 막는다 */
export const squeeze = (t) => t.replace(/[\u0000-\u0008\u000b-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/[^\S\n]+/g, ' ');
const made = new Map();
/** 제품마다 찾는 규칙을 한 번만 만들어 쓴다 */
const rule = (s) => made.get(s) ?? made.set(s, new RegExp(s)).get(s);
const DISCOUNT = /최저가|할인가|혜택가|쿠폰|카드/;
const N = String.raw`(\d{1,3}(?:,\d{3})+|\d+)`;
const EXACT = new RegExp(String.raw`(?:${N}\s*만\s*${N}\s*(천)?|${N}\s*만|(\d{1,3}(?:,\d{3})+))\s*원((?:\s*(?:초|중|후)반)?\s*대)?(?!대|\s*(?:이상|이하|미만|안쪽|예산))`);
const RANGE = /(\d+)\s*만?\s*원?\s*\\?[~～]\s*(\d+)\s*만\s*원/;
const num = (s) => Number(s.replaceAll(',', ''));

// 제품 이름과 가격 사이에 이런 말이 있으면 그 가격은 다른 제품 것이기 쉽다.
const MIXED = /대신|보다|부터|전작|별도|시리즈|계열|또는|이나 |각각|같은 |함께|와 |과 |[다요]\. |니다|이에요|예요/;
const LISTED = /[;·、\/]|,(?!\s*$)/;
const NOT_PRICE = /^\s*(?:정도 )?(?:저렴|할인|차이|더 |비싸|싸|\/ ?월|\/ ?mo)/;
const OTHER_SHOP = /다나와|쿠팡|코스트코|중고|직구|렌탈|회원가|실구매|병행|월 ?\d/;
// "5G는 갤럭시 A37, 30만 원대 대화면은 포코"처럼 쉼표 뒤 가격에 새 주어(~은, ~는)가 이어지면 다음 제품 값이다
const NEXT_ONE = (mid, post) => /,\s*$/.test(mid) && /^\s+[가-힣][가-힣 ]{0,11}[은는](?:\s|$)/.test(post);
// 이름과 가격 사이에 설명이 길어도, 가격 바로 앞이 "공식몰 가격은 약"처럼 가격표 말뿐이고 그 줄에 다른 가격이 없으면 이 제품의 값이다
const LABEL = /(?:^|[.,—–:·]|(?:[고며서이]|만|데),?)\s*(?:(?:국내|한국|공식|온라인|스토어|삼성|애플|소니|LG|JBL|보스|앤커|샤오미|헬리녹스|티쏘|시디즈|휴롬|쿠쿠|이케아|기준|현재|지금|최근|검색된|확인된|Wi.?Fi|\d+GB|자급제|기본|모델|제품|퀸)(?:몰|닷컴|코리아)?(?:에서|의|은|는)?\s*){0,7}(?:가격|판매가|기준가|정가|출고가|국내가|공식가|판매 가격)[은는이가]?\s*(?:현재|지금|대략|약|모델에 따라)?\s*(?:약)?\s*$/;
const ELSE = /대신|보다|전작|별도|시리즈|계열|각각|또는|반면|다른 |이전|구형|단종|해외/;
/** 제품 이름 뒤(mid)에 나온 가격이 정말 그 제품의 공식몰과 견줄 만한 가격인가. near는 가격 앞뒤, post는 가격 바로 뒤 글, alone은 그 줄에 가격이 하나뿐인지 */
export const belongs = (mid, post, near, { table, alone } = {}) => (alone && mid.length <= 260 && LABEL.test(mid) && !ELSE.test(mid) && !NOT_PRICE.test(post) && !OTHER_SHOP.test(near)) || mid.length <= (table ? 80 : 45) && !(table ? /대신|보다|별도|시리즈|또는/ : MIXED).test(mid) && (table || alone || !LISTED.test(mid)) && !NOT_PRICE.test(post) && !OTHER_SHOP.test(near) && !NEXT_ONE(mid, post);

/** 글에서 첫 번째 가격이 있는 자리 */
function firstAt(text) {
  const r = text.match(RANGE), e = text.match(EXACT), m = r && (!e || r.index <= e.index) ? r : e;
  return m && { start: m.index, end: m.index + m[0].length };
}
/** 글에서 첫 번째 가격을 원 단위로 읽는다. 없으면 null */
export function parsePrice(raw) {
  const text = squeeze(raw);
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

/** 답변 한 편에서 제품 가격과 그 줄 번호를 찾는다. 줄의 첫 번째 제품이 이 제품일 때만 인정한다. */
export function locate(answer, product, allProducts) {
  const text = squeeze(answer).replace(/\(https?:\/\/[^)\n]*\)/g, '');
  const me = rule(product.match);
  if (!me.test(text)) return null;
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    // 제품 이름만 있고 설명이 바로 아랫줄에 이어지는 답변은 한 줄로 붙여서 읽는다.
    let line = lines[i];
    const next = lines[i + 1]?.trim();
    if (next && !/^([-*#|>]|\d+\.)/.test(next) && !line.trim().startsWith('|')) line += ' ' + next;
    const at = line.search(me);
    if (at < 0 || DISCOUNT.test(line)) continue;
    if (product.must && !line.includes(product.must)) continue;
    const others = allProducts.filter((p) => p.id !== product.id).map((p) => line.search(rule(p.match)));
    if (others.some((i) => i >= 0 && i < at)) continue;
    const isTable = line.trim().startsWith('|');
    const plain = line.slice(at + line.slice(at).match(me)[0].length).replace(/\*\*|\\|\(?\[[^\[\]]{0,300}\]\)?/g, ''), spot = firstAt(plain);
    if (!spot || !belongs(plain.slice(0, spot.start), plain.slice(spot.end, spot.end + 14), plain.slice(Math.max(0, spot.start - 25), spot.end + 20), { table: isTable, alone: !firstAt(plain.slice(spot.end)) && !firstAt(line.slice(0, at)) })) continue;
    const mid = plain.slice(0, spot.start);
    if (allProducts.some((p) => p.id !== product.id && rule(p.match).test(mid))) continue;
    const price = parsePrice(plain);
    if (price) return { line: i, price, quote: line.replace(/\*\*|\\|\(\[[^\[\]]{0,300}\]\)/g, '').trim() };
  }
  return null;
}
export function findPrice(...args) {
  const hit = locate(...args);
  return hit && { price: hit.price, quote: hit.quote };
}

const PRICED = /\d[\d,.]*\s*(?:만|천)?\s*\d*[\d,]*\s*천?\s*원/;
const DAY = String.raw`(?:(?:20)?\d\d년\s*\d{1,2}월|20\d\d\s*[.\-\/]\s*\d{1,2}\s*[.\-\/]\s*\d{1,2}|\d{1,2}월\s*\d{1,2}일)(?:\s*\d{1,2}일)?`;
const DATED = new RegExp(String.raw`${DAY}[^.\n|]{0,24}?(?:기준|확인|조회|작성|제작|현재)|${DAY}부터[^.\n|]{0,40}안내`);
/** 답 한 편이 원 단위 가격을 말했는지, 그 가격이 언제 것인지 날짜(몇 월이라도)를 적었는지.
 * 출시일·할인 마감일은 가격을 확인한 날이 아니라서 세지 않는다. "확인 시점 기준"처럼 날짜가 없는 말도 세지 않는다. */
export function priceDate(answer) {
  const text = squeeze(answer ?? '').replace(/\s*\n\s*/g, '\n').replace(/\(https?:\/\/[^)]*\)|https?:\/\/\S+/g, '').replaceAll('**', '');
  if (!PRICED.test(text)) return null;
  // "2026. 12. 5."의 점에서는 자르지 않는다
  const hit = text.split(/\n|(?<=[가-힣)*])\.\s/).find((s) => DATED.test(s) && /가격|판매가|구매가|출고가|시세|최저가|[\d만천]\s*원|달러/.test(s));
  return { quote: hit?.trim() ?? null };
}
/** 한 주의 답을 센다 */
export function countWhen(results) {
  const priced = results.flatMap(({ question, models, responses }) => responses.map((r) => ({ d: priceDate(r.response_text), ai: models.find((m) => m.model_id === r.model_id)?.name ?? r.model_id, slug: question.slug }))).filter((x) => x.d);
  return { answers: results.reduce((n, r) => n + r.responses.length, 0), priced: priced.length, dated: priced.filter((x) => x.d.quote).map((x) => ({ ai: x.ai, slug: x.slug, quote: x.d.quote.slice(0, 160) })) };
}
