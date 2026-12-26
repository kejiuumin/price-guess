// data/ 의 자료로 정적 페이지를 만든다 → dist/
//   /            메인 + 게임          /check/      사기 전에 확인하기 (전체 제품)
//   /p/{제품}/   제품별 가격 확인      /c/{분류}/   카테고리
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { ART } from '../src/art.js';
import { grade, sheetHtml } from '../src/grade.js';
import { aiName, categoryUrl, cleanQuote, esc, gapText, officialGap, questionUrl, safeUrl, saysOfficial, short, won } from '../src/format.js';

const SITE = process.env.SITE_URL ?? 'https://kejiuumin.github.io/price-guess/';
// 이 사이트의 파일만 쓰고, 다른 곳으로는 아무것도 보내지 못하게 브라우저에 못 박는다. 붙여 넣은 글이 나갈 길도 없다.
const CSP = "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'";
const NAME = 'AI보다 잘 맞혀?';
const root = new URL('../', import.meta.url), dist = new URL('dist/', root);
const json = async (f) => JSON.parse(await readFile(new URL(f, root), 'utf8'));
const data = await json('data/products.json'), ai = await json('data/ai-prices.json'), history = await json('data/history.json'), status = await json('data/status.json'), when = await json('data/when.json'), answers = await json('data/answers.json'), saidLog = await json('data/said.json');
const css = (await readFile(new URL('src/style.css', root), 'utf8')).replace(/\n/g, '');
const products = data.products.map((p) => ({ ...p, ai: ai.prices[p.id] }));
const live = products.filter((p) => p.ai);
const off = (v, p) => (officialGap(v, p) / p.price) * 100;
const pct = (n) => `${Math.round(Math.abs(n))}%`;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const kdate = (d) => { const [, m, day] = d.split('-').map(Number); return `${m}월 ${day}일`; };

// 이 사이트의 발견: 모든 주의 AI 가격 말을 공식몰과 견준다. 같은 AI가 같은 제품에 같은 값을 되풀이한 것은 한 번으로 센다.
const saidWeeks = Object.keys(saidLog).sort();
const said = [...new Map(saidWeeks.flatMap((w) => Object.entries(saidLog[w]).flatMap(([id, list]) => list.map(([who, price, slug, official]) => [`${id}|${who}|${price}|${official}`, { id, price, official: Boolean(official) }])))).values()]
  .flatMap((s) => { const p = products.find((x) => x.id === s.id); return p ? [{ ...s, d: off(s.price, p) }] : []; });
const group = (o) => { const e = said.filter((s) => s.official === o).map((s) => Math.abs(s.d)); return { n: e.length, avg: e.length ? mean(e) : 0, hit: e.filter((x) => x <= 1).length }; };
const yes = group(true), no = group(false);
const less = said.filter((s) => s.d < -1).length, more = said.filter((s) => s.d > 1).length;
const cheaper = live.filter((p) => off(p.ai.price, p) < -1).length;
const found = yes.n >= 5 && no.n >= 5 && no.avg > yes.avg * 1.5, lower = less > more * 1.5;

const source = `<p>AI가 말한 가격 출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> (${ai.week} 주 측정, ${status.checkedAt}에 새 측정 확인). 평균과 차이는 이 사이트가 계산했어요.</p>
  <p>정답은 ${data.checkedAt}~${products.map((p) => p.checked ?? '').sort().at(-1)}에 확인한 ${esc(data.rule)} 지금 가격은 달라졌을 수 있어요.</p>`;

// 새 자료를 못 받았으면 모든 페이지 맨 위에 알린다. 오래된 자료인지는 page.js가 여는 날짜로 한 번 더 본다.
const notice = `<p class="notice" id="notice" role="status" data-week="${ai.week}"${status.ok ? ' hidden' : ''}>GenRank.com에서 새 측정을 받지 못했어요. 지금은 ${ai.week} 주 자료를 보여 드려요.</p>`;
/** 그 제품의 가격이 나온 GenRank.com 질문 (여러 개면 첫 번째) */
const origin = (p) => (p.ai ? `<p class="src"><a href="${questionUrl(p.ai.said[0].slug)}" target="_blank" rel="noopener">GenRank.com 질문: ${esc(p.ai.said[0].question)}</a> · ${p.ai.week} 주</p>` : '');
const catLinks = (list) => [...new Set(list.flatMap((p) => p.ai?.said.map((s) => s.category) ?? []))].map((k) => `<a href="${categoryUrl(k)}" target="_blank" rel="noopener">${esc(ai.categories?.[k] ?? k)}</a>`).join(', ');

async function page(path, { title, desc, body, up, og, bodyClass = '', script = '', ld }) {
  const url = SITE + path;
  await mkdir(new URL(path || '.', dist), { recursive: true });
  await writeFile(new URL(`${path}index.html`, dist), `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}og/${og}.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='6' fill='%23ffd60a'/><text x='16' y='24' font-size='22' font-weight='900' text-anchor='middle' font-family='sans-serif'>₩</text></svg>">
<style>${css.replace('fonts/', `${up}fonts/`)}</style>${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>` : ''}
</head>
<body class="${bodyClass}">
${notice}
${body}
${script}
</body>
</html>
`);
}
// 모든 화면에 같은 메뉴를 두고, 지금 있는 곳을 표시한다
const top = (up, now = 'check') => `<header class="top"><a class="logo" href="${up || '#'}">${NAME}</a><nav aria-label="메뉴">${[['mark', up || '#', '채점'], ['check', `${up}check/`, '가격 찾기'], ['play', `${up}#play`, '게임']].map(([k, href, name]) => `<a href="${href}" data-nav="${k}"${k === now ? ' aria-current="page"' : ''}>${name}</a>`).join('')}</nav></header>`;

const verdict = (p) => {
  if (!p.ai) return '이번 주에는 가격을 말한 AI가 없어요';
  const d = off(p.ai.price, p);
  if (Math.abs(d) <= 1) return p.max ? 'AI가 공식몰 가격 폭 안에서 말해요' : 'AI가 공식몰 가격을 그대로 말해요';
  return `AI는 공식몰보다 ${short(Math.abs(officialGap(p.ai.price, p)))} ${d < 0 ? '싸게' : '비싸게'} 말해요`;
};
const row = (p, up, src = true) => `<li data-name="${esc(`${p.name} ${p.mall} ${p.spec}`.toLowerCase())}"><a href="${up}p/${p.id}/"><span class="thumb">${ART[p.art]}</span><span class="who"><b>${esc(p.name)}</b><small>${esc(verdict(p))}</small></span><span class="won">${won(p.price)}</span></a>${src ? origin(p) : ''}</li>`;
const catNav = (up, now) => `<nav class="cats" aria-label="카테고리">${data.categories.map((c) => `<a href="${up}c/${c.id}/"${c.id === now ? ' aria-current="page"' : ''}>${c.name}</a>`).join('')}</nav>`;
// 두 번째 발견: 가격을 말한 답이 그 가격이 언제 것인지 밝혔는가 (src/read.js의 priceDate)
const whenWeeks = Object.keys(when).sort(), priced = whenWeeks.reduce((n, w) => n + when[w].priced, 0), dated = whenWeeks.flatMap((w) => when[w].dated.map((d) => ({ ...d, week: w })));
const dots = (from, to) => Array.from({ length: to - from }, (_, k) => k + from).map((i) => `M${(i % 40) * 10} ${Math.floor(i / 40) * 10}h8v8h-8z`).join('');
const whenHtml = `<section class="find">
  <h2>가격을 말한 답 ${priced.toLocaleString('ko-KR')}편 중<br>언제 값인지 적은 답은 ${dated.length}편</h2>
  <svg class="when" viewBox="0 0 400 ${Math.ceil(priced / 40) * 10}" role="img" aria-label="답 ${priced}편 가운데 날짜를 적은 답 ${dated.length}편. 네모 하나가 한 편"><path fill="#c3c7cf" d="${dots(dated.length, priced)}"/><path fill="#16181d" d="${dots(0, dated.length)}"/></svg>
  <p>네모 하나가 답 한 편, 검은 칸이 날짜를 적은 답이에요. 언제 값인지 모르면 지난 할인가를 지금 값으로 믿기 쉬워요. 그래서 다시 물을 때 며칠에 확인한 가격인지 같이 물어보세요.</p>
  <details class="links"><summary>날짜를 적은 답 ${dated.length}편 보기</summary>${dated.map((d) => `<blockquote><strong>${esc(d.ai)}</strong> <small>${d.week} 주</small><p>${esc(cleanQuote(d.quote))}</p><a href="${questionUrl(d.slug)}" target="_blank" rel="noopener">GenRank.com 질문</a></blockquote>`).join('')}</details>
  <p class="refs">${whenWeeks[0]} 주부터 ${whenWeeks.at(-1)} 주까지 ${whenWeeks.length}주, 제품을 추천해 달라는 쇼핑 질문 31개의 답 ${whenWeeks.reduce((n, w) => n + when[w].answers, 0).toLocaleString('ko-KR')}편에서 규칙으로 찾았어요. “확인 시점 기준”처럼 날짜가 없는 말은 세지 않았어요.</p>
</section>`;
const discovery = (up) => (!found ? '' : `<section class="find">
  <h2>AI가 “공식몰 가격”이라고 하면<br>훨씬 덜 벗어났어요</h2>
  <dl>
    <div><dt>“공식” 가격이라고 말했을 때</dt><dd style="--w:${(yes.avg / no.avg) * 100}%"><b>평균 ${pct(yes.avg)} 차이</b></dd><dd class="n">${yes.n}번 중 ${yes.hit}번은 공식몰과 1% 이내</dd></div>
    <div class="bad"><dt>그런 말 없이 가격만 말했을 때</dt><dd style="--w:100%"><b>평균 ${pct(no.avg)} 차이</b></dd><dd class="n">${no.n}번 중 ${no.hit}번만 공식몰과 1% 이내</dd></div>
  </dl>
  <p>그래서 가격은 이렇게 물어보는 게 좋아요. ${saidWeeks[0]} 주부터 ${saidWeeks.length}주 동안 AI가 제품 ${new Set(said.map((s) => s.id)).size}개에 말한 값 ${said.length}번을 지금 공식몰 가격과 비교했어요. 그사이 공식몰 가격이 바뀐 제품도 있을 수 있어요. 전체 AI 답변을 대표하지는 않아요.</p>
  <p class="refs">GenRank.com 자료: ${catLinks(live)}</p>
  <button type="button" class="go second copy" data-copy="[제품 이름] 제조사 공식몰 판매가가 얼마야? 할인가 말고 정가로, 공식몰 링크도 같이 알려 줘.">질문 복사하기</button>
  ${up === null ? '<a class="more" href="check/">제품별로 확인하기</a>' : ''}
</section>`);

const lowerHtml = !lower ? '' : `<section class="find">
  <h2>AI가 말한 값이 공식몰과 다르면,<br>대개 더 싸게 말한 거였어요</h2>
  <svg class="when" viewBox="0 0 400 ${Math.ceil((less + more) / 40) * 10 + 2}" role="img" aria-label="공식몰과 다른 값 ${less + more}번 가운데 싸게 말한 것 ${less}번, 비싸게 말한 것 ${more}번"><path fill="#16181d" d="${dots(0, less)}"/><path fill="#c3c7cf" d="${dots(less, less + more)}"/></svg>
  <p>네모 하나가 한 번이에요. 검은 칸 ${less}번은 공식몰보다 싸게, 회색 칸 ${more}번은 비싸게 말했어요. AI가 말한 값에 딱 맞춰 예산을 잡으면 모자랄 수 있어요.</p>
  <a class="more" href="check/">살 제품 확인하기</a>
</section>`;

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(new URL('src/', root), dist, { recursive: true });
await cp(new URL('og/', root), new URL('og/', dist), { recursive: true }).catch(() => console.warn('og/ 그림이 없어요: npm run og'));
await mkdir(new URL('data/', dist), { recursive: true });
for (const f of ['products.json', 'ai-prices.json', 'answers.json']) await cp(new URL(`data/${f}`, root), new URL(`data/${f}`, dist));

const paths = [''];
const arts = Object.values(ART).map((a) => `<span>${a}</span>`).join('');
const biggest = [...live].sort((a, b) => Math.abs(off(b.ai.price, b)) - Math.abs(off(a.ai.price, a))).slice(0, 5);
const sampleName = (x) => { const g = grade(x.text, data.products), m = g.bad[0] ?? g.ok[0]; return m.product.name; };
await page('', {
  ld: { '@context': 'https://schema.org', '@type': 'WebApplication', name: NAME, url: SITE, applicationCategory: 'ShoppingApplication', operatingSystem: 'All', inLanguage: 'ko', offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' }, description: 'AI가 추천해 준 답을 붙여 넣으면 가격마다 제조사 공식몰 가격과 맞는지 채점하는 무료 웹사이트' },
  title: 'AI가 말한 가격 채점하기: 공식몰 가격과 비교', up: '', og: 'home', bodyClass: 'home',
  desc: 'ChatGPT나 제미나이가 추천해 준 답을 붙여 넣으면 가격마다 공식몰과 맞는지 채점해 드려요. AI보다 가격을 잘 맞히는지 겨루는 게임도 있어요.',
  script: ['art', 'format', 'game-rules', 'grade', 'read', 'sound', 'store', 'watch'].map((m) => `<link rel="modulepreload" href="${m}.js">`).join('') + '<script type="module" src="mark.js"></script><script type="module" src="game.js"></script><script type="module" src="page.js"></script>',
  body: `${top('', 'mark')}
<div id="home">
<section class="hero">
  <h1>AI가 말한 가격,<br>채점해 드려요</h1>
  <ol class="how"><li>ChatGPT나 제미나이가 추천해 준 답을 복사해요</li><li>아래 칸에 붙여 넣어요</li><li>공식몰과 다른 가격을 빨간 펜으로 고쳐 드려요</li></ol>
  <form id="mark"><label for="paste" class="off">AI가 준 답</label><textarea id="paste" rows="3" maxlength="30000" placeholder="AI가 준 답을 여기에 붙여 넣기"></textarea><button class="go">채점하기</button><button type="button" class="go second" id="try-one">답이 없으면 예시로 해 보기</button><p class="g-tip" id="paste-note" role="status">붙여 넣은 글은 이 기기에서만 읽어요. 어디로도 보내지 않아요.</p></form>
</section>
<section class="results">
  <p class="try" id="try-title">예시: 이번 주 AI의 실제 답을 채점했어요</p>
  <div class="chips" id="samples">${answers.map((x, i) => `<button type="button" data-sample="${i}" aria-pressed="${!i}">${esc(sampleName(x))}</button>`).join('')}</div>
  <div id="graded" aria-live="polite">${answers[0] ? sheetHtml(grade(answers[0].text, data.products), { checkedAt: data.checkedAt, from: `${esc(answers[0].ai)}의 답 · <a href="${questionUrl(answers[0].slug)}" target="_blank" rel="noopener">${esc(answers[0].question)}</a> · ${answers[0].week} 주` }) : ''}</div>
</section>
<section id="watch" hidden>
  <h2>담아 둔 제품</h2>
  <ul class="list" id="watch-list"></ul>
</section>
<section>
  <h2>제품 이름으로 찾기</h2>
  <p>보고 있는 가격을 넣으면 공식몰·AI 가격과 바로 비교해 드려요.</p>
  <form class="ask" action="check/"><input type="search" name="q" aria-label="사려는 제품" placeholder="에어팟, 삼성, 의자" autocomplete="off"><button class="go">찾기</button></form>
</section>
<section class="versus">
  <h2>AI보다 잘 맞힐 수 있어요?</h2>
  <p>진짜 파는 제품의 가격을 맞혀 보세요. AI가 말한 가격보다 가까우면 이겨요.</p>
  <a class="go" id="play-go" href="#play">가격 맞히러 가기</a>
  <a class="go second" id="today" href="#play-today">오늘의 5문제</a>
  <p class="sub" id="record">5문제, 1분이면 끝나요</p>
  <p class="sub">분류를 골라서 맞히기</p>
  <div class="cats">${data.categories.map((c) => `<a href="#play-${c.id}">${c.name}</a>`).join('')}</div>
  <div class="days"><ol id="days" aria-label="최근 7일 동안 오늘의 5문제를 한 날">${'<li></li>'.repeat(7)}</ol><p id="streak">매일 새 5문제가 나오고, AI가 말하는 가격은 매주 다시 확인해요</p></div>
</section>
${lowerHtml}
${discovery(null)}
${whenHtml}
<section>
  <h2>사기 전에, AI가 말한 가격 확인하기</h2>
  <p>제품 ${live.length}개 중 ${cheaper}개는 AI가 공식몰보다 싸게 말했어요. 가장 많이 벗어난 5개예요. <strong>누르면 게임 정답이 보여요.</strong></p>
  <ul class="list spoiler">${biggest.map((p) => row(p, '')).join('')}</ul>
  <a class="go" href="check/">${live.length}개 모두 확인하기</a>
</section>
</div>
<div id="bar-top" hidden><b id="mode"></b><ol id="score" aria-label="라운드 결과"></ol></div>
<main id="game" aria-live="polite" hidden><p class="msg" role="status">문제를 가져오고 있어요</p></main>
<noscript><p class="notice">채점과 게임은 자바스크립트를 켜야 할 수 있어요. <a href="check/">제품별 가격 확인</a>은 그대로 볼 수 있어요.</p></noscript>
<footer>
  <button type="button" id="sound" hidden><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="wave" d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/><path class="mute" d="M17 9.5l5 5M22 9.5l-5 5"/></svg><span>소리 꺼짐</span></button>
  ${source}
</footer>`,
});

paths.push('check/');
await page('check/', {
  title: '사기 전에, AI가 말한 가격 확인하기', up: '../', og: 'check',
  desc: `결제하기 전에 AI가 말한 가격이 공식몰과 얼마나 다른지 확인하세요. 제품 ${products.length}개의 AI 가격과 공식몰 가격.`,
  script: '<script type="module" src="../page.js"></script>',
  body: `${top('../')}
<main class="doc">
  <h1>AI가 말한 가격,<br>믿고 사도 될까요?</h1>
  <p class="lead">결제하기 전에 제품을 찾아 공식몰 가격과 비교해 보세요.</p>
  <label class="find-box">제품 찾기<input type="search" id="q" placeholder="에어팟, 삼성, 의자" autocomplete="off"></label>
  <nav class="cats jump" id="jump" aria-label="분류로 건너뛰기">${data.categories.map((c) => `<a href="#c-${c.id}">${c.name}</a>`).join('')}</nav>
  <p class="msg" id="none" hidden>아직 없는 제품이에요. 아래 질문을 복사해서 AI에게 공식몰 가격과 링크를 물어보세요.</p>
  ${data.categories.map((c) => `<section class="group" id="c-${c.id}"><h2>${c.name}</h2><ul class="list">${products.filter((p) => p.cat === c.id).map((p) => row(p, '../')).join('')}</ul></section>`).join('\n  ')}
  ${discovery('../')}
</main>
<footer>${source}</footer>`,
});

for (const c of data.categories) {
  const list = products.filter((p) => p.cat === c.id), shown = list.filter((p) => p.ai);
  const keys = [...new Set(shown.flatMap((p) => p.ai.said.map((s) => s.category)))];
  const low = shown.filter((p) => off(p.ai.price, p) < -1).length, same = shown.filter((p) => Math.abs(off(p.ai.price, p)) <= 1).length;
  paths.push(`c/${c.id}/`);
  await page(`c/${c.id}/`, {
    title: `${c.name}, AI가 말한 가격과 공식몰 가격`, up: '../../', og: `c-${c.id}`,
    desc: `${list.slice(0, 3).map((p) => p.name).join(', ')} 등 ${c.name} ${list.length}개를 AI는 얼마라고 말할까요? 공식몰 가격과 비교했어요.`,
    script: '<script type="module" src="../../page.js"></script>',
    body: `${top('../../')}
<main class="doc">
  <a class="crumb" href="../../check/">전체 제품</a>
  <h1>${c.name}</h1>
  <p class="lead">${shown.length}개 중 AI가 공식몰보다 싸게 말한 제품은 ${low}개, 거의 똑같이 말한 제품은 ${same}개예요.</p>
  <a class="go" href="../../#play-${c.id}">정답 보기 전에 게임으로 맞히기</a>
  <ul class="list">${list.map((p) => row(p, '../../')).join('')}</ul>
  <p class="refs">GenRank.com 순위: ${keys.map((k) => `<a href="${categoryUrl(k)}" target="_blank" rel="noopener">${esc(ai.categories?.[k] ?? k)}</a>`).join(', ')}</p>
  <h2>다른 카테고리</h2>${catNav('../../', c.id)}
</main>
<footer>${source}</footer>`,
  });
}

for (const p of products) {
  const cat = data.categories.find((c) => c.id === p.cat);
  const same = products.filter((x) => x.cat === p.cat), i = same.indexOf(p), near = [...same.slice(i + 1), ...same.slice(0, i)];
  const a = p.ai, far = a && Math.max(...a.ais.map((x) => Math.abs(x.price - p.price)), p.price * 0.02);
  const at = (v) => 50 + ((v - p.price) / far) * 42;
  const weeks = Object.keys(history).sort().filter((w) => history[w][p.id]);
  const keys = a ? [...new Set(a.said.map((s) => s.category))] : [];
  paths.push(`p/${p.id}/`);
  await page(`p/${p.id}/`, {
    title: `${p.name} 가격, AI 말 믿어도 될까?`, up: '../../', og: `p-${p.id}`,
    desc: `${p.name}(${p.spec}) 공식몰 가격은 ${won(p.price)}. ${verdict(p)}. AI별로 말한 가격과 공식몰 링크를 확인하세요.`,
    script: '<script type="module" src="../../page.js"></script>',
    ld: { '@context': 'https://schema.org', '@type': 'WebPage', name: `${p.name} 가격, AI 말 믿어도 될까?`, about: { '@type': 'Product', name: p.name }, dateModified: p.checked ?? data.checkedAt, breadcrumb: { '@type': 'BreadcrumbList', itemListElement: [['전체 제품', 'check/'], [cat.name, `c/${p.cat}/`], [p.name, `p/${p.id}/`]].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })) } },
    body: `${top('../../')}
<main class="doc">
  <a class="crumb" href="../../c/${p.cat}/">${cat.name}</a>
  <h1>${esc(p.name)} 가격,<br>AI 말 믿어도 될까?</h1>
  <p class="lead">${esc(verdict(p))}.</p>
  <div class="tag">
    <div class="goods"><div class="art ${p.art}">${ART[p.art]}</div><p>${esc(p.spec)}</p></div>
    <div class="price"><span class="cap">${esc(p.mall)} 공식몰 (${kdate(p.checked ?? data.checkedAt)} 확인)</span><div class="amount">${p.price.toLocaleString('ko-KR')}<span>원</span></div></div>
    ${a ? `<div class="track" aria-hidden="true"><i class="goal"></i>${a.ais.length > 1 ? a.ais.map((x) => `<i class="dot" style="left:${at(x.price)}%"></i>`).join('') : ''}<i class="pin ai" style="left:${at(a.price)}%">AI</i></div>
    <ul class="rows">${a.ais.length > 1 ? `<li><span>${esc(aiName(a.ais))}</span><b>${won(a.price)}</b><span class="gap">${gapText(a.price, p)}</span></li>` : ''}${a.ais.map((x) => `<li><span>${esc(x.ai)}</span><b>${won(x.price)}</b><span class="gap">${gapText(x.price, p)}</span></li>`).join('')}</ul>` : ''}
  </div>
  ${p.max ? `<p class="refs">${p.maxWhy === '정가' ? `정가는 ${won(p.max)}이에요.` : `${p.maxWhy} 가격은 ${won(p.max)}까지 있어요.`} 그 사이 값은 다르다고 보지 않아요.</p>` : ''}
  ${p.memberPrice ? `<p class="refs">회원으로 로그인하면 ${won(p.memberPrice)}이에요. 회원 할인은 비교에서 뺐어요.</p>` : ''}
  <form class="seen" id="seen" data-price="${p.price}" data-ai="${a?.price ?? ''}">
    <label for="seen-price">지금 보고 있는 가격이 얼마예요?</label>
    <div class="ask"><input id="seen-price" inputmode="numeric" autocomplete="off" maxlength="11" placeholder="예: ${Math.round(p.price * 0.9 / 1000) * 1000}"><button class="go">비교하기</button></div>
    <div id="seen-result" role="status"></div>
  </form>
  <a class="go gap-top" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener">${esc(p.mall)} 공식몰에서 지금 가격 보기</a>
  <button type="button" class="go second copy" data-copy="${esc(`${p.name} (${p.spec}) 제조사 공식몰 판매가가 얼마야? 할인가 말고 정가로, 공식몰 링크도 같이 알려 줘.`)}">AI에게 다시 물어볼 질문 복사하기</button>
  <button type="button" class="go second" id="keep" data-id="${p.id}" data-ai="${a?.price ?? ''}" hidden>담아 두고 다음 주에 다시 보기</button>
  ${a ? `<h2>AI가 실제로 한 말</h2>${a.week < ai.week ? `<p class="refs">이번 주에는 가격을 말한 AI가 없어서, 마지막으로 말한 ${a.week} 주의 답이에요.</p>` : ''}
  ${a.said.map((s) => `<blockquote><strong>${esc(s.ai)}</strong> <b>${won(s.price)}</b>${saysOfficial(s.quote) ? ' <em>공식 가격이라고 말함</em>' : ''}<p>${esc(cleanQuote(s.quote))}</p><a href="${questionUrl(s.slug)}" target="_blank" rel="noopener">GenRank.com 질문: ${esc(s.question)}</a> <small>${esc(s.measuredAt)} 측정</small></blockquote>`).join('\n  ')}
  <p class="refs">“31만 원대”처럼 말하면 가운데 값인 31만 5천원으로 계산했어요. GenRank.com 순위: ${keys.map((k) => `<a href="${categoryUrl(k)}" target="_blank" rel="noopener">${esc(ai.categories?.[k] ?? k)}</a>`).join(', ')}</p>` : ''}
  ${weeks.length > 1 ? `<h2>주마다 달라진 AI 가격</h2><ul class="rows tag">${weeks.slice(-6).reverse().map((w) => `<li><span>${w} 주</span><b>${won(history[w][p.id])}</b></li>`).join('')}</ul>` : ''}
  <h2>다른 ${cat.name}</h2>
  <ul class="list">${near.slice(0, 5).map((x) => row(x, '../../', false)).join('')}</ul>
  <a class="go second" href="../../c/${p.cat}/">${cat.name} ${near.length + 1}개 모두 보기</a>
  <a class="go second" href="../../#play-${p.cat}">${cat.name} 가격 맞히기 게임</a>
</main>
<footer>${source}</footer>`,
  });
}
// 없는 주소로 들어와도 할 일이 보이게. GitHub Pages는 어느 깊이에서든 이 파일을 주므로 전체 주소를 쓴다.
const HOME = new URL(SITE).pathname;
await page('404/', { title: '없는 페이지예요', desc: '찾는 페이지가 없어요.', up: HOME, og: 'home', body: `${top(HOME, "")}
<main class="doc"><h1>없는 페이지예요</h1><p class="lead">주소가 바뀌었거나, 요즘 AI가 가격을 말하지 않아 목록에서 빠진 제품일 수 있어요.</p>
<form class="ask" action="${HOME}check/"><input type="search" name="q" aria-label="사려는 제품" placeholder="에어팟, 삼성, 의자"><button class="go">찾기</button></form><a class="go second" href="${HOME}">첫 화면으로</a></main>` });
await cp(new URL('404/index.html', dist), new URL('404.html', dist)); await rm(new URL('404/', dist), { recursive: true });
await writeFile(new URL('sitemap.xml', dist), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((x) => `<url><loc>${SITE}${x}</loc></url>`).join('\n')}\n</urlset>\n`);
await writeFile(new URL('robots.txt', dist), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
console.log(`페이지 ${paths.length}개 | 공식이라고 말함 ${yes.n}번 평균 ${yes.avg.toFixed(1)}% (1% 이내 ${yes.hit}) | 아님 ${no.n}번 평균 ${no.avg.toFixed(1)}% (1% 이내 ${no.hit}) | 싸게 말한 제품 ${cheaper} | 9주: 싸게 ${less} 비싸게 ${more}`);
