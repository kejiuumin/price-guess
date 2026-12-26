// GenRank.com 응답을 쓰기 전에 모양을 확인한다. 자동 갱신은 사람이 보지 않고 배포하므로, 이상한 값은 여기서 버린다.
const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/, DATE = /^\d{4}-\d\d-\d\d$/;
// 화면을 흩뜨리는 제어 문자와 글자 방향을 바꾸는 문자를 지운다
export const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').slice(0, max) : '');
/** 물어본 질문의 답만, 믿을 수 있는 모양으로 남긴다. 쓸 답이 하나도 없으면 멈춘다 */
export function cleanResults(results, asked, now = Date.now()) {
  if (!Array.isArray(results)) throw new Error('응답 모양이 달라졌어요');
  const near = (d) => DATE.test(d) && Math.abs(Date.parse(d) - now) < 70 * 864e5;
  const out = results.flatMap((r) => {
    const { slug, text: q, categories } = r?.question ?? {}, category = categories?.[0];
    if (!asked.includes(slug) || !SLUG.test(slug) || !SLUG.test(category ?? '') || !text(q, 200)) return [];
    const models = (Array.isArray(r.models) ? r.models : []).map((m) => ({ model_id: text(m?.model_id, 100), name: text(m?.name, 60) })).filter((m) => m.model_id && m.name);
    const responses = (Array.isArray(r.responses) ? r.responses : []).filter((x) => near(x?.week_start) && near(String(x.measured_at).slice(0, 10)) && models.some((m) => m.model_id === x.model_id))
      .map((x) => ({ model_id: x.model_id, week_start: x.week_start, measured_at: String(x.measured_at).slice(0, 10), response_text: text(x.response_text, 60000) }));
    return responses.length ? [{ question: { slug, text: text(q, 200), categories: [category] }, models, responses }] : [];
  });
  if (!out.length) throw new Error('쓸 수 있는 답변이 없어요');
  return out;
}
export const cleanNames = (categories, used) => Object.fromEntries((Array.isArray(categories) ? categories : []).filter((c) => used.has(c?.key) && text(c.name_ko, 60)).map((c) => [c.key, text(c.name_ko, 60)]));
