// Relève les prix GolfNow des golfs proches et écrit prix/prix.json
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

// km : aller, itinéraire Google Maps relevé le 11/12/2026
const GOLFS = [
  { id: '18577-golf-club-dableiges-les-etangs', nom: 'Ableiges, Les Étangs', trous: 18, km: 37.9 },
  { id: '18783-club-du-lys-chantilly-les-bouleaux', nom: 'Lys, Les Bouleaux', trous: 18, km: 23.7 },
  { id: '18769-club-du-lys-chantilly-les-chenes', nom: 'Lys, Les Chênes', trous: 18, km: 23.7 },
  { id: '18612-golf-htel-de-mont-griffon-les-lacs', nom: 'Mont Griffon, Les Lacs', trous: 18, km: 15.4 },
  { id: '18589-golf-de-lisle-adam', nom: "L'Isle-Adam", trous: 18, km: 17 },
  { id: '18578-golf-club-dableiges-vexin', nom: 'Ableiges, Le Vexin', trous: 9, km: 37.9 },
  { id: '18611-golf-hotel-de-mont-griffon-la-foret', nom: 'Mont Griffon, La Forêt', trous: 9, km: 15.4 },
];
const MOIS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = n => String(n).padStart(2, '0');
function prochains(jour, n) {
  const d = new Date(); d.setUTCHours(12, 0, 0, 0);
  const out = [];
  while (out.length < n) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() === jour) out.push(new Date(d)); }
  return out;
}
const DATES = [...prochains(1, 8), ...prochains(6, 2)];
const url = (g, d) => `https://www.golfnow.com/tee-times/facility/${g.id}/search#date=${MOIS[d.getUTCMonth()]}+${p2(d.getUTCDate())}+${d.getUTCFullYear()}`;

function lire(texte) {
  const prix = new Map();
  for (const m of texte.matchAll(/(\d{1,2}):(\d\d) ?([AP])M ?€ ?(\d+(?:[.,]\d\d)?)/g)) {
    // « €5600 » = 56,00 € ; les vignettes sans centimes (« €56 ») sont ignorées
    let v;
    if (/[.,]/.test(m[4])) v = parseFloat(m[4].replace(',', '.'));
    else if (m[4].length >= 4) v = parseInt(m[4], 10) / 100;
    else continue;
    const h = (+m[1] % 12) + (m[3] === 'P' ? 12 : 0);
    const heure = `${p2(h)}:${m[2]}`;
    if (!prix.has(heure) || v < prix.get(heure)) prix.set(heure, v);
  }
  return [...prix].sort().map(([heure, p]) => ({ heure, p }));
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: 'en-US', timezoneId: 'Europe/Paris', viewport: { width: 1200, height: 900 } });
const page = await ctx.newPage();
const releves = [];
let lus = 0, rates = 0;
for (const g of GOLFS) {
  for (const d of DATES) {
    const r = { golf: g.id, date: d.toISOString().slice(0, 10), url: url(g, d) };
    for (let essai = 1; essai <= 2; essai++) try {
      await page.goto('about:blank');
      await page.goto(r.url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.getByText(/\d{1,2}:\d\d ?[AP]M|no tee times|0 tee times|Pas de réservation/i).first().waitFor({ timeout: essai * 15000 });
      await page.waitForTimeout(1500);
      const t = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
      const attendu = new RegExp(`${MOIS[d.getUTCMonth()]} 0?${d.getUTCDate()}\\b`);
      const creneaux = lire(t);
      if (creneaux.length && !attendu.test(t)) throw new Error('date affichée différente');
      if (!creneaux.length && !/no tee times|0 tee times|Pas de réservation/i.test(t)) throw new Error('prix illisibles : ' + t.slice(0, 300));
      r.creneaux = creneaux; lus++; delete r.erreur; break;
    } catch (e) {
      if (essai < 2) continue;
      r.erreur = String(e.message).slice(0, 400); rates++;
      if (rates <= 3) console.log(g.nom, r.date, r.erreur, (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 500));
    }
    releves.push(r);
    console.log(g.nom, r.date, r.erreur ? 'ÉCHEC' : r.creneaux.length ? `${r.creneaux.length} créneaux, min ${Math.min(...r.creneaux.map(c => c.p))} €` : 'aucun créneau');
    if (rates >= 8 && !lus) break;
  }
  if (rates >= 8 && !lus) break;
}
await browser.close();
const avecPrix = releves.filter(r => r.creneaux?.length).length;
console.log({ lus, rates, avecPrix });
// Ne pas écraser un bon relevé par un relevé vide (blocage, panne)
if (!avecPrix || rates > lus) process.exit(1);
writeFileSync(new URL('./prix.json', import.meta.url), JSON.stringify({ releve: new Date().toISOString(), golfs: GOLFS, releves }));
