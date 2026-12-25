// 담아 둔 제품: { 제품 id: 담을 때 AI가 말한 가격 }
export const readWatch = () => { try { return JSON.parse(localStorage.getItem('watch')) ?? {}; } catch { return {}; } };
export const saveWatch = (w) => { try { localStorage.setItem('watch', JSON.stringify(w)); return true; } catch { return false; } };
/** 담은 뒤 AI 가격이 어떻게 됐는지 */
export function watchText(before, now, short) {
  if (!now) return '이번 주에는 가격을 말한 AI가 없어요';
  if (!before) return `이번 주 AI 가격은 ${short(now)}`;
  const d = now - before;
  return Math.abs(d) < 1000 ? `AI가 말하는 가격이 그대로예요 (${short(now)})` : `담은 뒤 AI 가격이 ${short(Math.abs(d))} ${d > 0 ? '올랐어요' : '내렸어요'} (${short(now)})`;
}
