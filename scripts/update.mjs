// 새 주 측정을 받는다. 실패하면 두 번 더 해 보고, 그래도 안 되면 지난 자료를 지키고 화면에 알릴 상태만 남긴다.
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
if (!process.env.GENRANK_API_KEY) throw new Error('GENRANK_API_KEY 환경 변수가 필요해요');
const run = () => new Promise((done) => spawn(process.execPath, [fileURLToPath(new URL('fetch-genrank.mjs', import.meta.url))], { stdio: 'inherit' }).on('close', (code) => done(code === 0)));
const pause = Number(process.env.RETRY_WAIT ?? 20000);
let ok = await run();
for (let i = 0; !ok && i < 2; i++) { await new Promise((r) => setTimeout(r, pause)); ok = await run(); }
const checkedAt = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
await writeFile(process.env.STATUS_FILE ?? new URL('../data/status.json', import.meta.url), JSON.stringify({ ok, checkedAt }) + '\n');
if (!ok) console.log('::warning::GenRank.com API에서 새 자료를 받지 못해 지난 자료를 그대로 씁니다');
