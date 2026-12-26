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
// 하던 게임은 탭을 닫으면 사라지는 곳에 둔다. 깨졌거나 남이 바꾼 값이면 없는 것으로 본다
const GAME = 'price-guess-game';
export function readGame() {
  try {
    const g = JSON.parse(sessionStorage.getItem(GAME)), n = g.ids.length;
    const ok = typeof g.mode === 'string' && n > 0 && n <= 5 && g.ids.every((x) => typeof x === 'string') && Number.isInteger(g.round) && g.round >= 0 && g.round < n
      && Array.isArray(g.results) && (g.results.length === g.round || g.results.length === g.round + 1) && (!g.done || g.results.length === n)
      && g.results.every((r) => Array.isArray(r) && Number.isFinite(r[0]) && r[0] > 0 && ['win', 'lose', 'draw'].includes(r[1]));
    return ok ? g : null;
  } catch { return null; }
}
export const saveGame = (g) => { try { sessionStorage.setItem(GAME, JSON.stringify(g)); } catch { /* 저장을 막아도 게임은 된다 */ } };
export const dropGame = () => { try { sessionStorage.removeItem(GAME); } catch { /* 위와 같다 */ } };
