// Mon Golf — envoi des notifications (GitHub Actions → service Web Push d'Apple → iPhone).
// Le secret MONGOLF_PUSH vient de l'appli (Réglages → Notifications automatiques) : abonnement + clés d'envoi de l'iPhone.
import webpush from 'web-push';

const GOLF = { name: 'Mont Griffon', lat: 49.11474, lon: 2.40612 };
const DEADLINE = '2027-08-23', PLAN_START = '2026-11-16';
const THEME = { 11: 'centrage et contact', 0: 'frappe de balle', 1: 'wedges et putts longs', 2: 'driver à 80 % et premières cartes', 3: 'jouer le parcours', 4: 'fers longs et bunker', 5: 'vitesse', 6: 'jouer sous pression', 7: 'affûtage' };
const WMO = { 0: 'ensoleillé', 1: 'plutôt ensoleillé', 2: 'éclaircies', 3: 'couvert', 45: 'brouillard', 48: 'brouillard givrant', 51: 'bruine', 53: 'bruine', 55: 'bruine forte', 61: 'pluie faible', 63: 'pluie', 65: 'forte pluie', 71: 'neige faible', 73: 'neige', 75: 'forte neige', 80: 'averses', 81: 'averses', 82: 'fortes averses', 95: 'orage', 96: 'orage', 99: 'orage' };

const now = new Date();
const paris = (d = now) => Object.fromEntries(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'long', hour12: false }).formatToParts(d).map((p) => [p.type, p.value]));
const P = paris(), hour = +P.hour, today = `${P.year}-${P.month}-${P.day}`, wd = new Date(today + 'T12:00:00Z').getUTCDay(); // 0 = dimanche
const days = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);

function mode() {
  if (process.env.MODE) return process.env.MODE;
  const s = process.env.SCHED || '';
  if (s.startsWith('31 5,6')) return hour === 7 ? 'matin' : null;
  if (s.startsWith('17 6-18')) return hour >= 8 && hour <= 19 ? 'pluie' : null;
  if (s.startsWith('33 17,18')) return hour === 19 ? 'semaine' : null;
  return null;
}
function weekPlan(dateStr) { // rotation de travail sur 8 semaines (comme dans l'appli)
  const w = ((Math.floor(days(PLAN_START, dateStr) / 7) % 8) + 8) % 8;
  return { mon: w <= 3, we: w >= 3 && w <= 6 };
}
async function meteo() {
  const u = new URL('https://api.open-meteo.com/v1/forecast');
  Object.entries({ latitude: GOLF.lat, longitude: GOLF.lon, timezone: 'Europe/Paris', wind_speed_unit: 'kmh', forecast_days: 2,
    hourly: 'temperature_2m,precipitation_probability,precipitation,wind_speed_10m,weather_code', daily: 'sunrise,sunset',
    minutely_15: 'precipitation', forecast_minutely_15: 8 }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u); if (!r.ok) throw new Error('météo ' + r.status); return r.json();
}
function bestWindow(m) {
  const h = m.hourly, set = +m.daily.sunset[0].slice(11, 13), list = [];
  for (let i = 0; i < h.time.length; i++) { const t = h.time[i]; if (!t.startsWith(today)) continue; const hh = +t.slice(11, 13); if (hh < Math.max(9, hour) || hh > Math.min(18, set - 2)) continue; list.push({ hh, i }); }
  let best = null;
  for (let k = 0; k + 1 < list.length; k++) { const a = list[k].i, b = list[k + 1].i;
    const sc = h.precipitation_probability[a] + h.precipitation_probability[b] + (h.wind_speed_10m[a] + h.wind_speed_10m[b]) * 0.6 + (h.temperature_2m[a] < 4 ? 15 : 0);
    if (!best || sc < best.sc) best = { sc, from: list[k].hh, rain: Math.max(h.precipitation_probability[a], h.precipitation_probability[b]), wind: Math.round((h.wind_speed_10m[a] + h.wind_speed_10m[b]) / 2) }; }
  return best;
}
async function build(md) {
  const left = days(today, DEADLINE), theme = THEME[+P.month - 1];
  if (md === 'test') return { title: '⛳ Mon Golf', body: 'Test réussi : les notifications automatiques fonctionnent. Prochaine : demain à 7 h 30.', tag: 'test' };
  const m = md === 'matin' || md === 'pluie' ? await meteo().catch(async () => { await new Promise((r) => setTimeout(r, 20000)); return meteo(); }) : null, h = m && m.hourly;
  if (md === 'matin') {
    const day = h.time.map((t, i) => [t, i]).filter(([t]) => t.startsWith(today) && +t.slice(11, 13) >= 9 && +t.slice(11, 13) <= 18).map(([, i]) => i);
    const tmin = Math.round(Math.min(...day.map((i) => h.temperature_2m[i]))), tmax = Math.round(Math.max(...day.map((i) => h.temperature_2m[i])));
    const rainMax = Math.max(...day.map((i) => h.precipitation_probability[i])), cond = WMO[h.weather_code[day[Math.floor(day.length / 2)]]] || '';
    const bw = bestWindow(m), wp = weekPlan(today);
    const plan = wd === 1 && wp.mon ? 'Lundi libre : Séance 1 au practice (1 h 30).' : (wd === 6 || wd === 0) && wp.we ? 'Week-end libre : 9 trous à Mont Griffon.' : '15 min de routines à la maison.';
    return { title: `⛳ J-${left} · ${tmin}–${tmax}° ${cond} à ${GOLF.name}`,
      body: `${bw ? `Meilleur créneau : ${bw.from} h–${bw.from + 2} h (pluie ${bw.rain} %, vent ${bw.wind} km/h). ` : ''}Risque de pluie max ${rainMax} %. ${plan}${theme ? ` Thème du mois : ${theme}.` : ''}`, tag: 'matin' };
  }
  if (md === 'pluie') {
    const q = m.minutely_15, slots = q.time.map((t, i) => ({ t, mm: q.precipitation[i] || 0 })).filter((x) => Date.parse(x.t + ':00Z') - m.utc_offset_seconds * 1000 >= now - 15 * 60e3).slice(0, 5);
    if (!slots.length || slots[0].mm > 0.05) return null; // il pleut déjà, ou pas de données : pas d'alerte répétée
    const first = slots.find((x) => x.mm > 0.1); if (!first) return null;
    const mm = Math.max(...slots.map((x) => x.mm)), word = mm < 0.5 ? 'Pluie faible' : mm < 2 ? 'Pluie' : 'Forte pluie';
    return { title: `☂︎ ${word} vers ${first.t.slice(11, 16).replace(':', ' h ')} à ${GOLF.name}`, body: `Dans moins d'une heure (${mm.toFixed(1).replace('.', ',')} mm par quart d'heure). Prévoyez parapluie et grips au sec.`, tag: 'pluie' };
  }
  if (md === 'semaine') {
    const mon = new Date(new Date(today + 'T12:00:00Z').getTime() + 864e5).toISOString().slice(0, 10), wp = weekPlan(mon);
    const parts = [wp.mon ? 'lundi libre : Séance 1 au practice' : 'semaine de travail : Séance 1 dès que possible', 'Séance 2 putting et chips (1 h)', wp.we ? 'week-end libre : 9 trous à Mont Griffon' : '15 min de routines par jour'];
    return { title: `📅 Votre semaine · J-${left - 1}`, body: `${parts.join(' · ')}.${theme ? ` Thème du mois : ${theme}.` : ''}`, tag: 'semaine' };
  }
  return null;
}

const md = mode(); if (!md) { console.log('Pas d\'envoi à cette heure-ci (Paris', P.hour + ' h).'); process.exit(0); }
if (process.env.DRY) { console.log(JSON.stringify(await build(md), null, 1)); process.exit(0); }
if (!process.env.MONGOLF_PUSH) { console.log('Secret MONGOLF_PUSH absent : activez les notifications dans Mon Golf (Réglages).'); process.exit(0); }
const cfg = JSON.parse(Buffer.from(process.env.MONGOLF_PUSH.trim(), 'base64url').toString('utf8'));
const msg = await build(md); if (!msg) { console.log('Rien à signaler (' + md + ').'); process.exit(0); }
msg.url = './';
try {
  const r = await webpush.sendNotification(cfg.s, JSON.stringify(msg), { TTL: md === 'pluie' ? 1800 : 6 * 3600, urgency: md === 'pluie' ? 'high' : 'normal',
    vapidDetails: { subject: 'https://gregguuus.github.io/Golf/', publicKey: cfg.pub, privateKey: cfg.priv } });
  console.log('Envoyé', md, r.statusCode, '·', msg.title);
} catch (e) {
  if (e.statusCode === 404 || e.statusCode === 410) console.log('Abonnement expiré : réactivez les notifications dans Mon Golf et recollez le code.');
  else console.log('Erreur d\'envoi', e.statusCode, e.body || e.message);
  process.exitCode = 1;
}
