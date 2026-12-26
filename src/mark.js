// 첫 화면: 받은 답을 붙여 넣으면 그 자리에서 채점한다. 글은 서버로 보내지 않는다.
import { grade, sheetHtml } from './grade.js';
import { esc, questionUrl } from './format.js';
const $ = (s) => document.querySelector(s), out = $('#graded'), box = $('#paste'), note = $('#paste-note');
let data, answers, loading;
const load = () => (loading ??= Promise.all(['products', 'answers'].map((f) => fetch(`data/${f}.json`, { signal: AbortSignal.timeout(15000) }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }))).then(([p, a]) => { data = p; answers = a; }).catch((e) => { loading = null; throw e; }));
const samples = $('#samples'), title = $('#try-title'), sampleTitle = title.textContent;
async function show(make, { mine = false, still = false } = {}) {
  const slow = setTimeout(() => { note.textContent = '공식몰 가격을 가져오고 있어요'; }, 600);
  try { await load(); note.textContent = ''; } catch { note.textContent = '공식몰 가격을 불러오지 못했어요. 연결을 확인하고 다시 눌러 주세요.'; return; } finally { clearTimeout(slow); }
  const { text, from } = make();
  out.innerHTML = sheetHtml(grade(text, data.products), { checkedAt: data.checkedAt, from });
  samples.hidden = mine; title.textContent = mine ? '붙여 넣은 답을 채점했어요' : sampleTitle;
  if (mine) out.insertAdjacentHTML('beforeend', '<button type="button" class="go second" id="more-one">다른 답 채점하기</button>');
  if (still) return;
  out.classList.remove('fresh'); void out.offsetWidth; out.classList.add('fresh');
  out.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
for (const b of document.querySelectorAll('[data-sample]')) b.onclick = () => {
  document.querySelectorAll('[data-sample]').forEach((x) => x.setAttribute('aria-pressed', x === b));
  show(() => { const a = answers[b.dataset.sample]; return { text: a.text, from: `${esc(a.ai)}의 답 · <a href="${questionUrl(a.slug)}" target="_blank" rel="noopener">${esc(a.question)}</a> · ${esc(a.week)} 주` }; });
};
$('#mark').onsubmit = (e) => {
  e.preventDefault();
  if (box.value.trim().length < 10) { note.textContent = 'AI가 준 답을 통째로 복사해서 위 칸에 붙여 넣어 주세요.'; box.focus(); return; }
  document.querySelectorAll('[data-sample]').forEach((x) => x.setAttribute('aria-pressed', false));
  show(() => ({ text: box.value }), { mine: true });
};
// 붙여 넣을 답이 없는 사람도 어떻게 되는지 그대로 해 본다
$('#try-one').onclick = async () => {
  try { await load(); } catch { note.textContent = '예시를 불러오지 못했어요. 연결을 확인하고 다시 눌러 주세요.'; return; }
  box.value = answers[0].text; $('#mark').requestSubmit();
};
// 다른 화면에 갔다가 뒤로 오면 브라우저가 글을 되살려 준다. 채점 결과도 다시 보여 준다
addEventListener('pageshow', () => setTimeout(() => { if (box.value.trim().length >= 10 && !$('#more-one')) show(() => ({ text: box.value }), { mine: true, still: true }); }));
// 칸을 누를 때 공식몰 가격을 미리 받아 두면 붙여 넣자마자 채점된다
box.addEventListener('focus', () => load().catch(() => {}), { once: true });
// 붙여 넣으면 버튼을 누르지 않아도 바로 채점한다
box.onpaste = () => setTimeout(() => $('#mark').requestSubmit());
out.addEventListener('click', async (e) => {
  if (e.target.closest('#more-one')) { box.value = ''; scrollTo(0, 0); box.focus({ preventScroll: true }); return; }
  const b = e.target.closest('[data-ask]'); if (!b) return;
  const tip = out.querySelector('.g-tip');
  try { await navigator.clipboard.writeText(b.dataset.ask); tip.textContent = '질문을 복사했어요. 답을 준 AI에게 붙여 넣고, 새 답이 오면 여기서 다시 채점해 보세요.'; }
  catch { tip.innerHTML = `복사가 막혀 있어요. 아래 글을 길게 눌러 복사하세요.<br><span class="raw">${esc(b.dataset.ask)}</span>`; }
});
