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

// 전시된 자리 하나하나. who는 '○○도 추천한 책' 링크에, find는 책 찾기 목록에 쓴다.
// kind는 책 찾기의 코너 필터에, more는 목록에 늘 보이지는 않지만 찾을 수 있는 말(직함, 소속, 추천 대상)에 쓴다
const pickTitle = ([k, , title]) => title ?? books[[k].flat()[0]].title;
const execs = people.map((p) => ({ ...p, bays: p.picks.map((x, i) => ({
  id: `${p.name}-${i + 1}`, keys: [x[0]].flat(), title: pickTitle(x), text: x[1], n: i + 1, who: `${p.name}님`, find: `${p.name}님 추천`, kind: 'exec', more: [p.role, '네이버 리더'],
})) }));
const toons = artists.map((a) => ({ ...a, bays: [...a.works.map((x) => [x, true]), ...a.picks.map((x) => [x, false])].map(([x, own], i) => ({
  id: `${a.name}-${i + 1}`, keys: [x[0]].flat(), title: pickTitle(x), text: x[1], band: `${a.name} 작가가 ${own ? '쓴' : '추천하는'} 책입니다.`,
  who: own ? null : `${a.name} 작가`, find: own ? `${a.name} 작가가 쓴 책` : `${a.name} 작가 추천`, kind: 'toon', more: ['네이버 웹툰작가'],
})) }));
const newbies = rookies.map(([name, key, call, text]) => ({ id: name, name, keys: [key], title: books[key].title, call, text, who: `신입사원 ${name}님`, find: `신입사원 ${name}님 추천`, kind: 'newbie', more: [], whose: name }));
const byline = ({ by }) => (by.length > 2 ? `${by[0][0]} 외 ${by.length - 1}명` : by.map(([name]) => name).join(', '));
const authors = written.map((w) => {
  const [name] = w.by[0];
  const same = written.filter((x) => x.by[0][0] === name);
  return { ...w, id: same.length > 1 ? `${name}-${same.indexOf(w) + 1}` : name, keys: [w.book], title: books[w.book].title, who: null, find: '네이버 임직원이 쓴 책', kind: 'written', more: [...w.by.map((x) => x.join(', ')), ...w.forWhom], whose: byline(w) };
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

// 책 제목은 그 자리의 주소로 가는 링크라서, 눌러서 주소를 얻거나 길게 눌러 복사할 수 있다
const self = (x) => `<a class="self" href="#${x.id}">${lines(x.title)}</a>`;

// 추천 도서와 웹툰작가, 신입사원 패널은 먹색이고 임직원이 쓴 책 패널은 파란색이다
const execPaper = (x, name) => `
          <div class="head">
            <p class="mark small">${name}님이 추천하는 책입니다.</p>
            <h3><span class="mark">${self(x)}</span></h3>
            <p class="author">${esc(books[x.keys[0]].author)}</p>
          </div>
          <div class="words">${paras(x.text)}</div>
          <p class="foot"><span class="sr">${name}님의 추천 도서 </span>${x.n}</p>`;
const base = (x) => `<div class="base"><h3>${self(x)}</h3><p>${esc(books[x.keys[0]].author)}</p></div>`;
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
          <h3>${self(x)}</h3>`;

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

const toc = (label, bays, tag = 'ul') => `<${tag} class="toc" aria-label="${label}">${bays.map((x) => `<li><a href="#${x.id}">${esc(flat(x.title))}${x.whose ? `<span class="whose"> ${x.whose}</span>` : ''}</a></li>`).join('')}</${tag}>`;
// 선반 끝에서 메뉴를 열지 않고 앞뒤 선반으로 넘어간다
const order = [...people, ...artists].map((p) => [p.name, p.name]).concat([['신입사원', '신입사원'], ['임직원', '임직원이 쓴 책']]);
const turn = (id) => {
  const at = order.findIndex(([x]) => x === id);
  const [prev, next] = [order[at - 1], order[at + 1]];
  return `
    <p class="turn">${prev ? `<a href="#${prev[0]}">이전: ${prev[1]}</a>` : ''}<a class="next" href="#${next ? next[0] : 'top'}">${next ? `다음: ${next[1]}` : '맨 위 책장으로'}</a></p>`;
};
// long은 책이 많은 코너. 맨 위 바에 몇 번째 책인지 함께 보인다
const shelf = ({ id, name, kind, intro, toc, bays, long }) => `
  <section class="shelf ${kind}" id="${id}" data-name="${name}"${long ? ` data-total="${bays.length}"` : ''}>
    <header class="bay intro">
      <div class="niche">
        <div class="plate wide"><div class="paper">${intro}
        </div></div>
      </div>
      <div class="ledge">${toc}</div>
    </header>${bays.join('')}${bays.length % 2 === 0 ? `
    <div class="bay filler" aria-hidden="true"><div class="niche"></div><div class="ledge"></div></div>` : ''}${turn(id)}
  </section>`;
// 코너 이름은 전시 패널처럼 세 줄로 어긋나게 적는다
const sign = (words) => `
          <h2 class="sign">${words.map((w) => `<span class="mark">${w}</span>`).join(' ')}</h2>`;

const execShelf = (p) => shelf({ id: p.name, name: p.name, kind: 'exec', toc: toc(`${p.name}님이 추천한 책`, p.bays, 'ol'), bays: p.bays.map((x) => bay(x, execPaper(x, p.name))), intro: `
          <p class="mark small">네이버인의 서재</p>
          <p class="mark small is">독서는</p><blockquote>${p.quote.map((q) => `<span class="mark">${sup(esc(q))}</span>`).join('<br>')}</blockquote>
          <div class="who"><h2>${p.name}</h2><p>${esc(p.role)}</p></div>` });
const toonShelf = (a) => shelf({ id: a.name, name: a.name, kind: 'toon', toc: toc(`${a.name} 작가가 쓰거나 추천한 책`, a.bays), bays: a.bays.map((x) => bay(x, toonPaper(x))), intro: sign(['네이버', '웹툰작가', `${a.name}의 서재`]) });
const newbieShelf = shelf({ id: '신입사원', name: '신입사원', kind: 'newbie', long: true, toc: toc('신입사원이 추천한 책', newbies), bays: newbies.map((x) => bay(x, newbiePaper(x))), intro: sign(['네이버', '신입사원', '추천 도서']) });
const authorShelf = shelf({ id: '임직원', name: '임직원이 쓴 책', kind: 'written', long: true, toc: toc('네이버 임직원이 쓴 책', authors), bays: authors.map((x) => bay(x, authorPaper(x))), intro: sign(['네이버', '임직원이', '쓴 책']) });

// 맨 위 책장: 추천한 사람별로 책을 묶고 선반 앞면에 이름표를 붙인다
const spine = (key, id, eager) => `<a href="#${id}" data-title="${esc(flat(books[key].title))}">${cover(key, !eager)}</a>`;
const group = (bays, href, name, role, eager) => `
    <li>
      <div class="books">${bays.flatMap((x) => x.keys.map((k) => spine(k, x.id, eager))).join('')}</div>
      <a class="owner" href="#${href}"><b>${name}</b> <span>${esc(role)}</span></a>
    </li>`;
const corner = (id, label, href, items, kind = '') => `
  <h2 class="corner ${kind}" id="책장-${id}"><a class="mark" href="#${href}">${label}</a></h2>
  <ul class="case" aria-label="${label}">${items.join('')}
  </ul>`;
const bookcase = `
  <ul class="case" id="책장-리더" aria-label="추천한 사람별 책장">${execs.map((p, n) => group(p.bays, p.name, p.name, p.role, n < 5)).join('')}
  </ul>`
  + corner('웹툰작가', '네이버 웹툰작가의 서재', artists[0].name, toons.map((a) => group(a.bays, a.name, a.name, '웹툰작가')))
  + corner('신입사원', '네이버 신입사원 추천 도서', '신입사원', newbies.map((x) => group([x], x.id, x.name, '신입사원')))
  + corner('임직원', '네이버 임직원이 쓴 책', '임직원', authors.map((x) => group([x], x.id, byline(x), x.by[0][1].split(',')[0])), 'blue');

// 책 찾기 목록
const found = (key, x) => {
  const b = books[key];
  const n = all.filter((y) => y.who && y.keys.includes(key)).length;
  const many = n > 1 ? `${n}명 추천` : '';
  return `
    <li data-kind="${x.kind}" data-find="${esc([flat(b.title), b.author, x.find, many].filter(Boolean).join('|'))}" data-more="${esc(x.more.join('|'))}"><a href="#${x.id}">${cover(key)}<span class="what"><b>${esc(flat(b.title))}</b><span>${esc(b.author)}</span><span>${x.find}${many ? ` <em>${many}</em>` : ''}</span><span class="why" hidden></span></span></a></li>`;
};
const finder = all.flatMap((x) => x.keys.map((k) => found(k, x))).join('');
const kinds = [['', '전체'], ['exec', '리더'], ['toon', '웹툰작가'], ['newbie', '신입사원'], ['written', '임직원 저서']];

const total = new Set(all.flatMap((x) => x.keys)).size;
const idle = Object.keys(books).filter((k) => !all.some((x) => x.keys.includes(k)));
if (idle.length) throw new Error('쓰이지 않은 책: ' + idle);
const nav = (label, list) => `<li class="cat" aria-hidden="true">${label}</li>${list.map(([href, name]) => `<li><a href="#${href}">${name}</a></li>`).join('')}`;
const site = 'https://benelog.github.io/connect-lounge/';
const desc = `네이버 커넥트 라운지에 전시된 책 ${total}종과 추천사를 옮겨 적었습니다.`;

writeFileSync(new URL('index.html', import.meta.url), `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>네이버인의 서재, 커넥트 라운지에 전시된 책</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${site}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="${site}">
<meta property="og:title" content="네이버인의 서재">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="${site}og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="추천한 사람별로 책 표지를 세워 둔 책장">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap">
<link rel="stylesheet" href="style.css">
</head>
<body>
<a class="skip" href="#main">본문으로 건너뛰기</a>
<div class="bar">
  <a class="home" href="#top" aria-label="맨 위 책장으로"><span>네이버인의 </span>서재</a>
  <nav class="names" aria-label="추천한 사람"><button class="now" type="button" aria-expanded="false" aria-controls="names" hidden><span class="sr">이름 목록, </span><span class="label">추천한 사람</span><span class="at"></span></button><ul id="names">${nav('네이버인의 서재', people.map((p) => [p.name, p.name]))}${nav('웹툰작가의 서재', artists.map((a) => [a.name, a.name]))}${nav('함께 전시된 책', [['신입사원', '신입사원'], ['임직원', '임직원이 쓴 책']])}</ul></nav>
  <button class="find" type="button" aria-haspopup="dialog" aria-keyshortcuts="/" hidden>책 찾기</button>
</div>
<header class="hero" id="top">
  <div class="title">
    <h1><span class="mark">네이버인의 서재</span></h1>
    <p>네이버 커넥트 라운지에 전시된 책과 추천사입니다.<br>네이버의 <a href="#책장-리더">리더 ${people.length}명</a>, <a href="#책장-웹툰작가">웹툰작가 ${artists.length}명</a>, <a href="#책장-신입사원">신입사원 ${rookies.length}명</a>이 고른 책에 작가와 <a href="#책장-임직원">임직원이 쓴 책</a>을 더해 모두 ${total}종입니다.</p>
  </div>${bookcase}
</header>
<main id="main" tabindex="-1">${execs.map(execShelf).join('')}${toons.map(toonShelf).join('')}${newbieShelf}${authorShelf}
</main>
<footer>
  <p>2026년 12월 8일과 28일에 전시를 보고 찍은 사진에서 옮겨 적었습니다. 직함과 소속은 전시 패널의 표기를 따랐습니다.</p>
  <p>표지 이미지는 교보문고에서 가져왔고, 품절과 절판 여부는 책을 옮겨 적은 2026년 12월 17일과 30일 기준입니다. 네이버나 교보문고가 운영하는 페이지가 아닙니다.</p>
</footer>
<dialog class="finder" aria-label="책 찾기">
  <div class="ask">
    <input type="search" aria-label="책 제목, 저자, 사람, 소속" placeholder="책 제목, 저자, 사람, 소속" autocomplete="off" enterkeyhint="go">
    <button type="button" class="close">닫기</button>
    <div class="kinds" role="group" aria-label="코너">${kinds.map(([k, label]) => `<button type="button" data-kind="${k}" aria-pressed="${!k}">${label}</button>`).join('')}</div>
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
const onLine = new Set();
const io = new IntersectionObserver((entries) => {
  for (const e of entries) onLine[e.isIntersecting ? 'add' : 'delete'](e.target);
  const shelf = [...onLine].findLast((x) => x.matches('.shelf'));
  const a = links.get(shelf?.dataset.name);
  const was = strip.querySelector('[aria-current]');
  // 책이 많은 코너에서는 몇 번째 책인지도 적는다. 두 줄로 놓인 폭에서는 10–11/19처럼 된다
  const nth = shelf?.dataset.total ? [...shelf.querySelectorAll('article')].flatMap((x, i) => (onLine.has(x) ? [i + 1] : [])) : [];
  const at = nth.length ? [...new Set([nth[0], nth.at(-1)])].join('–') + '/' + shelf.dataset.total : '';
  if (was !== a) {
    was?.removeAttribute('aria-current');
    was?.removeAttribute('data-at');
    a?.setAttribute('aria-current', 'true');
  }
  if (a) a.dataset.at = at;
  if (a && was !== a) strip.scrollLeft = a.offsetLeft - strip.clientWidth / 2 + a.offsetWidth / 2;
  now.querySelector('.label').textContent = a?.textContent ?? '추천한 사람';
  now.querySelector('.at').textContent = at;
}, { rootMargin: '-20% 0px -80% 0px' });
document.querySelectorAll('.shelf, .shelf[data-total] article').forEach((s) => io.observe(s));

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
const split = (s) => (s ? s.split('|') : []);
const list = finder.querySelector('ul');
const kinds = [...finder.querySelectorAll('.kinds button')];
const rows = [...list.children].map((li) => ({
  li, link: li.firstElementChild, why: li.querySelector('.why'), kind: li.dataset.kind,
  main: split(li.dataset.find).map(squash), more: split(li.dataset.more).map((text) => ({ text, key: squash(text) })),
}));
const shown = () => [...list.children].filter((li) => !li.hidden).map((li) => li.firstElementChild);
const search = () => {
  const q = squash(input.value);
  const words = input.value.split(/\\s+/).map(squash).filter(Boolean);
  // 붙여 쓴 말 그대로 있거나, 띄어 쓴 낱말이 모두 어딘가에 있으면 찾은 것으로 본다
  const match = (fields) => fields.some((f) => has(f, q)) || words.every((w) => fields.some((f) => has(f, w)));
  const kind = kinds.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.kind;
  let elsewhere = 0;
  for (const r of rows) {
    r.first = match(r.main);
    const hit = r.first || match([...r.main, ...r.more.map((m) => m.key)]);
    r.li.hidden = !hit || (kind !== '' && r.kind !== kind);
    if (hit && r.li.hidden) elsewhere++;
    // 목록에 보이지 않는 직함이나 소속으로 찾았으면 그 말을 보여 준다
    const left = words.filter((w) => !r.main.some((f) => has(f, w)));
    r.why.textContent = hit && !r.first ? r.more.filter((m) => has(m.key, q) || left.some((w) => has(m.key, w))).map((m) => m.text).join(' · ') : '';
    r.why.hidden = !r.why.textContent;
  }
  // 제목, 저자, 이름으로 찾은 책을 앞에 둔다
  list.append(...rows.filter((r) => r.first).map((r) => r.li), ...rows.filter((r) => !r.first).map((r) => r.li));
  const n = shown().length;
  count.textContent = n ? (q || kind ? n + '건' + (q ? ' 찾음' : '') : 'ㅅㅍㅇㅅ처럼 초성만 적어도 찾습니다.')
    : elsewhere ? '이 코너에는 없고, 전체에서는 ' + elsewhere + '건을 찾았습니다.' : '맞는 책이 없습니다. 제목이나 이름의 일부만 적어 보세요.';
  finder.scrollTop = 0;
};
// 검색어와 목록 위치를 남겨 두어, 책을 보고 와서 이어 찾을 수 있다
let place = 0;
finder.addEventListener('scroll', () => { if (finder.open) place = finder.scrollTop; });
const show = () => {
  unfold(false);
  finder.showModal();
  input.focus({ preventScroll: true });
  input.select();
  finder.scrollTop = place;
};
// 여는 것을 방문 기록에 남겨, 뒤로 가면 페이지가 움직이는 대신 창이 닫힌다
const open = () => { history.pushState({ finder: true }, ''); show(); };
if (history.state?.finder) history.replaceState(null, '');
addEventListener('popstate', (e) => {
  if (!e.state?.finder) finder.close();
  else if (!finder.open) show();
});
finder.addEventListener('close', () => { if (history.state?.finder) history.back(); });
search();
opener.hidden = false;
opener.addEventListener('click', open);
input.addEventListener('input', search);
for (const b of kinds) b.addEventListener('click', () => { for (const x of kinds) x.setAttribute('aria-pressed', x === b); search(); });
finder.querySelector('.close').addEventListener('click', () => finder.close());
finder.addEventListener('click', (e) => {
  if (e.target === finder) finder.close();
  const a = e.target.closest('li a');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  finder.close();
  location.replace(a.hash);
});
finder.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  const found = shown();
  const at = found.indexOf(document.activeElement);
  // 검색 칸의 기본 동작은 검색어만 지우는 것이라, 한 번에 닫히게 한다
  if (e.key === 'Escape') { e.preventDefault(); finder.close(); }
  if (e.key === 'Enter' && e.target === input) { e.preventDefault(); if (squash(input.value)) found[0]?.click(); }
  if (e.key === 'ArrowDown') { e.preventDefault(); found[at + 1]?.focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); (found[at - 1] ?? input).focus(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !finder.open && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); open(); }
});
</script>
</body>
</html>
`);
console.log(`자리 ${all.length}곳, 책 ${total}종`);
