/* Mon Golf — Alertes UNIQUEMENT au golf.
   Rien n'est envoyé quand vous êtes ailleurs : tout part du GPS de l'iPhone.
   - Vous arrivez sur un parcours (GPS dans le périmètre du golf, ou ouverture par l'automatisation « Arrivée »)
     → notification de bienvenue : météo sur place, pluie dans l'heure, meilleur créneau, programme du jour.
   - Pendant que vous êtes sur le parcours, toutes les 5 minutes : alerte si la pluie arrive dans les 30 minutes,
     ou si les rafales deviennent fortes.
   - Vous quittez le golf → la surveillance s'arrête (et un résumé si vous avez joué).
   Notifications : appli ajoutée à l'écran d'accueil + autorisation (Apple, iOS 16.4+). Sinon : bandeau + vibration + son.
   Limite d'iOS : une appli web ne tourne pas écran verrouillé ; pendant la partie, Mon Golf garde l'écran allumé. */
'use strict';
const GA = { course: null, timer: null, lastRain: 0, lastGust: 0 };
const gaOn = () => db.settings.golfAlerts !== false;
async function gaNotify(title, body, tag) {
  try {
    if ('Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) {
      const r = await navigator.serviceWorker.ready; await r.showNotification(title, { body, icon: 'icon-192.png', tag, data: { url: './' } });
    }
  } catch {}
  toast(`${title} — ${body}`);
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch {}
}
async function gaMeteo(c) {
  const u = new URL('https://api.open-meteo.com/v1/forecast');
  Object.entries({ latitude: c.lat.toFixed(4), longitude: c.lon.toFixed(4), timezone: 'auto', wind_speed_unit: 'kmh', forecast_hours: 12,
    current: 'temperature_2m,wind_speed_10m,wind_gusts_10m,weather_code', hourly: 'precipitation_probability,wind_speed_10m,temperature_2m',
    minutely_15: 'precipitation', forecast_minutely_15: 8 }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u); if (!r.ok) throw new Error('météo'); return r.json();
}
const gaSlots = (m) => { const q = m.minutely_15, off = (m.utc_offset_seconds || 0) * 1000, now = Date.now();
  return q.time.map((t, i) => ({ at: Date.parse(t + ':00Z') - off, mm: q.precipitation[i] || 0 })).filter((x) => x.at >= now - 15 * 60e3); };
const hm = (ms) => { const d = new Date(ms); return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`; };
async function gaEnter(c) {
  if (!gaOn() || !c || (GA.course && GA.course.id === c.id)) return;
  GA.course = c; GA.lastRain = 0; GA.lastGust = 0;
  try {
    const m = await gaMeteo(c), cu = m.current, sl = gaSlots(m), wet = sl.slice(0, 5).find((x) => x.mm > 0.1);
    const h = m.hourly, now = Date.now(), hrs = h.time.map((t, i) => ({ at: Date.parse(t + ':00Z') - (m.utc_offset_seconds || 0) * 1000, p: h.precipitation_probability[i], w: h.wind_speed_10m[i] })).filter((x) => x.at > now - 3600e3).slice(0, 6);
    let best = null; for (let i = 0; i + 1 < hrs.length; i++) { const sc = hrs[i].p + hrs[i + 1].p + (hrs[i].w + hrs[i + 1].w) * 0.6; if (!best || sc < best.sc) best = { sc, at: hrs[i].at, p: Math.max(hrs[i].p, hrs[i + 1].p) }; }
    const plan = typeof weekPlan === 'function' ? weekPlan() : null, jd = typeof H === 'function' ? Math.max(0, Math.ceil((new Date(H().deadline) - new Date()) / 864e5)) : null;
    await gaNotify(`⛳ Bienvenue à ${c.name}`, `${Math.round(cu.temperature_2m)}°, vent ${Math.round(cu.wind_speed_10m)} km/h (rafales ${Math.round(cu.wind_gusts_10m)}). ${wet ? `☂︎ Pluie vers ${hm(wet.at)}.` : 'Pas de pluie dans l\'heure.'}${best && best.p > 20 ? ` Meilleur créneau : ${new Date(best.at).getHours()} h–${new Date(best.at).getHours() + 2} h.` : ''}${jd != null ? ` J-${jd}.` : ''}${plan && plan.mon && new Date().getDay() === 1 ? ' Lundi : Séance 1 au practice.' : ''}`, 'golf-arrivee');
    if (wet) GA.lastRain = Date.now();
  } catch { await gaNotify(`⛳ Bienvenue à ${c.name}`, 'Bonne partie ! (météo indisponible pour le moment)', 'golf-arrivee'); }
  clearInterval(GA.timer); GA.timer = setInterval(gaWatch, 5 * 60e3);
}
async function gaWatch() {
  const c = GA.course; if (!c || !gaOn()) return;
  try {
    const m = await gaMeteo(c), sl = gaSlots(m), now = Date.now(), soon = sl.filter((x) => x.at <= now + 35 * 60e3), dry = sl[0] && sl[0].mm <= 0.05, wet = soon.find((x) => x.mm > 0.1);
    if (wet && dry && now - GA.lastRain > 60 * 60e3) { GA.lastRain = now; const mm = Math.max(...soon.map((x) => x.mm)); gaNotify(`☂︎ ${mm < 0.5 ? 'Pluie faible' : mm < 2 ? 'Pluie' : 'Forte pluie'} vers ${hm(wet.at)}`, `À ${c.name}, dans moins de 35 minutes. Grips au sec, parapluie prêt.`, 'golf-pluie'); }
    if (m.current.wind_gusts_10m >= 45 && now - GA.lastGust > 90 * 60e3) { GA.lastGust = now; gaNotify('💨 Fortes rafales', `${Math.round(m.current.wind_gusts_10m)} km/h à ${c.name} : balles basses, un ou deux clubs de plus face au vent.`, 'golf-vent'); }
    if (m.current.weather_code >= 95) gaNotify('⛈️ Orage', `Orage à ${c.name} : quittez le parcours et mettez-vous à l'abri.`, 'golf-orage');
  } catch {}
}
function gaLeave(c) {
  if (!GA.course) return; clearInterval(GA.timer); GA.timer = null;
  const r = db.rounds.find((x) => x.date === isoDay() && x.courseKey === GA.course.id);
  if (gaOn() && r && typeof rStrokes === 'function') gaNotify(`🏁 Fin de partie à ${GA.course.name}`, `${rStrokes(r)} coups sur ${played(r).length} trous. Bravo ! Notez vos sensations dans le journal.`, 'golf-fin');
  GA.course = null;
}
/* Branchement sur la détection du golf par le GPS (app.js) */
const _detectHere = detectHere;
detectHere = function () { const prev = S.here; _detectHere(); if (S.here && (!prev || prev.id !== S.here.id)) gaEnter(S.here); else if (prev && !S.here) gaLeave(prev); };

function sheetAlerts() {
  const perm = 'Notification' in window ? Notification.permission : 'none', stand = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  openSheet(sheetHead('Alertes au golf') + `<div class="card pad legal">
    <p><b>Uniquement quand vous êtes au golf.</b> Chez vous ou ailleurs, Mon Golf ne vous envoie rien.</p>
    <ul style="margin:0;padding-left:20px;line-height:1.55">
      <li><b>À l'arrivée sur le parcours</b> : météo sur place, pluie dans l'heure, meilleur créneau, compte à rebours.</li>
      <li><b>Pendant la partie</b>, toutes les 5 min : pluie dans les 30 minutes, fortes rafales, orage.</li>
      <li><b>En partant</b> : votre score du jour, si vous avez joué.</li></ul></div>
    <div class="group plain mt"><div class="field"><label for="ga-on">Alertes au golf</label><span class="switch"><input type="checkbox" id="ga-on" ${gaOn() ? 'checked' : ''}><span></span></span></div></div>
    <div class="gh">Pour les recevoir en notification</div><div class="card pad legal">
      ${!stand ? '<p>1. Ajoutez Mon Golf à l\'écran d\'accueil (Safari → Partager → Sur l\'écran d\'accueil) et ouvrez-la depuis l\'icône.</p>' : ''}
      <p>${stand ? '1' : '2'}. Autorisez les notifications${perm === 'granted' ? ' : <b>c\'est fait ✓</b>' : '.'}</p>
      <p>${stand ? '2' : '3'}. Pour que tout parte <b>sans rien toucher</b> en arrivant : réglez l'ouverture automatique à Mont Griffon (automatisation « Arrivée » de l'iPhone).</p></div>
    <div class="btns">${perm !== 'granted' ? `<button class="btn" data-a="ga-perm" ${stand ? '' : 'disabled'}>Autoriser les notifications</button>` : ''}<button class="btn gray" data-a="auto-help">Régler l'ouverture automatique</button><button class="btn gray" data-a="ga-test">Essayer (comme si j'arrivais à Mont Griffon)</button></div>
    <p class="foot">Pendant la partie, gardez Mon Golf ouverte : l'iPhone met en pause les applis web écran verrouillé, et Mon Golf garde l'écran allumé pendant une partie.</p>`);
}
Object.assign(A, {
  'ga-sheet': () => { closeSheet(); setTimeout(sheetAlerts, 60); },
  'ga-perm': async () => { try { const p = await Notification.requestPermission(); toast(p === 'granted' ? 'Notifications autorisées' : 'Refusé : Réglages → Notifications → Mon Golf'); } catch {} sheetAlerts(); },
  'ga-test': () => { const c = (S.index || []).find((x) => x.id === 'r7743283'); GA.course = null; if (c) gaEnter(c); setTimeout(() => gaLeave(c), 1500); },
});
document.addEventListener('change', (e) => { if (e.target.id === 'ga-on') { db.settings.golfAlerts = e.target.checked; save(); if (!e.target.checked) { clearInterval(GA.timer); GA.course = null; } } });
