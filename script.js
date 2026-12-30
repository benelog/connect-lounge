// 모든 추천사가 첫 페이지에 있던 때의 주소(#김범준-2)로 오면 코너 페이지로 보낸다
const forward = () => {
  if (!location.hash || document.getElementById(decodeURIComponent(location.hash.slice(1)))) return;
  const moved = { 신입사원: 'rookies.html', 임직원: 'written.html' }[decodeURIComponent(location.hash.slice(1))]
    ?? [...document.querySelectorAll('.case a, .finder a')].find((a) => a.hash === location.hash)?.href;
  if (moved) location.replace(moved);
};
forward();
addEventListener('hashchange', forward);

// 지금 보고 있는 사람과 책을 목차에 표시한다. 첫 페이지에는 목차가 없다
const side = document.querySelector('.side');
const now = document.querySelector('.now');
let unfold = () => {};
if (side) {
  const label = now.querySelector('.label');
  const corner = label.textContent;
  const links = [...side.querySelectorAll('.index a')].map((a) => [decodeURIComponent(a.hash.slice(1)), a]);
  const onLine = new Set();
  let was = '';
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) onLine[e.isIntersecting ? 'add' : 'delete'](e.target);
    const shelf = [...onLine].findLast((x) => x.matches('.shelf'));
    const bays = shelf ? [...shelf.querySelectorAll('article')] : [];
    const here = bays.filter((x) => onLine.has(x));
    const ids = [shelf?.id, ...here.map((x) => x.id)];
    // 책이 많은 코너에서는 몇 번째 책인지도 적는다
    const nth = here.map((x) => bays.indexOf(x) + 1);
    label.textContent = shelf?.dataset.name ?? corner;
    now.querySelector('.at').textContent = shelf?.dataset.total && nth.length ? [...new Set([nth[0], nth.at(-1)])].join('–') + '/' + bays.length : '';
    if (ids.join() === was) return;
    was = ids.join();
    for (const [id, a] of links) ids.includes(id) ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    const a = links.find(([id]) => ids.includes(id))?.[1];
    if (a) side.scrollTop = a.offsetTop - side.clientHeight / 3;
  }, { rootMargin: '-20% 0px -80% 0px' });
  document.querySelectorAll('.shelf, .shelf article').forEach((s) => io.observe(s));

  // 목차를 옆에 둘 수 없는 폭에서는 버튼을 눌러 펼친다
  unfold = (on) => { side.classList.toggle('open', on); now.setAttribute('aria-expanded', on); };
  now.hidden = false;
  now.addEventListener('click', () => unfold(!side.classList.contains('open')));
  document.addEventListener('click', (e) => { if (!now.contains(e.target) && (!side.contains(e.target) || e.target.closest('a'))) unfold(false); });
  side.addEventListener('focusout', (e) => { if (e.relatedTarget && e.relatedTarget !== now && !side.contains(e.relatedTarget)) unfold(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !side.classList.contains('open')) return;
    unfold(false);
    now.focus();
  });
}

// 책 찾기. 초성만 적어도 찾는다 (ㅅㅍㅇㅅ → 사피엔스)
const finder = document.querySelector('.finder');
const input = finder.querySelector('input');
const count = finder.querySelector('.count');
const opener = document.querySelector('.find');
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const squash = (s) => s.normalize('NFC').toLowerCase().replace(/\s/g, '');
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
  const words = input.value.split(/\s+/).map(squash).filter(Boolean);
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
  place = 0;
};
// 검색어와 목록 위치를 남겨 두어, 다른 페이지에서 책을 보고도 이어 찾을 수 있다
let place = 0;
const KEY = 'connect-lounge-finder';
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ q: input.value, kind: kinds.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.kind, place })); } catch {} };
const load = () => {
  let was;
  try { was = JSON.parse(sessionStorage.getItem(KEY)); } catch {}
  input.value = was?.q ?? '';
  for (const b of kinds) b.setAttribute('aria-pressed', b.dataset.kind === (was?.kind ?? ''));
  search();
  place = was?.place ?? 0;
};
addEventListener('pagehide', save);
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
let leaving = false;
finder.addEventListener('close', () => { if (history.state?.finder && !leaving) history.back(); });
// 뒤로 가서 되살아난 페이지에도 그사이 바뀐 검색어를 옮긴다
addEventListener('pageshow', (e) => { leaving = false; if (e.persisted) load(); });
load();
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
  // 책 찾기를 연 기록을 책의 주소로 바꿔, 뒤로 가면 찾기 전에 보던 곳으로 돌아간다
  leaving = a.pathname !== location.pathname;
  finder.close();
  location.replace(a.href);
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
