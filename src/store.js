// 이 기기에 남긴 기록을 읽고 쓴다. github.io 주소는 다른 저장소와 저장 공간을 같이 쓰므로,
// 읽을 때마다 모양을 확인하고 이상한 값은 버린다.
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
export const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const count = (v) => (Number.isSafeInteger(v) && v >= 0 && v < 1e6 ? v : 0);
const DAY = /^\d{4}-\d\d-\d\d$/, LINE = /^\d승 \d패(?: \d무)?$/;
const day = (v) => (typeof v === 'string' && DAY.test(v) ? v : '');
/** 풀어 본 제품 id 목록 */
export const readSeen = (v = read('seen')) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(-500) : []);
export const readRecord = (v = read('record')) => ({ games: count(obj(v).games), best: Math.min(5, count(obj(v).best)) });
/** 오늘의 5문제: 마지막 날, 결과, 연속 일수, 한 날들 */
export function readDaily(v = read('daily')) {
  const { date, line, streak, days } = obj(v);
  if (!day(date)) return {};
  return { date, line: LINE.test(line) ? line : '', streak: count(streak) || 1, days: Array.isArray(days) ? days.filter(day).slice(-14) : [date] };
}
/** 담아 둔 제품: { 제품 id: 담을 때 AI가 말한 가격 } */
export const readWatch = (v = read('watch')) => Object.fromEntries(Object.entries(obj(v)).filter(([id]) => /^[a-z0-9-]{1,60}$/.test(id)).slice(0, 200).map(([id, n]) => [id, count(n) || (Number.isFinite(n) && n > 0 && n < 1e9 ? n : null)]));
