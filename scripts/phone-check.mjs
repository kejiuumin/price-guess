// 휴대폰 폭 6가지에서 화면을 직접 재고, 안 될 때 화면까지 찍어 docs/phone-check.md 에 남긴다.
// 실행: npm start 를 켠 뒤 PLAYWRIGHT_FROM=playwright가 설치된 폴더 node scripts/phone-check.mjs
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_FROM ?? '.', 'x.js'))('@playwright/test');
const U = process.env.CHECK_URL ?? 'http://localhost:5178/', dir = new URL('../docs/phone/', import.meta.url); await mkdir(dir, { recursive: true });
const shot = (p, n) => p.screenshot({ path: fileURLToPath(new URL(`${n}.png`, dir)) });
const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] }), errors = [];
const open = async (width, height) => { const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => errors.push(e.message)); return p; };
const measure = (p) => p.evaluate(() => {
  const seen = (e) => e.offsetParent && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.off'), small = [];
  for (const e of document.querySelectorAll('button,input,textarea,select,summary,a.go,a.f-go,.cats a,nav a,.list>li>a')) if (seen(e) && !e.classList.contains('off')) { const r = e.getBoundingClientRect(); if (r.height < 44) small.push(`${e.textContent.trim().slice(0, 14) || e.id} ${Math.round(r.height)}`); }
  const fonts = [...document.querySelectorAll('body *')].filter((e) => seen(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize));
  return { over: document.documentElement.scrollWidth - innerWidth, small, font: Math.min(...fonts) };
});
const pages = [['첫 화면', ''], ['가격 확인', 'check/'], ['제품', 'p/lamy-safari/'], ['카테고리', 'c/sound/'], ['게임 문제', '#play'], ['게임 결과', '#play']], rows = [];
for (const [w, h] of [[320, 640], [360, 780], [375, 667], [390, 844], [412, 915], [430, 932]]) {
  const out = await Promise.all(pages.map(async ([name, path], i) => {
    const p = await open(w, h); await p.goto(U + path); await p.waitForTimeout(500);
    if (i === 5) { await p.click('.step[data-d="1"]'); await p.click('#game form .go'); await p.locator('.verdict').waitFor(); await p.waitForTimeout(3200); }
    const m = await measure(p); if (w === 390) await shot(p, `w390-${i}`); if (w === 320 && i === 0) await shot(p, 'w320-0'); await p.context().close(); return { name, ...m };
  })); rows.push([w, out]); console.log(w, out.map((o) => `${o.name} 넘침 ${o.over} 글자 ${o.font} 작은 것 ${o.small.join('/') || '없음'}`).join(' | '));
}
// 느린 휴대폰: 느린 4G(1.6Mbps, 지연 150ms)와 4배 느린 CPU
const p = await open(390, 844), cdp = await p.context().newCDPSession(p);
await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 94000 }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await p.goto(U); const t = await p.evaluate(() => ({ fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime), load: Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd) }));
const t0 = Date.now(); await p.fill('#paste', '에어팟 프로 3: 32만 원대\nJBL 플립 7: 14만 원대'); await p.click('#mark button'); await p.locator('.s-score', { hasText: '0/2' }).waitFor(); const markMs = Date.now() - t0; console.log('느린 휴대폰', t, '채점', markMs); await p.context().close();
// 안 될 때와 다음 할 일
const S = [], say = (a, x) => { S.push([a, x.trim().replace(/\s+/g, ' ')]); console.log(a, '→', S.at(-1)[1]); };
{ const p = await open(390, 844); await p.goto(U);
  await p.fill('#paste', '안녕'); await p.click('#mark button'); say('너무 짧은 글을 넣음', await p.textContent('#paste-note'));
  await p.fill('#paste', '가격은 없는 긴 추천 글이에요'); await p.click('#mark button'); await p.waitForTimeout(900); say('글에 가격이 없음', await p.textContent('.g-head'));
  await p.fill('#paste', '모르는 브랜드 의자 12만 원'); await p.click('#mark button'); await p.waitForTimeout(900); await shot(p, 'state-unknown'); say('모르는 제품뿐임', await p.textContent('.g-head'));
  await p.fill('#paste', '에어팟 프로 3: 32만 원대'); await p.click('#mark button'); await p.waitForTimeout(900); await p.click('[data-ask]'); await p.waitForTimeout(200); await shot(p, 'next-ask'); say('다시 묻기를 누름', await p.locator('.g-tip').last().textContent()); say('복사된 질문', (await p.evaluate(() => navigator.clipboard.readText())).split('\n')[1]); say('공식몰 단추가 가는 곳', new URL(await p.getAttribute('.f-go', 'href')).host);
  await p.goto(U + 'check/'); await p.fill('#q', '없는제품이름'); await p.waitForTimeout(200); await shot(p, 'state-none'); say('찾는 제품이 없음', await p.textContent('#none'));
  await p.goto(U + 'p/lamy-safari/'); await p.fill('#seen-price', '90000'); await p.click('#seen button'); await p.waitForTimeout(300); await p.locator('#seen').scrollIntoViewIfNeeded(); await shot(p, 'next-seen'); say('가게 가격을 넣음', await p.textContent('#seen-result')); await p.click('#keep'); say('담기를 누름', await p.textContent('#keep')); await p.goto(U); await p.waitForTimeout(400); say('첫 화면에 담은 제품', await p.textContent('#watch-list')); await p.context().close(); }
{ const p = await open(390, 844); await p.route('**/data/*.json', async (r) => { await new Promise((f) => setTimeout(f, 4500)); r.continue().catch(() => {}); }); await p.goto(U + '#play'); await p.waitForTimeout(3400); await shot(p, 'state-slow'); say('게임 자료가 3초 넘게 안 옴', await p.textContent('#game')); await p.context().close(); }
{ const p = await open(390, 844); await p.route('**/data/*.json', (r) => r.abort()); await p.goto(U + '#play'); await p.waitForTimeout(500); await shot(p, 'state-fail'); say('게임 자료를 못 받음', await p.textContent('#game')); await p.goto('about:blank'); await p.goto(U); await p.fill('#paste', '에어팟 프로 3: 32만 원대'); await p.click('#mark button'); await p.waitForTimeout(600); say('채점 자료를 못 받음', await p.textContent('#paste-note')); await p.context().close(); }
await b.close(); console.log('화면 오류', errors.length, errors.slice(0, 3));
const day = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), img = (n, a) => `<img src="phone/${n}.png" width="200" alt="${a}">`;
await writeFile(new URL('../docs/phone-check.md', import.meta.url), `# 휴대폰 화면 기록

${day}에 [\`scripts/phone-check.mjs\`](../scripts/phone-check.mjs)가 잰 값입니다. Chrome의 휴대폰 모드로 쟀고, 실제 기기로 잰 값은 아닙니다.

## 폭 6가지 × 화면 6개

| 폭 | 옆으로 넘친 화면 | 높이 44px보다 작은 버튼·입력칸 | 가장 작은 글자 |
|---:|---:|---:|---:|
${rows.map(([w, o]) => `| ${w}px | ${o.filter((x) => x.over > 0).length}개 | ${o.reduce((n, x) => n + x.small.length, 0)}개 | ${Math.min(...o.map((x) => x.font))}px |`).join('\n')}

잰 화면: ${pages.map((x) => x[0]).join(', ')}. 도는 동안 생긴 자바스크립트 오류는 ${errors.length}개였습니다.

## 느린 휴대폰

느린 4G(1.6Mbps, 지연 150ms)와 4배 느린 CPU로 첫 방문했을 때입니다.

| 첫 글자가 보일 때까지 | 다 불러올 때까지 | 채점 버튼을 누르고 결과까지 |
|---:|---:|---:|
| ${(t.fcp / 1000).toFixed(1)}초 | ${(t.load / 1000).toFixed(1)}초 | ${(markMs / 1000).toFixed(1)}초 |

## 폭 390px 화면

| ${pages.map((x) => x[0]).join(' | ')} |
|${pages.map(() => ':---:').join('|')}|
| ${pages.map((x, i) => img(`w390-${i}`, x[0])).join(' | ')} |

## 안 될 때와 다음 할 일

| 이렇게 했을 때 | 화면이 한 말 |
|---|---|
${S.map(([a, x]) => `| ${a} | ${x.replaceAll('|', '·')} |`).join('\n')}

| 느릴 때 | 못 받았을 때 | 찾는 제품이 없을 때 | 모르는 제품일 때 | 다시 묻기 | 가게 가격 비교 |
|:---:|:---:|:---:|:---:|:---:|:---:|
| ${[['state-slow', '연결이 느릴 때'], ['state-fail', '자료를 못 받았을 때'], ['state-none', '없는 제품을 찾았을 때'], ['state-unknown', '모르는 제품 가격뿐일 때'], ['next-ask', '다시 물을 질문을 복사한 화면'], ['next-seen', '가게 가격을 공식몰과 비교한 화면']].map((x) => img(...x)).join(' | ')} |
`);
