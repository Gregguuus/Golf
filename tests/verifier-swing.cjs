/* Vérification complète de l'analyse de swing : node tests/verifier-swing.cjs
   1. calculs (tests synthétiques) ; 2. page dans un vrai navigateur, sans personne dans la vidéo ;
   3. trois vrais swings, si la clé est fournie (MG_VK=<lien privé ou clé>) ou un dossier (MG_VIDEOS=<dossier de .mp4>).
   Rien n'est écrit dans le dépôt : les vidéos déchiffrées vont dans un dossier temporaire, effacé à la fin.
   Il faut Playwright (Chromium avec H.264) et, pour l'étape 2, ffmpeg. */
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', wasm: 'application/wasm', png: 'image/png' };
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? '✓' : '✗', m); };

function realVideos(tmp) {
  if (process.env.MG_VIDEOS) return fs.readdirSync(process.env.MG_VIDEOS).filter((f) => /\.(mp4|mov)$/i.test(f)).slice(0, 3).map((f) => path.join(process.env.MG_VIDEOS, f));
  const m = (process.env.MG_VK || '').trim().match(/(?:v=)?([\w-]{43})$/);
  if (!m) return [];
  return [1, 3, 6].map((n) => {
    const b = fs.readFileSync(path.join(ROOT, `lab/swing-${n}.mp4.enc`));
    const d = crypto.createDecipheriv('aes-256-gcm', Buffer.from(m[1], 'base64url'), b.subarray(0, 12));
    d.setAuthTag(b.subarray(b.length - 16));
    const out = path.join(tmp, `swing-${n}.mp4`);
    fs.writeFileSync(out, Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]));
    return out;
  });
}

(async () => {
  try { execFileSync('node', [path.join(__dirname, 'swing.test.mjs')], { stdio: 'pipe' }); ok(true, 'calculs'); } catch (e) { ok(false, 'calculs\n' + e.stdout); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'swing-'));
  const server = http.createServer((req, res) => {
    let f = path.join(ROOT, path.normalize(decodeURIComponent(req.url.split('?')[0])));
    if (f.endsWith(path.sep)) f += 'index.html';
    fs.readFile(f, (err, data) => { if (err) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); res.end(data); });
  });
  let browser;
  try {
    await new Promise((r) => server.listen(0, r));
    const url = `http://localhost:${server.address().port}/swing/`;
    browser = await require('playwright').chromium.launch();
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [], outside = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => { if (!r.url().startsWith(url.replace('swing/', '')) && !/^(blob|data):/.test(r.url())) outside.push(r.url()); });
    await page.goto(url);
    const run = async (file) => {
      if (await page.isVisible('#again')) await page.click('#again');
      await page.setInputFiles('#file', file);
      await page.waitForFunction(() => !document.getElementById('result').hidden || document.getElementById('error').textContent, null, { timeout: 400000 });
      return page.evaluate(() => ({ error: document.getElementById('error').textContent, ...window.swingState() }));
    };
    const empty = path.join(tmp, 'vide.mp4');
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=gray:s=480x810:d=2', '-pix_fmt', 'yuv420p', empty]);
    const none = await run(empty);
    ok(/personne/.test(none.error), 'vidéo sans personne : message clair');
    const videos = realVideos(tmp), lab = JSON.parse(fs.readFileSync(path.join(ROOT, 'lab/data.json')));
    for (const file of videos) {
      const r = await run(file), name = path.basename(file), v = r.values || {}, p = r.ph || [];
      console.log(' ', name, JSON.stringify({ erreur: r.error || undefined, positions: p, tempo: v.tempo && +v.tempo.toFixed(2), epaules: v.shoulders && Math.round(v.shoulders) }));
      ok(!r.error && p.length === 4 && p[0] < p[1] && p[1] < p[2] && p[2] <= p[3], `${name} : quatre positions dans l'ordre`);
      ok(v.tempo > 1.5 && v.tempo < 5, `${name} : tempo plausible (entre 1,5 et 5)`);
      // Les trois swings du Swing Lab ont des positions déjà mesurées (elles aussi estimées) : on s'y compare.
      const n = name.match(/^swing-(\d)\.mp4$/)?.[1];
      if (n && !process.env.MG_VIDEOS) {
        const want = lab[n].phases, gap = p.map((t, i) => Math.abs(t - want[i]));
        ok(gap[0] < 0.3 && gap[1] < 0.12 && gap[2] < 0.12, `${name} : adresse, haut et impact proches de la référence (écarts ${gap.slice(0, 3).map((x) => x.toFixed(2)).join(', ')} s)`);
      }
    }
    ok(!errors.length, 'aucune erreur dans la page ' + errors.join(' | '));
    ok(!outside.length, 'aucune requête vers l’extérieur ' + outside.slice(0, 3).join(' '));
    if (!videos.length) console.log('! PARTIEL : aucun vrai swing testé (donner MG_VK ou MG_VIDEOS).');
    console.log(fails ? 'ÇA CASSE' : videos.length ? 'ÇA PASSE' : 'ÇA PASSE (partiel)');
  } catch (e) {
    fails++;
    console.log('ÇA CASSE :', e.message);
  } finally {
    await browser?.close();
    server.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  process.exit(fails ? 1 : 0);
})();
