// data/ 의 자료로 정적 페이지를 만든다 → dist/
//   /            메인 + 게임          /check/      사기 전에 확인하기 (전체 제품)
//   /p/{제품}/   제품별 가격 확인      /c/{분류}/   카테고리
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { ART } from '../src/art.js';
import { aiName, categoryUrl, cleanQuote, esc, gapText, questionUrl, saysOfficial, short, won } from '../src/format.js';

const SITE = process.env.SITE_URL ?? 'https://kejiuumin.github.io/price-guess/';
const NAME = 'AI보다 잘 맞혀?';
const root = new URL('../', import.meta.url), dist = new URL('dist/', root);
const json = async (f) => JSON.parse(await readFile(new URL(f, root), 'utf8'));
const data = await json('data/products.json'), ai = await json('data/ai-prices.json'), history = await json('data/history.json'), status = await json('data/status.json');
const products = data.products.map((p) => ({ ...p, ai: ai.prices[p.id] }));
const live = products.filter((p) => p.ai);
const off = (v, p) => ((v - p.price) / p.price) * 100;
const pct = (n) => `${Math.round(Math.abs(n))}%`;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const kdate = (d) => { const [, m, day] = d.split('-').map(Number); return `${m}월 ${day}일`; };

// 이 사이트의 발견: AI가 "공식" 가격이라고 말했을 때와 아닐 때, 공식몰과 얼마나 차이 나는가
const said = live.flatMap((p) => p.ai.said.map((s) => ({ err: Math.abs(off(s.price, p)), official: saysOfficial(s.quote) })));
const group = (o) => { const e = said.filter((s) => s.official === o).map((s) => s.err); return { n: e.length, avg: e.length ? mean(e) : 0, hit: e.filter((x) => x <= 1).length }; };
const yes = group(true), no = group(false);
const cheaper = live.filter((p) => off(p.ai.price, p) < -1).length;
const found = yes.n >= 5 && no.n >= 5 && no.avg > yes.avg * 1.5;

const source = `<p>AI가 말한 가격 출처: <a href="https://www.genrank.com/ko-kr" target="_blank" rel="noopener">GenRank.com</a> (${ai.week} 주 측정, ${status.checkedAt}에 새 측정 확인). 평균과 차이는 이 사이트가 계산했어요.</p>
  <p>정답은 ${data.checkedAt}에 확인한 ${esc(data.rule)} 지금 가격은 달라졌을 수 있어요.</p>`;

// 새 자료를 못 받았으면 모든 페이지 맨 위에 알린다. 오래된 자료인지는 page.js가 여는 날짜로 한 번 더 본다.
const notice = `<p class="notice" id="notice" role="status" data-week="${ai.week}"${status.ok ? ' hidden' : ''}>GenRank.com에서 새 측정을 받지 못했어요. 지금은 ${ai.week} 주 자료를 보여 드려요.</p>`;
/** 그 제품의 가격이 나온 GenRank.com 질문 (여러 개면 첫 번째) */
const origin = (p) => (p.ai ? `<p class="src"><a href="${questionUrl(p.ai.said[0].slug)}" target="_blank" rel="noopener">GenRank.com 질문: ${esc(p.ai.said[0].question)}</a> · ${ai.week} 주</p>` : '');
const catLinks = (list) => [...new Set(list.flatMap((p) => p.ai?.said.map((s) => s.category) ?? []))].map((k) => `<a href="${categoryUrl(k)}" target="_blank" rel="noopener">${esc(ai.categories?.[k] ?? k)}</a>`).join(', ');

async function page(path, { title, desc, body, up, og, bodyClass = '', script = '', ld }) {
  const url = SITE + path;
  await mkdir(new URL(path || '.', dist), { recursive: true });
  await writeFile(new URL(`${path}index.html`, dist), `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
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
<link rel="preload" href="${up}fonts/PretendardVariable.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}style.css">${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>` : ''}
</head>
<body class="${bodyClass}">
${notice}
${body}
${script}
</body>
</html>
`);
}
const top = (up) => `<header><a class="logo" href="${up}">${NAME}</a><nav><a href="${up}check/">가격 확인</a><a href="${up}#play">게임</a></nav></header>`;

const verdict = (p) => {
  if (!p.ai) return '이번 주에는 가격을 말한 AI가 없어요';
  const d = off(p.ai.price, p);
  if (Math.abs(d) <= 1) return 'AI가 공식몰 가격을 그대로 말해요';
  return `AI는 공식몰보다 ${short(Math.abs(p.ai.price - p.price))} ${d < 0 ? '싸게' : '비싸게'} 말해요`;
};
const row = (p, up) => `<li data-name="${esc(`${p.name} ${p.mall} ${p.spec}`.toLowerCase())}"><a href="${up}p/${p.id}/"><span class="thumb">${ART[p.art]}</span><span class="who"><b>${esc(p.name)}</b><small>${esc(verdict(p))}</small></span><span class="won">${won(p.price)}</span></a>${origin(p)}</li>`;
const catNav = (up, now) => `<nav class="cats" aria-label="카테고리">${data.categories.map((c) => `<a href="${up}c/${c.id}/"${c.id === now ? ' aria-current="page"' : ''}>${c.name}</a>`).join('')}</nav>`;
const discovery = (up) => (!found ? '' : `<section class="find">
  <h2>AI가 “공식몰 가격”이라고 하면<br>훨씬 덜 벗어났어요</h2>
  <dl>
    <div><dt>“공식” 가격이라고 말했을 때</dt><dd style="--w:${(yes.avg / no.avg) * 100}%"><b>평균 ${pct(yes.avg)} 차이</b></dd><dd class="n">${yes.n}번 중 ${yes.hit}번은 공식몰과 1% 이내</dd></div>
    <div class="bad"><dt>그런 말 없이 가격만 말했을 때</dt><dd style="--w:100%"><b>평균 ${pct(no.avg)} 차이</b></dd><dd class="n">${no.n}번 중 ${no.hit}번만 공식몰과 1% 이내</dd></div>
  </dl>
  <p>그래서 가격은 이렇게 물어보는 게 좋아요. 이 사이트의 제품 ${live.length}개, AI 답변 ${said.length}번을 공식몰 가격과 비교한 결과예요. 전체 AI 답변을 대표하지는 않아요.</p>
  <p class="refs">${ai.week} 주 GenRank.com 자료: ${catLinks(live)}</p>
  <button type="button" class="go second copy" data-copy="[제품 이름] 제조사 공식몰 판매가가 얼마야? 할인가 말고 정가로, 공식몰 링크도 같이 알려 줘.">질문 복사하기</button>
  ${up === null ? '<a class="more" href="check/">제품별로 확인하기</a>' : ''}
</section>`);

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(new URL('src/', root), dist, { recursive: true });
await cp(new URL('og/', root), new URL('og/', dist), { recursive: true }).catch(() => console.warn('og/ 그림이 없어요: npm run og'));
await mkdir(new URL('data/', dist), { recursive: true });
for (const f of ['products.json', 'ai-prices.json']) await cp(new URL(`data/${f}`, root), new URL(`data/${f}`, dist));

const paths = [''];
const arts = Object.values(ART).map((a) => `<span>${a}</span>`).join('');
const biggest = [...live].sort((a, b) => Math.abs(off(b.ai.price, b)) - Math.abs(off(a.ai.price, a))).slice(0, 5);
await page('', {
  title: `${NAME} 가격 맞히기 게임`, up: '', og: 'home', bodyClass: 'home',
  desc: '진짜 파는 제품의 공식몰 가격을 맞혀 보세요. AI가 말한 가격보다 가까우면 이겨요. 사기 전에 AI가 말한 가격이 맞는지도 확인할 수 있어요.',
  script: '<script type="module" src="game.js"></script><script type="module" src="page.js"></script>',
  body: `<div id="home">
<section class="hero">
  <div class="parade" aria-hidden="true"><div>${arts}${arts}</div></div>
  <h1>AI보다<br>잘 맞혀?</h1>
  <p class="lead">진짜 파는 제품의 가격을 맞혀 보세요.<br>AI가 말한 가격보다 가까우면 이겨요.</p>
  <a class="go" href="#play">가격 맞히러 가기</a>
  <a class="go second" id="today" href="#play-today">오늘의 5문제</a>
  <p class="sub" id="record">5문제, 1분이면 끝나요</p>
  <div class="days"><ol id="days" aria-label="최근 7일 동안 오늘의 5문제를 한 날">${'<li></li>'.repeat(7)}</ol><p id="streak">매일 새 5문제가 나오고, AI가 말하는 가격은 매주 다시 확인해요</p></div>
</section>
<section>
  <h2>지금 사려는 제품이 있나요?</h2>
  <p>보고 있는 가격을 넣으면 공식몰·AI 가격과 바로 비교해 드려요.</p>
  <form class="ask" action="check/"><input type="search" name="q" aria-label="사려는 제품" placeholder="에어팟, 삼성, 의자" autocomplete="off"><button class="go">찾기</button></form>
</section>
<section id="watch" hidden>
  <h2>담아 둔 제품</h2>
  <ul class="list" id="watch-list"></ul>
</section>
<section>
  <h2>골라서 맞히기</h2>
  <div class="cats">${data.categories.map((c) => `<a href="#play-${c.id}">${c.name}</a>`).join('')}</div>
</section>
${discovery(null)}
<section>
  <h2>사기 전에, AI가 말한 가격 확인하기</h2>
  <p>제품 ${live.length}개 중 ${cheaper}개는 AI가 공식몰보다 싸게 말했어요. 가장 많이 벗어난 5개예요. <strong>누르면 게임 정답이 보여요.</strong></p>
  <ul class="list spoiler">${biggest.map((p) => row(p, '')).join('')}</ul>
  <a class="go" href="check/">${live.length}개 모두 확인하기</a>
</section>
</div>
<header id="bar-top" hidden><a class="logo" href="#">${NAME}</a><ol id="score" aria-label="라운드 결과"></ol></header>
<main id="game" aria-live="polite" hidden><p class="msg" role="status">문제를 가져오고 있어요</p></main>
<noscript><p class="notice">게임은 자바스크립트를 켜야 할 수 있어요. <a href="check/">제품별 가격 확인</a>은 그대로 볼 수 있어요.</p></noscript>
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
  <p class="msg" id="none" hidden>아직 없는 제품이에요. 아래 질문을 복사해서 AI에게 공식몰 가격과 링크를 물어보세요.</p>
  ${data.categories.map((c) => `<section class="group"><h2>${c.name}</h2><ul class="list">${products.filter((p) => p.cat === c.id).map((p) => row(p, '../')).join('')}</ul></section>`).join('\n  ')}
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
  <h1>${c.name}</h1>
  <p class="lead">${shown.length}개 중 AI가 공식몰보다 싸게 말한 제품은 ${low}개, 거의 똑같이 말한 제품은 ${same}개예요.</p>
  <a class="go" href="../../#play-${c.id}">정답 보기 전에 게임으로 맞히기</a>
  <ul class="list">${list.map((p) => row(p, '../../')).join('')}</ul>
  <p class="refs">${ai.week} 주 GenRank.com 순위: ${keys.map((k) => `<a href="${categoryUrl(k)}" target="_blank" rel="noopener">${esc(ai.categories?.[k] ?? k)}</a>`).join(', ')}</p>
  <h2>다른 카테고리</h2>${catNav('../../', c.id)}
</main>
<footer>${source}</footer>`,
  });
}

for (const p of products) {
  const cat = data.categories.find((c) => c.id === p.cat);
  const near = products.filter((x) => x.cat === p.cat && x.id !== p.id);
  const a = p.ai, far = a && Math.max(...a.ais.map((x) => Math.abs(x.price - p.price)), p.price * 0.02);
  const at = (v) => 50 + ((v - p.price) / far) * 42;
  const weeks = Object.keys(history).sort().filter((w) => history[w][p.id]);
  const keys = a ? [...new Set(a.said.map((s) => s.category))] : [];
  paths.push(`p/${p.id}/`);
  await page(`p/${p.id}/`, {
    title: `${p.name} 가격, AI 말 믿어도 될까?`, up: '../../', og: `p-${p.id}`,
    desc: `${p.name}(${p.spec}) 공식몰 가격은 ${won(p.price)}. ${verdict(p)}. AI별로 말한 가격과 공식몰 링크를 확인하세요.`,
    script: '<script type="module" src="../../page.js"></script>',
    ld: { '@context': 'https://schema.org', '@type': 'WebPage', name: `${p.name} 가격, AI 말 믿어도 될까?`, about: { '@type': 'Product', name: p.name } },
    body: `${top('../../')}
<main class="doc">
  <h1>${esc(p.name)} 가격,<br>AI 말 믿어도 될까?</h1>
  <p class="lead">${esc(verdict(p))}.</p>
  <div class="tag">
    <div class="goods"><div class="art ${p.art}">${ART[p.art]}</div><p>${esc(p.spec)}</p></div>
    <div class="price"><span class="cap">${esc(p.mall)} 공식몰 (${kdate(data.checkedAt)} 확인)</span><div class="amount">${p.price.toLocaleString('ko-KR')}<span>원</span></div></div>
    ${a ? `<div class="track" aria-hidden="true"><i class="goal"></i>${a.ais.length > 1 ? a.ais.map((x) => `<i class="dot" style="left:${at(x.price)}%"></i>`).join('') : ''}<i class="pin ai" style="left:${at(a.price)}%">AI</i></div>
    <ul class="rows">${a.ais.length > 1 ? `<li><span>${esc(aiName(a.ais))}</span><b>${won(a.price)}</b><span class="gap">${gapText(a.price, p.price)}</span></li>` : ''}${a.ais.map((x) => `<li><span>${esc(x.ai)}</span><b>${won(x.price)}</b><span class="gap">${gapText(x.price, p.price)}</span></li>`).join('')}</ul>` : ''}
  </div>
  ${p.memberPrice ? `<p class="refs">회원으로 로그인하면 ${won(p.memberPrice)}이에요. 회원 할인은 비교에서 뺐어요.</p>` : ''}
  <form class="seen" id="seen" data-price="${p.price}" data-ai="${a?.price ?? ''}">
    <label for="seen-price">지금 보고 있는 가격이 얼마예요?</label>
    <div class="ask"><input id="seen-price" inputmode="numeric" autocomplete="off" maxlength="11" placeholder="예: ${Math.round(p.price * 0.9 / 1000) * 1000}"><button class="go">비교하기</button></div>
    <div id="seen-result" role="status"></div>
  </form>
  <a class="go gap-top" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.mall)} 공식몰에서 지금 가격 보기</a>
  <button type="button" class="go second copy" data-copy="${esc(`${p.name} (${p.spec}) 제조사 공식몰 판매가가 얼마야? 할인가 말고 정가로, 공식몰 링크도 같이 알려 줘.`)}">AI에게 다시 물어볼 질문 복사하기</button>
  <button type="button" class="go second" id="keep" data-id="${p.id}" data-ai="${a?.price ?? ''}" hidden>담아 두고 다음 주에 다시 보기</button>
  ${a ? `<h2>AI가 실제로 한 말</h2>
  ${a.said.map((s) => `<blockquote><strong>${esc(s.ai)}</strong> <b>${won(s.price)}</b>${saysOfficial(s.quote) ? ' <em>공식 가격이라고 말함</em>' : ''}<p>${esc(cleanQuote(s.quote))}</p><a href="${questionUrl(s.slug)}" target="_blank" rel="noopener">GenRank.com 질문: ${esc(s.question)}</a> <small>${s.measuredAt} 측정</small></blockquote>`).join('\n  ')}
  <p class="refs">“31만 원대”처럼 말하면 가운데 값인 31만 5천원으로 계산했어요. GenRank.com 순위: ${keys.map((k) => `<a href="${categoryUrl(k)}" target="_blank" rel="noopener">${esc(ai.categories?.[k] ?? k)}</a>`).join(', ')}</p>` : ''}
  ${weeks.length > 1 ? `<h2>주마다 달라진 AI 가격</h2><ul class="rows tag">${weeks.slice(-6).reverse().map((w) => `<li><span>${w} 주</span><b>${won(history[w][p.id])}</b></li>`).join('')}</ul>` : ''}
  <h2>다른 ${cat.name}</h2>
  <ul class="list">${near.map((x) => row(x, '../../')).join('')}</ul>
  <a class="go second" href="../../#play-${p.cat}">${cat.name} 가격 맞히기 게임</a>
</main>
<footer>${source}</footer>`,
  });
}
await writeFile(new URL('sitemap.xml', dist), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((x) => `<url><loc>${SITE}${x}</loc></url>`).join('\n')}\n</urlset>\n`);
await writeFile(new URL('robots.txt', dist), `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
console.log(`페이지 ${paths.length}개 | 공식이라고 말함 ${yes.n}번 평균 ${yes.avg.toFixed(1)}% (1% 이내 ${yes.hit}) | 아님 ${no.n}번 평균 ${no.avg.toFixed(1)}% (1% 이내 ${no.hit}) | 싸게 말함 ${cheaper}`);
