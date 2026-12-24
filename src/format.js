export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;
export const short = (n) => {
  const v = Math.round(n / 1000) * 1000, man = Math.floor(v / 10000), cheon = (v % 10000) / 1000;
  return [man && `${man}만`, cheon && `${cheon}천`].filter(Boolean).join(' ') + '원';
};
/** 공식몰 가격과의 차이를 말로 */
export function gapText(v, answer) {
  const d = v - answer;
  return Math.abs(d) < 500 ? '공식몰과 같아요' : `공식몰보다 ${short(Math.abs(d))} ${d > 0 ? '높아요' : '낮아요'}`;
}
export const aiName = (ais) => (ais.length > 1 ? `AI ${ais.length}개 평균` : ais[0].ai);
export const cleanQuote = (q) => q.replace(/^\||\|\s*$/g, '').replace(/\s*\|\s*/g, ' · ').replace(/^\s*[-*]\s*/, '').trim();
/** AI가 그 가격을 '공식' 가격이라고 말했는지 */
export const saysOfficial = (q) => /공식(?!\s*(?:제품|사양|설명|안내))/.test(q);
export const questionUrl = (slug) => `https://www.genrank.com/ko-kr/q/${slug}`;
export const categoryUrl = (key) => `https://www.genrank.com/ko-kr/c/${key}`;
