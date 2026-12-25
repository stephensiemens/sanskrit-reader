// ---------- whole-text tools: counts in every book, search, frequency lists (each one switchable in FEAT) ----------
// They rest on two files made for the whole text, loaded only when a tool is first used:
//   FILE.index():   { books, lemmas: [[dictionary form, part of speech, short meaning, [count per book], ["sarga.verse" of the first place per book]]] }
//   FILE.alltext(): { books, lines: { book: [[sarga, verse, reading text in IAST]] } }
let IDX = null, ALL = null;
function loadIndex() {
  if (!IDX) { IDX = getText(BASE + FILE.index()).then(D => { D._by = new Map(D.lemmas.map((r, i) => [r[0] + '|' + r[1], i])); return D; }); IDX.catch(() => { IDX = null; }); }
  return IDX;
}
function loadAllText() {
  if (!ALL) { ALL = getText(BASE + FILE.alltext()); ALL.catch(() => { ALL = null; }); }
  return ALL;
}
const bookName = b => (BK[b] ? BK[b].name : '');

// --- counts in every book, under a word's "Where it occurs" ---
// a link that opens another book at the first place of a word and shows the word there
let PENDING = null;
const goLem = (b, lem, upos, at, label, cur) =>
  `<a class="golem${cur ? ' cur' : ''}" href="#${at}" data-b="${b}" data-lemma="${esc(lem)}" data-upos="${esc(upos)}" title="${esc(BK[b].name)}: first at ${b}.${at}">${label}</a>`;
function allBooksHTML(r, curBook) {
  return `<div class="allb">${IDX_BOOKS().map((b, k) => r[3][k] ? goLem(b, r[0], r[1], r[4][k], `${fmt(r[3][k])}×, first at ${r[4][k]}`, b === curBook) : `<span>0</span>`).join('')}</div>`;
}
let _ib = null; const IDX_BOOKS = () => _ib || BOOKS.map(b => b[0]);
function fillAllBooks(B, li) {
  if (!FEAT.concordance) return;
  const box = ROOT.querySelector('.pbody .allbooks'); if (!box) return;
  loadIndex().then(D => {
    _ib = D.books;
    const L = B.lemmas[li], i = D._by.get(L[0] + '|' + L[2]);
    if (i === undefined || box !== ROOT.querySelector('.pbody .allbooks')) return;
    const r = D.lemmas[i], tot = r[3].reduce((a, x) => a + x, 0);
    box.innerHTML = `<h3>In all ${CONFIG.parts}</h3><div class="note">${fmt(tot)}× in the whole ${CONFIG.short}. Click a ${CONFIG.part} to go to its first place.</div>` + allBooksHTML(r, B.book);
  }).catch(() => { box.innerHTML = ''; });
}
// after a book has loaded: show the word the reader asked for from another book
function pendingLemma(B) {
  if (!PENDING || PENDING.b !== B.book) return;
  const p = PENDING; PENDING = null;
  const li = B.lemmas.findIndex(L => L[0] === p.lemma && L[2] === p.upos);
  if (li >= 0) showLemma(li);
}

// --- search the whole text ---
// letters typed without diacritics match any variant; typed with them, only that letter. Spaces and hyphens between letters are optional.
const VAR = { a: 'aā', i: 'iī', u: 'uū', r: 'rṛṝ', l: 'lḷ', n: 'nṅñṇ', t: 'tṭ', d: 'dḍ', s: 'sśṣ', h: 'hḥ', m: 'mṃ' };
function searchRegex(q) {
  const s = (/[ऀ-ॿ]/.test(q) ? d2i(q) : q).toLowerCase().normalize('NFC').replace(/[^a-zāīūṛṝḷṅñṇṭḍśṣḥṃ ]/g, '').trim();
  if (s.replace(/ /g, '').length < 2) return null;
  const parts = [];
  for (const ch of s.replace(/ +/g, ' ')) {
    if (ch === ' ') { parts.push('[\\s-]*'); continue; }
    const v = VAR[ch]; parts.push(v ? `[${v}]` : ch); parts.push('[\\s-]?');
  }
  parts.pop();
  return new RegExp(parts.join(''), 'gi');
}
// a line of IAST with the matches marked, in the reader's script (in Devanāgarī, the whole word that holds a match is marked)
function markLine(t, re) {
  re.lastIndex = 0;
  const spans = []; let m;
  while ((m = re.exec(t))) { if (!m[0].length) { re.lastIndex++; continue; } spans.push([m.index, m.index + m[0].length]); }
  if (st.script === 'iast') {
    let h = '', p = 0;
    for (const [a, b] of spans) { h += esc(t.slice(p, a)) + '<mark>' + esc(t.slice(a, b)) + '</mark>'; p = b; }
    return h + esc(t.slice(p));
  }
  let h = '', p = 0;
  for (const wd of t.split(' ')) {
    const a = p, b = p + wd.length; p = b + 1;
    const hit = spans.some(([x, y]) => x < b && y > a);
    h += (h ? ' ' : '') + (hit ? '<mark>' + i2d(wd) + '</mark>' : i2d(wd));
  }
  return h;
}
const SHOW = 40;
async function runSearch(q, open) {
  const box = $('.search');
  const re = searchRegex(q);
  let h = `<a class="back" href="#">‹ ${BOOKS.length > 1 ? 'Books' : 'Home'}</a><h1>Search the ${CONFIG.short}</h1>
    <form class="sform" role="search"><input type="search" class="sq" value="${esc(q)}" aria-label="A word or phrase" placeholder="A word or phrase: devī, mahāmāyā, नमस्तस्यै"><button class="btn" type="submit">Search</button></form>
    <p class="shelp">Roman letters or Devanāgarī. Without diacritics a letter matches all its forms (devi finds devī, devi); with them, only that form. Spaces between words may be left out.</p><div class="sres">`;
  if (!re) { box.innerHTML = h + (q ? '<p class="hint">Type at least two letters.</p>' : '') + '</div>'; return; }
  box.innerHTML = h + '<p class="hint">Searching…</p></div>';
  let D, T;
  try { [D, T] = await Promise.all([loadIndex().catch(() => null), loadAllText()]); }
  catch (err) { box.querySelector('.sres').innerHTML = `<p class="hint">The text could not load (${esc(err.message)}). Reload the page to try again.</p>`; return; }
  if (D) _ib = D.books;
  let out = '';
  // dictionary forms that are the search word
  if (D) {
    const reL = new RegExp('^(?:' + re.source + ')$', 'i'), lem = [];   // the same letters as the text search: diacritics typed must match
    D.lemmas.forEach(r => { if (reL.test(r[0].normalize('NFC'))) lem.push(r); });
    if (lem.length) {
      out += `<div class="sbook">As a dictionary form</div>`;
      for (const r of lem.slice(0, 6)) out += `<div class="slem"><b>${sk(r[0])}</b> <span class="note">${UPOS[r[1]] || r[1]}</span> ${esc(r[2])}${allBooksHTML(r, 0)}</div>`;
    }
  }
  // the text
  let total = 0; const per = [];
  for (const b of T.books) {
    const hits = T.lines[b].filter(l => { re.lastIndex = 0; return re.test(l[2]); });
    total += hits.length; per.push([b, hits]);
  }
  out += `<div class="sbook">In the text <span class="note">${fmt(total)} ${total === 1 ? 'line' : 'lines'}</span></div>`;
  if (!total) out += `<p class="hint">No line has “${esc(q)}”.</p>`;
  for (const [b, hits] of per) {
    if (!hits.length) continue;
    const all = open === b;
    out += `<div class="sbook">${bookName(b)} <span class="note">${fmt(hits.length)}</span></div>`;
    for (const l of (all ? hits : hits.slice(0, SHOW))) out += `<div class="sline"><a href="${href(l[0], l[1])}">${l[0]}.${l[1]}</a><span class="st${st.script === 'dev' ? ' dev' : ''}" lang="sa">${markLine(l[2], re)}</span></div>`;
    if (!all && hits.length > SHOW) out += `<p class="note" style="margin-top:6px"><button class="lnk smore" data-b="${b}">Show all ${fmt(hits.length)}</button></p>`;
  }
  box.querySelector('.sres').innerHTML = out;
}
function showSearch(q, open) {
  $('.home').hidden = true; $('.bookview').hidden = true; $('.about').hidden = true; $('.credits').hidden = false;
  $('.search').hidden = false;
  document.title = (q ? q + ' – ' : '') + 'Search – ' + TITLE_HOME;
  if (!started) started = true;
  window.scrollTo(0, Math.max(0, ROOT.getBoundingClientRect().top + window.scrollY - 40));
  runSearch(q || '', open);
  const inp = $('.search .sq'); if (inp && !q) inp.focus();
}
const searchHash = q => '#search=' + encodeURIComponent(q);

// --- the most frequent words, printable ---
async function makeFreq() {
  const n = Math.max(10, Math.min(3000, +$('.fN').value || 300)), scope = $('.fScope').value, noInd = $('.fInd').checked;
  pg.textContent = `@page { size: ${$('.pPage').value}; margin: 0.5in 0.45in 0.55in 0.55in; }`;
  let rows = [], title;
  try {
    if (scope === 'all') {
      const D = await loadIndex(); _ib = D.books;
      rows = D.lemmas.map(r => [r[0], r[1], r[2], r[3].reduce((a, x) => a + x, 0)]);
      title = `The ${fmt(n)} most frequent words of the whole ${CONFIG.short}`;
    } else {
      const B = await loadBook(st.book);
      rows = B.lemmas.map(L => [L[0], L[2], L[3] || '', L[5], !L[3] && L[10] === 'p']);
      title = `The ${fmt(n)} most frequent words of the ${B.name}`;
    }
  } catch (err) { $('.pInfo').textContent = 'Could not load the word list (' + err.message + ').'; return; }
  if (noInd) rows = rows.filter(r => !PARTICLES.has(r[1]));
  rows = rows.filter(r => r[1] !== 'PUNCT').sort((a, b) => b[3] - a[3]).slice(0, n);
  const words = rows.reduce((a, r) => a + r[3], 0);
  let h = `<div style="font-size:12pt;margin-bottom:10px">${title}${noInd ? ', particles left out' : ''}</div>`;
  rows.forEach((r, i) => { h += `<div class="fq-row"><span class="n">${i + 1}</span><span class="lem">${sk(r[0])}</span><span>${r[2] ? esc(r[2]) : r[4] ? NONE : ''} <i class="chkd">${(UPOS[r[1]] || '').toLowerCase()}</i></span><span class="c">${fmt(r[3])}</span></div>`; });
  $('.out').innerHTML = h; $('.out').style.display = 'block';
  $('.pInfo').textContent = `${rows.length} words, ${fmt(words)} occurrences in all`;
}
