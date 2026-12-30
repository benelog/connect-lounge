// 메신저와 SNS 미리보기 이미지(og/*.jpg)를 첫 페이지의 책장에서 찍는다. 실행: node build.mjs && node og.mjs && node build.mjs
// 크롬과 ImageMagick(convert)이 필요하다. 크롬 위치가 다르면 CHROME 환경 변수로 알려 준다
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = new URL('./', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8').replace(/<script.*?<\/script>/gs, '').replaceAll(' loading="lazy"', '');
const common = '.bar, .skip, .title p, .more, footer { display: none !important; } body { height: 630px; overflow: hidden; } .hero { padding-top: 36px !important; }';
// 코너 이미지에는 그 코너만 남기고 코너 이름을 크게 적는다
const corner = (kind, h) => `${common}
  .title, .corner:not(.${kind}), .corner:not(.${kind}) + .case { display: none !important; }
  .corner.${kind} { padding-top: 0; font-size: 68px; line-height: 1.3; letter-spacing: -.045em; }
  .corner.${kind}::before { content: "커넥트 라운지 전시 도서"; display: block; margin-bottom: 10px; font-size: 26px; letter-spacing: -.03em; }
  .corner .mark { padding: .02em .2em .08em; }
  .corner + .case { --h: ${h}px; margin-top: 8px; }`;
// 첫 페이지 이미지에는 네 코너의 책을 한 줄씩 보인다
const index = `${common}
  .corner, .owner span { display: none !important; }
  .case { --h: 72px; height: 119px; margin: 0; overflow: hidden; }
  .title { padding-bottom: 18px; }
  .books { flex: none; padding-top: 10px; }
  .owner { padding-block: 14px 4px; font-size: 13px; }`;
const shots = { index, leaders: corner('exec', 98), webtoon: corner('toon', 112), rookies: corner('newbie', 112), written: corner('written', 112) };

mkdirSync(new URL('og/', root), { recursive: true });
const work = mkdtempSync(join(tmpdir(), 'og-'));
try {
  await Promise.all(Object.entries(shots).map(async ([name, css]) => {
    const [page, png] = [join(work, `${name}.html`), join(work, `${name}.png`)];
    writeFileSync(page, html.replace('<head>', `<head><base href="${root}">`).replace('</head>', `<style>${css}</style></head>`));
    await run(process.env.CHROME ?? 'google-chrome', ['--headless=new', '--hide-scrollbars', `--user-data-dir=${join(work, name)}`, '--no-first-run', '--window-size=1200,630', '--virtual-time-budget=8000', `--screenshot=${png}`, `file://${page}`], { timeout: 40000 });
    await run('convert', [png, '-crop', '1200x630+0+0', '+repage', '-quality', '86', fileURLToPath(new URL(`og/${name}.jpg`, root))]);
  }));
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
