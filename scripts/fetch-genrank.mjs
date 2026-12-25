// GenRank.com API를 불러 AI가 말한 가격을 뽑는다.
//   GET https://www.genrank.com/api/v2/questions/results?slugs=...&language=ko   AI 답변 원문
//   GET https://www.genrank.com/api/v2/categories?language=ko                     분야 이름
// 실행: GENRANK_API_KEY=... npm run update
// 결과: data/ai-prices.json (키는 저장하지 않는다)
import { readFile, writeFile } from 'node:fs/promises';
import { findPrice } from './extract.mjs';

const API = process.env.GENRANK_API_URL ?? 'https://www.genrank.com/api/v2'; // 테스트에서만 바꾼다
const KEY = process.env.GENRANK_API_KEY;
if (!KEY) throw new Error('GENRANK_API_KEY 환경 변수가 필요해요');

const QUESTIONS = [
  'home-appliances-major-best-refrigerator',
  'electronics-audio-best-general',
  'electronics-audio-best-general-3',
  'electronics-phones-best-general',
  'electronics-phones-best-general-2',
  'electronics-phones-best-general-5',
  'electronics-phones-best-general-6',
  'smartphones-available-today-ko',
  'affordable-mattresses-ko',
  'home-mattresses-best-topper',
  'electronics-wearables-best-general',
  'electronics-wearables-best-general-4',
  'electronics-speakers-best-general',
  'electronics-speakers-best-general-2',
  'speakers-offer-sound-price-ko',
  'electronics-cameras-best-general',
  'beginner-cameras-learning-photography-ko',
  'drones-overall-ko',
  'electronics-drones-best-general',
  'home-appliances-small-best-rice-cooker',
  'home-appliances-small-best-juicer',
  'home-furniture-best-office-chair',
  'sports-camping-best-general-2',
  'sports-running-best-general-2',
  'fashion-watches-transactional-luxury-watches',
  'fashion-watches-best-automatic-watches',
  'watches-everyday-wear-ko',
  'office-pens-best-general-2',
  'pens-writing-instruments-make-gifts-ko',
  'beauty-fragrance-best-solid-perfume',
  'beauty-devices-best-lifting-device',
];

const root = new URL('../', import.meta.url);
const { products } = JSON.parse(await readFile(new URL('data/products.json', root), 'utf8'));

const res = await fetch(`${API}/questions/results?slugs=${QUESTIONS.join(',')}&language=ko`, {
  headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(60000),
});
if (!res.ok) throw new Error(`GenRank API 오류 ${res.status}`);
const { results } = await res.json();

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
// 링크에 쓸 분야 이름: GET /categories
const catRes = await fetch(`${API}/categories?language=ko`, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(60000) });
if (!catRes.ok) throw new Error(`GenRank API 오류 ${catRes.status}`);
const used = new Set(results.map((r) => r.question.categories[0]));
const names = Object.fromEntries((await catRes.json()).categories.filter((c) => used.has(c.key)).map((c) => [c.key, c.name_ko]));

const out = {};
let week = '';
for (const product of products) {
  const said = [];
  for (const { question, models, responses } of results) {
    const aiNames = Object.fromEntries(models.map((m) => [m.model_id, m.name]));
    for (const r of responses) {
      if (r.week_start > week) week = r.week_start;
      const hit = findPrice(r.response_text ?? '', product, products);
      if (hit) said.push({ ai: aiNames[r.model_id], ...hit, question: question.text, slug: question.slug, category: question.categories[0], measuredAt: r.measured_at.slice(0, 10) });
    }
  }
  if (!said.length) { console.warn(`가격 없음: ${product.name}`); continue; }
  // 같은 AI가 여러 번 말했으면 먼저 그 AI 안에서 평균 → 그다음 AI끼리 평균
  const byAi = Map.groupBy(said, (s) => s.ai);
  const ais = [...byAi].map(([ai, list]) => ({ ai, price: Math.round(mean(list.map((s) => s.price))) }));
  out[product.id] = { price: Math.round(mean(ais.map((a) => a.price)) / 100) * 100, ais, said };
}
// 답변 형식이 바뀌어 가격을 거의 못 읽으면 지난주 자료를 지키고 멈춘다.
if (Object.keys(out).length < products.length / 2) throw new Error(`가격을 읽은 제품이 ${Object.keys(out).length}개뿐이라 저장하지 않았어요`);
const historyFile = new URL('data/history.json', root);
const history = JSON.parse(await readFile(historyFile, 'utf8').catch(() => '{}'));
history[week] = Object.fromEntries(Object.entries(out).map(([id, v]) => [id, v.price]));
await writeFile(historyFile, JSON.stringify(history, null, 2) + '\n');
await writeFile(new URL('data/ai-prices.json', root), JSON.stringify({ source: 'GenRank.com', week, categories: names, prices: out }, null, 2) + '\n');
for (const p of products) console.log(p.name, '| 정답', p.price, '| AI', out[p.id]?.price, '|', out[p.id]?.ais.map((a) => `${a.ai} ${a.price}`).join(', '));
