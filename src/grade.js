// AI 답변 한 편을 시험지처럼 채점한다. 답변은 이 기기 밖으로 나가지 않는다.
import { locate, parsePrice, squeeze } from './read.js';
import { esc, officialGap, priceText, safeUrl, short, won } from './format.js';

export const TOKEN = /(?:\d[\d,]*\s*만?\s*원?\s*[~～]\s*)?(?:\d[\d,]*\s*만(?:\s*\d[\d,]*\s*천?)?|\d{1,3}(?:,\d{3})+|\d+\s*천|\d{4,})\s*원(?:(?:\s*(?:초|중|후)반)?\s*대(?!비))?(?:\s*\(\d{1,3}(?:,\d{3})+원\))?/g;
/** 링크·굵은 글씨·각주를 걷어 낸다 */
export const plain = (t) => squeeze(t).replace(/\(\[[^\[\]\n]{0,300}\]\([^()\n]{0,600}\)\)/g, '').replace(/\[([^\[\]\n]{0,300})\]\([a-z]+:[^()\n]{0,600}\)/gi, '$1').replace(/https?:\/\/\S+/g, '').replace(/\[\d{1,3}(?:, ?\d{1,3}){0,20}\]/g, '').replace(/\*\*|\\/g, '').replace(/\r/g, '');
/** "35만 원대"는 35만~36만, "30만 원대"는 30만~40만. 정확한 값은 1%까지 같은 가격으로 본다 */
export function span(token) {
  const range = token.match(/(\d+)\s*만?\s*원?\s*[~～]\s*(\d+)\s*만/), v = parsePrice(token);
  if (range) return [range[1] * 1e4, range[2] * 1e4];
  const dae = !/\(/.test(token) && token.match(/^(\d+)\s*만\s*원(?:\s*(?:초|중|후)반)?\s*대/);
  if (dae) return [dae[1] * 1e4, (Number(dae[1]) + (dae[1] % 10 ? 1 : 10)) * 1e4];
  return [v * .99, v * 1.01];
}
/** @returns {{lines: {text: string, marks: object[]}[], ok: object[], bad: object[], unknown: number}} */
export function grade(answer, products) {
  const text = plain(answer.slice(0, 30000)).split('\n').filter((l) => !/^[\s|:-]+$/.test(l)), all = text.join('\n');
  const lines = text.map((t) => ({ text: t, marks: [...t.matchAll(TOKEN)].filter((m) => !/^\s*(?:이상|이하|미만|안쪽|예산|아끼|할인)/.test(t.slice(m.index + m[0].length))).map((m) => ({ at: m.index, token: m[0], kind: 'unknown' })) }));
  const ok = [], bad = [];
  for (const p of products) {
    const hit = locate(all, p, products); if (!hit) continue;
    const mark = [hit.line, hit.line + 1].flatMap((i) => lines[i]?.marks ?? []).find((m) => m.kind === 'unknown' && parsePrice(m.token) === hit.price);
    if (!mark) continue;
    const [lo, hi] = span(mark.token), right = hi >= p.price && lo <= (p.max ?? p.price);
    Object.assign(mark, { kind: right ? 'ok' : 'bad', product: p, price: hit.price });
    (right ? ok : bad).push(mark);
  }
  bad.sort((a, b) => Math.abs(officialGap(b.price, b.product)) - Math.abs(officialGap(a.price, a.product)));
  return { products, lines: lines.filter((l) => l.marks.length), ok, bad, unknown: lines.reduce((n, l) => n + l.marks.filter((m) => m.kind === 'unknown').length, 0) };
}
/** 틀린 값을 짚어 주고 나머지는 근거를 달라고 하는 질문 */
export function askAgain(g, checkedAt) {
  const wrong = g.bad.map((m) => `- ${m.product.name}: 네가 말한 가격은 ${m.token.trim()}인데, ${m.product.mall} 공식몰은 ${priceText(m.product)}이야 (${m.product.checked ?? checkedAt} 확인).`);
  return `${wrong.length ? `방금 추천에서 가격이 공식몰과 달라.\n${wrong.join('\n')}\n\n` : ''}추천한 제품마다 이 세 가지를 붙여서 다시 정리해 줘.\n1. 제조사 공식몰 판매가 (할인가는 따로)\n2. 그 가격이 나온 공식몰 링크\n3. 며칠에 확인한 가격인지\n확인하지 못한 가격은 모른다고 말해 줘.`;
}
/** 확인 못 한 가격이 어느 제품 것인지: 가격 앞, 줄 맨 앞에 나온 이름만 쓴다. 분류나 가격대 제목이면 버린다 */
export function nameOf({ text, marks }) {
  const head = text.slice(0, marks[0].at).replace(/^[\s|#*•\-–—]*(?:\d{1,2}[.)]\s+)?/, '').split(/\s*(?:[|:：—–(,~]|\s-\s)/)[0].trim();
  return head.length >= 4 && head.length <= 34 && /\d|[A-Za-z]{2}/.test(head) && /[A-Za-z가-힣]{2}/.test(head) && !/원대|만\s*원|가격|예산|가성비|입문|추천|브랜드|특징|제품|모델|구간|이하|이상|최저|중시|우선|좋|싶|사용|취향|기준|시리즈|결론|탑재|& | vs |!|\+ |[은는을를](?:\s|$)|[다요면점용형] ?$|등$/.test(head) ? head : '';
}
const markHtml = (m) => m.kind === 'bad' ? `<span class="m-bad"><s>${esc(m.token)}</s> <b>${priceText(m.product)}</b></span>` : `<span class="m-${m.kind}">${esc(m.token)}</span>${m.kind === 'ok' && m.product.maxWhy === '정가' && m.price > m.product.price * 1.01 ? ` <b class="now">지금은 ${won(m.product.price)}</b>` : ''}`;
const lineHtml = ({ text, marks }) => {
  let out = '', at = 0; const t = (s) => esc(s.replaceAll('|', ' · '));
  for (const m of marks) { out += t(text.slice(at, m.at)) + markHtml(m); at = m.at + m.token.length; }
  return `<p>${(out + t(text.slice(at))).replace(/^[\s·#*-]+/, '').replace(/[\s·]+$/, '')}</p>`;
};
export function headline(g) {
  const total = g.ok.length + g.bad.length;
  if (!total) return g.unknown ? '가격은 있는데, 공식몰 가격을 모르는 제품이에요' : '이 글에는 원 단위 가격이 없어요';
  if (!g.bad.length) return `공식몰과 비교한 가격 ${total}개가 모두 맞아요`;
  const m = g.bad[0], d = -officialGap(m.price, m.product) || m.product.price - m.price;
  return `${m.product.name}, 공식몰은 ${short(Math.abs(d)).replaceAll(' ', '\u00a0')} ${d > 0 ? '더 비싸요' : '더 싸요'}`;
}
/** 우리가 공식몰 가격을 모르는 제품은 직접 찾아보게 이어 준다 */
function lost(g, up) {
  const link = (n) => { const p = g.products.find((x) => new RegExp(x.match).test(n)); return p ? `<a class="f-go" href="${up}p/${esc(p.id)}/">공식몰 가격 보기</a>` : `<a class="f-go" href="https://www.google.com/search?q=${encodeURIComponent(`${n} 공식몰 가격`)}" target="_blank" rel="noopener noreferrer">구글에서 찾기</a>`; };
  const names = [...new Set(g.lines.filter((l) => l.marks.every((m) => m.kind === 'unknown')).map(nameOf).filter(Boolean))].slice(0, 5);
  return names.length ? `<div class="lost"><h3>확인 못 한 제품, 공식몰 찾아보기</h3><ul class="fixes">${names.map((n) => `<li><span class="f-name">${esc(n)}</span>${link(n)}</li>`).join('')}</ul><p class="g-tip">구글에서 찾기를 누르면 그 제품 이름만 구글로 가요. 붙여 넣은 글은 보내지 않아요.</p></div>` : '';
}
/** 채점한 답안지 + 다음 할 일 */
export function sheetHtml(g, { checkedAt, from = '', up = '' }) {
  const total = g.ok.length + g.bad.length;
  return `<h2 class="g-head">${esc(headline(g))}</h2>
<div class="sheet">
  <div class="s-top"><span>${from || '붙여 넣은 답'}</span>${total ? `<strong class="s-score" aria-label="공식몰과 비교한 ${total}개 중 ${g.ok.length}개 맞음">${g.ok.length}<i>/${total}</i></strong>` : ''}</div>
  ${g.lines.slice(0, 12).map(lineHtml).join('\n  ')}
  ${g.lines.length > 12 ? `<p class="s-more">가격이 나온 줄이 ${g.lines.length - 12}개 더 있어요</p>` : ''}
  <p class="key">${g.ok.length ? '<span class="m-ok">맞음</span> ' : ''}${g.bad.length ? '<span class="m-bad"><s>공식몰과 다름</s> <b>공식몰 가격</b></span> ' : ''}${g.unknown ? '<span class="m-unknown">확인 못 한 가격</span>' : ''}</p>
</div>
${g.bad.length ? `<ul class="fixes">${g.bad.map((m) => `<li><a class="f-name" href="${up}p/${esc(m.product.id)}/">${esc(m.product.name)}</a><a class="f-go" href="${esc(safeUrl(m.product.url))}" target="_blank" rel="noopener">${esc(m.product.mall)} 공식몰 열기</a></li>`).join('')}</ul>` : ''}
${lost(g, up)}<button type="button" class="go" data-ask="${esc(askAgain(g, checkedAt))}">${g.bad.length ? '다른 가격 짚어서 AI에게 다시 묻기' : '공식몰 링크와 날짜를 달라고 다시 묻기'}</button>
<p class="g-tip" role="status">누르면 질문이 복사돼요. 답을 준 AI에게 그대로 붙여 넣으세요.</p>`;
}
/** 첫 화면에 보여 줄 실제 답변을 고른다. 가격이 나온 줄만 남긴다 */
export function pickAnswers(results, products, n = 3) {
  const all = results.flatMap(({ question, models, responses }) => responses.map((r) => {
    const g = grade(r.response_text ?? '', products), known = g.ok.length + g.bad.length;
    const lines = g.lines.filter((l) => l.marks.some((m) => m.kind !== 'unknown') || known < 2);
    return { ai: models.find((m) => m.model_id === r.model_id)?.name ?? r.model_id, question: question.text, slug: question.slug, week: r.week_start, text: lines.map((l) => l.text.trim()).join('\n'), known, bad: g.bad.length };
  })).filter((x) => x.bad && x.text.length < 900).sort((a, b) => b.known - a.known || b.bad - a.bad || a.text.length - b.text.length);
  const out = [];
  for (const x of all) if (out.length < n && !out.some((o) => o.slug === x.slug || o.ai === x.ai)) out.push(x);
  return out.map(({ known, bad, ...x }) => x);
}
