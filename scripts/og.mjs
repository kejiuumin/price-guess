// 카톡·SNS 공유 그림(1200×630)을 og/ 에 만든다. 제품을 추가했을 때만 실행한다.
// 실행: PLAYWRIGHT_FROM=playwright가 설치된 폴더 node scripts/og.mjs
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { ART } from '../src/art.js';
import { esc } from '../src/format.js';
const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_FROM ?? '.', 'x.js'))('@playwright/test');
const root = new URL('../', import.meta.url);
const { products, categories } = JSON.parse(await readFile(new URL('data/products.json', root), 'utf8'));
const pick = (c) => products.filter((p) => p.cat === c).map((p) => p.art).filter((a, i, l) => l.indexOf(a) === i).slice(0, 3);
const jobs = [
  ['home', 'AI보다<br>잘 맞혀?', '제품 가격 맞히기 게임', ['drone', 'fridge', 'pen']],
  ['check', 'AI가 말한 가격,<br>믿고 사도 될까요?', '사기 전에 확인하기', ['buds', 'camera', 'chair']],
  ...categories.map((c) => [`c-${c.id}`, `${c.name},<br>AI는 얼마래요?`, 'AI가 말한 가격과 공식몰 가격', pick(c.id)]),
  ...products.map((p) => [`p-${p.id}`, `${esc(p.name)}<br>얼마일까요?`, 'AI가 말한 가격과 공식몰 가격', [p.art]]),
];
await mkdir(new URL('og/', root), { recursive: true });
const tmp = new URL('og/_tmp.html', root);
await writeFile(tmp, `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:P;src:url(../src/fonts/PretendardVariable.woff2);font-weight:45 920}
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;background:#ffd60a;color:#16181d;font-family:P;padding:64px 70px;display:flex;flex-direction:column;justify-content:space-between;word-break:keep-all}
h1{font-size:92px;font-weight:900;letter-spacing:-.045em;line-height:1.12}p{font-size:34px;font-weight:700}
div{display:flex;justify-content:space-between;align-items:flex-end}section{display:flex;gap:18px}span{background:#fff;border-radius:26px;width:210px;height:210px;display:grid;place-items:center}svg{width:156px;height:156px}</style><h1></h1><div><p></p><section></section></div>`);
const b = await chromium.launch({ channel: 'chrome' });
const page = await b.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(pathToFileURL(fileURLToPath(tmp)).href);
for (const [name, title, sub, arts] of jobs) {
  await page.evaluate(async ([t, s, a]) => {
    document.querySelector('h1').innerHTML = t; document.querySelector('p').textContent = s;
    document.querySelector('section').innerHTML = a.map((x) => `<span>${x}</span>`).join('');
    await document.fonts.ready;
  }, [title, sub, arts.map((a) => ART[a])]);
  await page.screenshot({ path: fileURLToPath(new URL(`og/${name}.png`, root)) });
}
await b.close(); await rm(tmp);
console.log(`공유 그림 ${jobs.length}개`);
