// ---------- transliteration ----------
const V = {'अ':'a','आ':'ā','इ':'i','ई':'ī','उ':'u','ऊ':'ū','ऋ':'ṛ','ॠ':'ṝ','ऌ':'ḷ','ए':'e','ऐ':'ai','ओ':'o','औ':'au'};
const M = {'ा':'ā','ि':'i','ी':'ī','ु':'u','ू':'ū','ृ':'ṛ','ॄ':'ṝ','ॢ':'ḷ','े':'e','ै':'ai','ो':'o','ौ':'au'};
const C = {'क':'k','ख':'kh','ग':'g','घ':'gh','ङ':'ṅ','च':'c','छ':'ch','ज':'j','झ':'jh','ञ':'ñ','ट':'ṭ','ठ':'ṭh','ड':'ḍ','ढ':'ḍh','ण':'ṇ','त':'t','थ':'th','द':'d','ध':'dh','न':'n','प':'p','फ':'ph','ब':'b','भ':'bh','म':'m','य':'y','र':'r','ल':'l','ळ':'ḷ','व':'v','श':'ś','ष':'ṣ','स':'s','ह':'h'};
function d2i(s) {
  let o = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i], nx = s[i + 1];
    if (C[ch]) { o += C[ch]; if (nx === '्') i++; else if (M[nx]) { o += M[nx]; i++; } else o += 'a'; }
    else if (V[ch]) o += V[ch];
    else if (ch === 'ं') o += 'ṃ'; else if (ch === 'ः') o += 'ḥ'; else if (ch === 'ँ') o += 'm̐';
    else if (ch === 'ऽ') o += "'"; else if (ch === '।') o += '|'; else if (ch === '॥') o += '||';
    else if (ch >= '०' && ch <= '९') o += String.fromCharCode(ch.charCodeAt(0) - 0x0966 + 48);
    else if (ch === '़' || ch === '‍' || ch === '‌') {} else o += ch;
  }
  return o;
}
const IV = [['ai','ऐ','ै'],['au','औ','ौ'],['ā','आ','ा'],['ī','ई','ी'],['ū','ऊ','ू'],['ṝ','ॠ','ॄ'],['ṛ','ऋ','ृ'],['ḷ','ऌ','ॢ'],['a','अ',''],['i','इ','ि'],['u','उ','ु'],['e','ए','े'],['o','ओ','ो']];
const IC = Object.entries(C).map(([d, l]) => [l, d]).sort((a, b) => b[0].length - a[0].length);
function i2d(s) {
  let o = '', i = 0, prevC = false;
  while (i < s.length) {
    let hit = false;
    for (const [l, d] of IC) if (s.startsWith(l, i)) { if (prevC) o += '्'; o += d; i += l.length; prevC = true; hit = true; break; }
    if (hit) continue;
    for (const [l, ind, mat] of IV) if (s.startsWith(l, i)) { o += prevC ? mat : ind; i += l.length; prevC = false; hit = true; break; }
    if (hit) continue;
    const ch = s[i]; if (prevC) { o += '्'; prevC = false; }
    o += ch === 'ṃ' ? 'ं' : ch === 'ḥ' ? 'ः' : ch === "'" ? 'ऽ' : ch; i++;
  }
  if (prevC) o += '्';
  return o;
}
const sk = s => st.script === 'dev' ? i2d(s) : s;
// Monier-Williams writes "o°" for "one" (o°'s self): spelled out wherever text is shown
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\bo°/g, 'one');
function slp2iast(s) { const m = {A:'ā',I:'ī',U:'ū',f:'ṛ',F:'ṝ',x:'ḷ',E:'ai',O:'au',K:'kh',G:'gh',N:'ṅ',C:'ch',J:'jh',Y:'ñ',w:'ṭ',W:'ṭh',q:'ḍ',Q:'ḍh',R:'ṇ',T:'th',D:'dh',P:'ph',B:'bh',S:'ś',z:'ṣ',M:'ṃ',H:'ḥ'}; return [...s].map(c => m[c] || c).join(''); }

// ---------- grammar labels ----------
const CASE = {Nom:['nominative','prathamā','nom.'],Acc:['accusative','dvitīyā','acc.'],Ins:['instrumental','tṛtīyā','ins.'],Dat:['dative','caturthī','dat.'],Abl:['ablative','pañcamī','abl.'],Gen:['genitive','ṣaṣṭhī','gen.'],Loc:['locative','saptamī','loc.'],Voc:['vocative','sambodhana','voc.'],Cpd:['compound member','samāsa','cpd.']};
const NUM = {Sing:['singular','ekavacana','sg.'],Dual:['dual','dvivacana','du.'],Plur:['plural','bahuvacana','pl.']};
const GEN = {Masc:['masculine','puṃliṅga','m.'],Fem:['feminine','strīliṅga','f.'],Neut:['neuter','napuṃsakaliṅga','n.']};
const PER = {'3':['3rd person','prathama puruṣa','3'],'2':['2nd person','madhyama puruṣa','2'],'1':['1st person','uttama puruṣa','1']};
const LAK = {law:['present','laṭ','pres.'],laN:['imperfect','laṅ','impf.'],liw:['perfect','liṭ','perf.'],luN:['aorist','luṅ','aor.'],lfw:['future','lṛṭ','fut.'],luw:['periphrastic future','luṭ','per. fut.'],low:['imperative','loṭ','impv.'],viDiliN:['optative','vidhiliṅ','opt.'],ASIrliN:['benedictive','āśīrliṅ','ben.'],lfN:['conditional','lṛṅ','cond.'],lew:['subjunctive','leṭ','subj.']};
const UPOS = {NOUN:'noun',ADJ:'adjective',VERB:'verb',PRON:'pronoun',ADV:'adverb',PART:'particle',CONJ:'conjunction',SCONJ:'conjunction',NUM:'numeral',ADP:'preposition',INTJ:'interjection'};
function tenseOf(g, meta) {
  if (meta && meta.k === 'tin' && LAK[meta.lak]) return LAK[meta.lak];
  const t = g.tense, m = g.mood;
  if (m === 'Imp') return LAK.low; if (m === 'Opt') return LAK.viDiliN; if (m === 'Jus') return ['injunctive (with mā)', 'luṅ/laṅ without augment', 'inj.'];
  if (m === 'Cond') return LAK.lfN; if (m === 'Prec') return LAK.ASIrliN;
  if (t === 'Pres') return LAK.law; if (t === 'Impf') return LAK.laN; if (t === 'Fut') return g.formation === 'peri' ? LAK.luw : LAK.lfw;
  if (t === 'Past') return g.formation ? LAK.luN : ['perfect or aorist', 'liṭ/luṅ', 'past'];
  return null;
}
function gramParts(w, B) {
  const g = w[5], meta = w[11] >= 0 && B.par && B.par[w[11]] ? B.par[w[11]][1] : null, out = [];
  // The DCS marks only present and future participles with a tense; a participle with no tense is a past participle (gata, kṛta, uktavat).
  if (g.verbform === 'Part') {
    const k = meta && meta.krt;
    out.push(g.tense === 'Pres' || k === 'cAnaS' ? ['present participle', k === 'cAnaS' ? 'cānaś' : 'śatṛ / śānac', 'pres. part.']
      : g.tense === 'Fut' ? ['future participle', 'syat', 'fut. part.']
      : k === 'ktavatu~' ? ['past active participle', 'ktavatu', 'past act. part.']
      : ['past participle', k === 'kta' || !g.tense ? 'kta' : 'kta / kvasu', 'ppp.']);
  }
  if (g.verbform === 'Conv') out.push(['absolutive', 'ktvā / lyap', 'abs.']);
  if (g.verbform === 'Inf') out.push(['infinitive', 'tumun', 'inf.']);
  if (g.verbform === 'Gdv') out.push(['gerundive', 'kṛtya', 'gdv.']);
  if (g.person) { const t = tenseOf(g, meta); if (t) out.push(t); }
  if (g.voice === 'Pass') out.push(['passive', 'karmaṇi', 'pass.']);
  if (g.person) out.push(PER[g.person]);
  if (g.case) out.push(CASE[g.case]);
  if (g.gender) out.push(GEN[g.gender]);
  if (g.number) out.push(NUM[g.number]);
  return out.filter(Boolean);
}
const gramShort = (w, B) => gramParts(w, B).map(p => p[2]).join(' ');
const gramLong = (w, B) => gramParts(w, B).map(p => p[0]).join(', ');
const gramSkt = (w, B) => gramParts(w, B).map(p => p[1]).join(', ');


// a word no dictionary gives a meaning for
const NONE = '<i class="nomean">none</i>';
