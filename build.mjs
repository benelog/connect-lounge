// data.mjs로 index.html을 만든다. 실행: node build.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { books, people, artists, rookies, written } from './data.mjs';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const flat = (s) => s.replace(/\n/g, ' ');
const lines = (s) => esc(s).replace(/\n/g, '<br>');
// 패널에서 작은 위첨자로 적힌 영문 병기
const sup = (s) => s.replace('빌링Billing', '빌링<sup>Billing</sup>').replace('HBRHarvard Business Review', 'HBR<sup>Harvard Business Review</sup>').replace('지표barometer', '지표<sup>barometer</sup>');
const paras = (s) => s.split('\n\n').map((p) => `<p>${sup(lines(p))}</p>`).join('');

// JPEG 헤더에서 크기를 읽어 이미지 자리를 미리 잡는다
function jpegSize(file) {
  const b = readFileSync(file);
  for (let i = 2; i < b.length; ) {
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error(`크기를 읽을 수 없음: ${file}`);
}
for (const b of Object.values(books)) if (b.isbn) b.size = jpegSize(new URL(`covers/${b.isbn}.jpg`, import.meta.url));

// 전시된 자리 하나하나. who는 '○○도 추천한 책' 링크에, find는 책 찾기 목록에 쓴다
const pickTitle = ([k, , title]) => title ?? books[[k].flat()[0]].title;
const execs = people.map((p) => ({ ...p, bays: p.picks.map((x, i) => ({
  id: `${p.name}-${i + 1}`, keys: [x[0]].flat(), title: pickTitle(x), text: x[1], n: i + 1, who: `${p.name}님`, find: `${p.name}님 추천`,
})) }));
const toons = artists.map((a) => ({ ...a, bays: [...a.works.map((x) => [x, true]), ...a.picks.map((x) => [x, false])].map(([x, own], i) => ({
  id: `${a.name}-${i + 1}`, keys: [x[0]].flat(), title: pickTitle(x), text: x[1], band: `${a.name} 작가가 ${own ? '쓴' : '추천하는'} 책입니다.`,
  who: own ? null : `${a.name} 작가`, find: own ? `${a.name} 작가가 쓴 책` : `${a.name} 작가 추천`,
})) }));
const newbies = rookies.map(([name, key, call, text]) => ({ id: name, name, keys: [key], title: books[key].title, call, text, who: `신입사원 ${name}님`, find: `신입사원 ${name}님 추천` }));
const authors = written.map((w) => {
  const [name] = w.by[0];
  const same = written.filter((x) => x.by[0][0] === name);
  return { ...w, id: same.length > 1 ? `${name}-${same.indexOf(w) + 1}` : name, keys: [w.book], title: books[w.book].title, who: null, find: '네이버 임직원이 쓴 책' };
});
const all = [...execs.flatMap((p) => p.bays), ...toons.flatMap((p) => p.bays), ...newbies, ...authors];
const ids = [...all.map((x) => x.id), ...people.map((p) => p.name), ...artists.map((a) => a.name)];
if (new Set(ids).size !== ids.length) throw new Error('같은 id가 있음: ' + ids.filter((x, i) => ids.indexOf(x) !== i));

const cover = (key, lazy = true) => {
  const b = books[key];
  return b.isbn
    ? `<img src="covers/${b.isbn}.jpg" width="${b.size[0]}" height="${b.size[1]}" alt="${esc(flat(b.title))} 표지"${lazy ? ' loading="lazy"' : ''}>`
    : `<span class="blank"><b>${lines(b.title)}</b><span>${esc(b.author)}</span></span>`;
};

const tag = (key, many) => {
  const b = books[key];
  const verb = b.state === 'out' ? '보기' : '구매하기';
  const label = many ? `${flat(b.title)} 교보문고에서 ${verb}` : `교보문고에서 ${verb}`;
  const ebook = b.ebook ? `<a class="tag" href="${b.ebook}" target="_blank" rel="noopener">eBook 구매하기</a>` : '';
  return `<a class="tag" href="${b.url}" target="_blank" rel="noopener"${many ? '' : ` aria-label="${esc(flat(b.title))}, ${label}"`}>${esc(label)}</a>${ebook}`;
};

const ledge = (keys, others = '') => {
  const notes = keys.map((k) => books[k].note).filter(Boolean).map((n) => `<span>${esc(n)}</span>`).join('');
  return `<div class="ledge"><div class="tags">${keys.map((k) => tag(k, keys.length > 1)).join('')}</div>${notes || others ? `<div class="note">${notes}${others}</div>` : ''}</div>`;
};

const stand = (keys) => `<div class="stand${keys.length > 1 ? ' pair' : ''}">${keys.map((k) => `<div class="book">${cover(k)}</div>`).join('')}</div>`;

// 추천 도서와 웹툰작가, 신입사원 패널은 먹색이고 임직원이 쓴 책 패널은 파란색이다
const execPaper = (x, name) => `
          <div class="head">
            <p class="mark small">${name}님이 추천하는 책입니다.</p>
            <h3><span class="mark">${lines(x.title)}</span></h3>
            <p class="author">${esc(books[x.keys[0]].author)}</p>
          </div>
          <div class="words">${paras(x.text)}</div>
          <p class="foot"><span class="sr">${name}님의 추천 도서 </span>${x.n}</p>`;
const base = (x) => `<div class="base"><h3>${lines(x.title)}</h3><p>${esc(books[x.keys[0]].author)}</p></div>`;
const toonPaper = (x) => `
          <div class="head"><p class="band">${x.band}</p></div>
          <div class="words">${paras(x.text)}</div>
          ${base(x)}`;
const newbiePaper = (x) => `
          <div class="head"><p class="call"><span class="mark">“ ${esc(x.call[0])}</span> <span class="mark">${esc(x.call[1])}</span> <span class="mark">이 책을 추천합니다 ”</span></p></div>
          <div class="words"><p class="from">신입사원 ${x.name} 님이 추천하는 책입니다.</p>${paras(x.text)}</div>
          ${base(x)}`;
const authorPaper = (x) => `
          <div class="head"><p class="band">네이버 임직원이 쓴 책입니다.</p>
          <ul class="by">${x.by.map(([name, team]) => `<li><b>${name}</b> <small>${esc(team)}</small></li>`).join('')}</ul></div>
          <div class="words">${paras(x.text)}</div>
          <p class="for">이런 분들에게 추천합니다.</p>
          <p class="hash">${x.forWhom.map(esc).join('<br>')}</p>
          <h3>${lines(x.title)}</h3>`;

const bay = (x, paper) => {
  const others = all.filter((y) => y !== x && y.who && y.keys.some((k) => x.keys.includes(k)))
    .map((y) => `<a href="#${y.id}">${y.who}도 추천한 책</a>`).join('');
  return `
    <article class="bay" id="${x.id}">
      <div class="niche">
        ${stand(x.keys)}
        <div class="plate"><div class="paper">${paper}
        </div></div>
      </div>
      ${ledge(x.keys, others)}
    </article>`;
};

const toc = (label, bays, tag = 'ul') => `<${tag} class="toc" aria-label="${label}">${bays.map((x) => `<li><a href="#${x.id}">${esc(flat(x.title))}</a></li>`).join('')}</${tag}>`;
const shelf = ({ id, name, kind, intro, toc, bays }) => `
  <section class="shelf ${kind}" id="${id}" data-name="${name}">
    <header class="bay intro">
      <div class="niche">
        <div class="plate wide"><div class="paper">${intro}
        </div></div>
      </div>
      <div class="ledge">${toc}</div>
    </header>${bays.join('')}${bays.length % 2 === 0 ? `
    <div class="bay filler" aria-hidden="true"><div class="niche"></div><div class="ledge"></div></div>` : ''}
  </section>`;
// 코너 이름은 전시 패널처럼 세 줄로 어긋나게 적는다
const sign = (words) => `
          <h2 class="sign">${words.map((w) => `<span class="mark">${w}</span>`).join(' ')}</h2>`;

const execShelf = (p) => shelf({ id: p.name, name: p.name, kind: 'exec', toc: toc(`${p.name}님이 추천한 책`, p.bays, 'ol'), bays: p.bays.map((x) => bay(x, execPaper(x, p.name))), intro: `
          <p class="mark small">네이버인의 서재</p>
          <p class="mark small is">독서는</p><blockquote>${p.quote.map((q) => `<span class="mark">${sup(esc(q))}</span>`).join('<br>')}</blockquote>
          <div class="who"><h2>${p.name}</h2><p>${esc(p.role)}</p></div>` });
const toonShelf = (a) => shelf({ id: a.name, name: a.name, kind: 'toon', toc: toc(`${a.name} 작가가 쓰거나 추천한 책`, a.bays), bays: a.bays.map((x) => bay(x, toonPaper(x))), intro: sign(['네이버', '웹툰작가', `${a.name}의 서재`]) });
const newbieShelf = shelf({ id: '신입사원', name: '신입사원', kind: 'newbie', toc: toc('신입사원이 추천한 책', newbies), bays: newbies.map((x) => bay(x, newbiePaper(x))), intro: sign(['네이버', '신입사원', '추천 도서']) });
const authorShelf = shelf({ id: '임직원', name: '임직원이 쓴 책', kind: 'written', toc: toc('네이버 임직원이 쓴 책', authors), bays: authors.map((x) => bay(x, authorPaper(x))), intro: sign(['네이버', '임직원이', '쓴 책']) });

// 맨 위 책장: 추천한 사람별로 책을 묶고 선반 앞면에 이름표를 붙인다
const spine = (key, id, eager) => `<a href="#${id}" data-title="${esc(flat(books[key].title))}">${cover(key, !eager)}</a>`;
const group = (bays, href, name, role, eager) => `
    <li>
      <div class="books">${bays.flatMap((x) => x.keys.map((k) => spine(k, x.id, eager))).join('')}</div>
      <a class="owner" href="#${href}"><b>${name}</b> <span>${esc(role)}</span></a>
    </li>`;
const corner = (label, href, items, kind = '') => `
  <h2 class="corner ${kind}"><a class="mark" href="#${href}">${label}</a></h2>
  <ul class="case" aria-label="${label}">${items.join('')}
  </ul>`;
const byline = ({ by }) => (by.length > 2 ? `${by[0][0]} 외 ${by.length - 1}명` : by.map(([name]) => name).join(', '));
const bookcase = `
  <ul class="case" aria-label="추천한 사람별 책장">${execs.map((p, n) => group(p.bays, p.name, p.name, p.role, n < 5)).join('')}
  </ul>`
  + corner('네이버 웹툰작가의 서재', artists[0].name, toons.map((a) => group(a.bays, a.name, a.name, '웹툰작가')))
  + corner('네이버 신입사원 추천 도서', '신입사원', newbies.map((x) => group([x], x.id, x.name, '신입사원')))
  + corner('네이버 임직원이 쓴 책', '임직원', authors.map((x) => group([x], x.id, byline(x), x.by[0][1].split(',')[0])), 'blue');

// 책 찾기 목록
const found = (key, id, who) => {
  const b = books[key];
  return `
    <li data-find="${esc([flat(b.title), b.author, who].join('|'))}"><a href="#${id}">${cover(key)}<span class="what"><b>${esc(flat(b.title))}</b><span>${esc(b.author)}</span><span>${who}</span></span></a></li>`;
};
const finder = all.flatMap((x) => x.keys.map((k) => found(k, x.id, x.find))).join('');

const total = new Set(all.flatMap((x) => x.keys)).size;
const idle = Object.keys(books).filter((k) => !all.some((x) => x.keys.includes(k)));
if (idle.length) throw new Error('쓰이지 않은 책: ' + idle);
const nav = (label, list) => `<li class="cat" aria-hidden="true">${label}</li>${list.map(([href, name]) => `<li><a href="#${href}">${name}</a></li>`).join('')}`;
const desc = `네이버 커넥트 라운지에 전시된 책 ${total}종과 추천사를 옮겨 적었습니다.`;

writeFileSync(new URL('index.html', import.meta.url), `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>네이버인의 서재, 커넥트 라운지에 전시된 책</title>
<meta name="description" content="${desc}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap">
<link rel="stylesheet" href="style.css">
</head>
<body>
<div class="bar">
  <a class="home" href="#top" aria-label="맨 위 책장으로"><span>네이버인의 </span>서재</a>
  <nav class="names" aria-label="추천한 사람"><button class="now" type="button" aria-expanded="false" aria-controls="names" hidden><span class="sr">이름 목록, </span><span class="label">추천한 사람</span></button><ul id="names">${nav('네이버인의 서재', people.map((p) => [p.name, p.name]))}${nav('웹툰작가의 서재', artists.map((a) => [a.name, a.name]))}${nav('함께 전시된 책', [['신입사원', '신입사원'], ['임직원', '임직원이 쓴 책']])}</ul></nav>
  <button class="find" type="button" aria-haspopup="dialog" aria-keyshortcuts="/" hidden>책 찾기</button>
</div>
<header class="hero" id="top">
  <div class="title">
    <h1><span class="mark">네이버인의 서재</span></h1>
    <p>네이버 커넥트 라운지에 전시된 책과 추천사입니다.<br>네이버의 리더 ${people.length}명, 웹툰작가 ${artists.length}명, 신입사원 ${rookies.length}명이 고른 책에 작가와 임직원이 쓴 책을 더해 모두 ${total}종입니다.</p>
  </div>${bookcase}
</header>
<main>${execs.map(execShelf).join('')}${toons.map(toonShelf).join('')}${newbieShelf}${authorShelf}
</main>
<footer>
  <p>2026년 12월 8일과 28일에 전시를 보고 찍은 사진에서 옮겨 적었습니다. 직함과 소속은 전시 패널의 표기를 따랐습니다.</p>
  <p>표지 이미지는 교보문고에서 가져왔고, 품절과 절판 여부는 책을 옮겨 적은 2026년 12월 17일과 30일 기준입니다. 네이버나 교보문고가 운영하는 페이지가 아닙니다.</p>
</footer>
<dialog class="finder" aria-label="책 찾기">
  <div class="ask">
    <input type="search" aria-label="책 제목, 저자, 추천한 사람" placeholder="책 제목, 저자, 추천한 사람" autocomplete="off" enterkeyhint="go">
    <button type="button" class="close">닫기</button>
  </div>
  <p class="count" role="status"></p>
  <ul>${finder}
  </ul>
</dialog>
<script>
// 지금 보고 있는 선반의 주인을 이름표에 표시한다
const links = new Map([...document.querySelectorAll('.names a')].map((a) => [a.textContent, a]));
const strip = document.querySelector('.names ul');
const now = document.querySelector('.now');
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    const a = links.get(e.target.dataset.name);
    if (!e.isIntersecting) { a.removeAttribute('aria-current'); continue; }
    strip.querySelector('[aria-current]')?.removeAttribute('aria-current');
    a.setAttribute('aria-current', 'true');
    strip.scrollLeft = a.offsetLeft - strip.clientWidth / 2 + a.offsetWidth / 2;
  }
  now.querySelector('.label').textContent = strip.querySelector('[aria-current]')?.textContent ?? '추천한 사람';
}, { rootMargin: '-20% 0px -80% 0px' });
document.querySelectorAll('.shelf').forEach((s) => io.observe(s));

// 이름이 한 줄에 다 들어가지 않는 폭에서는 버튼을 눌러 모두 펼친다
const names = document.querySelector('.names');
const unfold = (on) => { names.classList.toggle('open', on); now.setAttribute('aria-expanded', on); };
names.classList.add('folds');
now.hidden = false;
now.addEventListener('click', () => unfold(!names.classList.contains('open')));
document.addEventListener('click', (e) => { if (!now.contains(e.target) && (!strip.contains(e.target) || e.target.closest('a'))) unfold(false); });
names.addEventListener('focusout', (e) => { if (e.relatedTarget && !names.contains(e.relatedTarget)) unfold(false); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !names.classList.contains('open')) return;
  unfold(false);
  now.focus();
});

// 책 찾기. 초성만 적어도 찾는다 (ㅅㅍㅇㅅ → 사피엔스)
const finder = document.querySelector('.finder');
const input = finder.querySelector('input');
const count = finder.querySelector('.count');
const opener = document.querySelector('.find');
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const squash = (s) => s.normalize('NFC').toLowerCase().replace(/\\s/g, '');
const cho = (c) => CHO[Math.floor((c.charCodeAt(0) - 0xac00) / 588)];
const has = (text, q) => {
  for (let i = 0; i + q.length <= text.length; i++) {
    if ([...q].every((c, j) => c === text[i + j] || (CHO.includes(c) && c === cho(text[i + j])))) return true;
  }
  return false;
};
const rows = [...finder.querySelectorAll('li')].map((li) => ({ li, link: li.firstElementChild, fields: li.dataset.find.split('|').map(squash) }));
const shown = () => rows.filter((r) => !r.li.hidden).map((r) => r.link);
const search = () => {
  const q = squash(input.value);
  for (const r of rows) r.li.hidden = !r.fields.some((f) => has(f, q));
  const n = shown().length;
  count.textContent = !q ? 'ㅅㅍㅇㅅ처럼 초성만 적어도 찾습니다.' : n ? n + '건 찾음' : '맞는 책이 없습니다. 제목이나 이름의 일부만 적어 보세요.';
  finder.scrollTop = 0;
};
const open = () => { unfold(false); input.value = ''; finder.showModal(); search(); input.focus(); };
opener.hidden = false;
opener.addEventListener('click', open);
input.addEventListener('input', search);
finder.querySelector('.close').addEventListener('click', () => finder.close());
finder.addEventListener('click', (e) => { if (e.target === finder || e.target.closest('li a')) finder.close(); });
finder.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  const list = shown();
  const at = list.indexOf(document.activeElement);
  if (e.key === 'Enter' && e.target === input) { e.preventDefault(); if (squash(input.value)) list[0]?.click(); }
  if (e.key === 'ArrowDown') { e.preventDefault(); list[at + 1]?.focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); (list[at - 1] ?? input).focus(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !finder.open && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); open(); }
});
</script>
</body>
</html>
`);
console.log(`자리 ${all.length}곳, 책 ${total}종`);
