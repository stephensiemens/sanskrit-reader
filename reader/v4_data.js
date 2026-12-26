// ---------- data ----------
const DATA = {}, DICT = {}, EDS = {};
async function getText(url) {
  const r = await fetch(url, { cache: 'force-cache' });
  if (!r.ok) throw new Error('Could not load ' + url.replace(/\?.*/, '').replace(/^.*\//, '') + ' (' + r.status + ')');
  const t = await r.text();
  return JSON.parse(t.slice(t.indexOf('\n') + 1));
}
function loadBook(b) {
  if (!DATA[b]) DATA[b] = getText(BASE + FILE.words(b)).then(B => { index(B); return B; });
  DATA[b].catch(() => { delete DATA[b]; });
  return DATA[b];
}
function loadDict(b) {
  if (!DICT[b]) {
    // the senses file (FILE.senses) is read where the text asks for it (CONFIG.sensesFile; 1.6.0); without it, none
    const S = CONFIG.sensesFile && FILE.senses ? getText(BASE + FILE.senses(b)).catch(() => null) : Promise.resolve(null);
    DICT[b] = Promise.all([loadBook(b), getText(BASE + FILE.dict(b)), S])
      .then(([B, D, S]) => { B.mw = D.mw; B.par = D.par; B.senses = S ? S.lemmas : null; return B; });
    DICT[b].catch(() => { delete DICT[b]; });
  }
  return DICT[b];
}
// the seven editions of the collation, every line (also the lines only some of them print), and the check of the Mitra OCR
//   { sig: [...], names: { sig: [short, full] }, rows: [[uid, ref, class, line index or -1, { sig: [own verse, IAST, Devanāgarī] }, [ocr reading, ocr vs CE]]] }
function loadEds(b) {
  if (!EDS[b]) {
    EDS[b] = Promise.all([loadBook(b), getText(BASE + FILE.eds(b))]).then(([B, E]) => {
      E.byLine = {}; E.rows.forEach(r => { if (r[3] >= 0) E.byLine[r[3]] = r; });
      B.eds = E; return E;
    });
    EDS[b].catch(() => { delete EDS[b]; });
  }
  return EDS[b];
}
// the Monier-Williams entries the dictionary file shortens, in full (FILE.mwfull, a text's option; 1.3.0)
let MWFULL = null;
function loadMwFull() {
  if (!MWFULL) { MWFULL = getText(BASE + FILE.mwfull()); MWFULL.catch(() => { MWFULL = null; }); }
  return MWFULL;
}
function loadChanges(b) { return Promise.resolve(null); }   // the Rāmāyaṇa's change lists; the Devī Māhātmya's notes are in the book file
function index(B) {
  B._sargas = [...new Set(B.lines.map(l => l[1]))];
  B._wordsByLine = B.lines.map(() => []);
  B.words.forEach((w, i) => B._wordsByLine[w[0]].push(i));
  const order = B.lemmas.map((l, i) => i).sort((a, c) => B.lemmas[c][5] - B.lemmas[a][5]);
  B._rank = new Array(B.lemmas.length); order.forEach((li, r) => B._rank[li] = r);
  B._trs = { pargiter: trIndex(B.pargiter) }; B._tr = B._trs.pargiter;
}
// A translation is a list of paragraphs [last line, text] or [last line, text, first line]. A paragraph stands after
// the last line it covers; without a first line it covers the lines after the paragraph before it, so its label can
// name the verses it translates (1.2.0). Translations other than the book's own come from FILE.tr (1.4.0).
function trIndex(paras) {
  const m = {}; let from = 0;
  (paras || []).slice().sort((x, y) => x[0] - y[0]).forEach(p => {
    (m[p[0]] = m[p[0]] || []).push({ t: p[1], a: p.length > 2 ? p[2] : Math.min(from, p[0]), b: p[0] }); from = p[0] + 1; });
  return m;
}
const TRS = () => CONFIG.translations || [{ key: 'pargiter', label: 'PARGITER (1904)' }];
let TRF = null;
function loadTr(B) {
  if (!FILE.tr) return Promise.resolve(B);
  if (!TRF) { TRF = getText(BASE + FILE.tr()); TRF.catch(() => { TRF = null; }); }
  return TRF.then(T => { for (const k in T.translations) if (!B._trs[k]) B._trs[k] = trIndex(T.translations[k]); return B; });
}

// ---------- read view ----------
const isSpk = l => l[3] === 'uvāca';
function showSarga(B, verse) {
  const ss = $('.sarga');
  if (ss.dataset.book != B.book) { ss.innerHTML = B._sargas.map(s => `<option value="${s}">${s}. ${CHAP[s][0]}</option>`).join(''); ss.dataset.book = B.book; }
  if (!B._sargas.includes(+st.sarga)) st.sarga = B._sargas[0];
  ss.value = st.sarga;
  const s = +st.sarga, txt = $('.text');
  txt.className = 'text' + (st.script === 'iast' ? ' iast' : '');
  if (st.ed && FEAT.editions) { showEdition(B, s, verse); return; }
  const verses = new Map();
  B.lines.forEach((l, li) => { if (l[1] === s) { if (!verses.has(l[2])) verses.set(l[2], []); verses.get(l[2]).push(li); } });
  let h = `<div class="head"><h2>Chapter ${s} <span class="chn" lang="sa">${st.script === 'iast' ? CHAP[s][0] : CHAP[s][1]}</span></h2><span>${verses.size} verses</span></div>` +
    (CONFIG.chapterNote ? `<p class="chnote">${CONFIG.chapterNote}</p>` : '');
  // a short note above the text while the sandhi is split, where the text gives one (CONFIG.splitHint; 1.5.0)
  if (st.split && CONFIG.splitHint) h += `<p class="viewhint">${typeof CONFIG.splitHint === 'function' ? CONFIG.splitHint() : CONFIG.splitHint}</p>`;
  const trs = TRS(), tcur = trs.find(t => t.key === st.trk) || trs[0];
  const tmap = B._trs && B._trs[tcur.key];
  if (st.tr && FEAT.translation && !tmap) loadTr(B).then(() => { if (B._trs[tcur.key]) go(); }).catch(() => {});
  for (const [vn, lis] of verses) {
    h += `<div class="verse" id="rce-v${B.book}-${s}-${vn}"><button class="vn" data-vn="${vn}" aria-expanded="${st.words ? 'true' : 'false'}" title="Show or hide the words of this verse">${ref(s, vn)}</button><div>`;
    let tr = [];
    for (const li of lis) {
      const l = B.lines[li], c = FEAT.editions && B.notes && B.notes[li];
      h += `<div class="ln${isSpk(l) ? ' spk' : ''}">${lineHTML(B, li)}${c ? `<span class="chg" role="button" tabindex="0" data-li="${li}" title="The editions differ in this line: click for every edition's reading" aria-label="The editions' readings of this line">\u2060°</span>` : ''}</div>`;
      if (st.split && !isSpk(l)) h += splitLine(B, li);
      if (tmap && tmap[li]) tr = tr.concat(tmap[li]);
    }
    if (st.words) h += verseWords(B, lis);
    if (st.tr && FEAT.translation) for (const t of tr) {
      const la = B.lines[t.a], lb = B.lines[t.b], ra = ref(la[1], la[2]), rb = ref(lb[1], lb[2]);
      const span = ra === rb ? `VERSE ${ra}` : `VERSES ${ra}–${rb}`;
      h += `<div class="trbox"><span class="trl">${esc(tcur.label)} · ${span}</span>${esc(t.t)}</div>`;
    }
    h += `</div></div>`;
  }
  B._verses = verses;
  h += chapNav(B, s);
  txt.innerHTML = h;
  afterShow(B, s, verse);
  loadDict(B.book).catch(() => {});
}
function chapNav(B, s) {
  const i = B._sargas.indexOf(s), prev = B._sargas[i - 1], next = B._sargas[i + 1];
  $('.prevS').disabled = !prev; $('.nextS').disabled = !next;
  $('.prevS').dataset.s = prev || ''; $('.nextS').dataset.s = next || '';
  return `<nav class="snav" aria-label="Chapters">${prev ? `<button class="btn quiet prev" data-s="${prev}">‹ Chapter ${prev}</button>` : ''}${next ? `<button class="btn quiet next" data-s="${next}">Chapter ${next} ›</button>` : ''}</nav>`;
}
function afterShow(B, s, verse) {
  if (verse) { const el = document.getElementById(`rce-v${B.book}-${s}-${verse}`); if (el) { el.classList.add('hit'); el.scrollIntoView(); } }
  st.last[B.book] = s; save();
  document.title = `${CONFIG.short} ${s} – ${TITLE_HOME}`;
}
// one edition read whole, in the order of the established text; its own verse numbers beside the line; the lines it prints
// that the established text does not have are shown where they stand
async function showEdition(B, s, verse) {
  const txt = $('.text'), sig = st.ed;
  txt.innerHTML = '<p class="hint">Loading the editions…</p>';
  let E; try { E = await loadEds(B.book); } catch (err) { txt.innerHTML = `<p class="hint">The editions could not load (${esc(err.message)}).</p>`; return; }
  if (st.ed !== sig || +st.sarga !== s) return;
  const N = E.names[sig] || [sig, sig];
  let h = `<div class="head"><h2>Chapter ${s} <span class="chn">· ${esc(N[0])}</span></h2></div>
    <p class="ednote">${esc(N[1])}. The edition's own letters, in the order and numbering of the established text, its own verse number on the right. Lines it prints that the established text does not have are in grey. <button class="lnk edback">Back to the established text</button></p>`;
  let cur = null;
  for (const r of E.rows) {
    const m = /^(\d+)\.(\d+)/.exec(r[1]); if (!m || +m[1] !== s) continue;
    const vn = +m[2], e = r[4][sig];
    if (vn !== cur) { if (cur !== null) h += `</div></div>`; h += `<div class="verse" id="rce-v${B.book}-${s}-${vn}"><div class="vn">${ref(s, vn)}</div><div>`; cur = vn; }
    if (!e) { if (r[3] >= 0 && r[2] !== 'speaker') h += `<div class="ln extra"><span class="note">(not printed in this edition)</span></div>`; continue; }
    const t = st.script === 'iast' ? esc(e[1]) : esc(e[2] || i2d(e[1]));
    h += `<div class="ln${r[2] === 'speaker' ? ' spk' : ''}${r[3] < 0 ? ' extra' : ''}" lang="sa">${t}<span class="xl">${esc(e[0] || '')}</span></div>`;
  }
  if (cur !== null) h += `</div></div>`;
  h += chapNav(B, s);
  txt.innerHTML = h;
  afterShow(B, s, verse);
}
function lineHTML(B, li) {
  // roman letters come in two spacings: words divided (the established text's IAST line, with its own word offsets), or
  // as printed (the Devanāgarī line and its word offsets, each piece written in roman letters; the danda and number dropped)
  const rp = st.script === 'iast' && st.rspace === 'print', iast = st.script === 'iast' && !rp, groups = [];
  const text = iast ? B.lines[li][5] : rp ? B.lines[li][4].replace(/\s*[।॥][\s।॥०-९]*$/, '') : B.lines[li][4];
  // keep a danda and the verse number with the last word
  const show = t => iast ? esc(t) : rp ? esc(d2i(t)) : t.replace(/ ([।॥])/g, '\u00a0$1').replace(/॥ ([०-९])/g, '॥\u2060\u00a0$1');
  const gap = t => iast || rp ? show(t) : t.split(/([\u0900-\u0903\u0905-\u0939\u093c\u093e-\u094d\u0950-\u0963]+)/).map((p, i) => i % 2 ? `<span class="gap" title="Not analysed yet">${show(p)}</span>` : show(p)).join('');
  if (!B._wordsByLine[li].length) return gap(text);
  const S = wi => iast ? B.wiast[wi][0] : B.words[wi][1], E = wi => iast ? B.wiast[wi][1] : B.words[wi][2], J = wi => iast ? B.wiast[wi][2] : B.words[wi][15];
  for (const wi of B._wordsByLine[li]) {
    const w = B.words[wi], g = groups[groups.length - 1];
    // one clickable unit per compound (all its parts), and one for words joined in one printed word (cāpi, tasyāpi)
    if (g && (S(wi) < g.e || g.join || (w[6] && g.cpd === w[6]))) { g.ws.push(wi); g.e = Math.max(g.e, E(wi)); g.cpd = w[6] || 0; g.join = !!J(wi); }
    else groups.push({ s: S(wi), e: E(wi), ws: [wi], cpd: w[6] || 0, join: !!J(wi) });
  }
  // where a text asks for it (CONFIG.padaWrap; 1.10.0), a half-verse is set as its two quarter-lines, each kept whole
  // where it fits, so that a narrow screen breaks the line where the metre does: at the space nearest half its syllables
  let cut = -1;
  if (CONFIG.padaWrap && !isSpk(B.lines[li])) {
    const syl = iast ? t => (t.toLowerCase().match(/ai|au|[aāiīuūṛṝḷḹeo]/g) || []).length
                     : t => (t.match(/[\u0904-\u0914\u0960\u0961]|[\u0915-\u0939\u0958-\u095f](?!\u093c?\u094d)/g) || []).length;
    const total = syl(text);
    if (total >= 14) {
      let best = 1.01;
      for (let i = text.indexOf(' '); i > 0; i = text.indexOf(' ', i + 1)) {
        if (groups.some(g => i >= g.s && i < g.e)) continue;
        const d = Math.abs(syl(text.slice(0, i)) - total / 2);
        if (d < best) { best = d; cut = i; }
      }
    }
  }
  const sep = (a, b) => cut >= a && cut < b ? gap(text.slice(a, cut)) + '</span> <span class="pd">' + gap(text.slice(cut + 1, b)) : gap(text.slice(a, b));
  let o = cut >= 0 ? '<span class="pd">' : '', pos = 0;
  for (const g of groups) {
    if (g.s > pos) o += sep(pos, g.s);
    const unc = g.ws.some(wi => B.words[wi][16]);
    const hl = HL >= 0 && g.ws.some(wi => B.words[wi][4] === HL);
    o += `<span class="w${unc ? ' unc' : ''}${hl ? ' hl' : ''}" tabindex="0" role="button" data-w="${g.ws.join(',')}"${unc ? ' title="Least certain: click for details"' : ''}>${show(text.slice(g.s, g.e))}</span>`;
    pos = g.e;
  }
  return o + sep(pos, text.length) + (cut >= 0 ? '</span>' : '');
}
// a line's words written separately, the sandhi undone; the members of a compound are joined by hyphens
function splitLine(B, li) {
  let o = '';
  for (const wi of B._wordsByLine[li]) {
    const w = B.words[wi];
    if (!w[3]) continue;
    o += `<span class="w${w[16] ? ' unc' : ''}" tabindex="0" role="button" data-w="${wi}">${sk(pf(w))}</span>` + (w[6] && !w[8] ? '-' : ' ');
  }
  return `<div class="pp">${o.trim()}</div>`;
}
function verseWords(B, lis, cite) {
  // every word of a verse: form, dictionary form, grammar, meaning
  let h = '';
  for (const li of lis) for (const wi of B._wordsByLine[li]) {
    const w = B.words[wi], L = B.lemmas[w[4]];
    const g = w[5].case === 'Cpd' ? 'in compound' : gramShort(w, B);
    h += `<div class="vwr${w[6] ? ' cp' : ''}${w[16] ? ' unc' : ''}" data-wi="${wi}"><span class="f">${sk(pf(w))}</span><span class="l">${sk(L[0])}</span><span class="g">${g}</span><span class="m">${L[3] ? esc(L[3]) : L[10] === 'p' ? NONE : ''}</span></div>`;
  }
  if (cite && FEAT.cite && lis.length) {
    const l0 = B.lines[lis[0]], r = ref(l0[1], l0[2]);
    h += `<div class="cite">Cite as: Devī Māhātmya, established text (stephensiemens.com/devimahatmya), ${r}. ${location.origin}${location.pathname}#${r}</div>`;
  }
  return `<div class="vw">${h}</div>`;
}
