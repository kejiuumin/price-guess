// 답변 묶음에서 제품별 AI 가격을 뽑는다. 매주 갱신과 지난 주 채우기가 같은 규칙을 쓴다.
import { saysOfficial } from '../src/format.js';
import { findPrice } from './extract.mjs';
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
export function collect(results, products) {
  const out = {}; let week = '';
  for (const { responses } of results) for (const r of responses) if (r.week_start > week) week = r.week_start;
  for (const product of products) {
    const said = [];
    for (const { question, models, responses } of results) for (const r of responses) {
      const hit = findPrice(r.response_text ?? '', product, products);
      if (hit) said.push({ ai: models.find((m) => m.model_id === r.model_id)?.name ?? r.model_id, ...hit, question: question.text, slug: question.slug, category: question.categories[0], measuredAt: r.measured_at.slice(0, 10) });
    }
    if (!said.length) continue;
    // 같은 AI가 여러 번 말했으면 먼저 그 AI 안에서 평균 → 그다음 AI끼리 평균
    const ais = [...Map.groupBy(said, (s) => s.ai)].map(([ai, list]) => ({ ai, price: Math.round(mean(list.map((s) => s.price))) }));
    out[product.id] = { price: Math.round(mean(ais.map((a) => a.price)) / 100) * 100, ais, said, week };
  }
  return { week, out };
}
/** 주마다 [AI, 값, 질문, 공식 가격이라고 말했나]만 남기는 짧은 기록. 찾은 사실을 셀 때 쓴다 */
export const brief = (out) => Object.fromEntries(Object.entries(out).map(([id, v]) => [id, v.said.map((s) => [s.ai, s.price, s.slug, saysOfficial(s.quote) ? 1 : 0])]));
