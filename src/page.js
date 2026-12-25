// 질문 복사, 가격 비교, 담아 두기, 제품 찾기
import { checkSeen } from './format.js';
import { readWatch, saveWatch } from './watch.js';

for (const b of document.querySelectorAll('.copy')) {
  const label = b.textContent;
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = '복사했어요. AI에게 붙여 넣으세요'; } catch { b.textContent = b.dataset.copy; }
    setTimeout(() => { b.textContent = label; }, 3000);
  };
}
// 새 측정은 매주 나온다. 측정 주에서 16일이 넘게 지났으면 갱신이 멈춘 것이니 알린다.
const notice = document.querySelector('#notice');
if (notice && Date.now() - Date.parse(notice.dataset.week) > 16 * 864e5) notice.hidden = false;

// 지금 보고 있는 가격 비교
const seen = document.querySelector('#seen');
if (seen) {
  const input = seen.querySelector('input'), out = seen.querySelector('#seen-result');
  input.oninput = () => { const n = Number(input.value.replace(/\D/g, '')); input.value = n ? n.toLocaleString('ko-KR') : ''; };
  seen.onsubmit = (e) => {
    e.preventDefault();
    const n = Number(input.value.replace(/\D/g, ''));
    if (n < 1000) { out.textContent = '가격을 원 단위로 넣어 주세요. 예: 59,000'; input.focus(); return; }
    const r = checkSeen(n, Number(seen.dataset.price), Number(seen.dataset.ai));
    out.innerHTML = `<b>${r.title}</b><p>${r.versus} ${r.next}</p>`;
  };
}

// 담아 두기: 이 기기에만 저장하고, 메인에서 AI 가격이 바뀌었는지 보여 준다
const keep = document.querySelector('#keep');
if (keep) {
  const id = keep.dataset.id, draw = () => { const on = id in readWatch(); keep.textContent = on ? '담아 뒀어요. 메인에서 볼 수 있어요 (빼기)' : '담아 두고 다음 주에 다시 보기'; keep.setAttribute('aria-pressed', on); };
  keep.hidden = false; draw();
  keep.onclick = () => {
    const w = readWatch();
    if (id in w) delete w[id]; else w[id] = Number(keep.dataset.ai) || null;
    if (!saveWatch(w)) { keep.textContent = '이 브라우저에서는 저장할 수 없어요'; return; }
    draw();
  };
}

const q = document.querySelector('#q');
if (q) q.oninput = () => {
  const word = q.value.trim().toLowerCase();
  let shown = 0;
  for (const s of document.querySelectorAll('.group')) {
    let n = 0;
    for (const li of s.querySelectorAll('li')) { li.hidden = !li.dataset.name.includes(word); n += !li.hidden; }
    s.hidden = !n; shown += n;
  }
  document.querySelector('#none').hidden = shown > 0;
};
// 메인에서 찾은 말을 이어받는다
if (q) { q.value = new URLSearchParams(location.search).get('q') ?? ''; if (q.value) q.oninput(); }
