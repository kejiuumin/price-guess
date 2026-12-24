// 효과음. 음원 파일 없이 브라우저가 직접 소리를 만든다. 처음에는 꺼져 있다.
let ctx, on = false;
try { on = localStorage.getItem('sound') === 'on'; } catch { /* 저장이 막혀 있으면 꺼진 채로 둔다 */ }

function note(freq, at = 0, len = 0.12, { type = 'triangle', vol = 0.16, to } = {}) {
  const t = ctx.currentTime + at, osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + len);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + len + 0.02);
}
const SOUNDS = {
  tick: () => note(900, 0, 0.035, { type: 'square', vol: 0.035 }),
  drop: () => note(320, 0, 0.16, { to: 120, vol: 0.2 }),
  roll: () => { for (let i = 0; i < 14; i++) note(420 + i * 38, i * 0.068, 0.05, { type: 'square', vol: 0.03 }); note(1320, 1, 0.25); },
  me: () => note(300, 0, 0.5, { to: 620, type: 'sine', vol: 0.14 }),
  ai: () => note(180, 0, 0.6, { to: 420, type: 'sawtooth', vol: 0.05 }),
  win: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.1, i === 3 ? 0.5 : 0.14)),
  lose: () => [392, 349, 294].forEach((f, i) => note(f, i * 0.17, i === 2 ? 0.45 : 0.18, { to: f * 0.94 })),
  draw: () => [440, 440].forEach((f, i) => note(f, i * 0.16, 0.14)),
  finish: () => [523, 523, 659, 784, 659, 1047].forEach((f, i) => note(f, i * 0.12, i === 5 ? 0.6 : 0.14)),
};
function ready() {
  const AC = window.AudioContext ?? window.webkitAudioContext;
  if (!AC) return false;
  ctx ??= new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}
let lastTick = 0;
export function play(name) {
  if (!on || !ready()) return;
  if (name === 'tick') { const now = performance.now(); if (now - lastTick < 45) return; lastTick = now; }
  SOUNDS[name]();
}
export function setupButton(btn) {
  const draw = () => {
    btn.setAttribute('aria-pressed', on);
    btn.querySelector('span').textContent = on ? '소리 켜짐' : '소리 꺼짐';
  };
  btn.onclick = () => {
    on = !on;
    try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch { /* 이번 방문에만 적용 */ }
    draw(); play('draw');
  };
  btn.hidden = false; draw();
}
