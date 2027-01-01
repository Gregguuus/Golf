/* Coffre : vidéos, photos et PDF personnels chiffrés (AES-GCM) dans le dépôt.
   Format d'un fichier .enc : IV (12 octets) puis données chiffrées. La clé n'est jamais dans le dépôt :
   elle arrive par le lien privé (#v=…) ou par la fenêtre « coller le lien », puis reste sur l'appareil. */
(function () {
  const STORE = 'mg-vk';
  const ROOT = new URL('.', document.currentScript.src).href;
  const TYPES = { mp4: 'video/mp4', jpg: 'image/jpeg', pdf: 'application/pdf' };
  const cache = new Map();
  const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

  function readHash() {
    const m = location.hash.match(/[#&]v=([\w-]{43})/);
    if (!m) return false;
    try { localStorage.setItem(STORE, m[1]); } catch { return false; }
    history.replaceState(null, '', location.pathname + location.search);
    return true;
  }
  readHash();
  const key = () => { try { return localStorage.getItem(STORE); } catch { return null; } };

  // Renvoie une adresse blob: lisible par <video>, <img> ou un lien.
  function url(path) {
    if (cache.has(path)) return cache.get(path);
    const p = (async () => {
      const k = key();
      if (!k) throw new Error('nokey');
      const r = await fetch(ROOT + path + '.enc');
      if (!r.ok) throw new Error('http ' + r.status);
      const b = new Uint8Array(await r.arrayBuffer());
      const ck = await crypto.subtle.importKey('raw', b64u(k), 'AES-GCM', false, ['decrypt']);
      const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, ck, b.subarray(12));
      return URL.createObjectURL(new Blob([clear], { type: TYPES[path.split('.').pop()] }));
    })();
    cache.set(path, p);
    p.catch(() => cache.delete(path));
    return p;
  }

  function ask() {
    const t = prompt('Collez votre lien privé Mon Golf (il contient « #v= ») :');
    if (!t) return;
    const m = t.trim().match(/(?:v=)?([\w-]{43})$/);
    if (!m) return alert('Ce lien ne contient pas de clé valide.');
    try { localStorage.setItem(STORE, m[1]); } catch { return alert('Impossible d’enregistrer la clé sur cet appareil.'); }
    location.reload();
  }

  // Éléments à déchiffrer : data-v-src, data-v-poster, data-v-bg. Traités à l'approche de l'écran.
  async function fill(el) {
    const { vSrc, vPoster, vBg } = el.dataset;
    try {
      if (vPoster) el.poster = await url(vPoster);
      if (vSrc) el.src = await url(vSrc);
      if (vBg) el.style.backgroundImage = `url(${await url(vBg)})`;
    } catch (e) { el.dataset.vError = e.message; }
  }
  const io = new IntersectionObserver((entries) => entries.forEach((x) => { if (x.isIntersecting) { io.unobserve(x.target); fill(x.target); } }), { rootMargin: '400px' });
  const SEL = '[data-v-src],[data-v-poster],[data-v-bg]';
  function scan(root) {
    if (root.matches && root.matches(SEL)) io.observe(root);
    root.querySelectorAll && root.querySelectorAll(SEL).forEach((el) => io.observe(el));
  }
  new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach(scan))).observe(document.documentElement, { childList: true, subtree: true });
  scan(document);

  addEventListener('hashchange', () => { if (readHash()) location.reload(); });
  window.vault = { url, ask, hasKey: () => !!key() };
})();
