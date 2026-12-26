export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;
export const short = (n) => {
  const v = Math.round(n / 1000) * 1000, man = Math.floor(v / 10000), cheon = (v % 10000) / 1000;
  return [man && `${man}만`, cheon && `${cheon}천`].filter(Boolean).join(' ') + '원';
};
/** 공식몰 가격은 할인가~정가, 용량·구성에 따라 폭이 있다. 그 폭 밖으로 벗어난 만큼만 차이로 본다 */
export const officialGap = (v, p) => (v < p.price ? v - p.price : v > (p.max ?? p.price) ? v - (p.max ?? p.price) : 0);
export const priceText = (p) => (p.max ? `${won(p.price)}~${won(p.max)}` : won(p.price));
/** 공식몰 가격과의 차이를 말로 */
export function gapText(v, p) {
  const d = officialGap(v, p);
  return Math.abs(d) < 500 ? (p.max ? '공식몰 가격 폭 안이에요' : '공식몰과 같아요') : `공식몰보다 ${short(Math.abs(d))} ${d > 0 ? '높아요' : '낮아요'}`;
}
/** 내가 본 가격을 공식몰·AI 가격과 견줘 할 말과 다음 행동을 정한다 */
export function checkSeen(seen, official, ai) {
  const d = seen - official, near = Math.abs(d) <= official * 0.01;
  const title = near ? '공식몰과 거의 같은 가격이에요' : `공식몰보다 ${short(Math.abs(d))} ${d > 0 ? '비싸요' : '싸요'}`;
  const next = near ? '색상·용량 같은 옵션이 맞는지만 보고 결제하세요.'
    : d > 0 ? '결제하기 전에 공식몰의 지금 가격을 먼저 보세요.'
    : seen < official / 2 ? '공식몰의 절반도 안 돼요. 중고·병행수입·다른 옵션이 아닌지, 판매자가 누구인지 꼭 확인하세요.'
    : '옵션이 같은지, 배송비가 붙는지, 보증을 받을 수 있는지 확인하세요.';
  const g = ai ? seen - ai : 0;
  const versus = !ai ? '' : Math.abs(g) <= official * 0.01 ? 'AI가 말한 가격과는 거의 같아요.' : `AI가 말한 가격보다는 ${short(Math.abs(g))} ${g > 0 ? '비싸요' : '싸요'}.`;
  return { title, next, versus };
}
export const aiName = (ais) => (ais.length > 1 ? `AI ${ais.length}개 평균` : ais[0].ai);
export const cleanQuote = (q) => q.replace(/\s+/g, ' ').replace(/^ ?\||\| ?$/g, '').replace(/ ?\| ?/g, ' · ').replace(/^\s*[-*]\s*/, '').trim();
/** AI가 그 가격을 '공식' 가격이라고 말했는지 */
export const saysOfficial = (q) => /공식(?!\s*(?:제품|사양|설명|안내))/.test(q);
export const questionUrl = (slug) => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}`;
export const categoryUrl = (key) => `https://www.genrank.com/ko-kr/c/${encodeURIComponent(key)}`;
/** 공식몰 주소는 https일 때만 링크로 쓴다 */
export const safeUrl = (u) => (/^https:\/\/[^\s"'<>]+$/.test(u) ? u : '#');
