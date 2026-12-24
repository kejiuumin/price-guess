/** 정답에 더 가까운 쪽이 이긴다. 두 오차의 차이가 정답의 1% 이내면 무승부. */
export function judge(mine, ai, answer) {
  const gap = Math.abs(ai - answer) - Math.abs(mine - answer);
  if (Math.abs(gap) <= answer * 0.01) return 'draw';
  return gap > 0 ? 'win' : 'lose';
}

export function shuffle(a, rand = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** 안 풀어 본 제품부터, AI가 정답을 그대로 말한 제품(exact)은 하나만. 모자라면 exact로 채운다. */
export function pickDeck(pool, exact, done, n, rand = Math.random) {
  const fresh = (list) => [...shuffle(list.filter((p) => !done.includes(p.id)), rand), ...shuffle(list.filter((p) => done.includes(p.id)), rand)];
  const hard = fresh(pool.filter(exact)), open = fresh(pool.filter((p) => !exact(p)));
  const main = open.slice(0, hard.length ? n - 1 : n);
  return shuffle([...main, ...hard.slice(0, n - main.length)], rand);
}
/** 한국 날짜 (YYYY-MM-DD). offset은 며칠 뒤인지 */
export const today = (offset = 0, now = Date.now()) => new Date(now + 9 * 3600e3 + offset * 864e5).toISOString().slice(0, 10);
/** 같은 날에는 누구에게나 같은 5문제가 나온다. */
export function dailyDeck(products, exact, day, n) {
  let s = [...day].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const rand = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return pickDeck([...products].sort((a, b) => (a.id < b.id ? -1 : 1)), exact, [], n, rand);
}
