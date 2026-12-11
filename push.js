/* Mon Golf — Notifications automatiques (Web Push), même quand l'appli est fermée.
   D'après la documentation d'Apple/WebKit (« Web Push for Web Apps on iOS and iPadOS », iOS 16.4+) :
   - l'appli doit être ajoutée à l'écran d'accueil (manifeste en « standalone ») ;
   - l'autorisation se demande au toucher d'un bouton ;
   - chaque message reçu doit afficher une notification ; la pastille sur l'icône (Badging API) est permise.
   L'envoi est fait gratuitement par GitHub Actions (.github/workflows/notify.yml), à heures fixes, heure de Paris.
   Pas de serveur : l'iPhone crée lui-même sa paire de clés d'envoi (VAPID) ; le « code » à coller une fois
   dans les secrets du dépôt GitHub contient l'abonnement et la clé privée d'envoi. */
'use strict';
const B64U = { enc: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0)) };
const PUSH_SECRET_URL = 'https://github.com/Gregguuus/golf/settings/secrets/actions/new';
const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const pushState = () => (db.settings.push ||= {});
async function pushEnable() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return toast(isStandalone() ? 'Notifications non disponibles sur cet iPhone (iOS 16.4 minimum)' : 'Ajoutez d\'abord Mon Golf à l\'écran d\'accueil');
  const perm = await Notification.requestPermission(); // au toucher du bouton (exigence iOS)
  if (perm !== 'granted') return toast('Notifications refusées : Réglages → Notifications → Mon Golf');
  const reg = await navigator.serviceWorker.ready;
  // Paire de clés d'envoi propre à votre iPhone (ECDSA P-256, norme VAPID)
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const pub = await crypto.subtle.exportKey('raw', kp.publicKey), jwk = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe();
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: new Uint8Array(pub) });
  const code = B64U.enc(new TextEncoder().encode(JSON.stringify({ s: sub.toJSON(), pub: B64U.enc(pub), priv: jwk.d, v: 1 })));
  Object.assign(pushState(), { code, at: Date.now() }); save();
  reg.showNotification('Mon Golf', { body: 'Les notifications sont activées. Dernière étape : collez votre code dans GitHub (une seule fois).', icon: 'icon-192.png', tag: 'mg-test' });
  sheetPush();
}
function sheetPush() {
  const st = pushState(), stand = isStandalone();
  openSheet(sheetHead('Notifications') + `<div class="card pad legal">
    <p><b>Ce que vous recevrez, sans rien faire :</b></p>
    <ul style="margin:0;padding-left:20px;line-height:1.55">
      <li><b>Chaque matin à 7 h 30</b> : la météo à Mont Griffon, le meilleur créneau pour jouer, le jour J-…, ce qui est prévu aujourd'hui (séance, routines).</li>
      <li><b>Le week-end, de 8 h à 19 h</b> : une alerte si la pluie arrive dans l'heure à Mont Griffon.</li>
      <li><b>Le dimanche à 19 h 30</b> : le programme de la semaine qui vient.</li></ul></div>
    ${!stand ? `<div class="gh">Étape 1 : installer l'appli</div><div class="card pad legal"><p>Apple n'envoie de notifications qu'aux applis web <b>ajoutées à l'écran d'accueil</b>. Dans Safari : bouton <b>Partager</b> → <b>Sur l'écran d'accueil</b> → <b>Ajouter</b>. Puis ouvrez Mon Golf depuis l'icône et revenez ici.</p></div>` : ''}
    <div class="gh">${stand ? 'Étape 1' : 'Étape 2'} : autoriser</div>
    <div class="btns"><button class="btn" data-a="push-on" ${stand ? '' : 'disabled'}>${st.code ? 'Réactiver les notifications' : 'Activer les notifications'}</button></div>
    ${st.code ? `<div class="gh">Dernière étape : une seule fois, 30 secondes</div><div class="card pad legal"><ol style="margin:0;padding-left:20px;line-height:1.6">
      <li>Touchez <b>Copier mon code</b>.</li>
      <li>Touchez <b>Ouvrir GitHub</b> (connecté à votre compte).</li>
      <li>Dans « Name », écrivez <b>MONGOLF_PUSH</b>. Dans « Secret », collez le code. Touchez <b>Add secret</b>.</li></ol>
      <p class="foot" style="margin:8px 0 0">Le code reste privé : seuls les envois de GitHub pour votre dépôt peuvent le lire. Il ne sert qu'à vous envoyer vos notifications.</p></div>
      <div class="btns two"><button class="btn" data-a="push-copy">Copier mon code</button><a class="btn gray" href="${PUSH_SECRET_URL}" target="_blank" rel="noopener">Ouvrir GitHub</a></div>
      <div class="btns"><button class="btn gray" data-a="push-test">Tester une notification ici</button></div>` : ''}`);
}
Object.assign(A, {
  'push-sheet': () => { closeSheet(); setTimeout(sheetPush, 60); },
  'push-hide': () => { db.settings.pushHide = true; save(); render(); },
  'push-on': () => pushEnable().catch((e) => toast('Échec : ' + (e.message || e))),
  'push-copy': async () => { const c = pushState().code; try { await navigator.clipboard.writeText(c); toast('Code copié'); } catch { prompt('Copiez ce code :', c); } },
  'push-test': async () => { const r = await navigator.serviceWorker.ready; r.showNotification('⛳ Mon Golf', { body: 'Test réussi : c\'est à ça que ressembleront vos notifications du matin.', icon: 'icon-192.png', tag: 'mg-test', data: { url: './' } }); },
});
