'use strict';
const $ = (s) => document.querySelector(s);
const lis = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const ecris = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let DATA, h = 18, jour, [fuel, conso] = lis('essence', [1.81, 6]), debut = lis('lundis-off', '');
const jt = (iso) => new Date(iso + 'T12:00:00Z');
const fmt = (iso, o) => jt(iso).toLocaleDateString('fr-FR', { ...o, timeZone: 'UTC' });
// Rotation : 4 lundis off puis 4 lundis travaillés, à partir du lundi choisi
const estOff = (iso) => {
  if (!debut || jt(iso).getUTCDay() !== 1) return false;
  const n = Math.round((jt(iso) - jt(debut)) / 6048e5);
  return ((n % 8) + 8) % 8 < 4;
};
const eur = (x) => x.toFixed(2).replace('.', ',') + ' €';
const hh = (t) => t.replace(':', ' h ');
const dates = () => [...new Set(DATA.releves.map((r) => r.date))].filter((d) => d >= new Date().toISOString().slice(0, 10)).sort();
const defaut = () => dates().find(estOff) || dates()[0];

function carte(g, r, i) {
  const trajet = 2 * g.km * conso / 100 * fuel;
  const limite = g.trous === 18 ? '12:30' : '14:30';
  const ok = (r.creneaux || []).filter((c) => c.heure <= limite);
  if (!ok.length) {
    const pourquoi = r.erreur ? 'Non lu au dernier relevé' : r.creneaux.length ? 'Seulement des départs trop tardifs' : 'Pas de départ en ligne';
    return `<article class="vide"><h2>${g.nom}</h2><p class="meta">${pourquoi} · <a href="${r.url}" target="_blank" rel="noopener">vérifier</a></p></article>`;
  }
  const min = Math.min(...ok.map((c) => c.p)), au = ok.filter((c) => c.p === min);
  const compte = {}; ok.forEach((c) => { compte[c.p] = (compte[c.p] || 0) + 1; });
  const courant = +Object.keys(compte).sort((a, b) => compte[b] - compte[a])[0];
  const quand = au.length === 1 ? `Départ à ${hh(au[0].heure)} seulement` : `${au.length} départs, dès ${hh(au[0].heure)}`;
  return `<article class="${i === 0 ? 'best' : ''}"><div class="top"><div>${i === 0 ? '<span class="tag">Le moins cher</span>' : ''}<h2>${g.nom}</h2></div>
    <div class="prix"><small>tout compris</small>${Math.round(min + trajet)} €</div></div>
    <p class="meta">Green fee ${min} € + essence ${eur(trajet)}<br>${quand}${courant > min ? ` · autres départs : ${courant} €` : ''}</p>
    <a class="go" href="${r.url}" target="_blank" rel="noopener">Réserver en ligne</a></article>`;
}
function dessine() {
  document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.h === h)));
  $('#dates').innerHTML = dates().map((d) => `<button data-d="${d}" class="${estOff(d) ? 'off' : ''}" aria-pressed="${d === jour}"><small>${estOff(d) ? 'LUNDI OFF' : fmt(d, { weekday: 'short' })}</small>${fmt(d, { day: 'numeric', month: 'short' })}</button>`).join('');
  const prix = (g, r) => { const l = (r.creneaux || []).filter((c) => c.heure <= (g.trous === 18 ? '12:30' : '14:30')); return l.length ? Math.min(...l.map((c) => c.p)) + 2 * g.km * conso / 100 * fuel : 1e9; };
  $('#list').innerHTML = DATA.golfs.filter((g) => g.trous === h)
    .map((g) => [g, DATA.releves.find((r) => r.golf === g.id && r.date === jour)]).filter(([, r]) => r)
    .sort((a, b) => prix(...a) - prix(...b)).map(([g, r], i) => carte(g, r, i)).join('');
}
function reglages() {
  const lundis = dates().filter((d) => jt(d).getUTCDay() === 1);
  const choix = debut && !lundis.includes(debut) ? [debut, ...lundis] : lundis;
  $('#debut').innerHTML = '<option value="">À choisir</option>' + choix.map((d) => `<option value="${d}" ${d === debut ? 'selected' : ''}>${fmt(d, { day: 'numeric', month: 'long', year: 'numeric' })}</option>`).join('');
  $('#fuel').value = fuel; $('#conso').value = conso;
  if (!debut) $('.reg').open = true;
}
$('.seg').onclick = (e) => { const b = e.target.closest('button'); if (b) { h = +b.dataset.h; dessine(); } };
$('#dates').onclick = (e) => { const b = e.target.closest('button'); if (b) { jour = b.dataset.d; dessine(); } };
$('#debut').onchange = (e) => { debut = e.target.value; ecris('lundis-off', debut); jour = defaut(); dessine(); };
for (const id of ['fuel', 'conso']) $('#' + id).oninput = (e) => {
  const v = parseFloat(e.target.value); if (!(v > 0)) return;
  if (id === 'fuel') fuel = v; else conso = v; ecris('essence', [fuel, conso]); dessine();
};
fetch('prix/prix.json', { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((d) => {
  DATA = d; jour = defaut();
  const age = (Date.now() - new Date(d.releve)) / 36e5;
  $('#maj').textContent = `Relevé le ${new Date(d.releve).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}${age > 36 ? ' · ATTENTION : relevé ancien' : ''}`;
  reglages(); dessine();
}).catch(() => { $('#maj').textContent = 'Prix indisponibles pour le moment. Réessayez avec du réseau.'; });
