// Release helpers for the text pages on stephensiemens.com (shared by every text that uses sanskrit-reader).
// Run in the Claude desktop app's built-in browser, signed in to stephensiemens.com, in a tab on
// https://stephensiemens.com/robots.txt. No password is typed: the browser's WordPress session is used.
// If /wp-admin/admin-ajax.php?action=rest-nonce answers 0, the session has ended: open /wp-admin/ and sign in.
//
// Set the text first (values for the Devī Māhātmya shown; each text repo's README gives its own):
//   var T = { repo: 'stephensiemens/devimahatmya', dir: 'site', prefix: 'dm', page: 424, slug: 'devimahatmya',
//             title: 'Devī Māhātmya', base: '/wp-content/uploads/2026/12/' };
//
//   up(name, sha256, commit)  upload one file from GitHub (<repo>/<commit>/<dir>/<name>, read from the public raw
//                             address) to the Media Library, after checking its sha256; refuses to replace a file of
//                             the same name; checks the uploaded copy.
//   pre(N, FB, selector)      draws the page with program vN (fallback vFB) in a hidden frame; says whether <selector> appeared.
//   sw(N, FB)                 points the page at vN (fallback vFB). Writes only if the page holds the loader alone.
//
// Never: delete Media; touch another text's page or files (the Rāmāyaṇa is page 73, files rce-…).
var T = T || {};
var BASE = () => T.base || '/wp-content/uploads/2026/12/';
var loader = (N, FB, base) => `<!-- wp:html -->
<div id="rce"><p>Loading the ${T.title}…</p></div>
<script>
(function(){var b='${base}';window.RCE_BASE=b;window.RCE_VER=2;function get(n){return fetch(b+n+'?v=${N}').then(function(r){if(!r.ok)throw new Error(r.status);return r.text();});}get('${T.prefix}-app-v${N}.txt')${FB ? `.catch(function(){return get('${T.prefix}-app-v${FB}.txt');})` : ''}.then(function(t){var s=atob(t.slice(t.indexOf('\\n')+1).trim()),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);(new Function(new TextDecoder().decode(u)))();}).catch(function(e){document.getElementById('rce').textContent='The ${T.title} page could not load ('+e.message+').';});})();
</script>
<!-- /wp:html -->

<!-- wp:html -->
<style>#rce{left:auto!important;width:auto!important;max-width:none!important;margin-left:calc(50% - 50vw)!important;margin-right:calc(50% - 50vw)!important}</style>
<!-- /wp:html -->
`;

var up = async (name, sha, commit) => tab.page.evaluate(async ({name, sha, commit, BASE, REPO, DIR}) => {
  const hex = async buf => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buf))).map(b => b.toString(16).padStart(2,'0')).join('');
  const ex = await fetch(BASE + name + '?c=' + Date.now(), {credentials:'omit', cache:'no-store'});
  if (ex.ok) { const h = await hex(await ex.arrayBuffer()); return h === sha ? 'already there, same' : 'EXISTS WITH OTHER CONTENT ' + h; }
  const src = await fetch('https://raw.githubusercontent.com/' + REPO + '/' + commit + '/' + DIR + '/' + name, {cache:'no-store'});
  if (!src.ok) return 'source ' + src.status;
  const buf = await src.arrayBuffer(); const h = await hex(buf); if (h !== sha) return 'source hash differs ' + h;
  const nonce = (await (await fetch('/wp-admin/admin-ajax.php?action=rest-nonce', {credentials:'include'})).text()).trim();
  if (!/^[0-9a-f]{10}$/.test(nonce)) return 'no nonce (not signed in?) ' + nonce.slice(0,40);
  const fd = new FormData(); fd.append('file', new Blob([buf], {type:'text/plain'}), name);
  const r = await fetch('/wp-json/wp/v2/media', {method:'POST', credentials:'include', headers:{'X-WP-Nonce': nonce}, body: fd});
  if (!r.ok) return 'upload ' + r.status + ' ' + (await r.text()).slice(0,200);
  const j = await r.json(); const chk = await fetch(j.source_url + '?c=' + Date.now(), {credentials:'omit', cache:'no-store'});
  const h2 = await hex(await chk.arrayBuffer());
  return (h2 === sha ? 'uploaded ok ' : 'UPLOADED BUT HASH DIFFERS ') + j.source_url + ' id ' + j.id;
}, {name, sha, commit, BASE: BASE(), REPO: T.repo, DIR: T.dir || 'site'});

var pre = async (N, FB, sel) => tab.page.evaluate(async ({html, sel, title, slug}) => {
  const i = html.indexOf('<div id="rce">'), j = html.indexOf('</style>', i); const frag = html.slice(i, j + 8);
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1100px;height:900px';
  f.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><title>' + title + ' -</title><base href="https://stephensiemens.com/' + slug + '/"></head><body>' + frag + '</body></html>';
  document.body.appendChild(f); const sleep = ms => new Promise(r => setTimeout(r, ms)); let el = null;
  for (let k = 0; k < 80 && !el; k++) { await sleep(250); try { el = f.contentDocument.querySelector(sel); } catch (e) {} }
  const tx = (f.contentDocument.querySelector('#rce') || f.contentDocument.body).innerText.replace(/\s+/g, ' ');
  f.remove(); return (el ? 'drawn: ' : 'NOT DRAWN: ') + tx.slice(0, 300) + ' | undefined/NaN ' + /undefined|NaN/.test(tx);
}, {html: loader(N, FB, BASE()), sel, title: T.title, slug: T.slug});

var sw = async (N, FB) => tab.page.evaluate(async ({neu, PAGE, SLUG}) => {
  const nonce = (await (await fetch('/wp-admin/admin-ajax.php?action=rest-nonce', {credentials:'include'})).text()).trim();
  if (!/^[0-9a-f]{10}$/.test(nonce)) return 'no nonce (not signed in?)';
  const H = {'X-WP-Nonce': nonce, 'Content-Type': 'application/json'};
  const pg = await (await fetch('/wp-json/wp/v2/pages/' + PAGE + '?context=edit', {credentials:'include', headers: H})).json();
  if (pg.slug !== SLUG) return 'page ' + PAGE + ' is not the ' + SLUG + ' page: ' + pg.slug;
  const raw = (pg.content && pg.content.raw) || '';
  const was = 'was: ' + (raw.match(/[a-z]+-app-v\d+\.txt/g) || []).join(',') + ' ' + ((raw.match(/\?v=\d+/) || [])[0] || '') + ' (' + raw.length + ' chars)';
  if (raw === neu) return was + ' | the page has this content already; nothing written';
  if ((raw.match(/<!-- wp:html -->/g) || []).length !== 2 || !raw.includes('<div id="rce">')) return was + ' | page content is not the loader alone; not overwritten';
  const r = await fetch('/wp-json/wp/v2/pages/' + PAGE, {method:'POST', credentials:'include', headers: H, body: JSON.stringify({content: neu})});
  if (!r.ok) return was + ' | save failed ' + r.status + ' ' + (await r.text()).slice(0, 200);
  const t = await (await fetch('/' + SLUG + '/?c=' + Date.now(), {credentials:'omit', cache:'no-store'})).text();
  return was + ' | saved | public page now loads: ' + (t.match(/[a-z]+-app-v\d+\.txt/g) || []).join(',') + ' with ' + (t.match(/\?v=\d+/) || [])[0];
}, {neu: loader(N, FB, BASE()), PAGE: T.page, SLUG: T.slug});
