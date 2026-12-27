// data.mjs로 index.html을 만든다. 실행: node build.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { books, people, written } from './data.mjs';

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

const picks = people.flatMap((p) => p.picks.map(([k], i) => ({ p, keys: [k].flat(), id: `${p.name}-${i + 1}` })));
const pickTitle = ([k, , title]) => flat(title ?? books[[k].flat()[0]].title);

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

const bay = (person, [k, text, title], i) => {
  const keys = [k].flat();
  const id = `${person.name}-${i + 1}`;
  const others = picks.filter((x) => x.id !== id && x.keys.some((y) => keys.includes(y)))
    .map((x) => `<a href="#${x.id}">${x.p.name}님도 추천한 책</a>`).join('');
  return `
    <article class="bay" id="${id}">
      <div class="niche">
        ${stand(keys)}
        <div class="plate"><div class="paper">
          <div class="head">
            <p class="mark small">${person.name}님이 추천하는 책입니다.</p>
            <h3><span class="mark">${lines(title ?? books[keys[0]].title)}</span></h3>
            <p class="author">${esc(books[keys[0]].author)}</p>
          </div>
          <div class="words">${paras(text)}</div>
          <p class="foot"><span class="sr">${person.name}님의 추천 도서 </span>${i + 1}</p>
        </div></div>
      </div>
      ${ledge(keys, others)}
    </article>`;
};

const section = (p) => `
  <section class="shelf" id="${p.name}" data-name="${p.name}">
    <header class="bay intro">
      <div class="niche">
        <div class="plate wide"><div class="paper">
          <p class="mark small">네이버인의 서재</p>
          ${p.quote ? `<p class="mark small is">독서는</p><blockquote>${p.quote.map((q) => `<span class="mark">${sup(esc(q))}</span>`).join('<br>')}</blockquote>` : ''}
          <div class="who"><h2>${p.name}</h2><p>${esc(p.role)}</p></div>
        </div></div>
      </div>
      <div class="ledge"><ol class="toc" aria-label="${p.name}님이 추천한 책">${p.picks.map((x, i) => `<li><a href="#${p.name}-${i + 1}">${esc(pickTitle(x))}</a></li>`).join('')}</ol></div>
    </header>${p.picks.map((x, i) => bay(p, x, i)).join('')}${p.picks.length % 2 === 0 ? `
    <div class="bay filler" aria-hidden="true"><div class="niche"></div><div class="ledge"></div></div>` : ''}
  </section>`;

// 맨 위 책장: 추천한 사람별로 책을 묶고 선반 앞면에 이름표를 붙인다
const spine = (key, id, eager) => `<a href="#${id}" data-title="${esc(flat(books[key].title))}">${cover(key, !eager)}</a>`;
const group = (person, items, n) => `
    <li>
      <div class="books">${items.map(([key, id]) => spine(key, id, n < 5)).join('')}</div>
      <a class="owner" href="#${person.name}"><b>${person.name}</b> <span>${esc(person.role)}</span></a>
    </li>`;
const bookcase = [
  ...people.map((p, n) => group(p, picks.filter((x) => x.p === p).flatMap((x) => x.keys.map((k) => [k, x.id])), n)),
  group(written, [[written.book, written.name]], people.length),
].join('');

// 책 찾기 목록
const found = (key, id, who) => {
  const b = books[key];
  return `
    <li data-find="${esc([flat(b.title), b.author, who].join('|'))}"><a href="#${id}">${cover(key)}<span class="what"><b>${esc(flat(b.title))}</b><span>${esc(b.author)}</span><span>${who}</span></span></a></li>`;
};
const finder = picks.flatMap((x) => x.keys.map((k) => found(k, x.id, `${x.p.name}님 추천`))).join('')
  + found(written.book, written.name, `${written.name}님이 쓴 책`);

const keysInOrder = [...new Set([...picks.flatMap((x) => x.keys), written.book])];
const desc = `네이버 커넥트 라운지에 전시된 책 ${keysInOrder.length}종과 추천사를 옮겨 적었습니다.`;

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
  <nav class="names" aria-label="추천한 사람"><button class="now" type="button" aria-expanded="false" aria-controls="names" hidden><span class="sr">이름 목록, </span><span class="label">추천한 사람</span></button><ul id="names">${[...people, written].map((p) => `<li><a href="#${p.name}">${p.name}</a></li>`).join('')}</ul></nav>
  <button class="find" type="button" aria-haspopup="dialog" aria-keyshortcuts="/" hidden>책 찾기</button>
</div>
<header class="hero" id="top">
  <div class="title">
    <h1><span class="mark">네이버인의 서재</span></h1>
    <p>네이버 커넥트 라운지에 전시된 책과 추천사입니다.<br>네이버 사람들 ${people.length}명이 고른 책에 임직원이 쓴 책 한 권을 더해 모두 ${keysInOrder.length}종입니다.</p>
  </div>
  <ul class="case" aria-label="추천한 사람별 책장">${bookcase}
  </ul>
</header>
<main>${people.map(section).join('')}
  <section class="shelf written" id="${written.name}" data-name="${written.name}">
    <article class="bay">
      <div class="niche">
        ${stand([written.book])}
        <div class="plate"><div class="paper">
          <p class="band">네이버 임직원이 쓴 책입니다.</p>
          <h2>${written.name} <small>${esc(written.role)}</small></h2>
          <div class="words">${paras(written.text)}</div>
          <p class="for">이런 분들에게 추천합니다.</p>
          <p class="hash">${written.forWhom.map(esc).join('<br>')}</p>
          <h3>${esc(books[written.book].title)}</h3>
        </div></div>
      </div>
      ${ledge([written.book])}
    </article>
    <div class="bay filler" aria-hidden="true"><div class="niche"></div><div class="ledge"></div></div>
  </section>
</main>
<footer>
  <p>2026년 12월 8일에 전시를 보고 찍은 사진에서 옮겨 적었습니다. 직함은 전시 패널의 표기를 따랐습니다.</p>
  <p>표지 이미지는 교보문고에서 가져왔고, 품절과 절판 여부는 2026년 12월 17일 기준입니다. 네이버나 교보문고가 운영하는 페이지가 아닙니다.</p>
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
console.log(`추천인 ${people.length}명, 추천 ${picks.length}건, 책 ${keysInOrder.length}종`);
