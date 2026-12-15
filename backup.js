/* Mon Golf — sauvegarde automatique dans un dépôt GitHub privé (gratuit).
   Jeton et dépôt restent sur l'appareil (clé 'mg-bk', hors des données exportées). */
const BK = { get cfg() { try { return JSON.parse(localStorage.getItem('mg-bk') || 'null'); } catch { return null; } },
  set cfg(v) { localStorage.setItem('mg-bk', JSON.stringify(v)); }, timer: null, busy: false };
const bkApi = (c, path, opt = {}) => fetch(`https://api.github.com/repos/${c.repo}/contents/${path}`, Object.assign({ headers: { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json' } }, opt));
const bkB64 = (s) => btoa(unescape(encodeURIComponent(s)));
const bkUnb64 = (s) => decodeURIComponent(escape(atob(s.replace(/\n/g, ''))));
async function bkPush(manual) {
  const c = BK.cfg; if (!c || BK.busy) return; BK.busy = true;
  try {
    const cur = await bkApi(c, 'mon-golf.json'); const sha = cur.ok ? (await cur.json()).sha : undefined;
    const r = await bkApi(c, 'mon-golf.json', { method: 'PUT', body: JSON.stringify({ message: 'Sauvegarde ' + new Date().toISOString().slice(0, 16), content: bkB64(JSON.stringify(db)), sha }) });
    if (!r.ok) throw new Error(r.status);
    c.last = new Date().toISOString(); BK.cfg = c; if (manual) toast('Sauvegarde envoyée');
  } catch (e) { if (manual) toast('Sauvegarde impossible : vérifiez le jeton et le dépôt'); }
  BK.busy = false;
}
const _save0 = save;
save = function () { _save0.apply(this, arguments); if (BK.cfg) { clearTimeout(BK.timer); BK.timer = setTimeout(() => bkPush(false), 8000); } };
function sheetBackup() {
  const c = BK.cfg || {};
  openSheet(sheetHead('Sauvegarde automatique') + `<div class="pad"><p class="foot" style="margin:0 0 12px">Chaque modification est copiée toute seule dans un dépôt GitHub privé. Si l'app est supprimée, vous retrouvez tout en la restaurant.</p>
    <div class="group plain"><div class="field col"><label class="lbl-sm" style="margin:0">Dépôt privé (ex. Gregguuus/golf-donnees)</label><input id="bk-repo" value="${esc(c.repo || 'Gregguuus/golf-donnees')}" autocapitalize="off" autocorrect="off" spellcheck="false"></div>
    <div class="field col"><label class="lbl-sm" style="margin:0">Jeton GitHub (droit « Contents » en lecture-écriture sur ce dépôt)</label><input id="bk-token" type="password" value="${esc(c.token || '')}" autocapitalize="off" autocorrect="off" spellcheck="false"></div></div>
    <p class="foot">${c.last ? 'Dernière sauvegarde : ' + new Date(c.last).toLocaleString('fr-FR') : 'Aucune sauvegarde pour le moment.'}</p>
    <button class="btn" data-a="bk-save" style="width:100%;margin-top:8px">Activer et sauvegarder</button>
    <button class="btn gray" data-a="bk-restore" style="width:100%;margin-top:8px">Restaurer la dernière sauvegarde</button></div>`);
}
const bkRead = () => ({ repo: $('#bk-repo').value.trim(), token: $('#bk-token').value.trim() });
Object.assign(A, {
  'bk-sheet': sheetBackup,
  'bk-save': async () => { const c = bkRead(); if (!c.repo || !c.token) return toast('Renseignez le dépôt et le jeton'); BK.cfg = c; await bkPush(true); sheetBackup(); },
  'bk-restore': async () => {
    const c = bkRead(); if (!c.repo || !c.token) return toast('Renseignez le dépôt et le jeton');
    try { const r = await bkApi(c, 'mon-golf.json'); if (!r.ok) throw 0; const d = JSON.parse(bkUnb64((await r.json()).content));
      if (!confirm('Remplacer les données actuelles par la dernière sauvegarde ?')) return;
      BK.cfg = c; localStorage.setItem(KEY, JSON.stringify(d)); load(); save(); closeSheet(); render(); toast('Sauvegarde restaurée'); }
    catch { toast('Aucune sauvegarde trouvée'); }
  },
});

/* Configuration en un lien : https://…/Golf/#bk=depot|jeton — le lien est lu une fois puis effacé de la barre d'adresse */
(function () {
  const m = location.hash.match(/^#bk=([^|]+)\|(.+)$/); if (!m) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch {}
  BK.cfg = { repo: decodeURIComponent(m[1]), token: decodeURIComponent(m[2]) };
  setTimeout(() => bkPush(true).then(() => { if (typeof render === 'function') render(); }), 1200);
})();
