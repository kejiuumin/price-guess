import { dropGame, readDaily, readGame, readRecord, readSeen, saveGame, write } from './store.js';
import { judge, pickDeck, dailyDeck, today } from './game-rules.js';
import { play, setupButton } from './sound.js';
import { ART } from './art.js';
import { esc, won, short, gapText, officialGap, safeUrl, aiName, cleanQuote, questionUrl } from './format.js';
import { readWatch, watchText } from './watch.js';

const ROUNDS = 5, MIN = 10000, MAX = 5000000, START = 100000;
const $ = (s) => document.querySelector(s);
const MARK = { win: '승', lose: '패', draw: '무' };

// --- 움직임 --- 기기에서 '동작 줄이기'를 켰으면 바로 결과만 보여 준다.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let timers = [];
const later = (ms, fn) => (calm ? fn() : timers.push(setTimeout(fn, ms)));
const stopTimers = () => { timers.forEach(clearTimeout); timers = []; };
const move = (el, frames, ms, more) => { if (!calm) el?.animate(frames, { duration: ms, easing: 'cubic-bezier(.2,.9,.3,1.2)', ...more }); };
const bump = (el) => move(el, [{ transform: 'scale(1.07)' }, { transform: 'none' }], 140);
/** 숫자가 굴러 올라가며 정답에서 멈춘다. */
function countUp(el, to, ms) {
  if (calm) { el.textContent = to.toLocaleString('ko-KR'); return; }
  const t0 = performance.now();
  const tick = (now) => {
    if (!el.isConnected) return;
    const t = Math.min(1, (now - t0) / ms);
    el.textContent = (t < 1 ? Math.round((to * (1 - (1 - t) ** 3)) / 100) * 100 : to).toLocaleString('ko-KR');
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
function confetti(n = 46) {
  if (calm) return;
  const box = document.createElement('div');
  box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  document.body.append(box);
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.style.background = ['#ffd60a', '#0b57d0', '#16181d', '#d3202a'][i % 4];
    box.append(s);
    const x = (Math.random() - 0.5) * Math.min(innerWidth, 620), up = 120 + Math.random() * 230;
    s.animate([
      { transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: `translate(${x * 0.7}px,${-up}px) rotate(${x}deg)`, opacity: 1, offset: 0.35, easing: 'ease-in' },
      { transform: `translate(${x}px,${innerHeight * 0.6}px) rotate(${x * 4}deg)`, opacity: 0 },
    ], { duration: 1500 + Math.random() * 800, easing: 'ease-out', fill: 'forwards' });
  }
  setTimeout(() => box.remove(), 2500);
}

let products, cats, week, deck, round, results;
const seen = () => readSeen();
const remember = (ids) => write('seen', ids);

const record = () => readRecord();
function saveRecord(wins) {
  const r = record();
  write('record', { games: r.games + 1, best: Math.max(r.best, wins) });
}

const daily = () => readDaily();
/** 오늘의 5문제는 하루 첫 결과만 기록하고, 매일 이어 하면 연속 일수가 쌓인다. */
function saveDaily(line) {
  const d = daily(), day = today();
  if (d.date === day) return d;
  const next = { date: day, line, streak: d.date === today(-1) ? d.streak + 1 : 1, days: [...(d.days ?? (d.date ? [d.date] : [])), day].slice(-14) };
  write('daily', next);
  return next;
}
/** AI가 정가나 큰 용량 값을 말했으면 틀린 게 아니다. 그런 제품은 승부가 억울해서 게임에 내지 않는다 */
const fair = () => products.filter((p) => officialGap(p.ai.price, p) || Math.abs(p.ai.price - p.price) <= p.price * 0.01);
const cheaper = () => products.filter((p) => officialGap(p.ai.price, p) < -p.price * 0.01).length;
/** 주소가 #play면 게임, 아니면 메인. 뒤로 가기도 그대로 된다. */
let homeY = 0, clicked = false, first = true;
addEventListener('click', (e) => { if (e.target.closest?.('a[href^="#"]')) { clicked = true; if (!$('#home').hidden) homeY = scrollY; } }, true);
function route() {
  const hash = location.hash.match(/^#play(?:-(\w+))?$/);
  const playing = !!hash;
  mode = hash?.[1] === 'today' || cats.some((c) => c.id === hash?.[1]) ? hash[1] : 'all';
  stopTimers();
  document.querySelector('.confetti')?.remove();
  $('#home').hidden = playing;
  $('#bar-top').hidden = $('#game').hidden = !playing;
  document.body.classList.toggle('home', !playing);
  document.querySelectorAll('[data-nav]').forEach((a) => (a.dataset.nav === (playing ? 'play' : 'mark') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  // 뒤로 가기나 새로 고침으로 왔으면 끝난 판도 그대로 보여 준다
  const back = first ? performance.getEntriesByType('navigation')[0]?.type !== 'navigate' : !clicked;
  if (playing) { if (!resume(back)) newGame(); }
  else {
    const r = record();
    $('#record').textContent = r.games ? `지금까지 ${r.games}판, 최고 기록 ${r.best}승` : `5문제, 1분이면 끝나요`;
    const d = daily();
    $('#today').textContent = d.date === today() ? `오늘의 5문제 완료: ${d.line}` : '오늘의 5문제';
    drawHome(d);
    const g = readGame();
    $('#play-go').textContent = g && !g.done && g.mode === 'all' ? `하던 게임 이어 하기 (${g.round + 1}번 문제)` : '가격 맞히러 가기';
  }
  // 뒤로 왔으면 보던 자리로. 처음 열 때는 브라우저가 맞춰 준 자리를 건드리지 않는다
  if (playing || !first) scrollTo(0, playing || clicked ? 0 : homeY);
  first = clicked = false;
}

/** 최근 7일 출석과 담아 둔 제품 */
function drawHome(d) {
  const days = d.days ?? (d.date ? [d.date] : []);
  $('#days').innerHTML = [-6, -5, -4, -3, -2, -1, 0].map((n) => {
    const day = today(n), did = days.includes(day), name = '일월화수목금토'[new Date(day).getUTCDay()];
    return `<li class="${did ? 'did' : ''}${n ? '' : ' now'}" aria-label="${name}요일 ${did ? '했어요' : '안 했어요'}">${name}</li>`;
  }).join('');
  const alive = d.date === today() || d.date === today(-1);
  if (d.date) $('#streak').textContent = d.date === today() ? `${d.streak}일 연속! 내일은 새 5문제가 나와요` : alive ? `오늘 하면 ${d.streak + 1}일 연속이에요` : '오늘부터 다시 이어 가 보세요';
  const w = readWatch(), kept = products.filter((p) => p.id in w);
  $('#watch').hidden = !kept.length;
  $('#watch-list').innerHTML = kept.map((p) => `<li><a href="p/${p.id}/"><span class="thumb">${ART[p.art]}</span><span class="who"><b>${esc(p.name)}</b><small>${watchText(w[p.id], p.ai?.price, short)}</small></span></a></li>`).join('');
}

const exact = (p) => judge(p.price, p.ai.price, p.price) === 'draw';
let mode = 'all';
function newGame() {
  // AI가 정답을 그대로 말한 제품은 이길 수 없으니 되도록 한 판에 하나만 낸다.
  if (mode === 'today') deck = dailyDeck(fair(), exact, today(), ROUNDS);
  else {
    const pool = mode === 'all' ? fair() : fair().filter((p) => p.cat === mode);
    deck = pickDeck(pool, exact, seen(), ROUNDS);
  }
  round = 0; results = [];
  keep(); ask();
}
/** 하던 판을 이 탭에만 적어 둔다. 제품을 보러 갔다 와도 이어진다 */
const keep = (done = false) => saveGame({ mode, day: today(), ids: deck.map((p) => p.id), round, results: results.map((r) => [r.mine, r.result]), done });
function resume(back) {
  const g = readGame(), list = g?.ids.map((id) => products.find((p) => p.id === id));
  if (!g || g.mode !== mode || !list.every(Boolean) || (mode === 'today' && g.day !== today()) || (g.done && !back)) { dropGame(); return false; }
  deck = list; round = g.round; results = g.results.map(([mine, result], i) => ({ p: deck[i], mine, result }));
  if (g.done) finish(true); else if (results[round]) reveal(deck[round], results[round].mine); else ask();
  return true;
}
function score() {
  $('#mode').textContent = mode === 'today' ? '오늘의 5문제' : cats.find((c) => c.id === mode)?.name ?? '가격 맞히기';
  $('#score').innerHTML = deck.map((_, i) => {
    const r = results[i]?.result;
    return `<li class="${r ?? (i === round ? 'now' : '')}" aria-label="${i + 1}번 ${r ? MARK[r] : ''}">${r ? MARK[r] : i + 1}</li>`;
  }).join('');
}

// 막대는 1만~500만원 로그 눈금. 모든 문제가 같은 범위라 막대에서 정답이 새지 않는다.
const toPrice = (t) => {
  const v = MIN * (MAX / MIN) ** (t / 1000);
  const unit = v < 100000 ? 1000 : v < 1000000 ? 10000 : 50000;
  return Math.round(v / unit) * unit;
};
const toSlider = (v) => (Math.log(Math.min(MAX, Math.max(MIN, v)) / MIN) / Math.log(MAX / MIN)) * 1000;

function ask() {
  stopTimers();
  score();
  const p = deck[round];
  let guess = START, touched = false;
  $('#game').innerHTML = `
    <form>
      ${round ? '' : '<p class="rule">막대를 움직여 가격을 맞혀 보세요. AI가 말한 가격보다 공식몰에 가까우면 이겨요.</p>'}
      <div class="tag pop">
        <div class="goods"><div class="art ${p.art}">${ART[p.art]}</div><h2>${esc(p.name)}</h2><p>${esc(p.spec)}</p></div>
        <div class="price"><label for="amount">${esc(p.mall)} 공식몰에서는 얼마일까요?</label>
          <div class="amount"><input id="amount" inputmode="numeric" autocomplete="off" maxlength="9"><span>원</span></div></div>
      </div>
      <div class="controls">
        <button type="button" class="step" data-d="-1" aria-label="만원 내리기">−</button>
        <input type="range" id="bar" min="0" max="1000" aria-label="가격 막대">
        <button type="button" class="step" data-d="1" aria-label="만원 올리기">+</button>
      </div>
      <button class="go">가격을 정해 주세요</button>
    </form>`;
  const amount = $('#amount'), bar = $('#bar'), go = $('#game .go');
  const show = (from) => {
    if (from !== 'text') amount.value = guess.toLocaleString('ko-KR');
    if (from !== 'bar') bar.value = toSlider(guess);
    bar.setAttribute('aria-valuetext', won(guess));
    go.textContent = touched && guess ? `${short(guess)}으로 AI와 붙기` : '가격을 정해 주세요';
    go.disabled = !touched || guess < 1000;
    go.style.opacity = go.disabled ? 0.45 : 1;
  };
  bar.oninput = () => {
    const before = guess;
    touched = true; guess = toPrice(+bar.value); show('bar');
    if (guess !== before) { bump(amount); play('tick'); }
  };
  amount.onfocus = () => amount.select();
  amount.oninput = () => {
    touched = true; guess = Number(amount.value.replace(/\D/g, ''));
    amount.value = guess ? guess.toLocaleString('ko-KR') : ''; show('text');
  };
  document.querySelectorAll('.step').forEach((b) => (b.onclick = () => { touched = true; guess = Math.max(MIN, guess + b.dataset.d * 10000); show(); bump(amount); play('tick'); }));
  $('#game form').onsubmit = (e) => { e.preventDefault(); if (!go.disabled) reveal(p, guess); };
  show();
  play('drop');
}

function reveal(p, mine) {
  const ai = p.ai.price, result = judge(mine, ai, p.price);
  results[round] = { p, mine, result }; keep();
  remember([...new Set([...seen(), p.id])]);
  const title = { win: '내가 더 가까웠어요', lose: 'AI가 더 가까웠어요', draw: '비겼어요' }[result];
  const last = round === deck.length - 1;
  // 정답을 가운데에 두고, 많이 벗어날수록 끝으로 간다.
  const far = Math.max(Math.abs(mine - p.price), Math.abs(ai - p.price), p.price * 0.02);
  const at = (v) => 50 + ((v - p.price) / far) * 42;
  const from = (v) => (v < p.price ? 0 : 100);
  $('#game').innerHTML = `
    <h2 class="verdict" tabindex="-1">${calm ? title : '누가 더 가까울까요?'}</h2>
    <div class="tag pop">
      <div class="price"><span class="cap">${esc(p.name)} 공식몰 가격</span><div class="amount"><em id="answer" aria-label="${won(p.price)}">0</em><span>원</span></div></div>
      <div class="track" aria-hidden="true"><i class="goal"></i><i class="pin me" style="left:${at(mine)}%">나</i><i class="pin ai" style="left:${at(ai)}%">AI</i></div>
      <ul class="rows">
        <li><span>나</span><b>${won(mine)}</b><span class="gap">${gapText(mine, p)}</span></li>
        <li><span>${esc(aiName(p.ai.ais))}</span><b>${won(ai)}</b><span class="gap">${gapText(ai, p)}</span></li>
      </ul>
    </div>
    <div class="links">
      <a href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener">${esc(p.mall)} 공식몰에서 보기</a> (${esc(p.checked ?? checkedAt)} 확인)${p.memberPrice ? `<br>회원으로 로그인하면 ${won(p.memberPrice)}이지만, 회원 할인은 정답에서 뺐어요.` : ''}
      <br><a href="p/${p.id}/">이 제품 가격 자세히 보기</a>
      <details><summary>AI가 실제로 한 말</summary>${p.ai.said.map((s) => `<blockquote><strong>${esc(s.ai)}</strong> ${won(s.price)}<br>${esc(cleanQuote(s.quote))}<br><a href="${questionUrl(s.slug)}" target="_blank" rel="noopener">GenRank.com 질문: ${esc(s.question)}</a> (${esc(s.measuredAt)} 측정)</blockquote>`).join('')}</details>
    </div>
    <button class="go">${last ? '결과 보기' : '다음 제품'}</button>`;
  $('#game .go').onclick = () => { stopTimers(); if (last) finish(); else { round++; keep(); ask(); } scrollTo(0, 0); };
  const [meRow, aiRow] = document.querySelectorAll('.rows li');
  const slide = [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }];
  countUp($('#answer'), p.price, 1000);
  if (!calm) { play('roll'); later(1050, () => play('me')); later(1750, () => play('ai')); }
  move($('.pin.me'), [{ left: `${from(mine)}%`, opacity: 0 }, { opacity: 1, offset: 0.15 }, { left: `${at(mine)}%` }], 700, { delay: 1050, fill: 'backwards' });
  move(meRow, slide, 350, { delay: 1050, fill: 'backwards' });
  move($('.pin.ai'), [{ left: `${from(ai)}%`, opacity: 0 }, { opacity: 1, offset: 0.15 }, { left: `${at(ai)}%` }], 900, { delay: 1750, fill: 'backwards' });
  move(aiRow, slide, 350, { delay: 1750, fill: 'backwards' });
  later(2650, () => {
    const v = $('.verdict');
    v.textContent = title;
    play(result);
    if (result !== 'draw') (result === 'win' ? meRow : aiRow).classList.add('closer');
    score();
    move($('#score').children[round], [{ transform: 'scale(1.7)' }, { transform: 'none' }], 450);
    if (result === 'win') {
      move(v, [{ transform: 'scale(1.5) rotate(-4deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380);
      move($('.pin.me'), [{ transform: 'translate(-50%,0)' }, { transform: 'translate(-50%,-12px)' }, { transform: 'translate(-50%,0)' }], 380, { iterations: 3 });
      confetti();
    } else if (result === 'lose') {
      move(v, [0, -9, 8, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 420, { easing: 'ease-out' });
      move($('.pin.ai'), [{ transform: 'translate(-50%,0)' }, { transform: 'translate(-50%,10px)' }, { transform: 'translate(-50%,0)' }], 380, { iterations: 3 });
    } else move(v, [{ transform: 'scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380);
  });
  $('.verdict').focus({ preventScroll: true });
  scrollTo(0, 0);
}

function finish(again = false) {
  stopTimers();
  const n = (k) => results.filter((r) => r.result === k).length;
  const [w, l, d] = [n('win'), n('lose'), n('draw')];
  const line = `${w}승 ${l}패${d ? ` ${d}무` : ''}`;
  if (!again) saveRecord(w);
  const isToday = mode === 'today', d5 = isToday && saveDaily(line);
  keep(true);
  const label = isToday ? `오늘의 5문제(${today()})` : mode === 'all' ? '' : cats.find((c) => c.id === mode).name;
  if (!again) play('finish');
  score();
  $('#game').innerHTML = `
    <h2 class="verdict" tabindex="-1">AI 상대로 ${line}<small>이 게임의 제품 ${products.length}개 중 ${cheaper()}개는 AI가 공식몰보다 싸게 말했어요.${isToday && d5.streak > 1 ? ` ${d5.streak}일 연속으로 하고 있어요.` : ''}</small></h2>
    <div class="tag pop"><ul class="rows">${results.map((r) => `<li><a href="p/${r.p.id}/">${esc(r.p.name)}</a><b>${won(r.p.price)}</b><span class="gap">나 ${short(r.mine)} · ${esc(aiName(r.p.ai.ais))} ${short(r.p.ai.price)} · ${{ win: '이김', lose: '짐', draw: '비김' }[r.result]}</span></li>`).join('')}</ul></div>
    <div style="height:18px"></div>
    <button class="go" id="again">${isToday ? '전부 섞어서 더 하기' : '다른 제품으로 다시 하기'}</button>
    <button class="go second" id="share">결과 복사하기</button>
    <a class="go second" href="#">처음으로</a>`;
  move($('.verdict'), [{ transform: 'scale(1.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420);
  document.querySelectorAll('.rows li').forEach((li, i) => move(li, [{ opacity: 0, transform: 'translateX(-22px)' }, { opacity: 1, transform: 'none' }], 320, { delay: 250 + i * 130, fill: 'backwards' }));
  [...$('#score').children].forEach((li, i) => move(li, [{ transform: 'none' }, { transform: 'translateY(-9px)' }, { transform: 'none' }], 360, { delay: 250 + i * 130 }));
  if (w > l) later(500, () => confetti(80));
  $('#again').onclick = () => { if (isToday) location.hash = '#play'; else newGame(); scrollTo(0, 0); };
  $('#share').onclick = async (e) => {
    const text = `가격 맞히기 ${label ? label + ', ' : ''}AI 상대로 ${line}\n${results.map((r) => MARK[r.result]).join(' ')}\n${location.origin}${location.pathname}`;
    try { await navigator.clipboard.writeText(text); e.target.textContent = '복사했어요'; } catch { e.target.textContent = '복사하지 못했어요'; }
  };
  $('.verdict').focus({ preventScroll: true });
}

let checkedAt;
// 자료를 받는 동안에도 게임 주소로 오면 기다리는 화면을 보여 주고, 3초가 넘으면 느리다고 알린다.
const waiting = () => { const on = /^#play/.test(location.hash); $('#home').hidden = on; $('#game').hidden = !on; document.body.classList.toggle('home', !on); };
const slow = setTimeout(() => { const m = $('#game .msg'); if (m) m.textContent = '연결이 느려요. 문제를 계속 가져오고 있어요'; }, 3000);
addEventListener('hashchange', waiting); waiting();
try {
  const [a, b] = await Promise.all(['data/products.json', 'data/ai-prices.json'].map(async (u) => {
    const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(u); return r.json();
  }));
  checkedAt = a.checkedAt; week = b.week; cats = a.categories;
  products = a.products.filter((p) => b.prices[p.id]).map((p) => ({ ...p, ai: b.prices[p.id] }));
  if (!products.length) throw new Error('empty');
  clearTimeout(slow); removeEventListener('hashchange', waiting);
  setupButton($('#sound'));
  addEventListener('hashchange', route);
  route();
} catch {
  clearTimeout(slow); removeEventListener('hashchange', waiting);
  // 게임만 못 여는 것이니 첫 화면의 채점과 찾기는 그대로 쓸 수 있게 둔다
  addEventListener('hashchange', waiting); waiting();
  $('#game').innerHTML = '<p class="msg" role="alert">문제를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p><button class="go" id="reload">다시 불러오기</button><a class="go second" href="check/">제품별 가격 먼저 보기</a>';
  $('#reload').onclick = () => location.reload();
}
