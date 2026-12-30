// data.mjs로 첫 페이지(index.html)와 코너별 페이지를 만든다. 실행: node build.mjs
import { createHash } from 'node:crypto';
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
// 코너마다 페이지가 하나씩 있고, 자리의 주소는 '페이지#id'다
const file = { exec: 'leaders.html', toon: 'webtoon.html', newbie: 'rookies.html', written: 'written.html' };
const link = (x) => `${file[x.kind]}#${x.id}`;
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
    .map((y) => `<a href="${link(y)}">${y.who}도 추천한 책</a>`).join('');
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
const corners = [
  { kind: 'exec', name: '리더', shelves: people.map(({ name }) => ({ id: name, name })) },
  { kind: 'toon', name: '웹툰작가', shelves: artists.map(({ name }) => ({ id: name, name })) },
  { kind: 'newbie', name: '신입사원', shelves: [{ id: '신입사원' }] },
  { kind: 'written', name: '임직원이 쓴 책', shelves: [{ id: '임직원' }] },
];
// 코너의 처음과 끝에서는 앞뒤 코너의 페이지로 이어진다
const turn = (id) => {
  const c = corners.findIndex((x) => x.shelves.some((y) => y.id === id));
  const { shelves } = corners[c];
  const at = shelves.findIndex((x) => x.id === id);
  const to = (step) => (shelves[at + step] ? [`#${shelves[at + step].id}`, shelves[at + step].name] : corners[c + step] && [file[corners[c + step].kind], corners[c + step].name]);
  const [prev, next] = [to(-1), to(1)];
  return `
    <p class="turn">${prev ? `<a href="${prev[0]}">이전: ${prev[1]}</a>` : ''}<a class="next" href="${next ? next[0] : './'}">${next ? `다음: ${next[1]}` : '첫 페이지로'}</a></p>`;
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
// 코너 이름은 전시 패널처럼 세 줄로 어긋나게 적는다. 선반이 하나뿐인 코너에서는 이것이 페이지 제목이다
const sign = (words, h = 'h2') => `
          <${h} class="sign">${words.map((w) => `<span class="mark">${w}</span>`).join(' ')}</${h}>`;

const execShelf = (p) => shelf({ id: p.name, name: p.name, kind: 'exec', toc: toc(`${p.name}님이 추천한 책`, p.bays, 'ol'), bays: p.bays.map((x) => bay(x, execPaper(x, p.name))), intro: `
          <p class="mark small">네이버인의 서재</p>
          <p class="mark small is">독서는</p><blockquote>${p.quote.map((q) => `<span class="mark">${sup(esc(q))}</span>`).join('<br>')}</blockquote>
          <div class="who"><h2>${p.name}</h2><p>${esc(p.role)}</p></div>` });
const toonShelf = (a) => shelf({ id: a.name, name: a.name, kind: 'toon', toc: toc(`${a.name} 작가가 쓰거나 추천한 책`, a.bays), bays: a.bays.map((x) => bay(x, toonPaper(x))), intro: sign(['네이버', '웹툰작가', `${a.name}의 서재`]) });
const newbieShelf = shelf({ id: '신입사원', name: '신입사원', kind: 'newbie', long: true, toc: toc('신입사원이 추천한 책', newbies), bays: newbies.map((x) => bay(x, newbiePaper(x))), intro: sign(['네이버', '신입사원', '추천 도서'], 'h1') });
const authorShelf = shelf({ id: '임직원', name: '임직원이 쓴 책', kind: 'written', long: true, toc: toc('네이버 임직원이 쓴 책', authors), bays: authors.map((x) => bay(x, authorPaper(x))), intro: sign(['네이버', '임직원이', '쓴 책'], 'h1') });

// 첫 페이지의 책장: 추천한 사람별로 책을 묶고 선반 앞면에 이름표를 붙인다
const spine = (key, x, eager) => `<a href="${link(x)}" data-title="${esc(flat(books[key].title))}">${cover(key, !eager)}</a>`;
const group = (bays, id, name, role, eager) => `
    <li>
      <div class="books">${bays.flatMap((x) => x.keys.map((k) => spine(k, x, eager))).join('')}</div>
      <a class="owner" href="${link({ kind: bays[0].kind, id })}"><b>${name}</b> <span>${esc(role)}</span></a>
    </li>`;
const corner = (id, label, kind, items) => `
  <h2 class="corner ${kind}" id="책장-${id}"><a href="${file[kind]}"><span class="mark">${label}</span> <span class="more">모두 보기</span></a></h2>
  <ul class="case" aria-label="${label}">${items.join('')}
  </ul>`;
const bookcase = corner('리더', '네이버 리더 추천 도서', 'exec', execs.map((p, n) => group(p.bays, p.name, p.name, p.role, n < 5)))
  + corner('웹툰작가', '네이버 웹툰작가의 서재', 'toon', toons.map((a) => group(a.bays, a.name, a.name, '웹툰작가')))
  + corner('신입사원', '네이버 신입사원 추천 도서', 'newbie', newbies.map((x) => group([x], x.id, x.name, '신입사원')))
  + corner('임직원', '네이버 임직원이 쓴 책', 'written', authors.map((x) => group([x], x.id, byline(x), x.by[0][1].split(',')[0])));

// 책 찾기 목록
const found = (key, x) => {
  const b = books[key];
  const n = all.filter((y) => y.who && y.keys.includes(key)).length;
  const many = n > 1 ? `${n}명 추천` : '';
  return `
    <li data-kind="${x.kind}" data-find="${esc([flat(b.title), b.author, x.find, many].filter(Boolean).join('|'))}" data-more="${esc(x.more.join('|'))}"><a href="${link(x)}">${cover(key)}<span class="what"><b>${esc(flat(b.title))}</b><span>${esc(b.author)}</span><span>${x.find}${many ? ` <em>${many}</em>` : ''}</span><span class="why" hidden></span></span></a></li>`;
};
const finder = all.flatMap((x) => x.keys.map((k) => found(k, x))).join('');
const kinds = [['', '전체'], ['exec', '리더'], ['toon', '웹툰작가'], ['newbie', '신입사원'], ['written', '임직원 저서']];

const total = new Set(all.flatMap((x) => x.keys)).size;
const idle = Object.keys(books).filter((k) => !all.some((x) => x.keys.includes(k)));
if (idle.length) throw new Error('쓰이지 않은 책: ' + idle);
const site = 'https://benelog.github.io/connect-lounge/';
const home = '커넥트 라운지 전시 도서';
// 내용이 바뀌면 주소도 바뀌게 해서, 새 페이지에 캐시에 남은 예전 스타일이 붙지 않게 한다
const asset = (name) => `${name}?v=${createHash('sha256').update(readFileSync(new URL(name, import.meta.url))).digest('hex').slice(0, 8)}`;

// 코너 탭. 넓은 화면에서는 맨 위 바에, 좁은 화면에서는 페이지 머리와 펼친 목차에 보인다
const tabs = (kind) => `<nav class="corners" aria-label="코너">${corners.map((c) => `<a href="${file[c.kind]}"${c.kind === kind ? ' aria-current="page"' : ''}>${c.name}</a>`).join('')}</nav>`;

// path가 빈 문자열이면 첫 페이지다
// side는 코너 페이지의 왼쪽 목차. 좁은 화면에서는 바의 버튼을 눌러 펼친다
const page = ({ path, title, desc, body, kind, side = '' }) => writeFileSync(new URL(path || 'index.html', import.meta.url), `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${site}${path}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="${site}${path}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="${site}${asset(`og/${path.replace('.html', '') || 'index'}.jpg`)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${title.split(' | ')[0]}, 책 표지를 세워 둔 책장">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap">
<link rel="stylesheet" href="${asset('style.css')}">
</head>
<body>
<a class="skip" href="#main">본문으로 건너뛰기</a>
<div class="bar">
  <a class="home" href="${path ? './' : '#top'}" aria-label="${home} 첫 페이지"><span>커넥트 라운지 </span>전시 도서</a>
  ${tabs(kind)}${side && `
  <button class="now" type="button" aria-expanded="false" aria-controls="side" hidden><span class="sr">목차, </span><span class="label">${corners.find((c) => c.kind === kind).name}</span><span class="at"></span></button>`}
  <button class="find" type="button" aria-haspopup="dialog" aria-keyshortcuts="/" hidden>책 찾기</button>
</div>
${side ? `<div class="split">
<div class="side" id="side">${tabs(kind)}${side}</div>
${body}
</div>` : body}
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
<script src="${asset('script.js')}"></script>
</body>
</html>
`);

page({
  path: '', title: home, desc: `네이버 커넥트 라운지에 전시된 책 ${total}종과 추천사를 옮겨 적었습니다.`,
  body: `<main class="hero" id="main" tabindex="-1">
  <div class="title" id="top">
    <h1><span class="mark">커넥트 라운지 전시&nbsp;도서</span></h1>
    <p>네이버 커넥트 라운지에 전시된 책과 추천사입니다. 표지를 누르면 추천사를 볼 수 있습니다.<br>네이버의 <a href="#책장-리더">리더 ${people.length}명</a>, <a href="#책장-웹툰작가">웹툰작가 ${artists.length}명</a>, <a href="#책장-신입사원">신입사원 ${rookies.length}명</a>이 고른 책에 작가와 <a href="#책장-임직원">임직원이 쓴 책</a>을 더해 모두 ${total}종입니다.</p>
  </div>${bookcase}
</main>`,
});

const cornerPage = (kind, title, desc, shelves, side, heading = '') => page({
  path: file[kind], title: `${title} | ${home}`, desc, kind, side,
  body: `<main id="main" tabindex="-1">
<header class="page">
  ${tabs(kind)}${heading && `
  <h1><span class="mark">${heading}</span></h1>`}
</header>${shelves}
</main>`,
});
// 사람 목차는 지금 보는 사람의 책만 펼치고, 책 목차는 제목과 이름을 함께 적는다
const entry = (x) => `<li><a href="#${x.id}">${esc(flat(x.title))}${x.whose ? ` <span>${x.whose}</span>` : ''}</a></li>`;
const byPerson = (label, list) => `
  <nav class="index people" aria-label="${label}"><p>${label}</p><ul>${list.map((p) => `
    <li><a href="#${p.name}">${p.name}</a><ul>${p.bays.map(entry).join('')}</ul></li>`).join('')}
  </ul></nav>`;
const byBook = (label, list) => `
  <nav class="index" aria-label="${label}"><p>${label}</p><ul>${list.map(entry).join('')}</ul></nav>`;
cornerPage('exec', '네이버 리더 추천 도서', `네이버 커넥트 라운지에 전시된 네이버 리더 ${people.length}명의 추천 도서와 추천사입니다.`, execs.map(execShelf).join(''), byPerson(`리더 ${people.length}명`, execs), '네이버 리더 추천 도서');
cornerPage('toon', '네이버 웹툰작가의 서재', `네이버 커넥트 라운지에 전시된 웹툰작가 ${artists.length}명의 책과 추천 도서입니다.`, toons.map(toonShelf).join(''), byPerson(`웹툰작가 ${artists.length}명`, toons), '네이버 웹툰작가의 서재');
cornerPage('newbie', '네이버 신입사원 추천 도서', `네이버 커넥트 라운지에 전시된 신입사원 ${rookies.length}명의 추천 도서와 추천사입니다.`, newbieShelf, byBook(`추천 도서 ${newbies.length}권`, newbies));
cornerPage('written', '네이버 임직원이 쓴 책', `네이버 커넥트 라운지에 전시된 네이버 임직원이 쓴 책 ${written.length}종입니다.`, authorShelf, byBook(`임직원이 쓴 책 ${authors.length}권`, authors));
console.log(`자리 ${all.length}곳, 책 ${total}종`);
