// Ajoute Roissy (LeClub, ~2 semaines à l'avance) à prix/prix.json
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const FICHIER = new URL('./prix.json', import.meta.url);
const URL_R = 'https://leclub-golf.com/fr/green-fees/france/5-golf-international-de-roissy';
const GOLF = { id: 'leclub-roissy', nom: 'Roissy, Wings 18 trous', trous: 18, km: 22.5 };
const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const JOURS = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
const p2 = n => String(n).padStart(2, '0');

const data = JSON.parse(readFileSync(FICHIER, 'utf8'));
const dates = [...new Set(data.releves.map(r => r.date))].sort(); // mêmes dates que GolfNow
const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'fr-FR', timezoneId: 'Europe/Paris', viewport: { width: 1200, height: 1000 } });
const page = await ctx.newPage();
const out = [];
async function creneaux() {
  await page.waitForTimeout(2500);
  const t = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  const i = t.indexOf('Sélectionner un horaire'), j = t.indexOf('Sélectionnez un horaire pour réserver');
  const s = i >= 0 ? t.slice(i, j > i ? j : undefined) : t;
  const l = [...s.matchAll(/(\d\d:\d\d) \d+ places? restantes?.*?(\d+),(\d\d) ?€ Prix standard/g)].map(m => ({ heure: m[1], p: +m[2] + m[3] / 100 }));
  return { l, s };
}
try {
  await page.goto(URL_R, { waitUntil: 'domcontentloaded', timeout: 40000 });
  try { await page.getByRole('button', { name: /Continuer sans accepter/i }).click({ timeout: 6000 }); } catch {}
  await page.getByText('Sélectionner un horaire').waitFor({ timeout: 30000 });
  console.log('bandeau :', await page.locator('[id*=cookie i],[class*=cookie i],[id*=consent i]').first().innerText().catch(() => 'aucun'));
  console.log('parcours :', await page.getByText(/Wings|T$/).first().innerText().catch(() => '?'));
  for (const iso of dates) {
    const d = new Date(iso + 'T12:00:00Z');
    const nom = new RegExp(`${JOURS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`);
    const r = { golf: GOLF.id, date: iso, url: URL_R };
    try {
      const opt = page.getByRole('option', { name: nom });
      const ouvert = async () => (await page.getByRole('option').count()) > 0;
      if (!(await ouvert())) { await page.locator('#datePicker').click({ timeout: 5000, force: true }); await page.waitForTimeout(700); }
      for (let k = 0; k < 3 && !(await opt.count()); k++) {
        try { await page.getByRole('button', { name: 'Next Month' }).click({ timeout: 2500 }); } catch { break; }
        await page.waitForTimeout(500);
      }
      if (!(await opt.count())) {
        await page.locator('#datePicker').click({ timeout: 5000, force: true });
        await page.waitForTimeout(500);
        for (let k = 0; k < 3 && !(await opt.count()); k++) {
          try { await page.getByRole('button', { name: 'Next Month' }).click({ timeout: 2500 }); } catch { break; }
          await page.waitForTimeout(500);
        }
        opt = page.getByRole('option', { name: nom });
      }
      if (!(await opt.count())) { r.erreur = `date absente du calendrier (${await page.getByRole('option').count()} jours affichés)`; }
      else if (/Not available/.test(await opt.first().getAttribute('aria-label') || '')) { r.horsFenetre = true; r.creneaux = []; }
      else {
        await opt.first().click({ timeout: 5000 });
        let { l, s } = await creneaux();
        if (!l.length && !/Aucune partie/i.test(s)) ({ l, s } = await creneaux());
        r.creneaux = l;
        if (!l.length && !/Aucune partie/i.test(s)) r.erreur = 'créneaux illisibles : ' + s.slice(0, 200);
      }
    } catch (e) { r.erreur = String(e.message).replace(/\s+/g, ' ').slice(0, 600); }
    out.push(r);
    console.log(iso, r.erreur || (r.horsFenetre ? 'pas encore ouvert' : `${r.creneaux.length} créneaux ${r.creneaux.length ? 'dès ' + Math.min(...r.creneaux.map(c => c.p)) + ' €' : ''}`));
    // referme un calendrier resté ouvert
  }
} catch (e) { console.log('échec général', e.message); }
await browser.close();
const bons = out.filter(r => r.creneaux?.length);
console.log({ lus: out.filter(r => !r.erreur).length, avecPrix: bons.length });
if (!bons.length) process.exit(1);
data.golfs = data.golfs.filter(g => g.id !== GOLF.id).concat(GOLF);
data.releves = data.releves.filter(r => r.golf !== GOLF.id).concat(out.filter(r => !r.horsFenetre));
writeFileSync(FICHIER, JSON.stringify(data));
