// GenRank.com API를 불러 AI가 말한 가격을 뽑는다.
//   GET https://www.genrank.com/api/v2/questions/results?slugs=...&language=ko   AI 답변 원문
//   GET https://www.genrank.com/api/v2/categories?language=ko                     분야 이름
// 실행: GENRANK_API_KEY=... npm run update
// 결과: data/ai-prices.json (키는 저장하지 않는다)
import { readFile, writeFile } from 'node:fs/promises';
import { brief, collect } from './collect.mjs';
import { cleanNames, cleanResults } from './validate.mjs';
import { countWhen } from './extract.mjs';
import { pickAnswers } from '../src/grade.js';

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

// 헤드폰 제품을 채점하려고 더 받는 질문. 날짜 통계는 9주 내내 같은 31개로 센다
const EXTRA = ['electronics-audio-best-general-2', 'electronics-audio-best-general-4', 'headphones-sound-quality-ko', 'noise-cancelling-headphones-available-ko'];

const root = new URL('../', import.meta.url);
const { products } = JSON.parse(await readFile(new URL('data/products.json', root), 'utf8'));

const res = await fetch(`${API}/questions/results?slugs=${[...QUESTIONS, ...EXTRA].join(',')}&language=ko`, {
  headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(60000),
});
if (!res.ok) throw new Error(`GenRank API 오류 ${res.status}`);
const results = cleanResults((await res.json()).results, [...QUESTIONS, ...EXTRA]);

// 링크에 쓸 분야 이름: GET /categories
const catRes = await fetch(`${API}/categories?language=ko`, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(60000) });
if (!catRes.ok) throw new Error(`GenRank API 오류 ${catRes.status}`);
const used = new Set(results.map((r) => r.question.categories[0]));
const names = cleanNames((await catRes.json()).categories, used);

// 도중에 멈춰도 파일끼리 어긋나지 않게, 다 계산한 다음 한꺼번에 저장한다
const files = [], save = (url, body) => files.push([url, body]);
const { week, out } = collect(results, products);
// 답변 형식이 바뀌어 가격을 거의 못 읽으면 지난주 자료를 지키고 멈춘다.
if (Object.keys(out).length < products.length / 3) throw new Error(`가격을 읽은 제품이 ${Object.keys(out).length}개뿐이라 저장하지 않았어요`);
const historyFile = new URL('data/history.json', root);
const history = JSON.parse(await readFile(historyFile, 'utf8').catch(() => '{}'));
history[week] = Object.fromEntries(Object.entries(out).map(([id, v]) => [id, v.price]));
save(historyFile, JSON.stringify(history, null, 2) + '\n');
// 가격을 말한 답이 언제 가격인지 밝혔는지, 주마다 쌓는다
const whenFile = new URL('data/when.json', root);
const when = JSON.parse(await readFile(whenFile, 'utf8').catch(() => '{}'));
when[week] = countWhen(results.filter((r) => QUESTIONS.includes(r.question.slug)));
save(whenFile, JSON.stringify(when, null, 2) + '\n');
// 첫 화면에서 채점해 보일 실제 답변. 고를 답이 없으면 지난 것을 둔다
const answers = pickAnswers(results, products);
if (answers.length) save(new URL('data/answers.json', root), JSON.stringify(answers, null, 2) + '\n');
const saidFile = new URL('data/said.json', root);
const saidLog = JSON.parse(await readFile(saidFile, 'utf8').catch(() => '{}'));
saidLog[week] = brief(out);
save(saidFile, JSON.stringify(saidLog) + '\n');
// 이번 주에 값을 말한 AI가 없으면 지난 9주 안의 마지막 값을 그 주 이름과 함께 둔다
const old = JSON.parse(await readFile(new URL('data/ai-prices.json', root), 'utf8').catch(() => '{"prices":{}}'));
for (const [id, v] of Object.entries(old.prices)) if (!out[id] && v.week && Date.parse(week) - Date.parse(v.week) <= 8 * 7 * 864e5 && products.some((p) => p.id === id)) out[id] = v;
Object.assign(names, Object.fromEntries(Object.entries(old.categories ?? {}).filter(([k]) => !names[k])));
save(new URL('data/ai-prices.json', root), JSON.stringify({ source: 'GenRank.com', week, categories: names, prices: out }, null, 2) + '\n');
for (const [url, body] of files) await writeFile(url, body);
for (const p of products) console.log(p.name, '| 정답', p.price, '| AI', out[p.id]?.price, '|', out[p.id]?.ais.map((a) => `${a.ai} ${a.price}`).join(', '));
