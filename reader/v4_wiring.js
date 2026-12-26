// ---------- looking words up ----------
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const key = q => fold(/[ऀ-ॿ]/.test(q) ? d2i(q) : q);
function lookup(B, q) {
  if (!B._lemKey) {
    B._lemKey = B.lemmas.map(L => fold(L[0]));
    B._formIdx = new Map();
    B.words.forEach(w => { for (const k of new Set([fold(w[3]), fold(pf(w))])) { let s = B._formIdx.get(k); if (!s) B._formIdx.set(k, s = new Set()); s.add(w[4]); } });
  }
  const k = key(q); if (!k) return [];
  const hit = new Map();   // lemma index -> rank (lower is better)
  B._lemKey.forEach((lk, i) => { if (lk === k) hit.set(i, 0); else if (lk.startsWith(k) && k.length > 1) hit.set(i, 2); });
  (B._formIdx.get(k) || []).forEach(i => { if (!hit.has(i)) hit.set(i, 1); });
  return [...hit.keys()].sort((a, c) => hit.get(a) - hit.get(c) || B.lemmas[c][5] - B.lemmas[a][5]).slice(0, 40);
}
function openPanel(h) { $('.pbody').innerHTML = h; $('.panel').classList.add('open'); $('.panel').scrollTop = 0; }
function showResults(B, q, ids) {
  ROOT.querySelectorAll('.w.sel').forEach(x => x.classList.remove('sel'));
  let h = `<h3 style="margin-top:0">${ids.length ? 'Words matching' : 'No word matches'} “${esc(q)}” in the ${B.name}</h3>`;
  if (!ids.length) h += `<p class="hint">Type a dictionary form or a form from the text, in roman letters (diacritics optional) or Devanāgarī: rama, gam, धर्म.</p>`;
  if (FEAT.search) h += `<p class="note" style="margin:0 0 10px"><a href="${searchHash(q)}">Search the whole ${CONFIG.short} for “${esc(q)}” ›</a></p>`;
  for (const i of ids) { const L = B.lemmas[i]; h += `<button class="res" data-lem="${i}"><i>${L[5]}×</i><b>${sk(L[0])}</b>${esc(L[3] || UPOS[L[2]] || '')}</button>`; }
  openPanel(h);
}
function showLemma(li) {
  const B = DATA._cur; if (!B || !B.lemmas[li]) return;
  const L = B.lemmas[li];
  if (!B._occ) { B._occ = B.lemmas.map(() => []); B.words.forEach((w, i) => B._occ[w[4]].push(i)); }
  HL = li;
  ROOT.querySelectorAll('.w').forEach(x => { x.classList.remove('sel'); x.classList.toggle('hl', x.dataset.w.split(',').some(i => B.words[+i][4] === li)); });
  let h = `<h2>${sk(L[0])}</h2><div class="note">${UPOS[L[2]] || L[2]}${L[7] ? ' · with ' + L[7] : ''} · ${L[5]}× in the ${B.name}</div>`;
  h += glossLine(L, ' style="margin-top:8px"');
  h += sensesHTML(B, li);
  h += B.mw ? partsNote(L) + L[4].map(e => mwHTML(B, e)).join('') : '';
  if (L[9]) h += `<div class="note" style="margin-top:4px">${esc(L[9])}</div>`;
  const occ = B._occ[li], MAX = 400;
  h += `<h3>Where it occurs</h3><div class="occs">`;
  for (const wi of occ.slice(0, MAX)) { const w = B.words[wi], l = B.lines[w[0]]; h += `<a class="occ" href="${href(l[1], l[2])}"><span>${l[1]}.${l[2]}</span><em>${sk(pf(w))}</em></a>`; }
  h += `</div>`;
  if (occ.length > MAX) h += `<p class="note">and ${occ.length - MAX} more</p>`;
  if (FEAT.concordance) h += `<div class="allbooks"></div>`;
  openPanel(h);
  fillAllBooks(B, li);
  if (!B.mw) loadDict(B.book).then(() => { if (HL === li && !ROOT.querySelector('.w.sel')) showLemma(li); }).catch(() => {});
}

// ---------- views and routing ----------
const TITLE_HOME = document.title.replace(/\s*[-–|]\s*$/, '');
document.title = TITLE_HOME;
const narrow = () => window.matchMedia('(max-width: 900px)').matches;
let goTok = 0, started = false;
function toText() { const t = $('.text').getBoundingClientRect().top; if (t < 0 || t > window.innerHeight * 0.6) $('.text').scrollIntoView(); }
function setScript(sc) {
  st.script = sc;
  ROOT.querySelectorAll('[data-sc]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sc === sc));
  if (st.rspace !== 'print') st.rspace = 'div';
  const sp = $('.spT'); if (sp) sp.hidden = sc !== 'iast';
  ROOT.querySelectorAll('[data-sp]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sp === st.rspace));
}
function setView(v) {
  const k = BK[st.book];
  if (k.words) st.view = v; else v = 'read';
  ROOT.querySelectorAll('.modeT [data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v));
  $('.modeT').hidden = !k.words || !(FEAT.glossary || FEAT.frequency);
  $('.wordsT').setAttribute('aria-pressed', !!st.words);
  $('.wordsT').textContent = st.words ? 'Hide parsing' : 'Show parsing';
  $('.wordsT').hidden = !k.words || !FEAT.wordByWord || v === 'print';
  // the sandhi: a "Split sandhi" toggle (.splitT), or Merged | Split tabs (.sandhiT, buttons data-sn="0|1"; 1.5.0)
  const splitHide = !k.words || !FEAT.wordByWord || v === 'print' || !!st.ed;
  if ($('.splitT')) { $('.splitT').setAttribute('aria-pressed', !!st.split); $('.splitT').hidden = splitHide; }
  ROOT.querySelectorAll('[data-sn]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.sn === '1') === !!st.split));
  if ($('.sandhiT')) $('.sandhiT').hidden = splitHide;
  $('.sgrp').hidden = $('.find').hidden = v === 'print';   // the chapter and the search box belong to reading
  $('.trT').hidden = !FEAT.translation || v === 'print' || !!st.ed;
  $('.trT').setAttribute('aria-pressed', !!st.tr);
  if ($('.trsel')) $('.trsel').hidden = $('.trT').hidden || !st.tr || TRS().length < 2;
  $('.edsel').hidden = !FEAT.editions || v === 'print';
  if (st.ed) $('.wordsT').hidden = true;
  $('.main').style.display = v === 'read' ? '' : 'none';
  $('.printui').style.display = v === 'print' ? 'block' : 'none';
  $('.out').style.display = v === 'print' && $('.out').innerHTML ? 'block' : 'none';
  if (v === 'print') openLists();
  save();
}
function setHash(verse) {
  const h = href(st.sarga, verse);
  if (location.hash !== h) history.replaceState(null, '', h);
}
function say(msg) { const m = $('.qmsg'); m.textContent = msg || ''; m.hidden = !msg; }
async function go(verse) {
  const tok = ++goTok, k = BK[st.book];
  if (!DATA[st.book] || !DATA[st.book]._done) $('.text').innerHTML = `<p class="hint">Loading the ${k.name}…</p>`;
  let B;
  const chg = loadChanges(st.book);
  try { B = await loadBook(st.book); B._chg = await chg; } catch (err) {
    if (tok === goTok) $('.text').innerHTML = `<p class="hint">The text could not load (${esc(err.message)}). Reload the page to try again.</p>`;
    return;
  }
  DATA[st.book]._done = true;
  if (tok !== goTok) return;
  DATA._cur = B;
  showSarga(B, verse);
  setHash(verse);
  pendingLemma(B);
}
function showBook(b, sarga, verse) {
  const k = BK[b], fromHome = !$('.home').hidden || $('.bookview').hidden, changed = st.book !== b, newBook = changed || !started;
  st.book = b;
  st.sarga = sarga || (changed || fromHome ? st.last[b] : st.sarga) || 1;
  if (sarga > k.sargas) st.sarga = k.sargas;
  st.visited = true;
  $('.home').hidden = true; $('.about').hidden = true; $('.search').hidden = true; $('.bookview').hidden = false; $('.credits').hidden = false;
  $('.book').value = b;
  $('.main').classList.toggle('solo', !k.words);
  $('.q').placeholder = k.words ? 'Verse or word' : 'Verse, e.g. 12.5';
  say('');
  if (newBook) { HL = -1; $('.out').innerHTML = ''; $('.pbody').innerHTML = HINT; $('.panel').classList.remove('open'); }
  if (verse && st.view === 'print') st.view = 'read';
  setView(k.words ? st.view : 'read');
  if (started && fromHome) window.scrollTo(0, Math.max(0, ROOT.getBoundingClientRect().top + window.scrollY - 40));
  started = true;
  go(verse);
}
function showHome() {
  $('.bookview').hidden = true; $('.about').hidden = true; $('.search').hidden = true; $('.home').hidden = false; $('.credits').hidden = true;
  $('.panel').classList.remove('open');
  const r = $('.resume');
  if (st.visited && BK[st.book]) {
    const s = st.last[st.book] || st.sarga || 1;
    r.querySelector('a').href = href(s);
    r.querySelector('a').textContent = `Continue reading: chapter ${s}`;
    r.hidden = false;
  } else r.hidden = true;
  document.title = TITLE_HOME;
  if (started) window.scrollTo(0, 0);
  started = true;
}
function route() {
  if (location.hash === '#about') return showAbout();
  // #about-<id> opens the Documentation at the element with id "doc-<id>"
  if (location.hash.startsWith('#about-')) { showAbout(); const t = document.getElementById('doc-' + location.hash.slice(7)); if (t) t.scrollIntoView(); return; }
  if (FEAT.search && location.hash.startsWith('#search')) { let q = ''; try { q = decodeURIComponent(location.hash.slice(8)); } catch (e) {} return showSearch(q); }
  const m = /^#(\d+)(?:\.(\d+))?$/.exec(location.hash || '');
  if (m && +m[1] >= 1 && +m[1] <= BK[1].sargas) showBook(1, +m[1], m[2] ? +m[2] : 0);
  else showHome();
}
window.addEventListener('hashchange', route);
function jump(b, s, v) {
  const h = href(s, v);
  if (location.hash === h) route(); else location.hash = h;
}

// ---------- wiring ----------
$('.book').innerHTML = BOOKS.map(([b, n, , , , w]) => `<option value="${b}">${ROMAN[b]}. ${n}${w ? '' : ' (text only)'}</option>`).join('');
setScript(st.script === 'iast' ? 'iast' : 'dev');
$('.book').onchange = () => { location.hash = href(1); };
$('.edsel').innerHTML = '<option value="">Established text</option>' + [['GP', 'Gita Press'], ['HKS', 'Hari Krishna Sharma'], ['SN', 'Satyananda'], ['IP', 'Kālī'], ['CAL', 'Calcutta 1862'], ['BOM', 'Bombay'], ['CE', 'Baroda critical edition']].map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
$('.edsel').value = st.ed || '';
$('.edsel').onchange = () => { st.ed = $('.edsel').value; save(); setView(st.view); go(); };
$('.trT').onclick = () => { st.tr = !st.tr; setView(st.view); go(); };
if ($('.trsel')) {   // which translation, where a text offers more than one (CONFIG.translations; 1.4.0)
  const ts = $('.trsel');
  ts.innerHTML = TRS().map(t => `<option value="${t.key}">${esc(t.name || t.label)}</option>`).join('');
  ts.value = TRS().some(t => t.key === st.trk) ? st.trk : TRS()[0].key;
  ts.onchange = () => { st.trk = ts.value; save(); go(); };
}
$('.sarga').onchange = () => { st.sarga = +$('.sarga').value; go().then(toText); };
ROOT.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { setScript(b.dataset.sc); save(); go(); if (st.view === 'print') refreshList(); });
ROOT.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { st.rspace = b.dataset.sp; setScript(st.script); save(); go(); });
$('.wordsT').onclick = () => { st.words = !st.words; setView(st.view); go(); };
if ($('.splitT')) $('.splitT').onclick = () => { st.split = !st.split; setView(st.view); go(); };
ROOT.querySelectorAll('[data-sn]').forEach(b => b.onclick = () => { const on = b.dataset.sn === '1'; if (on === !!st.split) return; st.split = on; setView(st.view); go(); });
ROOT.querySelectorAll('.modeT [data-view]').forEach(b => b.onclick = () => { if (st.view !== b.dataset.view) setView(b.dataset.view); });
ROOT.querySelectorAll('.kindT [data-kind]').forEach(b => b.onclick = () => { setKind(b.dataset.kind); save(); refreshList(); });
$('.printui').addEventListener('change', async e => {
  const t = e.target;
  if (t.matches('.pFrom')) await setVerses(+t.value);
  if (t.matches('.pFrom, .pTo, .pMore')) syncPassage();
  refreshSoon();
});
$('.printui').addEventListener('input', e => { if (e.target.type === 'number') refreshSoon(); });
ROOT.addEventListener('submit', e => {
  if (!e.target.closest('.sform')) return;
  e.preventDefault();
  const q = e.target.querySelector('.sq').value.trim();
  if (location.hash === searchHash(q)) runSearch(q); else location.hash = searchHash(q);
});
$('.pPrint').onclick = async () => { clearTimeout(listTimer); await refreshList(); window.print(); };
$('.find').onsubmit = e => {
  e.preventDefault();
  const q = $('.q').value.trim(), k = BK[st.book]; if (!q) return;
  say('');
  const n = /^(\d+)(?:[.\s:,]+(\d+))?(?:[.\s:,]+(\d+))?$/.exec(q);
  if (n) {
    const p = [n[1], n[2], n[3]].filter(Boolean).map(Number);
    let b = 1, s, v = 0;
    [s, v] = [p[0], p[1] || 0];
    if (s < 1 || s > BK[b].sargas) return say(`The ${CONFIG.short} has chapters 1 to ${BK[b].sargas}.`);
    $('.q').value = ''; $('.q').blur();
    if (st.view === 'print') st.view = 'read';
    return jump(b, s, v);
  }
  if (!k.words) return say('Type a chapter and verse, like 5.12.');
  const B = DATA._cur; if (!B || B.book !== st.book) return;
  if (st.view === 'print') setView('read');
  const ids = lookup(B, q);
  if (ids.length === 1) showLemma(ids[0]); else showResults(B, q, ids);
};
$('.goto').onsubmit = e => {
  e.preventDefault();
  const inp = $('.gq'), n = /^(\d+)(?:[.\s:,]+(\d+))?$/.exec(inp.value.trim());
  if (FEAT.search && !/^[\d.\s:,]*$/.test(inp.value.trim())) { const q = inp.value.trim(); inp.value = ''; location.hash = searchHash(q); return; }
  const ok = n && +n[1] >= 1 && +n[1] <= BK[1].sargas;
  inp.classList.toggle('bad', !ok);
  if (!ok) { inp.value = ''; inp.placeholder = 'Chapter.verse, e.g. 5.12'; return; }
  inp.value = '';
  location.hash = href(+n[1], n[2] ? +n[2] : 0);
};
ROOT.addEventListener('click', e => {
  const t = e.target;
  const mf = t.closest('button.mwfull');
  if (mf) {
    mf.disabled = true; mf.textContent = 'Loading…';
    loadMwFull().then(F => { const x = F[mf.dataset.e]; if (x) { mf.parentNode.querySelector('.mwt').textContent = x; mf.remove(); } else { mf.textContent = 'Not available'; } })
      .catch(() => { mf.disabled = false; mf.textContent = 'Full entry (could not load; try again)'; });
    return;
  }
  const nv = t.closest('.snav button, .nav');
  if (nv) { if (nv.dataset.s) { st.sarga = +nv.dataset.s; const bottom = !!nv.closest('.snav'); go().then(() => bottom ? $('.text').scrollIntoView() : toText()); } return; }
  const cg = t.closest('.chg');
  if (cg) { lineNotes(+cg.dataset.li); return; }
  if (t.closest('.edback')) { st.ed = ''; $('.edsel').value = ''; save(); setView(st.view); go(); return; }
  const dl = t.closest('.dlchg');
  if (dl) { downloadChanges(+dl.dataset.b); return; }
  const gl = t.closest('a.golem');
  if (gl) {
    PENDING = { b: +gl.dataset.b, lemma: gl.dataset.lemma, upos: gl.dataset.upos };
    if (st.view === 'print') st.view = 'read';
    if (narrow()) $('.panel').classList.remove('open');
    if (location.hash === gl.getAttribute('href')) { e.preventDefault(); route(); }
    return;
  }
  const sm = t.closest('.smore');
  if (sm) { runSearch($('.search .sq').value.trim(), +sm.dataset.b); return; }
  const lem = t.closest('[data-lem]');
  if (lem) { showLemma(+lem.dataset.lem); return; }
  if (t.closest('a.occ')) { if (narrow()) $('.panel').classList.remove('open'); return; }
  const row = t.closest('.vwr');
  if (row) { const wi = row.dataset.wi, sp = [...ROOT.querySelectorAll('.w')].find(x => x.dataset.w.split(',').includes(wi)); if (sp) sp.click(); return; }
  const vn = t.closest('button.vn');
  if (vn) {
    const B = DATA._cur, box = vn.nextElementSibling, old = box.querySelector('.vw');
    if (old) { old.remove(); vn.setAttribute('aria-expanded', 'false'); }
    else { box.insertAdjacentHTML('beforeend', verseWords(B, B._verses.get(+vn.dataset.vn), true)); vn.setAttribute('aria-expanded', 'true'); }
  }
});
document.addEventListener('keydown', e => {
  if ($('.bookview').hidden || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('chg')) { e.preventDefault(); e.target.click(); return; }
  const sel = ROOT.querySelector('.w.sel');
  if (e.key === 'Escape') { if (sel) sel.classList.remove('sel'); $('.panel').classList.remove('open'); return; }
  if (!sel || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
  const all = [...ROOT.querySelectorAll('.text .w')], nx = all[all.indexOf(sel) + (e.key === 'ArrowRight' ? 1 : -1)];
  if (nx) { e.preventDefault(); nx.click(); nx.scrollIntoView({ block: 'nearest' }); }
});
route();
})();
