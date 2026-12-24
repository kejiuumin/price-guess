// 질문 복사 버튼과 제품 찾기
for (const b of document.querySelectorAll('.copy')) {
  const label = b.textContent;
  b.onclick = async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = '복사했어요. AI에게 붙여 넣으세요'; } catch { b.textContent = b.dataset.copy; }
    setTimeout(() => { b.textContent = label; }, 3000);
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
