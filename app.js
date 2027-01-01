'use strict';
/* Naab V2 — l'appli. Données : script Google (accueil, seance, resume, photo, ecrire, ecrire_objectifs). */

// ---------- Branchement : lien magique #u=…&j=… (la partie après # ne part jamais sur le réseau) ----------
function urlScriptValide(u) {
  return /^https:\/\/script\.google\.com\/macros\/s\/|^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(String(u || '').trim());
}
(function () {
  if (!location.hash) return;
  const p = new URLSearchParams(location.hash.slice(1)), u = p.get('u'), j = p.get('j');
  if (u && j && urlScriptValide(u)) {
    localStorage.setItem('naab_url', u.trim());
    localStorage.setItem('naab_jeton', j.trim());
    sessionStorage.removeItem('naab_demo');
  }
  history.replaceState(null, '', location.pathname + location.search);
})();
const PARAMS = new URLSearchParams(location.search);
let DEMO = PARAMS.has('demo') || sessionStorage.getItem('naab_demo') === '1';
const VERSION = '3.0 · 22/12/2026';
const reglages = () => ({ url: localStorage.getItem('naab_url') || '', jeton: localStorage.getItem('naab_jeton') || '' });
const branche = () => DEMO || !!(reglages().url && reglages().jeton);
const CLE = k => (DEMO ? 'demo_' : 'naab_') + k;

// ---------- Petits outils ----------
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fr = (n, d = 1) => n == null || isNaN(n) ? '–' : (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('fr-FR', { maximumFractionDigits: d });
const kg1 = n => n == null || isNaN(n) ? '–' : n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const ent = n => n == null || isNaN(n) ? '–' : Math.round(n).toLocaleString('fr-FR');
const signe = (n, d = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + fr(Math.abs(n), d);
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const JC = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MC = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const deIso = t => { const [a, m, j] = t.split('-').map(Number); return new Date(a, m - 1, j, 12); };
const joli = t => { const d = deIso(t); return JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()]; };
const court = t => { const d = deIso(t); return d.getDate() + ' ' + MC[d.getMonth()]; };
const moisAn = t => { const d = deIso(t); return MC[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2); };
const decaler = (t, n) => { const d = deIso(t); d.setDate(d.getDate() + n); return iso(d); };
const ecartJours = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5);
const lundiDe = t => { const d = deIso(t); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
let AUJ = iso(new Date());
const nombre = v => { const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
const cle = n => String(n).replace(/^\+\s*/, '').trim().toLowerCase().replace(/\s+/g, ' ');
const famille = n => cle(n).replace(/\s*\+.*$/, '');
const nomCourt = n => String(n || '').replace(/\s*\+\s*augmentation.*/i, '').replace(/Renfo \+ Thai/i, 'Renfo + thaï').replace(/^rest$/i, 'Repos').trim();
const moyenne = l => { const v = l.filter(x => x != null && !isNaN(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const lire = k => { try { return JSON.parse(localStorage.getItem(CLE(k)) || 'null'); } catch (e) { return null; } };
const garder = (k, v) => {
  const t = JSON.stringify(v);
  try { localStorage.setItem(CLE(k), t); return true; } catch (e) { }
  // Mémoire du téléphone pleine : on jette les vieilles copies de séances (relisibles en ligne), jamais les séries en attente.
  try {
    const pre = CLE('seance_'), auj = CLE('seance_' + iso(new Date()));
    Object.keys(localStorage).filter(c => c.startsWith(pre) && c !== auj && c !== CLE(k)).forEach(c => localStorage.removeItem(c));
    localStorage.setItem(CLE(k), t); return true;
  } catch (e) { return false; }
};
let toastMinuteur = null;
function toast(t, annuler) {
  const el = $('#toast'); el.textContent = t;
  if (annuler) { const b = document.createElement('button'); b.className = 'annuler'; b.textContent = 'Annuler'; b.onclick = () => { el.classList.remove('visible'); annuler(); }; el.appendChild(b); }
  el.classList.add('visible'); clearTimeout(toastMinuteur); toastMinuteur = setTimeout(() => el.classList.remove('visible'), annuler ? 5000 : 2800);
}
// Retour tactile : moteur de l'iPhone par le pont `naabNatif` (iOS ignore navigator.vibrate), vibreur ailleurs.
function tactile(type) { try { window.webkit?.messageHandlers?.naabNatif?.postMessage({ cmd: 'tactile', type }); } catch (e) { } }
function vibrer(ms) {
  tactile(Array.isArray(ms) ? (ms[0] >= 100 ? 'alerte' : 'succes') : ms >= 20 ? 'moyen' : 'leger');
  try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { }
}
const libKg = p => { const t = String(p ?? '').trim(); return !t ? '' : /^[\d.,]+$/.test(t) ? ' × ' + t + ' kg' : ' × ' + t; };
// iOS n'applique l'état « appuyé » (:active) que si la page écoute le toucher.
document.addEventListener('touchstart', () => { }, { passive: true });
document.addEventListener('click', e => {
  if (e.target.closest('#onglets button,.segments button,.jour,.navjour button,.pas button,.effort button')) tactile('selection');
  else if (e.target.closest('.btn,.ensuite,.ligne-exo,.tuile,.carte-clic,.force,.aj-btn,.repos')) tactile('leger');
}, true);

// ---------- Le ton : des vraies phrases, courtes, comme un pote à la salle ----------
const TON = {
  monter: ['Tu as tout validé la dernière fois. On charge.', 'Barre plus lourde, même exécution.', 'Tu es prêt pour plus lourd. Vas-y.', 'On monte. Gaine et envoie.'],
  garder: ['Une rep de plus que la dernière fois.', 'Va chercher la rep en plus.', 'La dernière rep, c\'est celle qui compte.', 'Même poids, une rep de mieux.'],
  signaler: ['Ça coince en ce moment. Une rep de plus, juste une.', 'Reste patient, ça va débloquer.', 'Prends tout ton repos et envoie.'],
  lourd: ['Plus lourd que la dernière fois. Reste propre.'],
  serie: ['Propre', 'Solide', 'Bien envoyé', 'Ça passe'],
  repos: ['Repos fini. À toi.', 'C\'est reparti.', 'Allez, on y retourne.'],
  fini: ['Exo plié. Au suivant.', 'C\'est fait. Au suivant.'],
  seance: ['Séance pliée', 'Gros boulot', 'C\'est dans la boîte']
};
const phrase = (quoi, graine) => { const l = TON[quoi], t = String(graine); let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return l[h % l.length]; };

// ---------- Appels au script Google ----------
async function appel(action, donnees = {}) {
  if (DEMO) return DEMO_API(action, donnees);
  const r = reglages();
  if (!r.url || !r.jeton) throw new Error('pas branché');
  // Lectures : 25 s maximum, puis message clair + Réessayer (plus jamais d'écran qui tourne dans le vide).
  // Écritures : 90 s (une photo de bilan peut être longue à envoyer).
  const lecture = LECTURES.has(action), ctrl = new AbortController();
  const minut = setTimeout(() => ctrl.abort(), lecture ? 25e3 : 90e3);
  let txt;
  try {
    const rep = await fetch(r.url, { method: 'POST', body: JSON.stringify(Object.assign({ action, jeton: r.jeton }, donnees)), signal: ctrl.signal });
    txt = await rep.text();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Le script Google met trop de temps à répondre');
    throw new Error(navigator.onLine ? 'Le script Google ne répond pas' : 'Pas de réseau');
  } finally { clearTimeout(minut); }
  let json;
  try { json = JSON.parse(txt); } catch (e) { throw new Error('Google a renvoyé une erreur au lieu de tes données'); }
  if (json.erreur) { const er = new Error(json.erreur); er.serveur = true; throw er; }
  return json;
}
const LECTURES = new Set(['accueil', 'seance', 'resume', 'onglet', 'photo', 'rechercher_aliment', 'infos_semaine', 'test']);

// ---------- File d'attente (pas de réseau à la salle) ----------
// Règle : une série est d'abord écrite DANS LE TÉLÉPHONE, puis envoyée. Un seul envoi à la fois, dans l'ordre ; elle ne quitte
// la file qu'une fois confirmée par la V2.7. Appli fermée, réseau coupé, deux ✓ rapides : rien ne se perd ni ne se croise.
const file = () => lire('file') || [];
const ecrireFile = f => { if (!garder('file', f)) toast('Mémoire du téléphone pleine : garde l\'appli ouverte jusqu\'au retour du réseau'); afficherSync(); };
const cleEnvoi = x => (x._action || 'ecrire') + '|' + x.date + '|' + (x.ligne ?? '');
const attentes = {}, derniersEnvois = {};
let nEnvoi = 0, fileEnCours = null, fileBloquee = false, relanceFile = null;
function afficherSync() {
  const n = file().length, el = $('#seance-sync'), bloque = n && (fileBloquee || !navigator.onLine);
  el.textContent = bloque ? 'Hors ligne. Tes séries sont gardées ici.' : '';
  el.classList.toggle('attente', !!bloque);
  try { if (SEANCE && !feuilleOuverte && $('#liste-exos .ligne-exo')) dessinerSeance(); } catch (e) { }
}
function statutEnvoi(S, e, ok) {
  if (file().some(x => x.date === S.date && x.ligne === e.ligne)) return fileBloquee || !navigator.onLine ? '<span class="envoi attente">gardé, partira au retour du réseau</span>' : '';
  return '';
}
function mettreEnFile(envoi, action) {
  const x = Object.assign({}, envoi, { _id: Date.now() + '-' + (++nEnvoi) }); if (action) x._action = action;
  const p = new Promise(ok => { attentes[x._id] = ok; });
  ecrireFile([...file(), x]); viderFile();
  return p;
}
const finirEnvoi = (id, res) => { const ok = attentes[id]; delete attentes[id]; if (ok) ok(res); return !!ok; };
function viderFile() {
  if (fileEnCours) return fileEnCours;
  fileEnCours = travaillerFile().catch(() => { fileBloquee = true; }).then(() => { fileEnCours = null; afficherSync(); if (file().length && !fileBloquee) return viderFile(); });
  return fileEnCours;
}
async function travaillerFile() {
  clearTimeout(relanceFile);
  if (file().some(x => !x._id)) garder('file', file().map((x, k) => x._id ? x : Object.assign(x, { _id: 'ancien-' + k + '-' + Date.now() })));
  for (;;) {
    const f = file(); if (!f.length) { fileBloquee = false; return; }
    const x = f[0], plusRecent = f.findIndex((y, k) => k && cleEnvoi(y) === cleEnvoi(x));
    if (plusRecent > 0) { f[plusRecent] = Object.assign({}, x, f[plusRecent]); garder('file', f.slice(1)); finirEnvoi(x._id, { remplace: true }); continue; }
    const envoi = Object.assign({}, x); ['_id', '_action', '_essais'].forEach(k => delete envoi[k]);
    const sortir = () => garder('file', file().filter(y => y._id !== x._id));
    try {
      const rep = await appel(x._action || 'ecrire', envoi);
      derniersEnvois[cleEnvoi(x)] = { x, t: Date.now() }; sortir(); fileBloquee = false; finirEnvoi(x._id, { ok: true, r: rep });
    } catch (e) {
      const essais = (x._essais || 0) + 1;
      if (/refuse|introuvable|change|reconnue|branché/.test(e.message) || (e.serveur && essais >= 5)) {
        sortir(); garder('rejets', [...(lire('rejets') || []), { x, erreur: e.message, t: Date.now() }].slice(-20));
        if (!finirEnvoi(x._id, { refus: e.message })) toast('V2.7 : ' + e.message);
        continue;
      }
      garder('file', file().map(y => y._id === x._id ? Object.assign(y, { _essais: essais }) : y));
      fileBloquee = true; Object.keys(attentes).forEach(id => finirEnvoi(id, { attente: true }));
      relanceFile = setTimeout(viderFile, 20e3);
      return;
    }
  }
}
// Une lecture de la V2.7 ne doit jamais effacer à l'écran ce qui attend encore (ou vient juste de partir pendant la lecture).
function avecFile(S, debut) {
  if (!S || !S.exercices) return S;
  const recents = Object.values(derniersEnvois).filter(v => v.t >= (debut || Infinity)).map(v => v.x), local = lire('seance_' + S.date);
  [...recents, ...file()].forEach(x => {
    if (x.date !== S.date) return;
    if (x._action === 'ecrire_bas') { if (S.bas && local?.bas) S.bas = local.bas; return; }
    const e = S.exercices.find(y => y.ligne === x.ligne && cle(y.nom) === cle(x.nom)); if (!e) return;
    ['rep', 'poids', 'remarque', 'rpe'].forEach(k => { if (x[k] != null) e[k] = x[k]; });
    if (/\d/.test(x.rep || '')) e.barre = false;
    if (e.boxe) { const l = local?.exercices?.find(y => y.ligne === x.ligne); if (l) { e.statut_boxe = l.statut_boxe; e.type_boxe = l.type_boxe; } }
  });
  return S;
}
window.addEventListener('online', () => { bandeau(''); viderFile(); if (branche()) charger(); });
window.addEventListener('offline', () => { afficherSync(); bandeau('Hors ligne. Tes séries restent dans le téléphone.'); setTimeout(() => bandeau(''), 4000); });
function bandeau(t) { const b = $('#reseau'); b.textContent = t; b.classList.toggle('visible', !!t); }

// ---------- Navigation (chaque onglet garde sa position, comme sur iOS) ----------
const ONGLETS = ['accueil', 'seance', 'progres', 'nutrition'];
let ecranActuel = null; const positions = {};
function aller(nom, ancre) {
  if (ecranActuel) positions[ecranActuel] = window.scrollY;
  $$('.ecran').forEach(e => e.classList.toggle('actif', e.id === 'e-' + nom));
  $$('#onglets button').forEach(b => b.classList.toggle('actif', b.dataset.e === nom));
  $('#onglets').classList.toggle('cache', !ONGLETS.includes(nom));
  if (ONGLETS.includes(nom)) $('#onglets').style.setProperty('--i', ONGLETS.indexOf(nom));
  ecranActuel = nom; majReposMini();
  if (ancre) { const el = document.getElementById(ancre), v = el && (el.matches('details') ? el : el.closest('details')); if (v) v.open = true; }
  if (ancre) requestAnimationFrame(() => document.getElementById(ancre)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  else window.scrollTo(0, positions[nom] || 0);
  if (nom === 'seance') chargerSeance(jourChoisi);
  if (nom === 'progres') dessinerProgres();
  if (nom === 'nutrition') dessinerNutrition();
  if (nom === 'reglages') dessinerReglages();
}
window.naabAller = (nom, ancre) => { if (ONGLETS.includes(nom) || nom === 'reglages') aller(nom, ancre); };
$$('#onglets button').forEach(b => b.onclick = () => { if (b.dataset.e === ecranActuel) window.scrollTo({ top: 0, behavior: 'smooth' }); else aller(b.dataset.e); });
document.addEventListener('click', e => {
  const obj = e.target.closest('[data-ouvrir-obj]');
  if (obj) { e.preventDefault(); ouvrirObjectifs(); return; }
  const b = e.target.closest('[data-aller]');
  if (b) aller(b.dataset.aller, b.dataset.ancre);
});
$('#r-lucas').onclick = () => ouvrirFinSemaineLucas(lundiLucasDefaut());
document.addEventListener('toggle', e => { if (e.target.id === 'pli-photos' && e.target.open) dessinerPhotos(); }, true);
$('#b-reglages').onclick = () => aller('reglages');
$('#b-objectifs').onclick = () => ouvrirObjectifs();
$('#b-nouveau-bilan').onclick = () => ouvrirNouveauBilan('mens');

// ---------- Données & Cibles (compatibles cache v5 et backend v6) ----------
let A = null, R = null, jourChoisi = AUJ;
function ciblesActuelles() {
  const ac = A?.nutrition?.cibles || {};
  const kcal = +(ac.kcal || R?.cible_kcal || A?.nutrition?.cible || 2450);
  const pas = +(ac.pas || R?.cible_pas || 10000);
  const m = ac.macros || R?.cible_macros || null;
  const macros = m && (m.p || m.g || m.l) ? { p: +m.p || 0, g: +m.g || 0, l: +m.l || 0 } : null;
  return { kcal, pas, macros };
}
function pesees() {
  const m = new Map();
  (R?.poids || []).forEach(([d, kg]) => m.set(d, kg));
  (A?.nutrition?.jours || []).forEach(j => { if (j.kg) m.set(j.date, j.kg); });
  return [...m.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1);
}
function joursNutri() {
  const m = new Map();
  (R?.nutrition || []).forEach(r => {
    const [d, kcal, pas, p, g, l] = r;
    m.set(d, { date: d, kcal: kcal ?? null, pas: pas ?? null, p: p ?? null, g: g ?? null, l: l ?? null });
  });
  (A?.nutrition?.jours || []).forEach(j => {
    const prev = m.get(j.date) || { date: j.date };
    m.set(j.date, {
      date: j.date,
      kg: j.kg ?? prev.kg ?? null,
      kcal: j.kcal ?? prev.kcal ?? null,
      pas: j.pas ?? prev.pas ?? null,
      p: j.p ?? prev.p ?? null,
      g: j.g ?? prev.g ?? null,
      l: j.l ?? prev.l ?? null
    });
  });
  return [...m.values()].sort((a, b) => a.date < b.date ? -1 : 1);
}
function rythmePoidsMois() {
  const p = pesees();
  const rp = R?.poids || [];
  const kgRef = rp.length ? rp[rp.length - 1][2] : (p.length ? p[p.length - 1][1] : null);
  if (R?.energie?.pct_par_mois != null && kgRef != null) return R.energie.pct_par_mois * kgRef / 100;
  if (rp.length >= 8) {
    const der = rp[rp.length - 1], cibleD = decaler(der[0], -28);
    const anc = rp.reduce((best, x) => Math.abs(ecartJours(x[0], cibleD)) < Math.abs(ecartJours(best[0], cibleD)) ? x : best, rp[0]);
    const nj = ecartJours(anc[0], der[0]);
    if (nj >= 14) return (der[2] - anc[2]) / nj * 30.44;
  }
  return null;
}

// État du chargement de chaque bloc de données : 'attente' | 'ok' | message d'erreur.
// Un écran sans copie locale affiche un message clair + Réessayer au lieu de tourner dans le vide.
const ETAT = { accueil: 'attente', resume: 'attente' };
let chargeEnCours = null, chargeJour = '', chargeDebut = 0, chargeNum = 0, relanceCharge = null, echecsCharge = 0;
function boiteErreur(msg, ou) {
  return `<div class="vide-etat" style="grid-column:1/-1"><span class="main-ecrite">${navigator.onLine ? 'Pas pu charger.' : 'Pas de réseau.'}</span>${esc(msg)}<br><button type="button" class="btn second mini" style="margin:12px auto 0" data-reessayer="${ou || ''}">Réessayer</button></div>`;
}
document.addEventListener('click', e => { const b = e.target.closest('[data-reessayer]'); if (b) { b.disabled = true; b.textContent = 'Chargement…'; charger(true); } });
// Le téléphone garde chaque séance consultée : on oublie celles de plus de 90 jours (la mémoire locale est limitée).
function purgerVieillesSeances() {
  try {
    const limite = decaler(AUJ, -90), pre = CLE('seance_');
    Object.keys(localStorage).forEach(k => { const m = k.startsWith(pre) && k.match(/(\d{4}-\d\d-\d\d)$/); if (m && m[1] < limite) localStorage.removeItem(k); });
  } catch (e) { }
}
function charger(force) {
  // Bug du 01/01/2027 : une lecture figée (iPhone verrouillé) bloquait toutes les suivantes, même le lendemain.
  // On n'attend une lecture déjà partie que si elle est récente ET du même jour ; une vieille réponse n'écrase jamais une neuve.
  if (chargeEnCours && !force && chargeJour === AUJ && Date.now() - chargeDebut < 26e3) return chargeEnCours;
  const num = ++chargeNum, jourLu = AUJ; chargeJour = AUJ; chargeDebut = Date.now(); clearTimeout(relanceCharge);
  A = A || lire('accueil'); R = R || lire('resume');
  if (A) dessinerAccueil();
  if (ecranActuel === 'progres') dessinerProgres();
  if (ecranActuel === 'nutrition') dessinerNutrition();
  ETAT.accueil = ETAT.resume = 'attente';
  if (!A || A.aujourdhui !== AUJ || Date.now() - new Date(A.lu_le || 0) > 5 * 60e3) $('#maj').textContent = 'Mise à jour depuis tes fichiers…';
  if (!A) $('#salut').textContent = 'Salut Naab.';
  const debutLecture = Date.now();
  const pA = appel('accueil', force ? { date: jourLu, forcer: true } : { date: jourLu }).then(x => {
    if (num !== chargeNum || jourLu !== AUJ) return;
    echecsCharge = 0; dernierSync = Date.now();
    Object.values(x.seances || {}).forEach(s => avecFile(s, debutLecture));
    A = x; garder('accueil', x); ETAT.accueil = 'ok';
    const ts = Date.now();
    Object.entries(x.seances || {}).forEach(([d, s]) => { garder('seance_' + d, s); garder('seance_ts_' + d, ts); });
    Object.values(x.seances || {}).forEach(s => filetSecurite(s));
    purgerVieillesSeances();
    dessinerAccueil();
    if (ecranActuel === 'seance') { if (SEANCE) rafraichirSeance(x.seances?.[jourChoisi]); else if (x.seances?.[jourChoisi]) chargerSeance(jourChoisi); }
    if (ecranActuel === 'nutrition') dessinerNutrition();
  }).catch(e => {
    if (num !== chargeNum) return;
    if (e.message === 'pas branché') return montrerBienvenue();
    dernierSync = 0; // échec : on réessaie tout seul (5 s, 15 s, 45 s puis chaque minute), sans attendre un geste de Nabih
    relanceCharge = setTimeout(() => { if (document.visibilityState === 'visible') charger(); }, [5e3, 15e3, 45e3][echecsCharge++] || 60e3);
    ETAT.accueil = e.message;
    if (A) dessinerAccueil();
    if (!A) {
      $('#salut').textContent = navigator.onLine ? 'Pas pu lire tes fichiers.' : 'Pas de réseau pour l\'instant.';
      $('#quoi').innerHTML = esc(e.message) + '.';
      $('#b-seance-jour').textContent = 'Réessayer'; $('#b-seance-jour').onclick = () => { $('#b-seance-jour').textContent = 'Chargement…'; charger(true); };
    }
    $('#maj').innerHTML = (A ? 'Copie du ' + new Date(A.lu_le || Date.now()).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' · ' : '') + esc(e.message) + ' · <button type="button" class="lien" data-reessayer>Réessayer</button>';
    if (ecranActuel === 'seance' && !SEANCE) chargerSeance(jourChoisi);
    bandeau(navigator.onLine ? 'Le script Google ne répond pas' : 'Hors ligne');
    setTimeout(() => bandeau(''), 3500);
  });
  const pR = appel('resume').then(x => {
    R = x; garder('resume', x); ETAT.resume = 'ok';
    dessinerAccueil();
    if (ecranActuel === 'progres') dessinerProgres();
    if (ecranActuel === 'nutrition') dessinerNutrition();
  }).catch(err => {
    if (err.message === 'pas branché') return;
    ETAT.resume = err.message;
    if (ecranActuel === 'progres') dessinerProgres();
    if (ecranActuel === 'nutrition') dessinerNutrition();
  });
  chargeEnCours = Promise.allSettled([pA, pR]).then(() => { if (num === chargeNum) chargeEnCours = null; });
  return chargeEnCours;
}

// =====================================================================================
// AUJOURD'HUI (< 1 seconde de lecture)
// =====================================================================================
function dessinerAccueil() {
  $('#date-jour').textContent = joli(AUJ).replace(/^./, c => c.toUpperCase());
  if (!A) return;
  const auj = (A.semaine || []).find(s => s.date === AUJ);
  const se = lire('seance_' + AUJ) || A.seances?.[AUJ];
  const nom = auj ? nomCourt(auj.nom) : '';
  const tousExos = se?.exercices?.filter(e => String(e.set).trim()) || [];
  const travail = tousExos.filter(e => !e.barre);
  const faites = travail.filter(e => fait(e.rep)).length;
  let salut, quoi = '', bouton = 'C\'est parti', cible = AUJ;
  const vide = (A.semaine || []).length && A.semaine.every(s => s.etat === 'repos' && !s.total);
  const proch = (A.semaine || []).find(s => s.date > AUJ && s.etat !== 'repos' && s.etat !== 'vide');
  if (A.aujourdhui && A.aujourdhui !== AUJ) { salut = 'Salut Naab'; quoi = ETAT.accueil !== 'attente' && ETAT.accueil !== 'ok' ? 'Pas de connexion pour l\'instant.' : 'Je lis ta semaine.'; bouton = 'Ouvrir la séance'; }
  else if (vide) { salut = 'Semaine vide'; quoi = 'Lucas ne l\'a pas encore écrite.'; bouton = 'Voir ma semaine'; }
  else if (!auj || auj.etat === 'vide') { salut = 'Rien de prévu'; quoi = 'Profites-en pour marcher.'; bouton = 'Voir ma semaine'; }
  else if (auj.etat === 'barre' && tousExos.length && !/rest|repos/i.test(auj.nom)) { salut = esc(nom); quoi = 'Lucas ne l\'a pas encore validée. Tu peux la faire quand même.'; bouton = 'Voir la séance'; }
  else if (auj.etat === 'repos' || auj.etat === 'barre') {
    salut = 'Repos'; quoi = 'Le muscle se construit aujourd\'hui. Mange et dors.';
    if (proch) { bouton = 'Voir ' + nomCourt(proch.nom); cible = proch.date; } else { bouton = 'Voir demain'; cible = decaler(AUJ, 1); }
  } else if (auj.etat === 'fait' || (travail.length && faites === travail.length)) { salut = phrase('seance', AUJ); quoi = esc(nom) + ', c\'est fait. Va manger.'; bouton = 'Revoir la séance'; }
  else {
    salut = esc(nom);
    const premier = travail.find(e => !fait(e.rep)), o = premier && objectif(premier, se.nom), nomP = premier ? esc(nomSans(premier.nom)) : '';
    if (faites) { quoi = 'Encore ' + (travail.length - faites) + (travail.length - faites > 1 ? ' exos.' : ' exo.') + ' Lâche rien.'; bouton = 'On continue'; }
    else if (premier) quoi = o?.action === 'monter' && o.poids ? nomP + ' à <b>' + fr(o.poids, 2) + ' kg</b>. On charge.' : 'On ouvre avec ' + nomP + '.';
  }
  $('#salut').innerHTML = salut; $('#quoi').innerHTML = quoi;
  $('#b-seance-jour').textContent = bouton;
  // Le grand bouton ouvre TOUJOURS la séance du jour visé (jamais Progrès par surprise).
  $('#b-seance-jour').onclick = () => { jourChoisi = cible || AUJ; aller('seance'); };
  dessinerSemaine(); dessinerTuiles(); dessinerRappelBilan(); dessinerMot(); dessinerRegularite(); dessinerCarteLucas();
  const lu = A.lu_le ? new Date(A.lu_le) : null;
  $('#maj').textContent = DEMO ? 'Mode exemple' : lu && Date.now() - lu > 6 * 3600e3 ? 'Dernière lecture ' + court(iso(lu)) : '';
}

function dessinerSemaine() {
  if (A.aujourdhui && A.aujourdhui !== AUJ) { $('#semaine').innerHTML = ETAT.accueil !== 'attente' && ETAT.accueil !== 'ok' ? '<p class="petit" style="flex:1;text-align:center">Semaine pas encore lue · <button type="button" class="lien" data-reessayer>Réessayer</button></p>' : '<div class="squelette" style="height:56px;flex:1"></div>'; return; }
  const S7 = A.semaine || [], prevues = S7.filter(s => !['repos', 'vide'].includes(s.etat)), faites = prevues.filter(s => s.etat === 'fait').length;
  $('#semaine').innerHTML = `<button type="button" class="semaine-barre" aria-label="${faites} séance${faites > 1 ? 's' : ''} faite${faites > 1 ? 's' : ''} sur ${prevues.length} cette semaine">${barreSemaine(faites, prevues.length)}<span class="semaine-mot"><b>${faites}</b> sur ${prevues.length}</span></button><div class="semaine-jours">` + S7.map((s, i) => {
    const lib = s.etat === 'repos' ? 'Repos' : nomCourt(s.nom), etat = { fait: 'faite', repos: 'repos', aujourdhui: 'aujourd\'hui', partiel: 'commencée', manque: 'manquée', avenir: 'prévue', barre: 'pas encore validée par Lucas' }[s.etat] || '';
    return `<button type="button" class="jour ${s.etat}${s.date === AUJ ? ' ici' : ''}" data-d="${s.date}" aria-label="${JOURS[deIso(s.date).getDay()]} : ${esc(lib)}, ${etat}"><span class="j">${JC[i][0]}</span><i></i></button>`;
  }).join('') + '</div>';
  $('#semaine .semaine-barre').onclick = ouvrirMotDetail;
  $$('#semaine .jour').forEach(b => b.onclick = () => { jourChoisi = b.dataset.d; aller('seance'); });
}

// La semaine est une barre qu'on charge : un disque de chaque côté par séance faite. Les disques en contour restent à gagner.
function barreSemaine(faites, prevues) {
  const D = [['25', 64, 11], ['20', 64, 11], ['15', 54, 10], ['10', 46, 9], ['5', 36, 8], ['petit', 28, 7], ['petit', 24, 7]], n = Math.min(7, Math.max(prevues, faites, 1));
  let x = 0, g = '';
  for (let k = 0; k < n; k++) {
    const [c, h, w] = D[k], plein = k < faites, st = plein ? `fill="var(--disque-${c})"` : 'fill="none" stroke="var(--encre-3)" stroke-width="1.5" opacity=".55"';
    [112 - x - w, 188 + x].forEach(px => { g += `<rect x="${px}" y="${36 - h / 2}" width="${w}" height="${h}" rx="3" ${st}/>`; }); x += w + 3;
  }
  return `<svg viewBox="0 0 300 72" aria-hidden="true"><rect x="22" y="33.5" width="256" height="5" rx="2.5" fill="var(--encre-3)"/><rect x="113" y="28" width="5" height="16" rx="2" fill="var(--encre-2)"/><rect x="182" y="28" width="5" height="16" rx="2" fill="var(--encre-2)"/>${g}</svg>`;
}
// Cadran de balance : la graduation tourne, l'aiguille reste au milieu.
function cadranPoids(kg) {
  if (kg == null) return '';
  let g = ''; const R0 = 92, cx = 80, cy = 100;
  for (let v = Math.ceil((kg - 1.15) * 5); v <= (kg + 1.15) * 5; v++) {
    const p = v / 5, a = (p - kg) * 38 * Math.PI / 180, gros = v % 5 === 0, r1 = R0 - (gros ? 14 : 8), X = r => (cx + r * Math.sin(a)).toFixed(1), Y = r => (cy - r * Math.cos(a)).toFixed(1);
    g += `<line x1="${X(R0)}" y1="${Y(R0)}" x2="${X(r1)}" y2="${Y(r1)}" stroke="var(--encre-${gros ? 2 : 3})" stroke-width="${gros ? 2 : 1.2}" stroke-linecap="round"/>` + (gros ? `<text x="${X(R0 - 24)}" y="${Y(R0 - 24)}" text-anchor="middle">${p}</text>` : '');
  }
  return `<svg class="cadran" viewBox="0 0 160 56" aria-hidden="true">${g}<path d="M80 4v24" stroke="var(--accent-trait)" stroke-width="3" stroke-linecap="round"/></svg>`;
}
// Piste d'athlétisme : le tour complet = l'objectif de pas.
function pistePas(part) {
  const d = 'M80 5H122a20 20 0 0 1 0 40H38a20 20 0 0 1 0-40H80';
  return `<svg class="piste" viewBox="0 0 160 50" aria-hidden="true"><path d="${d}" pathLength="100" fill="none" stroke="var(--trait)" stroke-width="8"/><path d="${d}" pathLength="100" fill="none" stroke="var(--vert)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${Math.max(0.1, Math.min(1, part || 0) * 100).toFixed(1)} 200"/><path d="${d}" fill="none" stroke="var(--carte)" stroke-width=".8"/></svg>`;
}

function dessinerTuiles() {
  const cibles = ciblesActuelles();
  const p = pesees(), der = p.filter(x => ecartJours(x[0], AUJ) < 7);
  const m7 = moyenne(der.map(x => x[1]));
  const tend = (R?.poids || []).length ? R.poids[R.poids.length - 1][2] : null;
  const n = joursNutri().filter(j => ecartJours(j.date, AUJ) < 7 && ecartJours(j.date, AUJ) >= 0);
  const k7 = moyenne(n.filter(j => j.kcal > 0).map(j => j.kcal));
  const pas7 = moyenne(n.filter(j => j.pas > 0).map(j => j.pas));
  $('#tuiles').innerHTML =
    `<button type="button" class="tuile" data-aller="progres" aria-label="Poids ${kg1(tend ?? m7)} kilos">${cadranPoids(tend ?? m7)}<span class="v">${kg1(tend ?? m7)}<small>kg</small></span></button>` +
    `<button type="button" class="tuile" data-aller="nutrition" data-ancre="pli-pas" aria-label="${pas7 ? ent(pas7) : 'Aucun'} pas par jour, objectif ${ent(cibles.pas)}">${pistePas((pas7 || 0) / cibles.pas)}<span class="v">${pas7 ? ent(pas7) : '–'}<small>pas</small></span></button>` +
    `<button type="button" class="tuile pleine" data-aller="nutrition" aria-label="${ent(k7)} kilocalories par jour, cible ${ent(cibles.kcal)}"><span class="v">${ent(k7)}<small>kcal par jour</small></span><span class="kcal-jauge"><i style="transform:scaleX(${Math.min(1, (k7 || 0) / cibles.kcal).toFixed(3)})"></i></span></button>`;
}

function phraseEnergie(e) {
  if (!e || !e.decision) return null;
  const n7 = joursNutri().filter(j => ecartJours(j.date, AUJ) < 7 && ecartJours(j.date, AUJ) >= 0 && j.kcal > 0);
  const k7 = moyenne(n7.map(j => j.kcal));
  const k = k7 != null ? k7 : e.kcal_moy;
  const lblPer = k7 != null ? 'sur 7 j' : 'en moyenne';
  const c = ciblesActuelles().kcal || e.cible_kcal;
  const pk = (pesees().slice(-1)[0] || [0, 70])[1], km = (e.pct_par_mois || 0) * pk / 100, vise = signe(0.005 * pk, 2);
  switch (e.decision) {
    case 'manger_la_cible': return { titre: 'Mange ta cible', cls: 'jaune', txt: `Tu es à ${ent(k)} kcal par jour. Vise ${ent(c)}.` };
    case 'monter': return { titre: `Monte à ${ent(e.nouvelle_cible)} kcal`, cls: 'jaune', txt: `Tu prends trop lentement. Mange ${ent(e.nouvelle_cible - c)} kcal de plus par jour.` };
    case 'baisser': return { titre: `Descends à ${ent(e.nouvelle_cible)} kcal`, cls: 'alerte', txt: `Tu prends un peu vite. Enlève ${ent(c - e.nouvelle_cible)} kcal par jour.` };
    case 'garder': return { titre: `Garde ${ent(c)} kcal`, cls: 'bon', txt: /pas ont changé/.test(e.raison) ? 'Tes pas ont bougé. On attend une semaine avant de toucher à quoi que ce soit.' : `Tu prends ${fr(km, 1)} kg par mois. C'est pile ce qu'il faut.` };
    default: return { titre: 'Encore quelques pesées', cls: '', txt: '20 pesées sur 4 semaines suffisent pour estimer ta dépense réelle.' };
  }
}

function nomExoCourt(n) {
  return String(n || '').replace(/^\+\s*/, '').replace(/Pronation/i, '').replace(/barre/i, '').replace(/haltère|halt\./i, '').trim();
}
function construirePointSemaine() {
  if (!R) return null;
  const c = R.coach || {}, l = [], pastilles = [], nrj = phraseEnergie(R.energie);
  const manque = Math.max(0, (c.prevues || 0) - (c.faites || 0));
  if (c.prevues) l.push({ cls: manque <= 0 ? 'bon' : manque === 1 ? '' : 'alerte', t: `<b>${c.faites} séances sur ${c.prevues}.</b> ${manque > 0 ? 'La prochaine compte double.' : 'Semaine complète.'}` });
  (c.montees || []).slice(0, 3).forEach(m => {
    const pTxt = nombre(m.poids) ? String(m.poids).replace('.', ',') + ' kg' : '+lest';
    pastilles.push(`<span class="pastille monter">↑ ${esc(nomExoCourt(m.exo))} ${esc(pTxt)}</span>`);
    l.push({ cls: 'bon', t: nombre(m.poids) ? `<b>${esc(m.exo)}</b> : monte à ${esc(pTxt)} à la prochaine ${esc(nomCourt(m.seance))}.` : `<b>${esc(m.exo)}</b> : objectif validé, ajoute du lest.` });
  });
  (c.signaux || []).filter(s => !/neck|wrist|wrsit|poignet/i.test(s.exo)).slice(0, 2).forEach(s => {
    pastilles.push(`<span class="pastille signaler">⚠ ${esc(nomExoCourt(s.exo))}</span>`);
    l.push({ cls: 'alerte', t: `<b>${esc(s.exo)}</b> ne bouge plus. Dors et mange avant de baisser la charge.` });
  });
  if (nrj) l.push({ cls: nrj.cls, t: `<b>${esc(nrj.titre)}.</b> ${esc(nrj.txt)}` });
  const segSeances = c.prevues ? `${c.faites}/${c.prevues} séances` : 'Point coach';
  const segNutri = nrj ? nrj.titre.toLowerCase() : 'continue comme ça';
  const phrase = `${segSeances} · ${segNutri}.`;
  const titre = manque > 1 ? 'On repart proprement' : (c.montees || []).length ? 'Ça monte, continue' : 'Semaine solide';
  return { titre, phrase, pastilles: pastilles.slice(0, 3), lignes: l, dateTxt: c.semaine ? 'depuis le ' + court(c.semaine) : '' };
}
function dessinerMot() { $('#mot-carte').classList.toggle('cache', !construirePointSemaine()); }
function ouvrirMotDetail() {
  const d = construirePointSemaine();
  if (!d) return;
  EXO = null;
  $('#f-etape').textContent = 'Ta semaine';
  $('#f-defile').innerHTML = `<h2 class="exo-titre">${esc(d.titre)}</h2>
    <ul class="mot-detail-liste">${d.lignes.map(x => `<li class="${x.cls}">${x.t}</li>`).join('')}</ul>`;
  configurerPiedFeuille('action', { texte: 'Fermer', second: true, action: fermerFeuille });
  $('#f-defile').scrollTop = 0;
  ouvrirFeuille();
}
$('#mot-carte').onclick = ouvrirMotDetail;

// Semaine complète = tous les Full Body prévus faits (le reste compte en bonus).
function semainesCompletes() {
  if (!R) return [];
  const sem = new Map();
  R.seances.forEach(s => {
    if (s.date > AUJ) return;
    const w = lundiDe(s.date), x = sem.get(w) || { fb: 0, fbFait: 0, tot: 0, fait: 0 };
    x.tot++; if (s.faite) x.fait++;
    if (/full|upper|lower|push|pull|leg/i.test(s.nom)) { x.fb++; if (s.faite) x.fbFait++; }
    sem.set(w, x);
  });
  return [...sem.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([w, x]) => ({ w, ...x, complete: x.fb ? x.fbFait >= x.fb : x.fait >= x.tot, encours: w === lundiDe(AUJ) }));
}
function dessinerRegularite() { }

// =====================================================================================
// SÉANCE & FEUILLE
// =====================================================================================
function lireSeries(rep, poids, set) {
  const brut = /\d/.test(String(rep || '')) ? String(rep).trim() : '';
  const groupes = brut ? brut.split('/').map(g => g.split(',').map(x => x.trim())) : [];
  const charges = String(poids || '').split('/').map(x => x.trim());
  const s = [];
  groupes.forEach((g, gi) => g.forEach(r => s.push({ rep: r, poids: charges[Math.min(gi, charges.length - 1)] || '', g: gi })));
  const n = Number(String(set).match(/\d+/)?.[0] || 0);
  if (!s.length) for (let k = 0; k < Math.max(n, 1); k++) s.push({ rep: '?', poids: charges[Math.min(k, charges.length - 1)] || charges[0] || '', g: Math.min(k, charges.length - 1) });
  return s;
}
function ecrireSeries(s, poidsAvant) {
  const net = s.map(x => ({ rep: String(x.rep).trim() || '?', poids: String(x.poids).trim(), g: x.g }));
  const garde = net.every(x => x.g != null) && net.every((x, i) => i === 0 || x.g !== net[i - 1].g || x.poids === net[i - 1].poids);
  const groupes = [];
  net.forEach(x => {
    const g = groupes[groupes.length - 1];
    const meme = g && (garde ? g.id === x.g : g.poids === x.poids);
    if (meme) g.reps.push(x.rep); else groupes.push({ id: x.g, poids: x.poids, reps: [x.rep] });
  });
  const charges = groupes.map(g => g.poids);
  const uneSeule = charges.every(c => c === charges[0]) && !String(poidsAvant || '').includes('/');
  return { rep: groupes.map(g => g.reps.join(',')).join('/'), poids: uneSeule ? charges[0] : charges.join('/') };
}
const fait = r => /\d/.test(r || '') && !String(r).includes('?');
const repsDe = r => { const m = String(r || '').match(/^(\d+)/); return m ? +m[1] : null; };

function objectif(e, nomSeance) {
  const o = objectifBrut(e, nomSeance);
  if (o && o.action !== 'monter' && e.avant) {
    const t = texteCibles(planSeries(e, o, lireSeries(e.avant.rep, e.avant.poids, e.set), lireSeries(e.rep, e.poids, e.set).length));
    if (t) { o.court = t; o.grand = t; }
  }
  return o;
}
// Plage de reps voulue par Lucas : colonne Objectif, sinon consigne écrite dans la colonne Rep (« 10-14 » → e.cible).
const plageDe = e => (String(e.objectif || '') + ' ; ' + String(e.cible || '')).match(/(\d+)\s*[-–à]\s*(\d+)/);
function objectifBrut(e, nomSeance) {
  const o = R?.objectifs?.[cle(e.nom) + '|' + famille(nomSeance)];
  const av = e.avant ? lireSeries(e.avant.rep, e.avant.poids, e.set).filter(x => fait(x.rep)) : [];
  const avMax = av.length ? Math.max(...av.map(x => repsDe(x.rep))) : null;
  const avMin = av.length ? Math.min(...av.map(x => repsDe(x.rep) || 0)) : null;
  if (o && o.action === 'monter') return { action: 'monter', poids: o.poids, poidsTxt: o.poids_txt || fr(o.poids, 2), reps: null, court: fr(o.poids, 2) + ' kg', grand: 'Monte à ' + (o.poids_txt || fr(o.poids, 2)) + ' kg', note: (o.seuil ? 'Tu as validé ' + o.seuil + ' reps propres sur toutes les séries : le poids monte.' : o.raison) };
  if (o && o.reps_vise) return { action: o.action, poids: o.poids, reps: o.reps_vise, court: o.reps_vise + ' reps', grand: o.reps_vise + ' reps', note: o.action === 'signaler' ? 'Bloqué depuis 4 séances. Vise +1 rep ; sinon −10 % sur 2 semaines ou variante coach.' : 'Le poids montera à ' + fr(o.seuil, 1) + ' reps sur toutes les séries.' };
  const mPlage = plageDe(e);
  if (av.length && mPlage && avMin >= +mPlage[2]) {
    const kgAv = nombre(String(e.avant.poids || '').split('/')[0]);
    const inc = PAS_BARRE.test(e.nom) ? 1 : 2.5;
    if (kgAv && kgAv > 0) {
      const kgN = Math.round((kgAv + inc) * 100) / 100;
      return { action: 'monter', poids: kgN, poidsTxt: fr(kgN, 2), reps: +mPlage[1], court: fr(kgN, 2) + ' kg', grand: 'Monte à ' + fr(kgN, 2) + ' kg', note: `Plage ${mPlage[1]}–${mPlage[2]} validée (${e.avant.rep}) : monte la charge et repars vers ${mPlage[1]}–${mPlage[2]} reps.` };
    }
    return { action: 'monter', poids: 0, poidsTxt: '+lest', reps: +mPlage[1], court: '+lest', grand: 'Ajoute du lest', note: `Plage ${mPlage[1]}–${mPlage[2]} dépassée (${e.avant.rep}) : ajoute un peu de lest.` };
  }
  if (avMax) {
    const plafond = mPlage ? +mPlage[2] : null;
    const cibleR = plafond ? Math.min(avMax + 1, plafond) : avMax + 1;
    return { action: 'garder', plafond, poids: nombre(e.avant.poids), reps: cibleR, court: cibleR + ' reps', grand: cibleR + ' reps', note: plafond ? `Vise ${plafond} reps propres sur toutes les séries avant de monter la charge.` : 'Une rep de plus que la semaine dernière.' };
  }
  return null;
}

// Objectif SÉRIE PAR SÉRIE (retour Nabih 03/12) : +1 rep sur ce que tu as fait à CETTE série la dernière fois,
// à SON poids. Avant, la cible de la 1re série était recopiée sur toutes (8 à 45 kg puis 8 à 35 kg au lieu de 13).
// Charge : seule la série lourde prend le poids « monte à » ; une série qui atteint le haut de la plage monte de son côté.
function planSeries(e, o, avant, n) {
  const ok = avant.map(a => a && fait(a.rep) ? a : null), kgs = ok.filter(Boolean).map(a => nombre(a.poids) || 0), kgMax = Math.max(0, ...kgs);
  const plage = plageDe(e), haut = plage ? +plage[2] : (o?.plafond || null), bas = plage ? +plage[1] : null;
  const inc = PAS_BARRE.test(e.nom) ? 1 : 2.5, out = [];
  // Retour Nabih 08/12 (RDL 152 kg × 10 → « 11 reps à 155 kg ») : si Lucas a déjà monté la charge de CETTE série
  // cette semaine, on ne demande pas +1 rep en plus : on vise les mêmes reps qu'avant, au nouveau poids.
  const cette = lireSeries(e.rep, e.poids, e.set);
  for (let k = 0; k < n; k++) {
    const a = ok[k];
    if (!a) { out.push({ reps: o?.reps || '', poids: o?.action === 'monter' && o.poids ? fr(o.poids, 2) : '', monte: o?.action === 'monter' && !!o.poids }); continue; }
    const r = repsDe(a.rep), kg = nombre(a.poids) || 0;
    const monteCoach = o?.action === 'monter' && kg === kgMax, monteSeule = !!(plage && kg > 0 && r >= haut);
    if ((monteCoach || monteSeule) && kg > 0) {
      const p = monteCoach && o.poids ? o.poids : Math.round((kg + inc) * 100) / 100;
      out.push({ reps: bas || o?.reps || r, poids: fr(p, 2), monte: true });
    } else {
      const kgCette = nombre(cette[k]?.poids) || 0;
      if (kg > 0 && kgCette > kg) out.push({ reps: r, poids: cette[k].poids, monte: false, plusLourd: true });
      else out.push({ reps: haut ? Math.min(r + 1, haut) : r + 1, poids: a.poids, monte: false });
    }
  }
  // Nombre précis demandé par Lucas (« 8 ») : c'est lui la cible, pas « +1 ».
  if (/^\d+$/.test(e.cible || '')) out.forEach(p => { p.reps = +e.cible; });
  else if (e.cible && bas) out.forEach(p => { if (!p.reps || p.reps < bas) p.reps = bas; });
  return out;
}
const texteCibles = plan => { const r = plan.map(p => p.reps).filter(Boolean); return r.length > 1 && r.some(x => x !== r[0]) ? r.join(' · ') + ' reps' : (r[0] ? r[0] + ' reps' : ''); };

let SEANCE = null, MODIFIE = false;
function rafraichirSeance(se) { if (!se || !SEANCE || se.date !== SEANCE.date || MODIFIE || feuilleOuverte) return; if (JSON.stringify(se) !== JSON.stringify(SEANCE)) { SEANCE = se; dessinerSeance(); } }
async function chargerSeance(date, forcer) {
  $('#jour-lib').textContent = (date === AUJ ? 'Aujourd\'hui' : date === decaler(AUJ, 1) ? 'Demain' : date === decaler(AUJ, -1) ? 'Hier' : joli(date).replace(/^./, c => c.toUpperCase()));
  afficherSync(); MODIFIE = false;
  const g = lire('seance_' + date), ts = lire('seance_ts_' + date) || 0;
  if (g) {
    SEANCE = g; dessinerSeance();
    // Séance pas encore là (repos, barrée, vide) : on revérifie à chaque ouverture. Sinon, au plus une fois par minute.
    if (!forcer && !attendLucas(g) && Date.now() - ts < 60e3) return;
  } else {
    SEANCE = null; dessinerExtrasSeance(null); $('#seance-nom').textContent = 'Séance'; $('#fil').innerHTML = ''; $('#seance-resume').textContent = ''; $('#seance-carburant')?.classList.add('cache'); $('#seance-action').innerHTML = ''; $('#liste-exos').innerHTML = '<div class="squelette" style="height:66px"></div><div class="squelette" style="height:66px"></div><div class="squelette" style="height:66px"></div>';
  }
  const debutLecture = Date.now();
  try {
    const frais = avecFile(await appel('seance', forcer ? { date, forcer: true } : { date }), debutLecture);
    garder('seance_' + date, frais); garder('seance_ts_' + date, Date.now());
    filetSecurite(frais);
    if (jourChoisi !== date) return;
    if (!SEANCE) { SEANCE = frais; dessinerSeance(); } else rafraichirSeance(frais);
    majSemaineAvec(frais);
    return true;
  } catch (e) { if (!SEANCE && jourChoisi === date) $('#liste-exos').innerHTML = `<div class="vide-etat"><span class="main-ecrite">${navigator.onLine ? 'Pas pu charger.' : 'Pas de réseau.'}</span>${esc(e.message)}. Ta séance s'affichera dès que ça revient.<br><button class="btn second mini" style="margin-top:12px" onclick="this.disabled=true;this.textContent='Chargement…';chargerSeance(jourChoisi)">Réessayer</button></div>`; }
}

// Rien à faire ce jour-là d'après la dernière lecture : Lucas l'a peut-être mise depuis.
const attendLucas = s => !s || !s.trouve || s.a_venir || !travailDe(s).length;
// La séance relue contredit la semaine de l'accueil (Lucas vient de la mettre) : on relit aussi la semaine.
function majSemaineAvec(s) {
  const j = A?.semaine?.find(x => x.date === s.date);
  if (j && (!!j.a_venir !== !!s.a_venir || (j.nom || '') !== (s.nom || '') || (j.total || 0) !== (s.total || 0))) charger();
}
const htmlVerifier = () => `<button type="button" class="lien verif-lucas" data-verifier>Lucas l'a mise ? Vérifier maintenant</button>`;
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-verifier]'); if (!b) return;
  b.disabled = true; b.textContent = 'Je relis l\'Excel de Lucas…';
  const ok = await chargerSeance(jourChoisi, true);
  if (ok && attendLucas(SEANCE)) toast('Excel relu à l\'instant : toujours rien ce jour-là');
  else if (ok) toast('Séance trouvée');
  else toast('Pas pu relire l\'Excel. Réessaie.');
  if (b.isConnected) { b.disabled = false; b.textContent = 'Lucas l\'a mise ? Vérifier maintenant'; }
});

// ---------- Filet de sécurité (retour Nabih 03/12) ----------
// Nabih fait parfois une séance en avance (vendredi fait jeudi) ; Lucas voit la case remplie, croit à une erreur et remet
// des « ? ». Le téléphone garde une copie de CHAQUE envoi (mes_<date>) : si la V2.7 montre « ? » (ou une copie barrée)
// là où Nabih avait noté des séries, l'appli les réécrit toute seule, sans rien demander à Lucas ni à Nabih.
// Jamais touché : un exo que Lucas a remplacé (autre nom), des reps réelles différentes, une série que Nabih a lui-même annulée.
function memoriserMesSeries(date, e, envoi) {
  const m = lire('mes_' + date) || {};
  m[e.ligne] = { nom: cle(e.nom), rep: envoi.rep, poids: envoi.poids, rpe: envoi.rpe || '', rem: envoi.remarque || '', t: Date.now() };
  garder('mes_' + date, m);
}
const filetEnCours = {};
async function filetSecurite(S) {
  if (!S || !S.trouve || !S.date || filetEnCours[S.date]) return;
  const m = lire('mes_' + S.date); if (!m) return;
  const aRemettre = [];
  Object.entries(m).forEach(([ligne, v]) => {
    if (!fait(v.rep) || Date.now() - v.t > 28 * 864e5) return;
    const e = S.exercices.find(x => String(x.ligne) === ligne && cle(x.nom) === v.nom) || S.exercices.find(x => cle(x.nom) === v.nom && !aRemettre.some(a => a.e === x));
    if (!e || e.boxe) return;
    if (fait(e.rep) && !e.barre) return;               // séries réelles présentes : on ne touche pas
    aRemettre.push({ e, v });
  });
  if (!aRemettre.length) return;
  filetEnCours[S.date] = true; let n = 0;
  try {
    for (const { e, v } of aRemettre) {
      const envoi = { date: S.date, ligne: e.ligne, nom: e.nom, rep: v.rep, poids: v.poids, remarque: v.rem };
      if (v.rpe) envoi.rpe = v.rpe;
      try { const r = await appel('ecrire', envoi); Object.assign(e, r.exercice || {}, { rep: v.rep, poids: v.poids, remarque: v.rem, barre: false }); n++; } catch (err) { }
    }
  } finally { filetEnCours[S.date] = false; }
  if (!n) return;
  if (aRemettre.length === n) S.a_venir = false;
  garder('seance_' + S.date, S);
  if (SEANCE && SEANCE.date === S.date && !feuilleOuverte) { SEANCE = S; if (ecranActuel === 'seance') dessinerSeance(); }
  toast(`Tes séries de ${nomCourt(S.nom) || 'la séance'} (${court(S.date)}) avaient été effacées dans la V2.7 : je les ai remises (${n > 1 ? n + ' exercices' : '1 exercice'}).`);
}

const tousTravailDe = S => S.exercices.map((e, i) => ({ e, i })).filter(x => String(x.e.set).trim());
const travailDe = S => tousTravailDe(S).filter(x => !x.e.barre);
function dessinerSeance() {
  const S = SEANCE;
  dessinerExtrasSeance(S);
  const carbEl = $('#seance-carburant');
  if (carbEl) { carbEl.classList.add('cache'); carbEl.innerHTML = ''; }
  if (!S.trouve) { $('#seance-nom').textContent = 'Séance'; $('#fil').innerHTML = ''; $('#seance-action').innerHTML = ''; $('#seance-resume').textContent = ''; $('#liste-exos').innerHTML = '<div class="vide-etat"><span class="main-ecrite">Rien dans la V2.7 ce jour-là.</span>Le coach n\'a peut-être pas encore préparé ce mois.</div>' + htmlVerifier(); return; }
  const Ttous = tousTravailDe(S), T = travailDe(S), nf = T.filter(x => fait(x.e.rep)).length;
  $('#seance-nom').textContent = nomCourt(S.nom) || 'Séance';
  if (S.a_venir && (/rest|repos/i.test(S.nom) || !Ttous.length)) {
    $('#fil').innerHTML = ''; $('#seance-action').innerHTML = ''; $('#seance-resume').textContent = 'Repos provisoire';
    $('#liste-exos').innerHTML = '<div class="vide-etat"><span class="main-ecrite">Jour de repos.</span>Profites-en.</div>' + htmlVerifier();
    return;
  }
  if (!S.a_venir && (/rest|repos/i.test(S.nom) || !T.length)) {
    const semVide = A && (A.semaine || []).some(x => x.date === S.date) && A.semaine.every(x => x.etat === 'repos' && !x.total);
    $('#fil').innerHTML = ''; $('#seance-action').innerHTML = ''; $('#seance-resume').textContent = '';
    $('#liste-exos').innerHTML = (semVide ? '<div class="vide-etat"><span class="main-ecrite">Pas encore écrite.</span>Ton coach n\'a pas encore rempli cette semaine dans la V2.7.</div>' : '<div class="vide-etat"><span class="main-ecrite">Jour de repos.</span>Le muscle se construit maintenant. Mange et dors.</div>')
      + (S.date >= AUJ ? '<button type="button" class="vac-lien" id="b-programmer"><b>M\'entraîner quand même</b><span>Je te prépare une séance</span></button>' : '') + htmlVerifier();
    if ($('#b-programmer')) $('#b-programmer').onclick = () => ouvrirProgrammer(S);
    return;
  }
  if (S.a_venir) {
    $('#fil').innerHTML = '';
    $('#seance-resume').textContent = '';
    $('#seance-action').innerHTML = '<p class="petit">Lucas n\'a pas encore validé cette séance.</p><button class="btn principal" style="margin-top:12px" id="b-quand-meme">La faire quand même</button>' + htmlVerifier();
    $('#b-quand-meme').onclick = () => faireQuandMeme(null);
  } else {
    $('#fil').innerHTML = T.map(x => `<i class="${fait(x.e.rep) ? 'fait' : ''}"></i>`).join('');
    $('#seance-resume').textContent = '';
    if (carbEl && S.date === AUJ && nf < T.length && R?.assiette?.pre_seance) {
      carbEl.className = 'carburant-bandeau';
      carbEl.innerHTML = `<details><summary>Quoi manger avant<span class="chev-pli" aria-hidden="true"></span></summary><p>${esc(R.assiette.pre_seance)}</p></details>`;
    }
    const premier = T.find(x => !fait(x.e.rep));
    $('#seance-action').innerHTML = premier ? `<button class="btn principal" style="margin-top:12px" id="b-go">${nf ? 'On continue' : 'C\'est parti'}</button>` : `<button class="btn second" style="margin-top:12px;width:100%" id="b-go">Voir le bilan</button>`;
    $('#b-go').onclick = () => premier ? ouvrirExo(premier.i) : ouvrirBilan();
  }
  let num = 0;
  const GRP = groupesComplexes(Ttous);
  $('#liste-exos').innerHTML = S.exercices.map((e, i) => {
    if (e.boxe) return '';
    const g = GRP[i], supCls = g ? (g[0] === i ? ' sup-debut' : ' sup-suite') + (g[g.length - 1] === i ? ' sup-fin' : '') : '';
    const supLib = g && g[0] === i ? `<div class="sup-etiquette">${nomComplexe(g.length)}</div>` : '';
    const vid = e.video ? ' · vidéo pour Lucas' : '';
    if (!String(e.set).trim()) return `<div class="ligne-exo echauf"><div class="nom">${esc(e.nom)}</div></div>`;
    num++;
    const sousCopie = `${esc(e.set)}${e.poids ? ' × ' + esc(e.poids) + (/^\d/.test(String(e.poids).trim()) ? ' kg' : '') : ' série' + (String(e.set).trim() === '1' ? '' : 's')}`;
    if (e.barre) {
      return `${supLib}<button class="ligne-exo copie-barree${supCls}" data-i="${i}">
        <div class="rond">${num}</div>
        <div style="min-width:0"><div class="nom">${esc(e.nom.replace(/^\+\s*/, ''))}</div><div class="info">${sousCopie}</div></div>
      </button>`;
    }
    const ok = fait(e.rep), o = objectif(e, S.nom);
    const parts = String(e.rep || '').split(/[,\/]/).filter(x => x.trim()), nOk = parts.filter(x => /\d/.test(x) && !x.includes('?')).length;
    const plan = planSeries(e, o, e.avant ? lireSeries(e.avant.rep, e.avant.poids, e.set) : [], lireSeries(e.rep, e.poids, e.set).length), c1 = plan[0] || {};
    const kgC = c1.monte ? c1.poids : String(lireSeries(e.rep, e.poids, e.set)[0]?.poids || c1.poids || ''), nS = parseInt(e.set, 10) || parts.length || 1;
    const sousLigne = ok ? esc(parts.join(', ')) + ' reps' : nOk ? nOk + ' sur ' + parts.length + ' séries' : nS + (nS > 1 ? ' séries' : ' série') + (c1.reps ? ' de ' + c1.reps : '');
    const objHtml = kgC && /\d/.test(kgC) ? `<div class="obj${c1.monte && !ok ? ' monter' : ''}">${c1.monte && !ok ? '<span aria-label="plus lourd">↑</span> ' : ''}${esc(kgC)}<small>kg</small></div>` : '';
    return `${supLib}<button class="ligne-exo ${ok ? 'fini' : ''}${supCls}" data-i="${i}">
      <div class="rond">${ok ? '✓' : num}</div>
      <div style="min-width:0"><div class="nom">${esc(e.nom.replace(/^\+\s*/, ''))}</div><div class="info">${sousLigne}${vid}</div></div>
      ${objHtml}
    </button>`;
  }).join('');
  $$('#liste-exos .ligne-exo[data-i]').forEach(b => b.onclick = () => ouvrirExo(+b.dataset.i));
  if (!S.a_venir && T.length > 1) {
    if (lire('vacances')) return dessinerVacances(S, T);
    $('#liste-exos').insertAdjacentHTML('beforeend', '<button type="button" class="lien-discret" id="b-vacances">Passer en mode vacances</button>');
    $('#b-vacances').onclick = () => { garder('vacances', true); dessinerSeance(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  }
}

// ---------- « Programme-moi la séance » (08/12) ----------
// Lucas n'a pas eu le temps d'écrire ce jour : on reprend une séance de la semaine d'avant (comme il le fait lui-même),
// reps à « ? » et charges ajustées avec les mêmes règles que les objectifs (seuil de montée appris sur son historique).
// Le script l'écrit dans la V2.7 avec une note pour Lucas sur le nom de la séance.
function poidsProgresse(e, nomSeance) {
  if (!String(e.set).trim() || e.boxe || !fait(e.rep)) return null;
  const e2 = { nom: e.nom, set: e.set, objectif: e.objectif, rep: '?', poids: e.poids, avant: { rep: e.rep, poids: e.poids } };
  const o = objectifBrut(e2, nomSeance); if (!o || o.action !== 'monter') return null;
  const av = lireSeries(e.rep, e.poids, e.set), plan = planSeries(e2, o, av, av.length);
  const parGroupe = []; av.forEach((x, k) => { if (parGroupe[x.g] == null) parGroupe[x.g] = plan[k]?.poids || x.poids; });
  const t = parGroupe.filter(x => x != null);
  const txt = t.every(x => x === t[0]) && !String(e.poids).includes('/') ? t[0] : t.join('/');
  return txt && txt !== e.poids ? txt : null;
}
async function ouvrirProgrammer(S) {
  configurerPiedFeuille('action', { texte: 'Fermer', second: true, action: () => fermerFeuille() });
  $('#f-etape').textContent = 'Programmer ' + joli(S.date);
  $('#f-defile').innerHTML = '<h2 class="exo-titre">Quelle séance ?</h2><p class="petit">Je cherche tes séances de la semaine dernière…</p><div class="squelette" style="height:66px;margin-top:12px"></div><div class="squelette" style="height:66px;margin-top:8px"></div>';
  ouvrirFeuille();
  const l0 = decaler(lundiDe(S.date), -7), jours = [...Array(7)].map((_, k) => decaler(l0, k));
  const lues = await Promise.all(jours.map(d => appel('seance', { date: d }).catch(() => null)));
  if (!feuilleOuverte) return;
  const cetteSemaine = new Set((A?.semaine || []).filter(x => x.date !== S.date && x.total && !/^rest|repos/i.test(x.nom || '')).map(x => famille(x.nom || '')));
  const choix = lues.filter(x => x && x.trouve && !/^rest|repos/i.test(x.nom || '') && x.exercices.some(e => String(e.set).trim() && !e.boxe));
  if (!choix.length) { $('#f-defile').innerHTML = '<h2 class="exo-titre">Rien à reprendre</h2><p class="petit">Je n\'ai trouvé aucune séance la semaine dernière.</p>'; return; }
  const memeJour = decaler(S.date, -7);
  choix.sort((a, b) => (cetteSemaine.has(famille(a.nom)) - cetteSemaine.has(famille(b.nom))) || ((b.date === memeJour) - (a.date === memeJour)) || (a.date < b.date ? -1 : 1));
  $('#f-defile').innerHTML = `<h2 class="exo-titre">Quelle séance ?</h2><p class="petit">Comme Lucas : je reprends une séance de la semaine dernière et j'ajuste les charges.</p>
    <div class="liste-exos" style="margin-top:12px">${choix.map((x, k) => {
      const deja = cetteSemaine.has(famille(x.nom));
      return `<button class="ligne-exo" data-k="${k}"><div class="rond">${k + 1}</div><div style="min-width:0"><div class="nom">${esc(nomCourt(x.nom) || x.nom)}</div>
        <div class="info">${esc(JOURS[deIso(x.date).getDay()])} ${esc(court(x.date))} · ${x.exercices.filter(e => String(e.set).trim() && !e.boxe).length} exos${deja ? ' · déjà faite cette semaine' : ''}</div></div>
        <div class="obj">${k === 0 ? 'conseillée' : ''}</div></button>`;
    }).join('')}</div>`;
  $$('#f-defile .ligne-exo').forEach(b => b.onclick = () => apercuProgrammer(S, choix[+b.dataset.k]));
}
function apercuProgrammer(S, src) {
  const ex = src.exercices.filter(e => String(e.set).trim() && !e.boxe), poids = {};
  const kg = v => v && /^\d/.test(String(v).trim()) ? esc(v) + ' kg' : esc(v || '');
  const lignes = ex.map(e => {
    const p = poidsProgresse(e, src.nom); if (p) poids[e.ligne] = p;
    return `<div class="l"><span>${esc(nomSans(e.nom))} <small>· ${esc(e.set)} séries</small></span><span class="d ${p ? 'bon' : ''}">${p ? kg(e.poids) + ' → <b>' + kg(p) + '</b>' : kg(e.poids)}</span></div>`;
  });
  $('#f-defile').innerHTML = `<h2 class="exo-titre">${esc(nomCourt(src.nom) || src.nom)}</h2>
    <p class="petit">Reprise de ${esc(JOURS[deIso(src.date).getDay()])} ${esc(court(src.date))} — en vert : la charge monte (tu as atteint le seuil habituel de Lucas). Le reste : même charge, vise +1 rep par série.</p>
    <div class="carte" style="margin-top:12px"><div class="liste">${lignes.join('')}</div></div>
    <p class="petit" style="margin-top:10px">Lucas verra une note « Programmé par Naab » sur la séance et pourra tout changer.</p>
    <button class="btn principal" id="b-prog-ok" style="margin-top:14px">Écrire cette séance pour ${esc(joli(S.date))}</button>
    <button class="btn second mini" id="b-prog-autre" style="width:100%;margin-top:8px">Choisir une autre séance</button>`;
  $('#b-prog-autre').onclick = () => ouvrirProgrammer(S);
  $('#b-prog-ok').onclick = async ev => {
    const b = ev.currentTarget; b.disabled = true; b.textContent = 'Écriture dans la V2.7…';
    try {
      const r = await appel('programmer', { date: S.date, source: src.date, poids });
      if (r.erreur) throw new Error(r.erreur);
      garder('seance_' + S.date, r.seance); garder('seance_ts_' + S.date, Date.now());
      fermerFeuille(); SEANCE = r.seance; dessinerSeance(); vibrer([20, 40, 20]);
      toast('Séance écrite dans la V2.7 : bon entraînement');
      if (A?.semaine) { const j = A.semaine.find(x => x.date === S.date); if (j) { j.nom = r.seance.nom; j.total = r.seance.total; } }
    } catch (err) { b.disabled = false; b.textContent = 'Réessayer'; toast('Pas pu écrire : ' + err.message); }
  };
}

// ---------- Mode vacances (retour Nabih 03/12, validé avec Lucas) ----------
// Garder le pump sans faire toute la séance : exos par 2 en superset, 1 seule série par exo, en DÉGRESSIVE à l'échec :
// poids habituel jusqu'à l'échec, puis tout de suite −20 %, puis encore −20 %. Écrit dans la V2.7 « 12/8/6 » × « 45/35/27,5 ».
// Les supersets déjà prévus par Lucas restent ensemble ; les exos seuls sont mis par 2 dans l'ordre de la séance.
function pairesVacances(T) {
  const G = groupesComplexes(T), p = []; let seul = null;
  T.forEach(({ i }) => {
    if (G[i]) { if (G[i][0] === i) p.push(G[i]); return; }
    if (seul) { seul.push(i); seul = null; } else { seul = [i]; p.push(seul); }
  });
  return p;
}
function paliersVacances(e) {
  const av = e.avant ? lireSeries(e.avant.rep, e.avant.poids, e.set).filter(x => fait(x.rep)) : [];
  const kg0 = Math.max(0, ...av.map(x => nombre(x.poids) || 0)) || nombre(String(e.poids || '').split('/')[0]) || 0;
  if (!kg0) return [''];
  const pas = PAS_BARRE.test(e.nom) ? 1 : 2.5, out = [kg0];
  [0.8, 0.64].forEach(f => { const v = Math.round(kg0 * f / pas) * pas; if (v > 0 && v < out[out.length - 1]) out.push(v); });
  return out.map(v => fr(v, 2));
}
function dessinerVacances(S, T) {
  const P = pairesVacances(T), finie = p => p.every(i => fait(S.exercices[i].rep));
  $('#seance-resume').textContent = '';
  const prem = P.findIndex(p => !finie(p));
  $('#seance-action').innerHTML = `<p class="petit">Une série par exo, à l'échec. Puis tu baisses le poids deux fois sans pause.</p>
    <button class="btn principal" style="margin-top:12px" id="b-go">${prem < 0 ? 'Voir le bilan' : prem ? 'On continue' : 'C\'est parti'}</button>`;
  $('#b-go').onclick = () => prem < 0 ? ouvrirBilan() : ouvrirVacances(P, prem);
  $('#liste-exos').innerHTML = P.map((p, pi) => {
    const ok = finie(p);
    return `<button class="ligne-exo ${ok ? 'fini' : ''}" data-p="${pi}"><div class="rond">${ok ? '✓' : pi + 1}</div>
      <div style="min-width:0"><div class="nom">${p.map(i => esc(nomSans(S.exercices[i].nom))).join(' <span class="sup-plus">+</span> ')}</div>
      <div class="info">${p.map(i => paliersVacances(S.exercices[i]).filter(Boolean).join(' → ') || 'poids du corps').map(t => t + (/\d/.test(t) ? ' kg' : '')).join(' · ')}</div></div>
</button>`;
  }).join('') + '<button type="button" class="vac-lien" id="b-vacances"><b>Revenir à la séance normale</b></button>';
  $$('#liste-exos .ligne-exo[data-p]').forEach(b => b.onclick = () => ouvrirVacances(P, +b.dataset.p));
  $('#b-vacances').onclick = () => { garder('vacances', false); dessinerSeance(); };
}
function ouvrirVacances(P, pi) {
  const S = SEANCE, G = P[pi], lettres = 'ABCD';
  configurerPiedFeuille('exo');
  EXO = {
    i: G[0], sup: G, modifie: false, vacances: true,
    membres: G.map((i, mi) => {
      const e = S.exercices[i], pal = paliersVacances(e);
      const deja = fait(e.rep) ? lireSeries(e.rep, e.poids, e.set).map((x, k) => ({ ...x, g: k, ok: fait(x.rep) })) : null;
      return { i, e, o: null, lettre: lettres[mi], modifie: false, avant: [], series: deja || pal.map((kg, k) => ({ rep: '?', poids: kg, g: k, ok: false })) };
    })
  };
  const M = EXO.membres;
  $('#f-etape').textContent = (pi + 1) + ' sur ' + P.length;
  const demos = M.map(m => htmlDemo(m.e.nom, true)).filter(Boolean);
  $('#f-defile').innerHTML = `${demos.length ? `<div class="demos-sup">${demos.join('')}</div>` : ''}    <h2 class="exo-titre">${M.map(m => esc(nomSans(m.e.nom))).join(' <span class="sup-plus">+</span> ')}</h2>
    <p class="sup-aide">À l'échec, puis tu baisses le poids sans pause${M.length > 1 ? '. A, puis B' : ''}.</p>
    <div id="f-series"></div>
    <div class="etat-envoi" id="f-etat"></div>
    ${M.map((m, mi) => `<textarea id="f-rem-${mi}" class="cache">${esc(/vacances/i.test(m.e.remarque || '') ? m.e.remarque : ('Vacances : dégressive à l\'échec' + (m.e.remarque ? ' · ' + m.e.remarque : '')))}</textarea>`).join('')}`;
  const dessiner = () => {
    $('#f-series').innerHTML = M.map((m, mi) => `<div class="sup-membre-tete" style="margin-top:14px"><span class="sup-lettre">${m.lettre}</span><b>${esc(nomSans(m.e.nom))}</b></div>
      <div class="series-tete">${teteSeries(false)}</div>` + m.series.map((x, k) => htmlSerie(x, k, { m: mi, etiquette: k ? '↓' : `<span class="sup-lettre">${m.lettre}</span>`, lib: nomSans(m.e.nom) + (k ? ', palier ' + (k + 1) : ', série'), ph: 'échec', pd: x.poids })).join('')).join('')
      + (M.some(m => m.series.some(x => x.ok)) ? '<p class="aide-modif">Appui long sur une ligne pour la corriger.</p>' : ''); majCible();
    $$('#f-series .serie').forEach(l => {
      const mi = +l.dataset.m, k = +l.dataset.k, m = M[mi];
      brancherSerie(l, m.series[k], k, {
        liste: m.series, avant: [], nom: m.lettre, pasPropager: true, marquer: () => { m.modifie = true; EXO.modifie = true; },
        redessiner: dessiner, sauver: () => sauverExo(EXO.i, true),
        apres: () => { if (M.every(y => y.series.every(z => z.ok))) lancerRepos(); },
        kgInputs: () => $$(`#f-series .serie[data-m="${mi}"] .in-kg`), ligne: q => $(`#f-series .serie[data-m="${mi}"][data-k="${q}"]`)
      });
    });
  };
  dessiner();
  const suiv = P[pi + 1];
  $('#f-suivant-t').textContent = suiv ? 'Ensuite' : 'Dernier superset';
  $('#f-suivant-n').textContent = suiv ? suiv.map(i => nomSans(S.exercices[i].nom)).join(' + ') : 'Terminer la séance';
  $('#f-suivant').onclick = () => { if (EXO && EXO.modifie) sauverExo(EXO.i); if (suiv) glisserVers(() => ouvrirVacances(P, pi + 1)); else { fermerFeuille(); ouvrirBilan(); } };
  EXO.cleRepos = 'repos_vacances'; EXO.repos = lire(EXO.cleRepos) || 90;
  majRepos();
  $('#f-repos').onclick = () => finRepos > Date.now() ? arreterRepos() : lancerRepos();
  $('#f-defile').scrollTop = 0;
  ouvrirFeuille(); dernierExo = { d: S.date, i: G[0], p: pi, nom: '' }; noterOuJenSuis();
}
$('#jour-moins').onclick = () => { jourChoisi = decaler(jourChoisi, -1); chargerSeance(jourChoisi); };
$('#jour-plus').onclick = () => { jourChoisi = decaler(jourChoisi, 1); chargerSeance(jourChoisi); };

// ---------- Feuille polyvalente ----------
let feuilleOuverte = false, EXO = null, minuteur = null, finRepos = 0, sauveMinuteur = null;
function configurerPiedFeuille(mode, opts = {}) {
  const pied = $('#f-pied');
  if (mode === 'aucun') {
    pied.classList.add('cache');
    $('#f-fermer').onclick = fermerFeuille;
    return;
  }
  pied.classList.remove('cache');
  const exo = mode === 'exo';
  ['#f-ajuste', '#f-suivant'].forEach(s => $(s).classList.toggle('cache', !exo));
  const act = $('#f-action');
  act.classList.toggle('cache', exo);
  if (!exo) {
    act.className = 'btn ' + (opts.second ? 'second' : 'principal');
    act.textContent = opts.texte || 'Fermer';
    act.onclick = opts.action || fermerFeuille;
  }
  $('#f-fermer').onclick = fermerFeuille;
}
// Passage à l'exercice suivant : la page part doucement à gauche, la suivante arrive de la droite (façon iOS).
let glisse = false;
function glisserVers(fn) {
  const d = $('#f-defile'); if (glisse) return; glisse = true;
  d.classList.remove('arrive'); d.classList.add('part');
  setTimeout(() => {
    fn(); d.classList.remove('part'); void d.offsetWidth; d.classList.add('arrive');
    setTimeout(() => { d.classList.remove('arrive'); glisse = false; }, 380);
  }, 170);
}
function ouvrirFeuille() { feuilleOuverte = true; document.body.classList.add('feuille-on'); majReposMini(); $('#feuille').classList.add('ouverte'); $('#feuille-fond').classList.add('ouverte'); document.body.style.overflow = 'hidden'; }
function fermerFeuille() {
  if (EXO && EXO.modifie) sauverExo(EXO.i);
  arreterCameraBilan();
  arreterScanAliment();
  feuilleOuverte = false; EXO = null; garder('ou', null);
  document.body.classList.remove('feuille-on'); majReposMini();
  $('#feuille').classList.remove('ouverte'); $('#feuille-fond').classList.remove('ouverte');
  document.body.style.overflow = '';
  if (SEANCE && ecranActuel === 'seance') dessinerSeance();
}
$('#f-fermer').onclick = fermerFeuille; $('#feuille-fond').onclick = fermerFeuille;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && feuilleOuverte) fermerFeuille(); });
// Glisser la feuille vers le bas par son en-tête : elle suit le doigt, résiste vers le haut, et part avec l'élan du geste.
(function () {
  const f = $('#feuille'), fond = $('#feuille-fond'); let y0 = null, pts = [], bouge = false;
  const debut = e => { if (e.target.closest('button')) return; y0 = e.clientY; pts = [[e.timeStamp, y0]]; bouge = false; };
  f.querySelector('.poignee').addEventListener('pointerdown', debut); f.querySelector('.haut').addEventListener('pointerdown', debut);
  window.addEventListener('pointermove', e => {
    if (y0 == null) return; const d = e.clientY - y0;
    if (!bouge && Math.abs(d) < 6) return; bouge = true;
    pts.push([e.timeStamp, e.clientY]); if (pts.length > 6) pts.shift();
    f.style.transition = fond.style.transition = 'none';
    f.style.transform = `translateY(${d > 0 ? d : -Math.sqrt(-d)}px)`; fond.style.opacity = String(Math.max(0, 1 - Math.max(0, d) / f.offsetHeight));
  });
  const fin = e => {
    if (y0 == null) return; const d = e.clientY - y0, [t1, y1] = pts[0], v = (e.clientY - y1) / Math.max(1, e.timeStamp - t1); y0 = null;
    if (!bouge) return; void f.offsetWidth;
    f.style.transition = fond.style.transition = ''; f.style.transform = fond.style.opacity = '';
    if (e.type !== 'pointercancel' && (d > f.offsetHeight * .35 || (v > .5 && d > 30))) { tactile('leger'); fermerFeuille(); }
  };
  window.addEventListener('pointerup', fin); window.addEventListener('pointercancel', fin);
})();

const repEnSec = t => { t = String(t || '').toLowerCase().replace(',', '.'); const mm = t.match(/(\d+)\s*(?:[:'h]|min|mn)\s*(\d{2})/); if (mm) return +mm[1] * 60 + +mm[2]; const m = t.match(/(\d+(?:\.\d+)?)\s*(?:-\s*\d+(?:\.\d+)?)?\s*(min|mn|m\b|'|s|sec)?/); if (!m) return 120; const v = parseFloat(m[1]); return /s/.test(m[2] || '') && !/min|mn/.test(m[2] || '') ? v : v * 60; };
const BARRE = /squat|bench|rdl|deadlift|soulev|rowing barre|military|ohp|développé|hip thrust|good morning|front squat/i;
const PAS_BARRE = /halt|db |machine|poulie|câble|cable|smith|leg press|presse|élastique|elastique|kettle|landmine|uni /i;
function disques(kg) {
  let c = (kg - 20) / 2; const out = []; if (c <= 0) return out;
  for (const p of [25, 20, 15, 10, 5, 2.5, 1.25]) while (c >= p - 1e-6) { out.push(p); c -= p; }
  return out;
}
function dessinBarre(kg) {
  const d = disques(kg); if (!d.length) return '';
  const coul = { 25: 'var(--disque-25)', 20: 'var(--disque-20)', 15: 'var(--disque-15)', 10: 'var(--disque-10)', 5: 'var(--disque-5)', 2.5: 'var(--disque-petit)', 1.25: 'var(--disque-petit)' };
  const haut = { 25: 70, 20: 70, 15: 62, 10: 52, 5: 40, 2.5: 30, 1.25: 24 }, larg = { 25: 12, 20: 11, 15: 10, 10: 9, 5: 7, 2.5: 6, 1.25: 5 };
  let xg = 112, xd = 228, g = '';
  d.forEach(p => {
    const w = larg[p], h = haut[p];
    g += `<rect x="${xg - w}" y="${42 - h / 2}" width="${w}" height="${h}" rx="2.5" fill="${coul[p]}" stroke="#0003"/>` + `<rect x="${xd}" y="${42 - h / 2}" width="${w}" height="${h}" rx="2.5" fill="${coul[p]}" stroke="#0003"/>`;
    xg -= w + 1.5; xd += w + 1.5;
  });
  const txt = `<b>${d.map(x => fr(x, 2)).join(' + ')}</b> de chaque côté`;
  return `<div class="barre"><svg viewBox="0 0 340 84" aria-hidden="true"><rect x="14" y="39" width="312" height="6" rx="3" fill="var(--encre-3)"/><rect x="104" y="33" width="8" height="18" rx="2" fill="var(--encre-2)"/><rect x="228" y="33" width="8" height="18" rx="2" fill="var(--encre-2)"/>${g}</svg><div class="legende">${txt}</div></div>`;
}

// Effort en un toucher (plus de clavier). Le champ caché garde la valeur envoyée dans la V2.7.
const RESTE = { 6: 'il t\'en restait 4', 7: 'il t\'en restait 3', 8: 'il t\'en restait 2', 9: 'il t\'en restait 1', 10: 'plus une seule' };
function htmlEffort(id, val, lettre) {
  const v = String(val || '').trim();
  return `<div class="effort" id="${id}-zone"><div class="effort-tete"><span>Effort${lettre ? ' ' + lettre : ''}</span><span class="effort-mot">${RESTE[v] || (v ? esc(v) : 'combien de reps restait-il ?')}</span></div>
    <div class="effort-choix" role="group" aria-label="Effort sur 10${lettre ? ', exercice ' + lettre : ''}">${[6, 7, 8, 9, 10].map(n => `<button type="button" data-v="${n}" class="${v === String(n) ? 'actif' : ''}" aria-pressed="${v === String(n)}" aria-label="${n} sur 10, ${RESTE[n]}">${n}</button>`).join('')}</div>
    <input type="hidden" id="${id}" value="${esc(v)}"></div>`;
}
function brancherEffort(id, fn) {
  const z = $('#' + id + '-zone'), inp = $('#' + id);
  z.querySelectorAll('button').forEach(b => b.onclick = () => {
    inp.value = b.dataset.v; z.querySelector('.effort-mot').textContent = RESTE[b.dataset.v];
    z.querySelectorAll('button').forEach(x => { const a = x === b; x.classList.toggle('actif', a); x.setAttribute('aria-pressed', a); }); fn();
  });
}

function ouvrirExo(i, deverrouille = false) {
  const S = SEANCE, e = S.exercices[i], T = (S.a_venir || e.barre) ? tousTravailDe(S) : travailDe(S), pos = T.findIndex(x => x.i === i);
  const lectureSeule = !!(e.barre && !deverrouille);
  const G = !lectureSeule && !S.a_venir ? groupesComplexes(T)[i] : null;
  if (G) return ouvrirSuperset(G, T);
  if (lectureSeule) {
    const suivL = T[pos + 1];
    configurerPiedFeuille('action', {
      texte: suivL ? nomSans(suivL.e.nom) : 'Fermer',
      second: true,
      action: () => suivL ? ouvrirExo(suivL.i, false) : fermerFeuille()
    });
  } else {
    configurerPiedFeuille('exo');
  }
  const o = lectureSeule ? null : objectif(e, S.nom);
  EXO = {
    i, modifie: false, lectureSeule,
    series: lireSeries(e.rep, e.poids, e.set).map(x => ({
      ...x,
      rep: lectureSeule ? x.rep : (e.barre ? '?' : x.rep),
      ok: !e.barre && fait(x.rep)
    }))
  };
  const avantS = e.avant ? lireSeries(e.avant.rep, e.avant.poids, e.set) : [];
  EXO.plan = lectureSeule ? [] : planSeries(e, o, avantS, EXO.series.length);
  if (!EXO.series.some(x => x.ok)) EXO.series.forEach((x, k) => { if (EXO.plan[k]?.monte) x.poids = EXO.plan[k].poids; });
  if (o && o.action !== 'monter' && texteCibles(EXO.plan)) o.grand = texteCibles(EXO.plan);
  const refAvant = e.avant || (e.barre && e.rep ? { rep: e.rep, poids: e.poids } : null);
  const avantTxt = refAvant && fait(refAvant.rep) ? `Dernière fois : <b>${esc(String(refAvant.rep).replace(/,/g, ', '))}</b>${esc(libKg(refAvant.poids).replace(' × ', ' à '))}` : '';
  const avisCopie = lectureSeule ? '<p class="petit">Lucas n\'a pas encore validé cette séance.</p>' : '';
  const kg = nombre(String(e.poids).split('/')[0]);
  const barre = kg && kg > 20 && BARRE.test(e.nom) && !PAS_BARRE.test(e.nom) ? dessinBarre(o?.action === 'monter' ? o.poids : kg) : '';
  const cibleReps = o?.reps || '';
  EXO.ton = o ? o.action : 'garder';
  $('#f-etape').textContent = (pos + 1) + ' sur ' + T.length;
  $('#f-defile').innerHTML = `<div class="exo-tete">${lectureSeule ? '' : htmlDemo(e.nom)}<div class="exo-tete-txt"><h2 class="exo-titre">${esc(e.nom.replace(/^\+\s*/, ''))}</h2>
    ${avantTxt ? `<p class="exo-avant">${avantTxt}</p>` : ''}</div></div>
    ${avisCopie}<div class="cible" id="f-cible"></div>${barre}
    <div class="series-tete" id="f-series-tete">${teteSeries(false)}</div>
    <div id="f-series"></div>
    ${lectureSeule
      ? `<button type="button" class="btn second mini" id="f-deverrouiller" style="width:100%;margin-top:12px">La faire quand même</button>`
      : `<div id="f-fin">${htmlEffort('f-rpe', e.rpe && !e.barre && fait(e.rep) ? e.rpe : '')}</div>${videoDemandee(S, e)}
        <details class="options"><summary>Options<span class="chev-pli" aria-hidden="true"></span></summary>
          ${[e.cible, e.repos && 'Repos ' + e.repos, e.objectif, e.rpe && !fait(e.rep) && 'Effort ' + e.rpe].filter(Boolean).length ? `<p class="petit">Consigne de Lucas : ${esc([e.cible && e.cible + ' reps', e.objectif, e.repos && 'repos ' + e.repos, e.rpe && !fait(e.rep) && 'effort ' + e.rpe].filter(Boolean).join(', '))}</p>` : ''}
          <div class="champ-rem"><label for="f-rem">Remarque pour Lucas</label><textarea id="f-rem" rows="1" placeholder="Réglage, sensations">${esc(e.remarque)}</textarea></div>
          <button type="button" class="btn second mini ajout-serie" id="f-ajout">Ajouter une série</button>
          <div id="f-plus-zone"></div>
        </details>`}
    <div class="etat-envoi" id="f-etat"></div>`;
  brancherCopier($('#f-defile'));
  dessinerSeriesExo(cibleReps, o);
  if (lectureSeule) {
    $('#f-deverrouiller').onclick = () => faireQuandMeme(i);
  } else {
    $('#f-ajout').onclick = () => { const d = EXO.series[EXO.series.length - 1]; EXO.series.push({ rep: '?', poids: d ? d.poids : '', g: d ? d.g : 0, ok: false }); EXO.modifie = true; dessinerSeriesExo(cibleReps, o); };
    const noteLibre = () => { if (EXO && EXO.i === i) EXO.modifie = true; };
    brancherEffort('f-rpe', () => { noteLibre(); sauverExo(i, true); });
    $('#f-rem').addEventListener('input', noteLibre); $('#f-rem').addEventListener('change', () => { if (EXO && EXO.i === i) sauverExo(i, true); });
    const suiv = T[pos + 1];
    $('#f-suivant-t').textContent = suiv ? 'Ensuite' : 'Dernier exo';
    $('#f-suivant-n').textContent = suiv ? suiv.e.nom.replace(/^\+\s*/, '') : (S.a_venir ? 'Fermer l\'aperçu' : 'Terminer la séance');
    $('#f-suivant').onclick = () => { if (EXO && EXO.modifie) sauverExo(i); if (suiv) glisserVers(() => ouvrirExo(suiv.i)); else { fermerFeuille(); if (!S.a_venir) ouvrirBilan(); } };
    EXO.cleRepos = 'repos_' + e.nom.replace(/^\+\s*/, '').toLowerCase();
    EXO.repos = lire(EXO.cleRepos) || repEnSec(e.repos);
    majRepos();
    $('#f-repos').onclick = () => finRepos > Date.now() ? arreterRepos() : lancerRepos();
  }
  $('#f-defile').scrollTop = 0;
  ouvrirFeuille(); if (!lectureSeule) { dernierExo = { d: S.date, i, nom: cle(e.nom) }; noterOuJenSuis(); }
}

// ---------- Faire quand même une séance barrée ----------
// Nabih fait la séance avant que Lucas l'ait reprogrammée : on enlève le barré de TOUTE la séance dans la V2.7
// (script : action « debarrer »). Les reps seulement copiées par Lucas repassent à « ? », celles déjà notées sont gardées.
// Ensuite la séance se comporte comme une séance normale (coches, objectifs, bilan de fin).
async function faireQuandMeme(i) {
  const S = SEANCE; if (!S) return;
  const b = $('#f-deverrouiller') || $('#b-quand-meme'); if (b) { b.disabled = true; b.textContent = 'Déverrouillage de la séance…'; }
  let neuf = null;
  try { const r = await appel('debarrer', { date: S.date }); if (r && r.seance && r.seance.trouve) neuf = r.seance; } catch (e) { }
  if (SEANCE !== S) return;
  if (neuf) {
    Object.assign(S, neuf);
  } else {
    // Hors ligne : déverrouillé dans le téléphone ; la 1re série envoyée débarrera aussi la V2.7 (le script le fait tout seul).
    S.a_venir = false;
    S.exercices.forEach(e => {
      if (!e.barre) return; e.barre = false;
      if (!e.boxe && String(e.set).trim() && !lire('noteBarre_' + S.date + '_' + e.ligne)) e.rep = Array(Math.max(1, Math.min(10, parseInt(e.set, 10) || 1))).fill('?').join(',');
    });
  }
  garder('seance_' + S.date, S);
  const j = A?.semaine?.find(x => x.date === S.date);
  if (j && j.etat === 'barre') { j.etat = S.date === AUJ ? 'aujourdhui' : S.date < AUJ ? 'manque' : 'avenir'; j.a_venir = false; }
  if (ecranActuel === 'seance') dessinerSeance();
  if (i != null) ouvrirExo(i); else if (feuilleOuverte) fermerFeuille();
  else { const premier = travailDe(S).find(x => !fait(x.e.rep)); if (premier) ouvrirExo(premier.i); }
}

// ---------- v2.6 : reps en plus après l'échec (« 10+4 »), supersets, vidéo demandée ----------
// Reps en plus : Lucas note « Echec + 4 » et Nabih écrit « 14+3 » dans la V2.7 (propres + en plus). Les reps propres
// (avant le +) restent la seule base des objectifs et des records.
const RE_COMPLEXE = /super\s?set|giant|tri-?set|bi-?set|circuit/i;
const estPlusNom = n => /^\+/.test(String(n || '').trim());
const nomSans = n => String(n || '').replace(/^\+\s*/, '').trim();
// Séries complexes (fiche Lucas 3.2.5) : le nom du superset est dans la colonne Repos et l'exercice suivant commence par « + ».
function groupesComplexes(T) {
  const out = {}; let cur = null;
  T.forEach((x, k) => {
    const prev = T[k - 1];
    if (cur && (estPlusNom(x.e.nom) || (prev && RE_COMPLEXE.test(String(prev.e.repos || ''))))) cur.push(x.i); else cur = [x.i];
    out[x.i] = cur;
  });
  Object.keys(out).forEach(i => { if (out[i].length < 2) delete out[i]; });
  return out;
}
const nomComplexe = n => n === 2 ? 'Superset' : n === 3 ? 'Tri-set' : 'Giant set';
const separerPlus = r => { const s = String(r ?? ''); if (s === '?' || !s) return ['', '']; const i = s.indexOf('+'); return i < 0 ? [s.trim(), ''] : [s.slice(0, i).trim(), s.slice(i + 1).trim()]; };
// Reps partielles série par série (retour Nabih 21/12) : appui long sur N'IMPORTE quelle série → +0 à +5, quel que soit le RPE.
// Mémorisé par séance (créneau), exercice et numéro de série : pré-rempli aux séances suivantes ; +0 = retiré.
const clePart = e => 'partiel_' + cle(SEANCE?.nom || '') + '|' + cle(e.nom);
const lirePart = e => lire(clePart(e)) || {};
const garderPart = (e, k, n) => { const o = lirePart(e); if (n > 0) o[k] = n; else delete o[k]; garder(clePart(e), o); };
const aPart = e => Object.values(lirePart(e)).some(n => n > 0);
const aPlus = e => aPart(e) || aPlusCol(e);
const aPlusCol = e => { const v = lire('plus_' + cle(e.nom)); return v != null ? !!v : (/\+/.test(String(e.rep || '')) || /\+/.test(String(e.avant?.rep || '')) || /[ée]chec\s*\+/i.test(String(e.rpe || ''))); };
const teteSeries = (plus, sup) => `<span>${sup ? '' : '#'}</span><span>${plus ? 'Propres' : 'Reps'}</span>${plus ? '<span>+ après</span>' : ''}<span>Kg</span><span>✓</span>`;
function htmlSerie(x, k, o) {
  const [c, p0] = separerPlus(x.rep);
  const lib = o.lib || ('série ' + (k + 1));
  const p = p0 || (!x.ok && o.prePlus ? String(o.prePlus) : '');
  // Série faite (retour Nabih 03/12) : grisée + coche verte animée, plus de bouton ✓ ; appui long = « Modifier ».
  const faite = !o.lect && x.ok && !x.edit, ro = o.lect ? 'disabled' : faite ? 'readonly tabindex="-1"' : '';
  const anim = x.anim ? ' vient' : ''; delete x.anim;
  const pasAPas = !o.lect && !o.plus && !faite;
  return `<div class="serie ${o.plus ? 'avec-plus' : ''} ${o.lect ? 'lecture' : faite ? 'faite' + anim : x.edit ? 'edition' : ''}" data-k="${k}"${o.m != null ? ` data-m="${o.m}"` : ''}><div class="num">${o.etiquette ?? (k + 1)}</div>
      ${pasAPas ? `<div class="pas"><button type="button" data-p="-1" aria-label="Une rep de moins, ${esc(lib)}">−</button>` : ''}<input class="in-rep" inputmode="numeric" enterkeyhint="done" ${ro} aria-label="Reps${o.plus ? ' propres' : ''}, ${esc(lib)}" placeholder="${esc(o.ph)}" value="${esc(c)}">${pasAPas ? `<button type="button" data-p="1" aria-label="Une rep de plus, ${esc(lib)}">+</button></div>` : ''}
      ${o.plus ? `<input class="in-plus" inputmode="numeric" enterkeyhint="done" ${ro} aria-label="Reps en plus après l'échec, ${esc(lib)}" placeholder="${o.phPlus ? '+' + esc(o.phPlus) : '+'}" value="${esc(p)}">` : ''}
      <input class="in-kg" inputmode="decimal" enterkeyhint="done" ${ro} aria-label="Kilos, ${esc(lib)}" placeholder="kg" value="${esc(o.pd)}">
      ${faite ? `<span class="valide-ok" role="img" aria-label="${esc(lib)} faite. Maintiens la ligne pour la modifier"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`
        : `<button class="valider" ${o.lect ? 'disabled' : ''} aria-label="${x.edit ? 'Enregistrer la modification, ' : 'Valider '}${esc(lib)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>`}</div>`;
}
// c = { liste, avant, marquer, redessiner, sauver, apres, kgInputs, nom }
function brancherSerie(l, x, k, c) {
  const inR = l.querySelector('.in-rep'), inP = l.querySelector('.in-plus'), inK = l.querySelector('.in-kg');
  const compo = () => { const r = inR.value.trim().replace(/\s/g, ''), p = inP ? inP.value.replace(/\D/g, '') : ''; return r ? r + (p && +p ? '+' + p : '') : '?'; };
  inR.addEventListener('input', () => { x.rep = compo(); c.marquer(); majCible(); });
  inP?.addEventListener('input', () => { if (inR.value.trim()) x.rep = compo(); c.marquer(); });
  inK.addEventListener('input', ev => {
    // Retour Nabih 08/12 : changer le poids d'une série ne touche plus les autres séries (avant : recopié sur les suivantes).
    x.poids = ev.target.value.trim().replace('.', ','); c.marquer(); majCible();
  });
  l.querySelectorAll('.pas button').forEach(b => b.onclick = () => {
    const base = repsDe(inR.value) ?? repsDe(inR.placeholder);
    inR.value = base == null ? 1 : Math.max(0, base + (inR.value || /^\d/.test(inR.placeholder) ? +b.dataset.p : 0)); inR.dispatchEvent(new Event('input'));
  });
  if (!x.edit) appuiLong(l, () => menuModifier(l, x, k, c));
  if (x.ok && !x.edit) return;
  l.querySelector('.valider').onclick = () => {
    if (x.edit) {
      if (!inR.value.trim()) { inR.focus(); toast('Note le nombre de reps'); return; }
      x.rep = compo(); x.poids = (inK.value.trim() || x.poids).replace('.', ','); x.edit = false; x.anim = true; c.marquer();
      c.redessiner(); c.sauver(); toast((c.nom ? c.nom + ' ' : 'Série ') + (k + 1) + ' modifiée : ' + x.rep + libKg(x.poids)); vibrer(15); return;
    }
    if (!inR.value.trim()) {
      if (!/^\d/.test(inR.placeholder)) { inR.focus(); toast('Note le nombre de reps'); return; }
      inR.value = inR.placeholder;
    }
    x.rep = compo(); x.poids = (inK.value.trim() || x.poids).replace('.', ','); x.ok = true; x.anim = true; c.marquer();
    const av = c.avant[k] && fait(c.avant[k].rep) ? c.avant[k] : null;
    const record = av && ((nombre(x.poids) || 0) > (nombre(av.poids) || 0) || ((nombre(x.poids) || 0) === (nombre(av.poids) || 0) && repsDe(x.rep) > repsDe(av.rep)));
    c.redessiner();
    const defaire = () => { x.ok = false; x.rep = '?'; c.marquer(); arreterRepos(); c.redessiner(); c.sauver(); };
    const quoi = (c.nom ? c.nom + ' ' : 'Série ') + (k + 1);
    if (record) { c.ligne?.(k)?.classList.add('record'); toast('Mieux qu\'avant. ' + x.rep + libKg(x.poids), defaire); vibrer([30, 40, 30]); }
    else { toast(phrase('serie', quoi + x.rep + SEANCE.date) + '. ' + x.rep + libKg(x.poids), defaire); vibrer(20); }
    c.sauver();
    c.apres(k);
  };
}
// Appui long (≈0,45 s) sur une série faite → petit bouton « Modifier la série n ». Seule CETTE série redevient modifiable ;
// elle reste comptée comme faite (ok) pendant la modif, donc rien n'est effacé dans la V2.7 si tu fermes sans revalider.
function appuiLong(el, fn) {
  let t = null, x0 = 0, y0 = 0;
  const stop = () => { clearTimeout(t); t = null; el.classList.remove('appui'); };
  el.addEventListener('pointerdown', ev => { if (ev.target.closest('.pas button,.modif-pastille')) return; x0 = ev.clientX; y0 = ev.clientY; el.classList.add('appui'); t = setTimeout(() => { stop(); vibrer(12); fn(); }, 450); });
  el.addEventListener('pointermove', ev => { if (t && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) stop(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, stop));
  el.addEventListener('contextmenu', ev => ev.preventDefault());
}
function menuModifier(l, x, k, c) {
  document.querySelectorAll('.modif-pastille').forEach(b => b.remove());
  const quoi = (c.nom ? c.nom + ' ' : 'la série ') + (k + 1);
  const actuel = x.ok ? (+separerPlus(x.rep)[1] || 0) : (c.part ? c.part.lire(k) : 0);
  const b = document.createElement('div'); b.className = 'modif-pastille' + (c.part ? ' avec-part' : '');
  b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Options de ' + quoi);
  b.innerHTML = (x.ok ? `<button type="button" class="mp-modif">Modifier ${esc(quoi)}</button>` : '')
    + (c.part ? `<div class="mp-part"><span>Reps partielles</span><div class="mp-choix">${[0, 1, 2, 3, 4, 5].map(n => `<button type="button" data-n="${n}" class="${n === actuel ? 'actif' : ''}" aria-pressed="${n === actuel}" aria-label="${n ? '+' + n + ' reps partielles' : 'Pas de reps partielles'}">${n ? '+' + n : 'Aucune'}</button>`).join('')}</div></div>` : '');
  if (!b.children.length) return;
  l.appendChild(b);
  const fermer = ev => { if (!b.contains(ev.target)) { b.remove(); document.removeEventListener('pointerdown', fermer, true); } };
  setTimeout(() => document.addEventListener('pointerdown', fermer, true), 0);
  const fin = () => { document.removeEventListener('pointerdown', fermer, true); b.remove(); };
  b.querySelector('.mp-modif')?.addEventListener('click', () => {
    fin(); c.liste.forEach(y => { y.edit = false; }); x.edit = true; c.redessiner();
    const ln = c.ligne?.(k); const inp = ln?.querySelector('.in-rep'); if (inp) { inp.focus(); inp.select?.(); }
  });
  b.querySelectorAll('.mp-choix button').forEach(bt => bt.addEventListener('click', () => {
    const n = +bt.dataset.n; fin(); c.part.garder(k, n);
    if (x.ok) {
      const propres = separerPlus(x.rep)[0] || x.rep;
      x.rep = propres + (n ? '+' + n : ''); x.anim = true; c.marquer(); c.redessiner(); c.sauver();
      toast((c.nom ? c.nom + ' ' : 'Série ') + (k + 1) + (n ? ' : ' + x.rep + ' (dont +' + n + ' partielles)' : ' : reps partielles retirées'));
    } else {
      c.redessiner();
      toast(n ? '+' + n + ' reps partielles sur ' + quoi + ' : gardé pour les prochaines séances' : 'Reps partielles retirées de ' + quoi);
    }
    vibrer(12);
  }));
}
function basculerPlus(e, redessiner) {
  const v = !aPlus(e); garder('plus_' + cle(e.nom), v); if (!v) garder(clePart(e), {}); redessiner();
  toast(v ? 'Colonne « + après » ajoutée : reps propres, puis reps en plus après l\'échec' : 'Colonne « + après » retirée');
}
const lienPlus = plus => (plus ? `` : '')
  + `<button type="button" class="lien lien-plus" id="f-plus-bascule">${plus ? 'Retirer la colonne « + après »' : 'Ajouter des reps après l\'échec'}</button>`;

// v2.6 : démonstration animée en boucle (le personnage de Naab fait l'exercice). Fichiers dans img/demos/.
const DEMOS = [
  [/front\s*squat/i, 'front-squat'],
  [/\bsquat\b/i, 'squat', /front|hack|split|bulgar|goblet|sissy|pistol|presse|leg press|smith/i],
  [/bayesian/i, 'bayesian-curl'],
  [/soko/i, 'soko-curl'],
  [/french\s*press/i, 'french-press'],
  [/tempo\s*bench|^bench\b/i, 'tempo-bench'],
  [/row(ing)?\s*machine/i, 'row-machine'],
  [/rowing\s*uni|row(ing)?.*c[âa]ble/i, 'rowing-uni-cable'],
  [/[ée]l[ée]vation.*lat/i, 'elevation-laterale'],
  [/roulette|ab\s*wheel/i, 'roulette-abdo'],
  [/double\s*d[ée]ficit/i, 'double-deficit-rdl'],
  [/\brdl\b|soulev[ée] de terre roumain/i, 'rdl', /d[ée]ficit/i],
  [/traction.*neutre/i, 'traction-neutre'],
  [/traction.*pronation/i, 'traction-pronation'],
  [/barrel/i, 'barrel-press'],
  [/reverse\s*nordic/i, 'reverse-nordic'],
  [/wri?si?t\s*curl/i, 'wrist-curl'],
  [/wri?si?t\s*ext/i, 'wrist-extension'],
  [/neck\s*curl/i, 'neck-curl'],
  [/neck\s*ext/i, 'neck-extension'],
  [/neck\s*rot/i, 'neck-rotation'],
  [/pull\s*apart/i, 'pull-apart'],
  [/\bad\s*press/i, 'ad-press'],
  [/chest\s*press/i, 'chest-press'],
  [/leg\s*curl/i, 'leg-curl-allonge'],
  [/adducteur/i, 'adducteurs'],
  [/mollet|calf/i, 'mollet-leg-press'],
  [/tirage\s*vertical|lat\s*pull/i, 'tirage-vertical'],
  [/b[ûu]cheron/i, 'bucheron']
];
function demoDe(nom) {
  const n = nomSans(nom);
  const d = DEMOS.find(([re, , sauf]) => re.test(n) && !(sauf && sauf.test(n)));
  return d ? d[1] : null;
}
function htmlDemo(nom, petit) {
  const f = demoDe(nom); if (!f) return '';
  // Les 16 images sont côte à côte dans une seule image (transparence sans perte, générée SANS fond) et l'appli
  // les fait défiler elle-même : ni vidéo (fond coloré sur iPhone), ni image animée (figée par « Réduire les
  // animations » / lecture auto des images animées de l'iPhone). Toujours animée : Nabih la veut animée.
  return `<div class="demo-exo${petit ? ' petit' : ''}"><div class="demo-cadre"><img src="img/demos/${f}-planche.webp" alt="Démonstration : ${esc(nomSans(nom))}" decoding="async" onload="this.parentNode.style.aspectRatio=(this.naturalWidth/${DEMO_IMAGES})+'/'+this.naturalHeight"></div></div>`;
}
const DEMO_IMAGES = 16;
let demoImage = 0;
setInterval(() => {
  const l = document.querySelectorAll('.demo-cadre img'); if (!l.length) return;
  demoImage = (demoImage + 1) % DEMO_IMAGES;
  l.forEach(i => { i.style.transform = `translateX(${-demoImage * 100 / DEMO_IMAGES}%)`; });
}, 156);
// Vidéo pour Lucas (retour Nabih 03/12) : PAS de Drive, ça se passe dans la conversation Instagram avec Lucas.
// Instagram n'autorise aucune appli à écrire seule dans un message privé : le plus court possible = filmer dans l'appli,
// puis la feuille de partage iPhone s'ouvre avec la vidéo et la légende → Instagram → Lucas → Envoyer.
// Dans l'appli iPhone native, le pont `naabVideo` (s'il existe) fait la caméra + le partage en natif.
function videoDemandee(S, e) {
  if (!e.video) return '';
  const legende = `${nomSans(e.nom)} · ${nomCourt(S.nom) || S.nom} · ${court(S.date)}`;
  const envoyee = lire('video_' + S.date + '_' + e.ligne);
  return `<div class="bandeau-video"><b>${envoyee ? 'Vidéo envoyée à Lucas' : 'Lucas veut une vidéo, de profil'}</b>
    <label class="btn second mini btn-video" data-video-legende="${esc(legende)}" data-video-cle="${esc(S.date + '_' + e.ligne)}">Filmer<input type="file" accept="video/*" hidden></label></div>`;
}
function brancherCopier(racine) {
  racine.querySelectorAll('[data-copier]').forEach(b => b.onclick = async () => {
    try { await navigator.clipboard.writeText(b.dataset.copier); toast('Nom copié : ' + b.dataset.copier); } catch (err) { toast(b.dataset.copier); }
  });
  racine.querySelectorAll('[data-video-legende]').forEach(lab => {
    const legende = lab.dataset.videoLegende, inp = lab.querySelector('input');
    const pont = window.webkit?.messageHandlers?.naabVideo;
    if (pont) lab.onclick = ev => { ev.preventDefault(); pont.postMessage({ cmd: 'filmer', legende }); garder('video_' + lab.dataset.videoCle, Date.now()); };
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      lab.insertAdjacentHTML('afterend', '<button type="button" class="btn principal mini btn-insta">Envoyer à Lucas sur Instagram</button>');
      lab.nextElementSibling.onclick = async ev => {
        try { await navigator.clipboard.writeText(legende); } catch (err) { }
        try {
          if (navigator.canShare && navigator.canShare({ files: [f] })) {
            await navigator.share({ files: [f], text: legende });
            garder('video_' + lab.dataset.videoCle, Date.now()); ev.target.remove(); toast('Vidéo partagée ✓');
          } else toast('Ce téléphone ne sait pas partager la vidéo depuis l\'appli. Elle est dans ta pellicule.');
        } catch (err) { if (err.name !== 'AbortError') toast('Partage impossible : ' + err.message); }
      };
    };
  });
}

const AIDE_SERIE = '<p class="aide-modif">Appui long sur une série : corriger ou ajouter des partielles.</p>';
// En haut, en énorme : ce qu'il faut soulever MAINTENANT. Une seule ligne de série est active, les autres s'effacent.
function majCible() {
  if (!EXO) return;
  const lignes = $$('#f-series .serie'), cour = lignes.find(l => !l.classList.contains('faite'));
  lignes.forEach(l => { l.classList.toggle('courante', l === cour); l.classList.toggle('apres', l !== cour && !l.classList.contains('faite')); });
  $('#f-pied').classList.toggle('tout-fait', !cour); $('#f-fin')?.classList.toggle('cache', !!cour);
  const z = $('#f-cible'); if (!z) return;
  const m = EXO.membres && cour ? EXO.membres[+cour.dataset.m] : null, k = cour ? +cour.dataset.k : -1;
  if (!cour) { z.innerHTML = `<div class="cible-gros fini">Exo plié</div>`; return; }
  const kg = cour.querySelector('.in-kg').value.trim(), reps = cour.querySelector('.in-rep').value || cour.querySelector('.in-rep').placeholder, p = (m ? m.plan : EXO.plan)?.[k];
  const ton = p?.monte ? 'monter' : p?.plusLourd ? 'lourd' : (m ? m.o?.action : EXO.ton) === 'signaler' ? 'signaler' : 'garder';
  const nombreKg = /^\d/.test(kg);
  z.innerHTML = `${m ? `<div class="cible-nom"><span class="sup-lettre">${m.lettre}</span>${esc(nomSans(m.e.nom))}</div>` : ''}
    <div class="cible-gros">${nombreKg ? `<span>${esc(kg)}<small>kg</small></span><i>×</i>` : ''}<span>${esc(reps || '?')}${nombreKg ? '' : '<small>reps</small>'}</span></div>
    ${p?.reps ? `<p class="cible-ton">${esc((m ? m.e : SEANCE.exercices[EXO.i]).cible ? 'Lucas demande ' + (m ? m.e : SEANCE.exercices[EXO.i]).cible + ' reps.' : phrase(ton, SEANCE.date + (m ? m.e.nom : SEANCE.exercices[EXO.i].nom)))}</p>` : ''}`;
}
function dessinerSeriesExo(cibleReps, o) {
  const e = SEANCE.exercices[EXO.i];
  const lect = !!EXO.lectureSeule, plus = !lect && aPlus(e);
  const srcAvant = e.avant || (e.barre && e.rep ? { rep: e.rep, poids: e.poids } : null);
  const avant = srcAvant ? lireSeries(srcAvant.rep, srcAvant.poids, e.set) : [];
  const tete = $('#f-series-tete'); if (tete) { tete.className = 'series-tete' + (plus ? ' avec-plus' : ''); tete.innerHTML = teteSeries(plus); }
  $('#f-series').innerHTML = EXO.series.map((x, k) => htmlSerie(x, k, {
    lect, plus, prePlus: lirePart(e)[k], ph: EXO.plan?.[k]?.reps || cibleReps || repsDe(avant[k]?.rep) || '', phPlus: separerPlus(avant[k]?.rep)[1],
    pd: x.poids || (o?.action === 'monter' ? fr(o.poids, 2) : '')
  })).join('');
  if (lect) return;
  $('#f-plus-zone').innerHTML = AIDE_SERIE + lienPlus(plus); majCible();
  const redessiner = () => dessinerSeriesExo(cibleReps, o);
  $('#f-plus-bascule').onclick = () => basculerPlus(e, redessiner);
  $$('#f-series .serie').forEach(l => {
    const k = +l.dataset.k;
    brancherSerie(l, EXO.series[k], k, {
      liste: EXO.series, avant, marquer: () => { EXO.modifie = true; }, redessiner, sauver: () => sauverExo(EXO.i, true),
      part: { lire: j => lirePart(e)[j] || 0, garder: (j, n) => garderPart(e, j, n) },
      apres: () => { if (EXO.series.some(y => !y.ok)) lancerRepos(); },
      kgInputs: () => $$('#f-series .in-kg'), ligne: m => $$('#f-series .serie')[m]
    });
  });
}

// ---------- Superset : une seule page, séries rangées par tour (A1, B1, repos, A2, B2…) ----------
function ouvrirSuperset(G, T) {
  const S = SEANCE, lettres = 'ABCDEF';
  const posD = T.findIndex(x => x.i === G[0]), posF = T.findIndex(x => x.i === G[G.length - 1]);
  configurerPiedFeuille('exo');
  EXO = {
    i: G[0], sup: G, modifie: false,
    membres: G.map((i, mi) => {
      const e = S.exercices[i], o = objectif(e, S.nom);
      const series = lireSeries(e.rep, e.poids, e.set).map(x => ({ ...x, ok: fait(x.rep) }));
      const avS = e.avant ? lireSeries(e.avant.rep, e.avant.poids, e.set) : [], plan = planSeries(e, o, avS, series.length);
      if (!series.some(x => x.ok)) series.forEach((x, k) => { if (plan[k]?.monte) x.poids = plan[k].poids; });
      if (o && o.action !== 'monter' && texteCibles(plan)) o.grand = texteCibles(plan);
      return { i, e, o, plan, series, modifie: false, lettre: lettres[mi] || String(mi + 1), avant: e.avant ? lireSeries(e.avant.rep, e.avant.poids, e.set) : [] };
    })
  };
  const M = EXO.membres, dernier = M[M.length - 1].e, type = nomComplexe(G.length);
  const tours = Math.max(...M.map(m => m.series.length));
  $('#f-etape').textContent = `${type} · ${posF + 1} sur ${T.length}`;
  const demos = M.map(m => htmlDemo(m.e.nom, true)).filter(Boolean);
  $('#f-defile').innerHTML = `${demos.length ? `<div class="demos-sup">${demos.join('')}</div>` : ''}<div class="cible" id="f-cible"></div>
    <div class="series-tete" id="f-series-tete"></div>
    <div id="f-series"></div>
    <div id="f-fin">${M.map((m, mi) => htmlEffort('f-rpe-' + mi, m.e.rpe && fait(m.e.rep) ? m.e.rpe : '', m.lettre)).join('')}</div>${M.map(m => videoDemandee(S, m.e)).join('')}
    <details class="options"><summary>Options<span class="chev-pli" aria-hidden="true"></span></summary>
    ${M.map(m => m.e.avant ? `<p class="petit">${m.lettre}, dernière fois : <b>${esc(m.e.avant.rep)}</b>${esc(libKg(m.e.avant.poids).replace(' × ', ' à '))}</p>` : '').join('')}
    <div class="sup-champs">${M.map((m, mi) => `
      <div>
        <div class="champ-rem"><label for="f-rem-${mi}">Remarque ${m.lettre}</label><textarea id="f-rem-${mi}" rows="1" placeholder="Réglage, sensations">${esc(m.e.remarque)}</textarea></div>
      </div>`).join('')}
    </div><div id="f-plus-zone"></div></details>
    <div class="etat-envoi" id="f-etat"></div>`;
  brancherCopier($('#f-defile'));
  const X = EXO, noter = (m, tout) => () => { if (EXO !== X) return; m.modifie = true; X.modifie = true; if (tout) sauverExo(X.i, true); };
  M.forEach((m, mi) => { brancherEffort('f-rpe-' + mi, noter(m, true)); $('#f-rem-' + mi).addEventListener('input', noter(m)); $('#f-rem-' + mi).addEventListener('change', noter(m, true)); });
  dessinerSeriesSuperset();
  const suiv = T[posF + 1];
  $('#f-suivant-t').textContent = suiv ? 'Ensuite' : 'Dernier exo';
  $('#f-suivant-n').textContent = suiv ? nomSans(suiv.e.nom) : 'Terminer la séance';
  $('#f-suivant').onclick = () => { if (EXO && EXO.modifie) sauverExo(EXO.i); if (suiv) glisserVers(() => ouvrirExo(suiv.i)); else { fermerFeuille(); ouvrirBilan(); } };
  EXO.cleRepos = 'repos_' + nomSans(dernier.nom).toLowerCase();
  EXO.repos = lire(EXO.cleRepos) || repEnSec(RE_COMPLEXE.test(dernier.repos || '') ? '' : dernier.repos);
  majRepos();
  $('#f-repos').onclick = () => finRepos > Date.now() ? arreterRepos() : lancerRepos();
  $('#f-defile').scrollTop = 0;
  ouvrirFeuille(); dernierExo = { d: S.date, i: G[0], nom: cle(S.exercices[G[0]].nom) }; noterOuJenSuis();
}
function dessinerSeriesSuperset() {
  const M = EXO.membres, tours = Math.max(...M.map(m => m.series.length));
  const plus = M.some(m => aPlus(m.e));
  const tete = $('#f-series-tete'); tete.className = 'series-tete sup' + (plus ? ' avec-plus' : ''); tete.innerHTML = teteSeries(plus, true);
  let h = '';
  for (let t = 0; t < tours; t++) {
    const fini = M.every(m => !m.series[t] || m.series[t].ok);
    h += `<div class="tour-titre ${fini ? 'fini' : ''}">Tour ${t + 1}</div>`;
    M.forEach((m, mi) => {
      const x = m.series[t]; if (!x) return;
      h += htmlSerie(x, t, {
        plus, prePlus: lirePart(m.e)[t], m: mi, etiquette: `<span class="sup-lettre">${m.lettre}</span>`, lib: nomSans(m.e.nom) + ', tour ' + (t + 1),
        ph: m.plan?.[t]?.reps || m.o?.reps || repsDe(m.avant[t]?.rep) || '', phPlus: separerPlus(m.avant[t]?.rep)[1],
        pd: x.poids || (m.o?.action === 'monter' ? fr(m.o.poids, 2) : '')
      });
    });
  }
  $('#f-series').innerHTML = h; $('#f-plus-zone').innerHTML = AIDE_SERIE + lienPlus(plus); majCible();
  $('#f-plus-bascule').onclick = () => { const v = !plus; M.forEach(m => { garder('plus_' + cle(m.e.nom), v); if (!v) garder(clePart(m.e), {}); }); dessinerSeriesSuperset(); toast(v ? 'Colonne « + après » ajoutée' : 'Colonne « + après » retirée'); };
  $$('#f-series .serie').forEach(l => {
    const mi = +l.dataset.m, t = +l.dataset.k, m = M[mi];
    brancherSerie(l, m.series[t], t, {
      liste: m.series, avant: m.avant, nom: m.lettre, marquer: () => { m.modifie = true; EXO.modifie = true; },
      part: { lire: j => lirePart(m.e)[j] || 0, garder: (j, n) => garderPart(m.e, j, n) },
      redessiner: dessinerSeriesSuperset, sauver: () => sauverExo(EXO.i, true),
      kgInputs: () => $$(`#f-series .serie[data-m="${mi}"] .in-kg`), ligne: k => $(`#f-series .serie[data-m="${mi}"][data-k="${k}"]`),
      apres: k => {
        const reste = M.findIndex((y, j) => y.series[k] && !y.series[k].ok);
        if (reste < 0) {
          if (M.some(y => y.series.some(s => !s.ok))) { lancerRepos();  }
          return;
        }
        arreterRepos();
        const inp = $(`#f-series .serie[data-m="${reste}"][data-k="${k}"] .in-rep`);
        if (inp) { inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); toast('Enchaîne : ' + nomSans(M[reste].e.nom)); }
      }
    });
  });
}

// Tout est lu dans la page AVANT le premier envoi : passer vite à l'exercice suivant ne mélange plus les champs.
function sauverExo(i, silencieux) {
  const ex = EXO && (EXO.sup ? EXO.sup.includes(i) : EXO.i === i) ? EXO : null;
  if (!ex) return Promise.resolve();
  const envois = ex.sup
    ? ex.membres.map((m, mi) => m.modifie && [m.i, m, m.series, $('#f-rpe-' + mi)?.value.trim() || '', $('#f-rem-' + mi)?.value ?? m.e.remarque ?? '']).filter(Boolean)
    : ex.modifie ? [[i, ex, ex.series, $('#f-rpe')?.value.trim() || '', $('#f-rem')?.value ?? '']] : [];
  const p = envois.map(a => envoyerExo(...a));
  ex.modifie = false;
  if (!silencieux) dessinerAccueil();
  return Promise.all(p);
}
async function envoyerExo(i, ex, seriesSrc, rpe, rem) {
  const S = SEANCE, e = S.exercices[i];
  const series = seriesSrc.map(x => ({ rep: x.ok ? x.rep : '?', poids: x.poids, g: x.g }));
  const { rep, poids } = ecrireSeries(series, e.poids);
  const envoi = { date: S.date, ligne: e.ligne, nom: e.nom, rep, poids, remarque: rem };
  if (rpe) envoi.rpe = rpe;
  ex.modifie = false;
  if (rep === e.rep && poids === e.poids && rem === (e.remarque || '') && (!rpe || rpe === e.rpe)) return;
  if (e.barre || S.a_venir) garder('noteBarre_' + S.date + '_' + e.ligne, 1);
  Object.assign(e, { rep, poids, remarque: rem }); if (rpe) e.rpe = rpe; if (series.some(x => x.rep !== '?')) e.barre = false;
  garder('seance_' + S.date, S); memoriserMesSeries(S.date, e, envoi); noterOuJenSuis();
  const ici = () => $('#f-etat') && EXO && (EXO.i === i || (EXO.sup && EXO.sup.includes(i)));
  const dire = (cls, t) => { if (!ici()) return; $('#f-etat').className = 'etat-envoi ' + cls; $('#f-etat').textContent = t; };
  clearTimeout(sauveMinuteur); dire('', 'Enregistrement…');
  const res = await mettreEnFile(envoi);
  if (res.ok) {
    // La réponse va dans la séance affichée maintenant (elle a pu être relue entre-temps), sauf si une série plus récente attend.
    const cur = SEANCE && SEANCE.date === S.date ? SEANCE : lire('seance_' + S.date) || S, e2 = cur.exercices.find(y => y.ligne === envoi.ligne && cle(y.nom) === cle(envoi.nom));
    if (e2 && res.r?.exercice && !file().some(y => y.date === envoi.date && y.ligne === envoi.ligne)) { Object.assign(e2, res.r.exercice); garder('seance_' + S.date, cur); }
    dire('ok', DEMO ? 'Gardé en mode exemple' : 'Écrit dans la V2.7'); sauveMinuteur = setTimeout(() => dire('', ''), 2500);
  } else if (res.attente) dire('', 'Gardé dans le téléphone, partira au retour du réseau');
  else if (res.refus) dire('err', res.refus);
}

let audio = null;
function bip() {
  try {
    if (!audio) return;
    [0, 0.25].forEach(t => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, audio.currentTime + t); g.gain.exponentialRampToValueAtTime(0.4, audio.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.18); o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.2); });
  } catch (e) { }
}
function infosReposIle(dureeSec) {
  const S = SEANCE, seance = nomCourt(S?.nom) || 'Séance';
  if (EXO?.membres?.length) {
    const M = EXO.membres, tours = Math.max(1, ...M.map(m => m.series.length));
    const faits = Math.min(...M.map(m => m.series.filter(x => x.ok).length));
    return {
      seance,
      exercice: M.map(m => nomSans(m.e.nom)).join(' + '),
      serie: Math.min(tours, faits + 1),
      series: tours,
      cible: M[0]?.o?.court || '',
      duree: dureeSec,
      finMs: finRepos
    };
  }
  const e = (S && EXO != null) ? S.exercices?.[EXO.i] : null;
  const liste = EXO?.series || [];
  const faites = liste.filter(x => x.ok).length, total = Math.max(1, liste.length || (nombre(e?.set) || 3));
  const proch = Math.min(total, faites + 1);
  const o = e ? objectif(e, S?.nom) : null;
  const pd = liste[proch - 1]?.poids || e?.poids || '';
  const rp = EXO?.plan?.[proch - 1]?.reps || o?.reps || '';
  const cible = pd && /^\d/.test(String(pd).trim()) ? pd + ' kg' + (rp ? ' × ' + rp : '') : rp ? rp + ' reps' : '';
  return {
    seance,
    exercice: e ? nomSans(e.nom) : seance,
    serie: proch,
    series: total,
    cible,
    duree: dureeSec,
    finMs: finRepos
  };
}
function envoyerIle(msg) {
  try { window.webkit?.messageHandlers?.naabRepos?.postMessage(msg); } catch (e) { }
}
function lancerRepos() {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { }
  const d = EXO?.repos || 120;
  finRepos = Date.now() + d * 1000;
  dureeRepos = d; garder('repos', { fin: finRepos, duree: d });
  clearInterval(minuteur); minuteur = setInterval(majRepos, 250); majRepos();
  envoyerIle(Object.assign({ cmd: 'start' }, infosReposIle(d)));
}
function ajusterRepos(d) {
  if (!EXO && !(finRepos > Date.now())) return;
  if (finRepos > Date.now()) {
    finRepos = Math.max(Date.now() + 5000, finRepos + d * 1000); dureeRepos = Math.max(dureeRepos, (finRepos - Date.now()) / 1000); garder('repos', { fin: finRepos, duree: dureeRepos });
    majRepos();
    envoyerIle({ cmd: 'adjust', delta: d, finMs: finRepos });
    return;
  }
  EXO.repos = Math.min(600, Math.max(30, (EXO.repos || 120) + d)); garder(EXO.cleRepos, EXO.repos); majRepos();
  toast('Repos réglé à ' + Math.floor(EXO.repos / 60) + ':' + String(EXO.repos % 60).padStart(2, '0'));
}
$$('#f-ajuste .aj-btn').forEach(b => b.onclick = () => ajusterRepos(+b.dataset.d));
function arreterRepos(depuisIle) {
  finRepos = 0; clearInterval(minuteur); garder('repos', null); majRepos();
  if (!depuisIle) envoyerIle({ cmd: 'stop' });
}
window.naabDepuisIle = function (etat) {
  if (!etat || !etat.actif || !etat.finMs || etat.finMs <= Date.now()) {
    if (finRepos) arreterRepos(true);
    return;
  }
  finRepos = etat.finMs; dureeRepos = Math.max(dureeRepos, (finRepos - Date.now()) / 1000);
  clearInterval(minuteur); minuteur = setInterval(majRepos, 250); majRepos();
};
let dureeRepos = 120;
const mmss = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
function majRepos() {
  const b = $('#f-repos'), v = $('#f-repos-v'), reste = Math.ceil((finRepos - Date.now()) / 1000);
  if (finRepos && reste <= 0) {
    arreterRepos();
    if (reste > -10) { vibrer([200, 100, 200]); bip(); toast(phrase('repos', Date.now())); }
    return;
  }
  const actif = !!finRepos, g = $('#f-ajuste');
  b.classList.toggle('actif', actif); $('#f-pied').classList.toggle('en-repos', actif); g.classList.toggle('actif', actif);
  g.style.setProperty('--reste', actif ? Math.min(1, reste / dureeRepos).toFixed(3) : 0);
  b.querySelector('span').textContent = actif ? 'Arrêter' : 'Repos'; v.textContent = mmss(actif ? reste : EXO?.repos || 120);
  b.setAttribute('aria-label', actif ? 'Arrêter le repos' : 'Lancer le repos');
  majReposMini();
}
// Feuille fermée pendant le repos : le chrono reste visible au-dessus des onglets, un toucher ramène à l'exercice.
let dernierExo = null;
function majReposMini() {
  const m = $('#repos-mini'); if (!m) return;
  const vu = finRepos > Date.now() && !feuilleOuverte && ONGLETS.includes(ecranActuel);
  m.classList.toggle('visible', vu); document.body.classList.toggle('repos-on', vu); m.tabIndex = vu ? 0 : -1; m.setAttribute('aria-hidden', !vu);
  if (vu) $('#repos-mini-v').textContent = mmss(Math.ceil((finRepos - Date.now()) / 1000));
}
function noterOuJenSuis() { if (dernierExo && feuilleOuverte) garder('ou', Object.assign({}, dernierExo, { t: Date.now() })); }
function rouvrirExo(ou) {
  if (!ou) return false;
  jourChoisi = ou.d; aller('seance');
  if (!SEANCE || SEANCE.date !== ou.d || !SEANCE.trouve) return false;
  if (ou.p != null) { const P = pairesVacances(travailDe(SEANCE)); if (!P[ou.p]) return false; ouvrirVacances(P, ou.p); }
  else { const e = SEANCE.exercices[ou.i]; if (!e || e.barre || cle(e.nom) !== ou.nom) return false; ouvrirExo(ou.i); }
  return true;
}
$('#repos-mini').onclick = () => { tactile('leger'); if (!rouvrirExo(dernierExo)) aller('seance'); };
// L'iPhone peut fermer l'appli en pleine séance (appel, musique, mémoire) : on rouvre au même exercice, chrono compris.
function reprendreOuJenEtais() {
  try {
    const rp = lire('repos'); if (rp && rp.fin > Date.now()) { finRepos = rp.fin; dureeRepos = rp.duree || 120; clearInterval(minuteur); minuteur = setInterval(majRepos, 250); }
    const ou = lire('ou'); if (ou && ou.d === AUJ && Date.now() - ou.t < 45 * 60e3 && !PARAMS.has('ecran')) { dernierExo = ou; rouvrirExo(ou); }
    majRepos();
  } catch (e) { garder('ou', null); }
}

// ---------- Bilan de la séance ----------
function ouvrirBilan() {
  const S = SEANCE, T = travailDe(S);
  let series = 0, records = [], comp = [], tonnage = 0;
  T.forEach(({ e }) => {
    const s = lireSeries(e.rep, e.poids, e.set).filter(x => fait(x.rep)); series += s.length;
    s.forEach(x => { tonnage += (repsDe(x.rep) || 0) * (nombre(x.poids) || 0); });
    if (!e.avant || lire('vacances')) return;
    const a = lireSeries(e.avant.rep, e.avant.poids, e.set).filter(x => fait(x.rep));
    const nom = e.nom.replace(/^\+\s*/, '');
    if (!s.length || !a.length) return;
    // Série par série (retour Nabih 03/12) : plus lourd = progrès même avec moins de reps. Avant, on additionnait les reps
    // de toutes les séries (8+19+17 contre 10+14+14 → « −6 reps » alors que le poids avait monté).
    let dReps = 0, kgPlus = 0, kgMoins = 0;
    s.forEach((x, k) => {
      const y = a[k]; if (!y) return;
      const kx = nombre(x.poids) || 0, ky = nombre(y.poids) || 0, rx = repsDe(x.rep) || 0, ry = repsDe(y.rep) || 0;
      if (Math.abs(kx - ky) < 0.01) dReps += rx - ry;
      else if (kx > ky) kgPlus = Math.max(kgPlus, kx - ky);
      else if (kx * (1 + rx / 30) >= ky * (1 + ry / 30)) dReps += rx - ry; // plus léger mais plus fort (1RM estimé) : on garde les reps
      else kgMoins = Math.max(kgMoins, ky - kx);
    });
    const parts = [];
    if (kgPlus) parts.push('+' + fr(kgPlus, 2) + ' kg');
    if (dReps) parts.push((dReps > 0 ? '+' : '−') + Math.abs(dReps) + ' rep' + (Math.abs(dReps) > 1 ? 's' : ''));
    if (kgMoins) parts.push('−' + fr(kgMoins, 2) + ' kg');
    const mieux = kgPlus > 0 || dReps > 0, moins = kgMoins > 0 || dReps < 0;
    if (mieux && !moins) records.push(nom);
    comp.push({ nom, d: parts.join(' · ') || '=', cls: mieux && !moins ? 'bon' : moins && !mieux ? 'mauvais' : '' });
  });
  EXO = null;
  $('#f-etape').textContent = nomCourt(S.nom);
  $('#f-defile').innerHTML = `<div class="bravo"><img class="perso-fin" src="img/perso-detoure.png" alt=""><h2>${phrase('seance', S.date)}</h2></div>
    <div class="chiffres3"><div><b>${records.length}</b><span>exo${records.length > 1 ? 's' : ''} en progrès</span></div><div><b>${series}</b><span>séries</span></div><div><b>${ent(tonnage)}</b><span>kg soulevés</span></div></div>
    ${comp.length ? `<div class="carte"><h3>Par rapport à la dernière fois</h3><div class="liste">${comp.map(c => `<div class="l"><span>${esc(c.nom)}</span><span class="d ${c.cls}">${esc(c.d)}</span></div>`).join('')}</div></div>` : ''}`;
  const proch = (A?.semaine || []).find(x => x.date > S.date && x.etat !== 'repos' && x.etat !== 'barre');
  if (proch) $('#f-defile').insertAdjacentHTML('beforeend', `<p class="petit" style="text-align:center;margin:14px 0 8px">Prochaine séance : <b>${esc(nomCourt(proch.nom))}</b>, ${JOURS[deIso(proch.date).getDay()]}.</p>`);
  configurerPiedFeuille('action', { texte: 'Terminé', action: () => { fermerFeuille(); aller('accueil'); } });
  ouvrirFeuille();
  if (records.length) vibrer([30, 50, 30, 50, 60]);
}

// =====================================================================================
// GRAPHIQUES (SVG faits main, glisser le doigt pour lire une valeur)
// =====================================================================================
function graphe(svg, o) {
  if (!svg) return;
  const W = 340, H = +svg.getAttribute('viewBox').split(' ')[3], pad = { h: 10, b: 20, g: 0, d: 34 };
  const xs = [...(o.pts || []), ...(o.ligne || []), ...(o.barres || [])].map(p => p[0]);
  if (!xs.length) return;
  const x0 = Math.min(...xs), x1 = Math.max(...xs) || 1;
  const ys = [...(o.pts || []), ...(o.ligne || []), ...(o.barres || [])].map(p => p[1]).concat(o.cible != null ? [o.cible] : []);
  let y0 = o.min ?? Math.min(...ys), y1 = o.max ?? Math.max(...ys); if (y1 - y0 < 1e-9) { y0 -= 1; y1 += 1; }
  const marge = (y1 - y0) * .08; if (o.min == null) y0 -= marge; if (o.max == null) y1 += marge;
  const X = x => pad.g + (x - x0) / ((x1 - x0) || 1) * (W - pad.g - pad.d), Y = y => pad.h + (1 - (y - y0) / (y1 - y0)) * (H - pad.h - pad.b);
  const brutPas = (y1 - y0) / 3, p10 = 10 ** Math.floor(Math.log10(brutPas)), pas = [1, 2, 2.5, 5, 10].map(k => k * p10).find(k => k >= brutPas) || 10 * p10;
  const grad = []; for (let g = Math.ceil(y0 / pas) * pas; g <= y1 + 1e-9; g += pas) grad.push(g);
  let s = grad.map(g => `<line class="grille" x1="0" x2="${W - pad.d + 4}" y1="${Y(g)}" y2="${Y(g)}"/><text x="${W - pad.d + 8}" y="${Y(g) + 3.5}">${o.format ? o.format(g) : fr(g)}</text>`).join('');
  if (o.barres) { const bw = Math.max(2, (W - pad.d) / o.barres.length * .62); s += o.barres.map(([x, y, c]) => `<rect class="barre-g ${c || ''}" x="${X(x) - bw / 2}" y="${Y(y)}" width="${bw}" height="${Math.max(0, Y(y0) - Y(y))}" rx="${Math.min(4, bw / 2)}"/>`).join(''); }
  if (o.cible != null) s += `<line class="cible" x1="0" x2="${W - pad.d + 4}" y1="${Y(o.cible)}" y2="${Y(o.cible)}"/>`;
  if (o.pts && o.pts.length < 400) s += o.pts.map(([x, y]) => `<circle class="point" cx="${X(x)}" cy="${Y(y)}" r="${o.pts.length > 150 ? 1.4 : 2.2}"/>`).join('');
  if (o.ligne && o.ligne.length > 1) {
    const d = o.ligne.map(([x, y], i) => (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(y).toFixed(1)).join(' ');
    s += `<path class="aire" d="${d} L${X(o.ligne[o.ligne.length - 1][0]).toFixed(1)} ${H - pad.b} L${X(o.ligne[0][0]).toFixed(1)} ${H - pad.b} Z"/><path class="ligne" d="${d}"/>`;
  }
  (o.etiquettes || []).forEach(([x, t], i, l) => { s += `<text x="${X(x)}" y="${H - 4}" text-anchor="${i === 0 ? 'start' : i === l.length - 1 ? 'end' : 'middle'}">${t}</text>`; });
  s += `<line class="curseur" id="${svg.id}-c" x1="-10" x2="-10" y1="${pad.h}" y2="${H - pad.b}"/><circle id="${svg.id}-p" r="5" cx="-10" cy="-10" opacity="0" fill="var(--encre)" stroke="var(--carte)" stroke-width="2"/>`;
  svg.innerHTML = s;
  if (!o.bulle) return;
  const ref = o.ligne || o.barres || o.pts;
  const lireX = ev => { const r = svg.getBoundingClientRect(); const px = (ev.clientX - r.left) / (r.width || W) * W; let best = ref[0], bd = 1e9; ref.forEach(p => { const d = Math.abs(X(p[0]) - px); if (d < bd) { bd = d; best = p; } }); return best; };
  const montrer = ev => { const p = lireX(ev); $('#' + svg.id + '-c').setAttribute('x1', X(p[0])); $('#' + svg.id + '-c').setAttribute('x2', X(p[0])); $('#' + svg.id + '-p').setAttribute('cx', X(p[0])); $('#' + svg.id + '-p').setAttribute('cy', Y(p[1])); $('#' + svg.id + '-p').setAttribute('opacity', 1); o.bulle(p); };
  svg.onpointerdown = e => { montrer(e); svg.setPointerCapture?.(e.pointerId); };
  svg.onpointermove = e => { if (e.buttons || e.pointerType === 'mouse') montrer(e); };
}
const jourNum = d => Math.round(deIso(d) / 864e5);

// =====================================================================================
// PROGRÈS
// =====================================================================================
let periode = 90, vueP = 'face', toursTout = false;
let modePhoto = 'balayage', recalageIA = true, splitPhoto = 0.5, opaciteSuper = 0.55, phAvant = null, phApres = null;
let fluxBilan = null, minuteurCam = null, cameraAvant = true, poseDetecteurProm = null;
$$('#pp-periode button').forEach(b => b.onclick = () => { periode = +b.dataset.j; $$('#pp-periode button').forEach(x => x.classList.toggle('actif', x === b)); dessinerPoids(); });

function dessinerProgres() {
  const etat = $('#p-etat'), ecr = $('#e-progres');
  if (!R) {
    const err = ETAT.resume !== 'attente' && ETAT.resume !== 'ok';
    ecr.classList.add('sans-donnees');
    etat.innerHTML = err ? boiteErreur(ETAT.resume + '. Tes progrès s\'afficheront dès que ça répond.')
      : '<div class="squelette" style="height:150px"></div><div class="squelette" style="height:112px;margin-top:12px"></div><p class="petit" style="text-align:center;margin-top:10px">Première lecture de tes progrès (quelques secondes)…</p>';
    return;
  }
  ecr.classList.remove('sans-donnees'); etat.innerHTML = '';
  const p = R.poids || []; if (p.length) $('#progres-sous').textContent = 'Depuis ' + MOIS[deIso(p[0][0]).getMonth()] + ' ' + deIso(p[0][0]).getFullYear();
  dessinerPoids(); dessinerBlocages(); dessinerForce(); dessinerBilanPhysique(); dessinerTours(); dessinerPhotos(); dessinerRegulProgres();
}

function bilanPhysique() {
  if (R?.bilan_physique?.bilans?.length) return R.bilan_physique;
  const M = (R?.mensurations || []).filter(m => m.date <= AUJ);
  if (!M.length) return null;
  const H = 182, P = R?.poids || [];
  const bilans = M.map(m => {
    const pr = P.length ? P.reduce((best, x) => Math.abs(ecartJours(x[0], m.date)) < Math.abs(ecartJours(best[0], m.date)) ? x : best, P[0]) : null;
    const ec = pr ? Math.abs(ecartJours(pr[0], m.date)) : 999;
    const kgBrut = pr && ec <= 4 ? pr[1] : null, kgLisse = pr && ec <= 7 ? pr[2] : null;
    const whtr = m.taille ? Math.round((m.taille / H) * 1000) / 1000 : null;
    const vtaper = m.epaules && m.taille ? Math.round((m.epaules / m.taille) * 100) / 100 : null;
    const bf_rfm = m.taille ? Math.round((64 - 20 * (H / m.taille)) * 10) / 10 : null;
    return { ...m, poids_brut: kgBrut, poids_lisse: kgLisse, whtr, vtaper, bf_rfm, biais_cou_navy: m.cou > 34.3 ? 3.2 : 0 };
  });
  const der = bilans[bilans.length - 1], cad = R?.phase === 'seche' ? 21 : 35;
  const proch = decaler(der.date, cad), rest = ecartJours(AUJ, proch);
  let comp = bilans[0].date;
  for (let i = bilans.length - 2; i >= 0; i--) if (ecartJours(bilans[i].date, der.date) >= 42) { comp = bilans[i].date; break; }
  return {
    hauteur_cm: H,
    seuils_bruit: { taille: 0.8, hanches: 0.8, epaules: 1.0, poitrine: 1.0, bras: 0.5, avant_bras: 0.5, cuisses: 1.0, mollets: 0.5, cou: 0.5 },
    echeance: { dernier_date: der.date, jours_ecoules: ecartJours(der.date, AUJ), cadence_jours: cad, prochain_date: proch, jours_restants: rest, statut: rest <= 0 ? 'a_faire' : rest <= 5 ? 'bientot' : 'ok', alerte_active: false, date_comparaison_conseillee: comp, raison: 'Prise de masse propre : un bilan toutes les 5 semaines (35 j).' },
    bilans
  };
}

function dessinerRappelBilan() {
  const el = $('#rappel-bilan'); if (!el) return;
  const ech = bilanPhysique()?.echeance;
  if (!ech || ech.statut === 'ok') { el.classList.add('cache'); el.innerHTML = ''; return; }
  const retard = ech.jours_restants <= 0;
  el.classList.remove('cache');
  el.innerHTML = `<button type="button" class="rang" id="b-rappel-bilan"><span>${retard ? 'Faire ton bilan physique' : 'Bilan physique dans ' + ech.jours_restants + ' j'}</span><span class="chev" aria-hidden="true">›</span></button>`;
  $('#b-rappel-bilan').onclick = () => ouvrirNouveauBilan('mens');
}

function dessinerBilanPhysique() {
  const box = $('#p-bilan'); if (!box) return;
  const bp = bilanPhysique();
  if (!bp || !bp.bilans.length) {
    $('#p-bilan-date').textContent = '';
    box.innerHTML = `<p class="petit">Pose ton premier bilan (mensurations à jeun + 3 photos face/dos/profil).</p>
      <div class="bilan-pied"><button type="button" class="btn principal mini" id="b-bp-premier">Démarrer un bilan</button></div>`;
    $('#b-bp-premier').onclick = () => ouvrirNouveauBilan('mens');
    return;
  }
  const der = bp.bilans[bp.bilans.length - 1], prev = bp.bilans.length >= 2 ? bp.bilans[bp.bilans.length - 2] : null, ech = bp.echeance;
  $('#p-bilan-date').textContent = 'dernier ' + court(der.date);
  const semCad = Math.round((ech.cadence_jours || 35) / 7);
  const prochTxt = ech.statut === 'a_faire' ? 'Bilan à faire maintenant' : `Prochain bilan : ${court(ech.prochain_date)}`;
  const sousCls = ech.statut === 'a_faire' || ech.alerte_active ? 'alerte' : ech.statut === 'bientot' ? '' : 'bon';
  const sousTxt = ech.statut === 'a_faire'
    ? `Dernier il y a ${ech.jours_ecoules} j · rythme conseillé ${semCad} sem.`
    : `Dans ${ech.jours_restants} j · rythme ${semCad} sem.${ech.alerte_active ? ' (contrôle rapproché)' : ''}`;
  const bfEnt = der.bf_rfm_entier ?? (der.bf_rfm != null ? Math.round(der.bf_rfm) : null);
  const bfPrev = prev ? (prev.bf_rfm_entier ?? (prev.bf_rfm != null ? Math.round(prev.bf_rfm) : null)) : null;
  const bfDiff = bfEnt != null && bfPrev != null ? bfEnt - bfPrev : null;
  const bfSous = bfDiff == null || bfDiff === 0 ? 'RFM · stable' : `RFM · ${bfDiff > 0 ? '+' : '−'}${Math.abs(bfDiff)} pt`;
  const noteEau = R?.assiette?.eau_veille || R?.assiette?.note_creatine || '';
  box.innerHTML = `<div class="bilan-tete">
      <div><div class="bilan-proch">${esc(prochTxt)}</div><div class="bilan-sous ${sousCls}">${esc(sousTxt)}</div></div>
      <button type="button" class="info-btn" id="b-info-bilan" aria-label="Règles de bilan et méthode IA">ⓘ</button>
    </div>
    <div class="bilan-rep3">
      <div class="bilan-tuile"><span class="k">Taille / Haut.</span><span class="v">${der.whtr != null ? fr(der.whtr, 2) : '–'}</span><span class="s">≤ 0,45 · &lt; 0,50</span></div>
      <div class="bilan-tuile"><span class="k">V-Taper</span><span class="v">${der.vtaper != null ? fr(der.vtaper, 2) : '–'}</span><span class="s">épaules / taille</span></div>
      <div class="bilan-tuile"><span class="k">Gras estimé</span><span class="v">${bfEnt != null ? '≈ ' + bfEnt + ' %' : '–'}</span><span class="s">${esc(bfSous)}</span></div>
    </div>
    ${noteEau ? `<div class="eau-note"><b>Contexte eau / glycogène</b> · ${esc(noteEau)}</div>` : ''}
    <div class="bilan-pied">
      <button type="button" class="btn second mini" id="b-bp-mens">+ Mensurations</button>
      <button type="button" class="btn second mini" id="b-bp-photos">+ Photos (3 vues)</button>
    </div>`;
  $('#b-info-bilan').onclick = ouvrirGuideBilan;
  $('#b-bp-mens').onclick = () => ouvrirNouveauBilan('mens');
  $('#b-bp-photos').onclick = () => ouvrirNouveauBilan('photos');
}

function ouvrirGuideBilan() {
  const bp = bilanPhysique(), ech = bp?.echeance, der = bp?.bilans?.slice(-1)[0];
  EXO = null;
  $('#f-etape').textContent = 'Méthode · Bilans & Photos IA';
  $('#f-defile').innerHTML = `<h2 class="exo-titre">Réussir et lire tes bilans</h2>
    <div class="carte">
      <h3>1. Quand mesurer ?</h3>
      <p class="petit" style="margin-top:6px">${esc(ech?.raison || 'Toutes les 5 semaines en prise de masse, 3 semaines en sèche.')} Un mètre ruban a un bruit naturel de <b>±0,5 à 0,8 cm</b> : si la taille monte sur un seul bilan alors que la force progresse, on recontrôle à 3 semaines avant de couper les calories.</p>
    </div>
    <div class="carte">
      <h3>2. Protocole mètre ruban (côté droit)</h3>
      <p class="petit" style="margin-top:6px">À jeun après toilettes, à froid. Mesure toujours les membres du <b>côté droit</b>.</p>
      <p class="petit" style="margin-top:6px"><b>2 mesures contractées</b> : <b>Bras droit</b> (levé parallèle au sol, biceps contracté) et <b>Avant-bras droit</b> (tendu, poing serré). Les <b>7 autres relâchées</b>, dont la <b>Taille au nombril</b> sans rentrer le ventre.</p>
    </div>
    <div class="carte">
      <h3>3. Gras RFM &amp; Recalage IA</h3>
      <p class="petit" style="margin-top:6px">Ton cou musclé${der?.cou ? ` (${fr(der.cou, 1)} cm)` : ''} fausse la formule US Navy : Naab utilise l'indice médical <b>RFM</b> (hauteur / nombril, arrondi à l'entier) et recale tes photos sur ton axe épaules ↔ hanches <b>sans jamais déformer ta largeur</b>.</p>
    </div>`;
  configurerPiedFeuille('action', { texte: 'Compris', second: true, action: fermerFeuille });
  $('#f-defile').scrollTop = 0;
  ouvrirFeuille();
}


function dessinerPoids() {
  const tout = R?.poids || []; if (!tout.length) return;
  const debut = periode ? decaler(AUJ, -periode) : tout[0][0];
  const l = tout.filter(x => x[0] >= debut);
  if (!l.length) return;
  const der = l[l.length - 1], prem = l[0], d = der[2] - prem[2];
  $('#pp-valeur').innerHTML = kg1(der[2]) + '<span class="u">kg</span>';
  
  const txtP = periode === 30 ? '1 mois' : periode === 90 ? '3 mois' : periode === 365 ? '1 an' : 'total';
  $('#pp-delta').className = 'delta ' + (Math.abs(d) < .2 ? 'neutre' : 'bon');
  $('#pp-delta').textContent = signe(d) + ' kg · ' + txtP;
  const etiq = [[jourNum(l[0][0]), court(l[0][0])], [jourNum(der[0]), court(der[0])]];
  if (l.length > 20) { const m = l[Math.floor(l.length / 2)]; etiq.splice(1, 0, [jourNum(m[0]), periode && periode <= 90 ? court(m[0]) : moisAn(m[0])]); }
  graphe($('#pp-graphe'), {
    pts: l.map(x => [jourNum(x[0]), x[1]]), ligne: l.map(x => [jourNum(x[0]), x[2]]), etiquettes: etiq,
    bulle: p => { const x = l.find(y => jourNum(y[0]) === p[0]); $('#pp-bulle').innerHTML = `${esc(court(x[0]))} · pesée <b>${kg1(x[1])} kg</b> · tendance <b>${kg1(x[2])} kg</b>`; }
  });
  $('#pp-bulle').textContent = '';
}

const PRINCIPAUX = /squat|bench|rdl|deadlift|traction|press|rowing|row|dips|hip thrust/i;
function exosSuivis() {
  const E = R?.exercices || {}, limite = decaler(AUJ, -70);
  return Object.entries(E).filter(([, x]) => x.points[x.points.length - 1][0] >= limite && x.points.length >= 6)
    .map(([k, x]) => ({ k, ...x, score: (PRINCIPAUX.test(x.nom) ? 1000 : 0) + x.points.length }))
    .sort((a, b) => b.score - a.score).slice(0, 5);
}
function forceDe(pt) { return pt[3] || pt[1]; }

function dessinerForce() {
  const l = exosSuivis();
  $('#p-force').innerHTML = l.map(x => {
    const pts = x.points, der = pts[pts.length - 1], il3 = decaler(der[0], -91);
    const recent = Math.max(...pts.slice(-3).map(forceDe));
    const ancien = pts.filter(p => p[0] <= il3); const base = ancien.length ? Math.max(...ancien.slice(-3).map(forceDe)) : null;
    const pct = base ? (recent / base - 1) * 100 : null;
    const bloque = Object.entries(R.objectifs || {}).some(([k, o]) => k.split('|')[0] === x.k && o.action === 'signaler');
    const cls = bloque ? 'mauvais' : pct == null ? 'neutre' : pct > 1.2 ? 'bon' : pct < -1.2 ? 'mauvais' : 'neutre';
    const badge = bloque ? 'stable' : pct == null || Math.abs(pct) <= 1.2 ? 'stable' : (pct > 0 ? '+' : '−') + fr(Math.abs(pct), 0) + ' %';
    return `<button type="button" class="rang force" data-k="${esc(x.k)}"><span>${esc(x.nom)}</span><b>${fr(der[1], 2)}<small> kg</small></b><span class="delta ${bloque ? 'neutre' : cls}">${badge}</span></button>`;
  }).join('') || '<p class="petit">Pas encore assez de séances notées.</p>';
  $$('#p-force .force').forEach(b => b.onclick = () => ouvrirDetailExo(b.dataset.k));
}

function ouvrirDetailExo(k) {
  const x = R.exercices[k], pts = x.points;
  EXO = null;
  $('#f-etape').textContent = 'Progrès · Force';
  const lignes = pts.slice().reverse().slice(0, 30);
  $('#f-defile').innerHTML = `<h2 class="exo-titre">${esc(x.nom)}</h2>
    <p class="petit" style="margin-top:4px">${pts.length} séances depuis le ${esc(joli(pts[0][0]))}. Record : <b>${fr(x.record_kg, 2)} kg</b>${x.record_e1rm ? ` · force estimée max : <b>${fr(x.record_e1rm, 1)} kg</b> (${esc(court(x.record_date))})` : ''}.</p>
    <div class="carte"><div class="etiquette">Force estimée (1RM Epley)</div><svg class="graphe" id="d-graphe" viewBox="0 0 340 170" preserveAspectRatio="none" style="height:170px;margin-top:8px"></svg><div class="bulle-graphe" id="d-bulle">Glisse le doigt pour lire une séance.</div></div>
    <div class="carte"><h3>Séance par séance</h3><table class="tableau"><tr><th>Jour</th><th>Charge</th><th>Reps</th><th>Force</th></tr>${lignes.map(p => `<tr><td>${esc(court(p[0]))} ${deIso(p[0]).getFullYear() !== new Date().getFullYear() ? deIso(p[0]).getFullYear() : ''}</td><td>${fr(p[1], 2)} kg</td><td>${p[2]}</td><td>${p[3] ? fr(p[3], 1) : '–'}</td></tr>`).join('')}</table></div>`;
  configurerPiedFeuille('action', { texte: 'Retour aux progrès', second: true, action: fermerFeuille });
  ouvrirFeuille();
  requestAnimationFrame(() => graphe($('#d-graphe'), {
    pts: pts.map(p => [jourNum(p[0]), forceDe(p)]), ligne: lisser(pts.map(p => [jourNum(p[0]), forceDe(p)])),
    etiquettes: [[jourNum(pts[0][0]), moisAn(pts[0][0])], [jourNum(pts[pts.length - 1][0]), moisAn(pts[pts.length - 1][0])]],
    bulle: q => { const p = pts.reduce((m, y) => Math.abs(jourNum(y[0]) - q[0]) < Math.abs(jourNum(m[0]) - q[0]) ? y : m, pts[0]); $('#d-bulle').innerHTML = `${esc(joli(p[0]))} : <b>${fr(p[1], 2)} kg × ${p[2]}</b>${p[3] ? ' · force ' + fr(p[3], 1) + ' kg' : ''}`; }
  }));
}

function lisser(l, a = .25) { let v = null; return l.map(([x, y]) => { v = v == null ? y : v + a * (y - v); return [x, v]; }); }
// 4 mensurations clés d'abord sur la carte Mensurations, et ordre anatomique de haut en bas pour la saisie
const TOURS = [
  ['taille', 'Taille', -1, 'Au nombril, ventre relâché (sans rentrer)'],
  ['bras', 'Bras (droit)', 1, 'Côté droit, levé parallèle au sol, biceps contracté'],
  ['poitrine', 'Poitrine', 1, 'Ligne des tétons, sans gonfler les poumons'],
  ['cuisses', 'Cuisse (droite)', 1, 'Côté droit, 5 cm sous le pli fessier, relâché'],
  ['epaules', 'Épaules', 1, 'Sous les clavicules, bras le long du corps'],
  ['hanches', 'Hanches', 1, 'Point le plus large vu de face, relâché'],
  ['avant_bras', 'Avant-bras (droit)', 1, 'Côté droit, bras tendu, poing serré (contracté)'],
  ['mollets', 'Mollet (droit)', 1, 'Côté droit, debout talon posé au sol'],
  ['cou', 'Cou', 1, 'Juste sous la pomme d\'Adam, relâché']
];
const ORDRE_SAISIE_TOURS = ['cou', 'epaules', 'poitrine', 'bras', 'avant_bras', 'taille', 'hanches', 'cuisses', 'mollets']
  .map(cleT => TOURS.find(x => x[0] === cleT));
function dessinerTours() {
  const M = (R?.mensurations || []).filter(m => m.date <= AUJ);
  if (!M.length) { $('#p-tours').innerHTML = '<p class="petit">Pas encore de mensurations.</p>'; return; }
  const der = M[M.length - 1]; $('#p-tours-date').textContent = 'bilan ' + court(der.date);
  const P = R?.poids || [], bas = P.length ? P.reduce((m, x) => x[2] < m[2] ? x : m, P[0])[0] : null;
  const ref = bas ? M.slice(0, -1).reduce((m, x) => Math.abs(ecartJours(x.date, bas)) < Math.abs(ecartJours(m.date, bas)) ? x : m, M[0]) : M[0];
  const dispo = TOURS.filter(([k]) => der[k] != null);
  const visibles = toursTout ? dispo : dispo.slice(0, 4);
  $('#p-tours').innerHTML = `<p class="petit">Comparé au <b>${esc(court(ref.date))} ${deIso(ref.date).getFullYear()}</b> · rouge = actuel, noir = départ.</p>` +
    visibles.map(([k, nom, sens]) => {
      const hist = M.filter(m => m[k] != null).map(m => m[k]), v = der[k], r = ref[k] ?? hist[0];
      const mn = Math.floor(Math.min(...hist) - 1), mx = Math.ceil(Math.max(...hist) + 1), pos = x => (x - mn) / (mx - mn) * 100;
      const d = v - r, cls = Math.abs(d) < .3 ? 'neutre' : (d * sens > 0 ? 'bon' : 'mauvais');
      return `<div class="ruban"><div class="tete"><span style="font-weight:650">${nom}</span><span><b>${fr(v)} cm</b> <span class="delta ${cls}" style="margin-left:4px">${signe(d)} cm</span></span></div>
        <div class="bande" role="img" aria-label="${nom} ${fr(v)} centimètres"><i class="marque-r avant" style="left:${pos(r)}%"></i><i class="marque-r" style="left:${pos(v)}%"></i></div>
        <div class="echelle"><span>${mn} cm</span><span>${mx} cm</span></div></div>`;
    }).join('') +
    (dispo.length > 4 ? `<button type="button" class="btn second mini" id="b-tours-plus" aria-expanded="${toursTout}" style="width:100%;margin-top:14px">${toursTout ? 'Réduire aux 4 mensurations clés' : `Voir toutes les mensurations (${dispo.length})`}</button>` : '');
  const btn = $('#b-tours-plus');
  if (btn) btn.onclick = () => { toursTout = !toursTout; dessinerTours(); };
}

// =====================================================================================
// STUDIO PHOTOS IA : Recalage 4-DOF Procrustes (épaules ↔ hanches) + Verdict croisé
// =====================================================================================
const PHOTOS_CACHE = 'naab-photos-v1';
const DEMO_URLS = new Map(), IMG_MEM = new Map();
async function photoUrl(nom) {
  if (DEMO) {
    if (DEMO_URLS.has(nom)) return DEMO_URLS.get(nom);
    try {
      const r = await appel('photo', { nom });
      const bin = Uint8Array.from(atob(r.base64), ch => ch.charCodeAt(0));
      const u = URL.createObjectURL(new Blob([bin], { type: r.type || 'image/jpeg' }));
      DEMO_URLS.set(nom, u); return u;
    } catch (e) { return null; }
  }
  try {
    const c = await caches.open(PHOTOS_CACHE), url = '/photo/' + nom, vu = await c.match(url);
    if (vu) return URL.createObjectURL(await vu.blob());
    const r = await appel('photo', { nom });
    const bin = Uint8Array.from(atob(r.base64), ch => ch.charCodeAt(0)), blob = new Blob([bin], { type: r.type || 'image/jpeg' });
    await c.put(url, new Response(blob)); return URL.createObjectURL(blob);
  } catch (e) { return null; }
}
async function chargerImageObjet(nom) {
  const cleMem = (DEMO ? 'd:' : 'r:') + nom;
  if (IMG_MEM.has(cleMem)) return IMG_MEM.get(cleMem);
  const u = await photoUrl(nom);
  if (!u) return null;
  const img = await new Promise(res => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = u;
  });
  if (img) IMG_MEM.set(cleMem, img);
  return img;
}

// Transformation de similarité 4-DOF (translation + rotation légère + échelle UNIFORME sx = sy) :
// verrouille centre_epaules sur (0.50, 0.24) et centre_hanches sur (0.50, 0.52) sans JAMAIS étirer la largeur.
function rendrePhotoAlignee(img, meta, opts = {}) {
  const W = opts.W || 540, H = opts.H || 900;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  if (!img) return cv;
  const iw = img.naturalWidth || img.width || W, ih = img.naturalHeight || img.height || H;
  const cover = Math.max(W / iw, H / ih);
  const gain = opts.gain && Math.abs(opts.gain - 1) > 0.02 ? Math.max(0.82, Math.min(1.22, opts.gain)) : 1;

  // Fond ambiant flouté tiré de la photo elle-même (évite toute bande noire si on dézoome une photo prise de près)
  g.save();
  try { g.filter = `blur(20px)${gain !== 1 ? ` brightness(${gain.toFixed(3)})` : ''}`; } catch (e) { }
  const cw = iw * cover * 1.08, ch = ih * cover * 1.08;
  g.drawImage(img, (W - cw) / 2, (H - ch) / 2, cw, ch);
  g.restore();

  g.save();
  if (gain !== 1) { try { g.filter = `brightness(${gain.toFixed(3)})`; } catch (e) { } }
  const ep = meta?.centre_epaules, ha = meta?.centre_hanches;
  if (opts.recaler && Array.isArray(ep) && Array.isArray(ha)) {
    const sx = ep[0] * iw, sy = ep[1] * ih, hx = ha[0] * iw, hy = ha[1] * ih;
    const dx = hx - sx, dy = hy - sy, lenS = Math.hypot(dx, dy);
    if (lenS >= ih * 0.08) {
      const TSx = 0.50 * W, TSy = 0.245 * H, lenT = 0.275 * H;
      const s = Math.max(cover * 0.58, Math.min(cover * 1.62, lenT / lenS));
      const angS = Math.atan2(dy, dx), theta = Math.max(-0.14, Math.min(0.14, Math.PI / 2 - angS));
      g.translate(TSx, TSy);
      g.rotate(theta);
      g.scale(s, s);
      g.drawImage(img, -sx, -sy, iw, ih);
    } else {
      g.drawImage(img, (W - iw * cover) / 2, (H - ih * cover) / 2, iw * cover, ih * cover);
    }
  } else {
    g.drawImage(img, (W - iw * cover) / 2, (H - ih * cover) / 2, iw * cover, ih * cover);
  }
  g.restore();

  if (opts.guides && opts.recaler) {
    g.save();
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 1.5; g.setLineDash([5, 5]);
    [0.245, 0.432, 0.52].forEach(yf => { g.beginPath(); g.moveTo(0, H * yf); g.lineTo(W, H * yf); g.stroke(); });
    g.restore();
  }
  return cv;
}

function deltaForceEntre(d1, d2) {
  const vals = [];
  Object.values(R?.exercices || {}).forEach(ex => {
    const pts = ex.points || [];
    const av = pts.filter(p => p[3] && p[0] <= d1).map(p => p[3]);
    const ap = pts.filter(p => p[3] && p[0] > d1 && p[0] <= d2).map(p => p[3]);
    if (av.length && ap.length) {
      const b0 = Math.max(...av.slice(-3)), b1 = Math.max(...ap.slice(-3));
      if (b0 > 0) vals.push((b1 / b0 - 1) * 100);
    }
  });
  return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
}

function bilanProcheDe(dateIso) {
  const bilans = bilanPhysique()?.bilans || [];
  if (!bilans.length) return null;
  const pr = bilans.reduce((best, b) => Math.abs(ecartJours(b.date, dateIso)) < Math.abs(ecartJours(best.date, dateIso)) ? b : best, bilans[0]);
  return Math.abs(ecartJours(pr.date, dateIso)) <= 12 ? pr : null;
}

function texteOptiqueEntre(dA, dB, vue) {
  const mA = R?.photos_meta?.[`bilan-${dA}-${vue}.jpg`], mB = R?.photos_meta?.[`bilan-${dB}-${vue}.jpg`];
  if (!mA || !mB) return { ligne: '', deltaPct: null };
  let noteRecal = '';
  if (recalageIA && mA.hauteur_tronc && mB.hauteur_tronc) {
    const ecEch = Math.round(Math.abs(mB.hauteur_tronc / mA.hauteur_tronc - 1) * 100);
    const ecX = Math.round(Math.abs((mB.centre_epaules?.[0] || 0.5) - (mA.centre_epaules?.[0] || 0.5)) * 100);
    if (ecEch >= 4 || ecX >= 3) noteRecal = ` · distance recalée (${Math.max(ecEch, ecX)} %)`;
  }
  const memeMethode = (mA.methode_silhouette || 'vision') === (mB.methode_silhouette || 'vision');
  if (!memeMethode) return { ligne: noteRecal ? noteRecal.replace(/^\s*·\s*/, '') : '', deltaPct: null };
  if (vue === 'profil' && mA.ratio_ventre_poitrine && mB.ratio_ventre_poitrine) {
    const pct = Math.round((mB.ratio_ventre_poitrine / mA.ratio_ventre_poitrine - 1) * 100);
    const sens = pct <= -2 ? 'ventre plus plat' : pct >= 3 ? 'ventre plus plein' : 'profil stable';
    return { ligne: `Profil Ventre/Poitrine : <b>${fr(mA.ratio_ventre_poitrine, 2)} → ${fr(mB.ratio_ventre_poitrine, 2)}</b> (${sens})${noteRecal}`, deltaPct: -pct };
  }
  const cleR = vue === 'dos' ? 'ratio_dorsaux_taille' : 'ratio_vtaper';
  const nomR = vue === 'dos' ? 'Dorsaux / Taille' : 'Silhouette V-Taper';
  if (mA[cleR] && mB[cleR]) {
    const pct = Math.round((mB[cleR] / mA[cleR] - 1) * 100);
    return { ligne: `${nomR} optique : <b>${fr(mA[cleR], 2)} → ${fr(mB[cleR], 2)}</b> (${pct >= 0 ? '+' : '−'}${Math.abs(pct)} %)${noteRecal}`, deltaPct: pct };
  }
  return { ligne: noteRecal ? noteRecal.replace(/^\s*·\s*/, '') : '', deltaPct: null };
}

function diagnostiquerEntreDates(dA, dB, vue) {
  if (!dA || !dB || dA === dB) return { ton: '', titre: 'Choisis deux dates différentes', resume: 'Sélectionne un bilan de départ à gauche et un bilan plus récent à droite.', action: '' };
  const [d1, d2] = dA < dB ? [dA, dB] : [dB, dA];
  const jours = ecartJours(d1, d2);
  let b1 = bilanProcheDe(d1), b2 = bilanProcheDe(d2);
  if (b1 && b2 && b1.date === b2.date) {
    if (Math.abs(ecartJours(b1.date, d1)) <= Math.abs(ecartJours(b2.date, d2))) b2 = null; else b1 = null;
  }
  const dForce = deltaForceEntre(d1, d2);
  const opt = texteOptiqueEntre(d1, d2, vue);
  const phase = R?.phase || 'prise';
  const seuils = bilanPhysique()?.seuils_bruit || { taille: 0.8, epaules: 1.0, poitrine: 1.0, bras: 0.5, avant_bras: 0.5, cuisses: 1.0, mollets: 0.5 };

  if (jours < 12) {
    return {
      ton: '',
      titre: `Écart court (${jours} j) : sous le seuil de bruit`,
      resume: 'Sur moins de 2 semaines, le mètre ruban et la silhouette varient surtout avec l\'eau, le sel et le glycogène.',
      action: 'Utilise le bouton « −2 mois » ou « Début » pour juger ton vrai changement musculaire.'
    };
  }
  const dpLisse = b1?.poids_lisse != null && b2?.poids_lisse != null ? Math.round((b2.poids_lisse - b1.poids_lisse) * 100) / 100 : null;
  const dTaille = b1?.taille != null && b2?.taille != null ? Math.round((b2.taille - b1.taille) * 10) / 10 : null;
  const zones = ['epaules', 'poitrine', 'bras', 'avant_bras', 'cuisses', 'mollets'];
  const gains = [], baisses = [];
  if (b1 && b2) {
    zones.forEach(z => {
      if (b1[z] != null && b2[z] != null) {
        const dz = Math.round((b2[z] - b1[z]) * 10) / 10, s = seuils[z] || 0.5;
        if (dz >= s) gains.push([z, dz]); else if (dz <= -s) baisses.push([z, dz]);
      }
    });
  }
  const aPlat = !!(b2?.poids_brut && b2?.poids_lisse && (b2.poids_lisse - b2.poids_brut) >= 0.7);
  const txtOpt = opt.deltaPct != null && Math.abs(opt.deltaPct) >= 3 ? `, silhouette ${opt.deltaPct > 0 ? '+' : '−'}${Math.abs(opt.deltaPct)} %` : '';
  const txtForce = dForce != null ? `, force ${signe(dForce, 0)} %` : '';

  if (phase === 'seche') {
    if (dTaille != null && dTaille <= -0.8 && (dForce == null || dForce >= -3)) {
      return { ton: 'bon', titre: 'Sèche propre : la taille descend, la force tient', resume: `Taille ${signe(dTaille)} cm${dpLisse != null ? `, poids lissé ${signe(dpLisse)} kg` : ''}${txtForce}${txtOpt}.`, action: 'Ne baisse pas les calories tant que le tour de nombril continue de descendre.' };
    }
    return { ton: '', titre: 'Suivi de sèche', resume: `Sur ${jours} jours : ${dpLisse != null ? `poids ${signe(dpLisse)} kg` : 'évolution modérée'}${dTaille != null ? `, taille ${signe(dTaille)} cm` : ''}${txtForce}.`, action: 'Garde les protéines hautes et maintiens tes charges lourdes.' };
  }
  if (aPlat && (dTaille == null || dTaille <= 0.3) && baisses.length >= 1 && dForce != null && dForce >= -1) {
    return { ton: '', titre: 'Bilan pris « à plat » (glycogène bas, muscle intact)', resume: `Pesée du matin (${kg1(b2.poids_brut)} kg) sous ta tendance (${kg1(b2.poids_lisse)} kg) avec taille tenue et force maintenue${txtForce}.`, action: 'Aucun muscle perdu : mange bien ta cible calorique quotidienne.' };
  }
  if ((dTaille != null && dTaille <= 0.8) && (gains.length >= 2 || (dpLisse != null && dpLisse >= 1.0 && (dForce || 0) > 2))) {
    return { ton: 'bon', titre: 'Prise de muscle ultra-propre', resume: `${dpLisse != null ? `Poids lissé ${signe(dpLisse)} kg, ` : ''}taille tenue (${dTaille != null ? signe(dTaille) + ' cm' : 'stable'})${gains.length ? `, +${gains.length} zones au ruban` : ''}${txtForce}${txtOpt}.`, action: 'Continue exactement sur cette lancée : le surplus construit du muscle sec.' };
  }
  if (dpLisse != null && Math.abs(dpLisse) <= 0.45 && (dTaille != null && dTaille <= -0.8) && (dForce || 0) >= 2) {
    return { ton: 'bon', titre: 'Recomposition corporelle (plus sec et plus fort)', resume: `Poids stable (${signe(dpLisse)} kg) pendant que la taille perd ${signe(dTaille)} cm${txtForce}${txtOpt}.`, action: R?.energie?.decision === 'manger_la_cible' ? 'Atteins bien ta cible calorique chaque jour pour continuer à construire.' : 'Garde ta cible actuelle (ou +100 kcal/j si tu veux relancer la montée du poids).' };
  }
  if (dTaille != null && dTaille >= 1.5 && (gains.length >= 1 || (dForce || 0) >= 2)) {
    return { ton: '', titre: 'Vigilance tour de taille (à recontrôler à 3 sem.)', resume: `Taille ${signe(dTaille)} cm mais la force et les muscles montent${txtForce} (possible eau digestive ou sel).`, action: 'Règle Denis : ne coupe pas les calories sur un seul bilan — refais un point dans 21 jours.' };
  }
  if (dTaille != null && dTaille >= 2.0 && !gains.length) {
    return { ton: 'alerte', titre: 'Hausse de taille sans gain musculaire net', resume: `Tour de nombril ${signe(dTaille)} cm sur ${jours} j sans hausse franche aux bras/poitrine/cuisses.`, action: 'Réduis le surplus de 150 à 200 kcal/j ou stabilise les calories pendant 4 semaines.' };
  }
  return {
    ton: 'bon',
    titre: 'Progression maîtrisée',
    resume: `Sur ${jours} jours : ${dpLisse != null ? `poids lissé ${signe(dpLisse)} kg` : 'tendance régulière'}${dTaille != null ? `, taille ${signe(dTaille)} cm` : ''}${txtForce}${txtOpt}.`,
    action: R?.energie?.decision === 'manger_la_cible' ? 'Rapproche-toi d\'abord de ta cible calorique quotidienne.' : 'Continue jusqu\'au prochain bilan complet à 5 semaines.'
  };
}

let photoRenduId = 0;
function dessinerPhotos() {
  const dates = R?.photos || [];
  $('#p-photos-sous').textContent = dates.length ? `${dates.length} bilans` : 'avant / après';
  if (!dates.length) {
    $('#p-photos').innerHTML = `<p class="petit">Pas encore de photos enregistrées. Ajoute tes 3 vues (face, dos, profil) pour activer le recalage IA.</p>
      <button type="button" class="btn second mini" style="width:100%;margin-top:10px" id="ph-ajout-vide">+ Ajouter mes 3 photos</button>`;
    $('#ph-ajout-vide').onclick = () => ouvrirNouveauBilan('photos');
    return;
  }
  const derD = dates[dates.length - 1];
  const conseille = bilanPhysique()?.echeance?.date_comparaison_conseillee;
  const dMoins2Mois = dates.slice(0, -1).reduce((best, d) => Math.abs(ecartJours(d, decaler(derD, -60))) < Math.abs(ecartJours(best, decaler(derD, -60))) ? d : best, dates[0]);
  if (!phApres || !dates.includes(phApres)) phApres = derD;
  if (!phAvant || !dates.includes(phAvant) || phAvant === phApres) {
    phAvant = (conseille && dates.includes(conseille) && conseille !== phApres) ? conseille : (dMoins2Mois !== phApres ? dMoins2Mois : dates[0]);
  }
  const dPrecedent = dates.length >= 2 ? dates[dates.length - 2] : dates[0];
  const opt = sel => dates.map(d => `<option value="${d}" ${d === sel ? 'selected' : ''}>${esc(court(d))} ${deIso(d).getFullYear()}</option>`).join('');

  $('#p-photos').innerHTML = `
    <div class="ph-barre-haut">
      <div class="segments" id="ph-vue">
        <button type="button" data-v="face" class="${vueP === 'face' ? 'actif' : ''}">Face</button>
        <button type="button" data-v="profil" class="${vueP === 'profil' ? 'actif' : ''}">Profil</button>
        <button type="button" data-v="dos" class="${vueP === 'dos' ? 'actif' : ''}">Dos</button>
      </div>
      <button type="button" class="pilule-ia ${recalageIA ? 'actif' : ''}" id="ph-recal" aria-pressed="${recalageIA}">${recalageIA ? 'Recalé IA ✓' : 'Brut'}</button>
    </div>
    <div class="ph-raccourcis">
      <div class="ph-puces">
        <button type="button" class="ph-puce ${phAvant === dates[0] && phApres === derD ? 'actif' : ''}" data-p="${dates[0]}">Début</button>
        ${dMoins2Mois !== dates[0] && dMoins2Mois !== derD ? `<button type="button" class="ph-puce ${phAvant === dMoins2Mois && phApres === derD ? 'actif' : ''}" data-p="${dMoins2Mois}">−2 mois</button>` : ''}
        ${dPrecedent !== dMoins2Mois && dPrecedent !== dates[0] ? `<button type="button" class="ph-puce ${phAvant === dPrecedent && phApres === derD ? 'actif' : ''}" data-p="${dPrecedent}">Dernier</button>` : ''}
      </div>
      <div class="segments compact" id="ph-mode" role="group" aria-label="Mode de comparaison">
        <button type="button" data-m="balayage" class="${modePhoto === 'balayage' ? 'actif' : ''}">Balayage ⇔</button>
        <button type="button" data-m="cote" class="${modePhoto === 'cote' ? 'actif' : ''}">Côte à côte</button>
        <button type="button" data-m="super" class="${modePhoto === 'super' ? 'actif' : ''}">Superpos.</button>
      </div>
    </div>
    <div class="choix-dates">
      <select id="ph-a" aria-label="Photo avant">${opt(phAvant)}</select>
      <select id="ph-b" aria-label="Photo après">${opt(phApres)}</select>
    </div>
    <div class="ph-scene" id="ph-scene"></div>
    <div class="ph-optique" id="ph-optique"></div>
    <div id="ph-verdict"></div>`;

  $$('#ph-vue button').forEach(b => b.onclick = () => { vueP = b.dataset.v; dessinerPhotos(); });
  $('#ph-recal').onclick = () => { recalageIA = !recalageIA; dessinerPhotos(); };
  $$('#p-photos .ph-puce').forEach(b => b.onclick = () => { phAvant = b.dataset.p; phApres = derD; dessinerPhotos(); });
  $$('#ph-mode button').forEach(b => b.onclick = () => { modePhoto = b.dataset.m; dessinerPhotos(); });
  $('#ph-a').onchange = e => { phAvant = e.target.value; dessinerPhotos(); };
  $('#ph-b').onchange = e => { phApres = e.target.value; dessinerPhotos(); };

  rafraichirScenePhotos();
}

async function rafraichirScenePhotos() {
  const scene = $('#ph-scene'), optEl = $('#ph-optique'), verdEl = $('#ph-verdict');
  if (!scene) return;
  const monId = ++photoRenduId;
  const dA = phAvant, dB = phApres, vue = vueP;
  const verd = diagnostiquerEntreDates(dA, dB, vue);
  const noteContexte = (Math.abs(ecartJours(dB, AUJ)) <= 3 && R?.assiette?.eau_veille) || R?.assiette?.note_creatine || '';
  if (verdEl) {
    verdEl.innerHTML = `<div class="verdict-ia ${verd.ton}">
      <div class="v-tete"><span>Verdict IA croisé · ${esc(court(dA))} → ${esc(court(dB))}</span><span>${Math.abs(ecartJours(dA, dB))} j</span></div>
      <div class="v-titre">${esc(verd.titre)}</div>
      <div class="v-resume">${esc(verd.resume)}</div>
      ${noteContexte ? `<div class="v-resume" style="margin-top:4px"><i>Contexte : ${esc(noteContexte)}</i></div>` : ''}
      ${verd.action ? `<div class="v-action">→ ${esc(verd.action)}</div>` : ''}
    </div>`;
  }
  const opt = texteOptiqueEntre(dA, dB, vue);
  if (optEl) optEl.innerHTML = opt.ligne;

  scene.innerHTML = `<div class="ph-balayage"><div class="ph-vide">Chargement &amp; recalage…</div></div>`;
  const nomA = `bilan-${dA}-${vue}.jpg`, nomB = `bilan-${dB}-${vue}.jpg`;
  const [imA, imB] = await Promise.all([chargerImageObjet(nomA), chargerImageObjet(nomB)]);
  if (monId !== photoRenduId || !$('#ph-scene')) return;
  if (!imA && !imB) {
    scene.innerHTML = `<div class="ph-balayage"><div class="ph-vide">Photos indisponibles hors ligne.</div></div>`;
    return;
  }
  const mA = R?.photos_meta?.[nomA] || null, mB = R?.photos_meta?.[nomB] || null;
  const lumA = mA?.luma_torse, lumB = mB?.luma_torse;
  const lumCible = (lumA && lumB && recalageIA) ? Math.sqrt(lumA * lumB) : null;
  const cvA = imA ? rendrePhotoAlignee(imA, mA, { recaler: recalageIA, gain: lumCible ? lumCible / lumA : 1, guides: modePhoto === 'cote' }) : null;
  const cvB = imB ? rendrePhotoAlignee(imB, mB, { recaler: recalageIA, gain: lumCible ? lumCible / lumB : 1, guides: modePhoto === 'cote' }) : null;
  const libA = `${court(dA)} ${String(deIso(dA).getFullYear()).slice(2)}`, libB = `${court(dB)} ${String(deIso(dB).getFullYear()).slice(2)}`;

  if (modePhoto === 'cote') {
    scene.innerHTML = `<div class="photos-comp">
      <div class="photo-cadre" id="ph-ca"><span class="date">${esc(libA)}</span></div>
      <div class="photo-cadre" id="ph-cb"><span class="date">${esc(libB)}</span></div>
    </div>`;
    if (cvA) $('#ph-ca').prepend(cvA); else $('#ph-ca').insertAdjacentHTML('afterbegin', '<div class="vide">Absente</div>');
    if (cvB) $('#ph-cb').prepend(cvB); else $('#ph-cb').insertAdjacentHTML('afterbegin', '<div class="vide">Absente</div>');
    return;
  }

  if (modePhoto === 'super') {
    scene.innerHTML = `<div class="ph-balayage"><canvas id="ph-cv-sup" width="540" height="900"></canvas>
      <span class="ph-date-badge g">${esc(libA)}</span><span class="ph-date-badge d">${esc(libB)}</span></div>
      <div class="ph-opacite"><span>Avant</span><input type="range" id="ph-rng-sup" min="0" max="100" value="${Math.round(opaciteSuper * 100)}" aria-label="Opacité avant après"><span>Après</span></div>`;
    const cv = $('#ph-cv-sup'), g = cv.getContext('2d');
    const peindre = () => {
      g.clearRect(0, 0, 540, 900);
      if (cvA) { g.globalAlpha = 1; g.drawImage(cvA, 0, 0); }
      if (cvB) { g.globalAlpha = cvA ? opaciteSuper : 1; g.drawImage(cvB, 0, 0); }
      g.globalAlpha = 1;
    };
    $('#ph-rng-sup').oninput = e => { opaciteSuper = +e.target.value / 100; peindre(); };
    peindre();
    return;
  }

  // Mode par défaut : Balayage ⇔ (glisser le doigt horizontalement)
  scene.innerHTML = `<div class="ph-balayage" id="ph-zone-bal" role="slider" aria-label="Balayer entre avant et après" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(splitPhoto * 100)}">
    <canvas id="ph-cv-bal" width="540" height="900"></canvas>
    <span class="ph-date-badge g">${esc(libA)}</span>
    <span class="ph-date-badge d">${esc(libB)}</span>
    <div class="ph-curseur-ligne" id="ph-l-bal"></div>
    <div class="ph-curseur-rond" id="ph-r-bal" aria-hidden="true">⇔</div>
  </div>`;
  const zone = $('#ph-zone-bal'), cv = $('#ph-cv-bal'), g = cv.getContext('2d');
  const peindreBal = () => {
    const x = Math.round(splitPhoto * 540);
    g.clearRect(0, 0, 540, 900);
    if (cvB) g.drawImage(cvB, 0, 0);
    if (cvA && x > 0) {
      g.save(); g.beginPath(); g.rect(0, 0, x, 900); g.clip();
      g.drawImage(cvA, 0, 0); g.restore();
    }
    if (recalageIA) {
      g.save(); g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1.5; g.setLineDash([5, 5]);
      [0.245, 0.432, 0.52].forEach(yf => { g.beginPath(); g.moveTo(0, 900 * yf); g.lineTo(540, 900 * yf); g.stroke(); });
      g.restore();
    }
    const pct = (splitPhoto * 100).toFixed(1) + '%';
    $('#ph-l-bal').style.left = pct;
    $('#ph-r-bal').style.left = pct;
    zone.setAttribute('aria-valuenow', String(Math.round(splitPhoto * 100)));
  };
  const majPos = clientX => {
    const r = zone.getBoundingClientRect();
    splitPhoto = Math.max(0.04, Math.min(0.96, (clientX - r.left) / (r.width || 1)));
    peindreBal();
  };
  let glisse = false;
  zone.onpointerdown = e => { glisse = true; majPos(e.clientX); zone.setPointerCapture?.(e.pointerId); };
  zone.onpointermove = e => { if (glisse) majPos(e.clientX); };
  zone.onpointerup = zone.onpointercancel = () => { glisse = false; };
  peindreBal();
}

// =====================================================================================
// FEUILLE « NOUVEAU BILAN » : 9 mensurations DieteLog + Caméra fantôme + Pose IA locale
// =====================================================================================
let nbOnglet = 'mens', nbDate = AUJ, nbVue = 'face', nbCapture = null, camSeq = 0;
function arreterCameraBilan() {
  camSeq++;
  clearInterval(minuteurCam); minuteurCam = null;
  if (fluxBilan) { fluxBilan.getTracks().forEach(t => t.stop()); fluxBilan = null; }
}

function ouvrirNouveauBilan(ongletInit) {
  if (ongletInit) nbOnglet = ongletInit;
  nbDate = nbDate || AUJ;
  EXO = null;
  arreterCameraBilan();
  nbCapture = null;
  $('#f-etape').textContent = 'Nouveau bilan physique';
  dessinerFeuilleNouveauBilan();
  ouvrirFeuille();
}

function dessinerFeuilleNouveauBilan() {
  const M = R?.mensurations || [];
  const existant = M.find(m => m.date === nbDate) || null;
  const prec = [...M].reverse().find(m => m.date < nbDate) || M[M.length - 1] || null;
  const seuils = bilanPhysique()?.seuils_bruit || { taille: 0.8, hanches: 0.8, epaules: 1.0, poitrine: 1.0, bras: 0.5, avant_bras: 0.5, cuisses: 1.0, mollets: 0.5, cou: 0.5 };

  const enteteOnglets = `<div class="segments" id="nb-tabs" style="margin-top:4px">
    <button type="button" data-t="mens" class="${nbOnglet === 'mens' ? 'actif' : ''}">Mesures</button>
    <button type="button" data-t="photos" class="${nbOnglet === 'photos' ? 'actif' : ''}">Photos (3)</button>
    <button type="button" data-t="denis" class="${nbOnglet === 'denis' ? 'actif' : ''}">Denis (10)</button>
  </div>`;

  if (nbOnglet === 'mens') {
    $('#f-defile').innerHTML = `${enteteOnglets}
      <p class="petit" style="margin-top:10px">De haut en bas, à jeun à froid. <b>Bras et avant-bras droits contractés</b>, les 7 autres relâchés (taille <b>au nombril</b>).</p>
      <div class="nb-grille">
        <div class="nb-champ pleine">
          <label for="nb-date"><span>Date du bilan</span><small>onglet BILAN DieteLog</small></label>
          <input type="date" id="nb-date" max="${esc(AUJ)}" value="${esc(nbDate)}" style="font-size:16px;padding:0 10px">
        </div>
        ${ORDRE_SAISIE_TOURS.map(([k, nom, , aide], idx) => {
          const vEx = existant?.[k] != null ? String(existant[k]).replace('.', ',') : '';
          const vPr = prec?.[k] != null ? fr(prec[k], 1) : '';
          const derCh = idx === ORDRE_SAISIE_TOURS.length - 1;
          return `<div class="nb-champ">
            <div>
              <label for="nb-m-${k}"><span>${esc(nom)}</span>${vPr ? `<small>dern. ${vPr}</small>` : ''}</label>
              <div class="nb-aide">${esc(aide)}</div>
            </div>
            <input id="nb-m-${k}" data-k="${k}" inputmode="decimal" enterkeyhint="${derCh ? 'done' : 'next'}" placeholder="—" value="${esc(vEx)}">
            <div class="nb-alerte cache" id="nb-al-${k}"></div>
          </div>`;
        }).join('')}
      </div>`;

    $$('#nb-tabs button').forEach(b => b.onclick = () => { nbOnglet = b.dataset.t; arreterCameraBilan(); dessinerFeuilleNouveauBilan(); });
    $('#nb-date').onchange = e => { if (e.target.value) { nbDate = e.target.value; dessinerFeuilleNouveauBilan(); } };
    const champs = $$('#f-defile input[data-k]');
    champs.forEach((inp, idx) => {
      inp.addEventListener('keydown', ev => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          if (champs[idx + 1]) champs[idx + 1].focus(); else inp.blur();
        }
      });
      inp.addEventListener('input', () => {
        const k = inp.dataset.k, v = nombre(inp.value), al = $('#nb-al-' + k);
        if (v == null || !prec || prec[k] == null) { al.classList.add('cache'); return; }
        const diff = Math.round((v - prec[k]) * 10) / 10;
        const seuilAlerte = Math.max(1.5, (seuils[k] || 0.6) * 3);
        if (Math.abs(diff) >= seuilAlerte && Math.abs(ecartJours(prec.date, nbDate)) <= 60) {
          al.textContent = `⚠ ${signe(diff)} cm vs ${court(prec.date)} : revérifie le placement du ruban.`;
          al.classList.remove('cache');
        } else al.classList.add('cache');
      });
    });
    configurerPiedFeuille('action', { texte: 'Enregistrer dans DieteLog BILAN', action: enregistrerNouveauBilan });
    return;
  }

  // Onglet Photos (Face · Dos · Profil) ou Pack Denis (10 poses) avec caméra fantôme + minuteur 5s/10s ou import galerie
  const aPhoto = v => !!(R?.photos_meta?.[`bilan-${nbDate}-${v}.jpg`] || (R?.photos || []).includes(nbDate) && IMG_MEM.has((DEMO ? 'd:' : 'r:') + `bilan-${nbDate}-${v}.jpg`) || posesFaites(nbDate).includes(v));
  const denis = nbOnglet === 'denis';
  if (denis && !POSES_DENIS.some(p => p[0] === nbVue)) nbVue = (POSES_DENIS.find(p => !aPhoto(p[0])) || POSES_DENIS[0])[0];
  if (!denis && !/^(face|dos|profil)$/.test(nbVue)) nbVue = 'face';
  const nFaites = POSES_DENIS.filter(p => aPhoto(p[0])).length, poseCh = POSES_DENIS.find(p => p[0] === nbVue);
  $('#f-defile').innerHTML = `${enteteOnglets}
    <div class="nb-champ pleine" style="margin-top:10px">
      <label for="nbp-date"><span>Date des photos</span><small>Google Drive · Naab</small></label>
      <input type="date" id="nbp-date" max="${esc(AUJ)}" value="${esc(nbDate)}" style="font-size:16px;padding:0 10px;margin-top:5px">
    </div>
    ${denis ? `<p class="petit" style="margin-top:10px"><b>${nFaites}/10 poses</b> du bilan mensuel de Denis, dans l'ordre de son formulaire. Relâché face, dos et droite servent aussi de photos Face, Dos et Profil.</p>
    <div class="ph-grille-poses" id="nbp-vues">
      ${POSES_DENIS.map(([v, lib], k) => `<button type="button" class="ph-slot ${nbVue === v ? 'actif' : ''} ${aPhoto(v) ? 'ok' : ''}" data-v="${v}"><span>${k + 1}. ${esc(lib)}</span><i>${aPhoto(v) ? '✓ enregistrée' : 'à prendre'}</i></button>`).join('')}
    </div>
    <p class="pose-aide"><b>${esc(poseCh[1])}</b> · ${esc(poseCh[2])} Même lumière, même distance, à jeun.</p>` : `<div class="ph-etat-trois" id="nbp-vues">
      ${[['face', 'Face'], ['dos', 'Dos'], ['profil', 'Profil']].map(([v, lib]) => `<button type="button" class="ph-slot ${nbVue === v ? 'actif' : ''} ${aPhoto(v) ? 'ok' : ''}" data-v="${v}">${lib}<i>${aPhoto(v) ? '✓ enregistrée' : 'à prendre'}</i></button>`).join('')}
    </div>
    <p class="petit" style="margin-top:10px">En slip, à jeun à froid, bras relâchés. Le <b>calque fantôme</b> de ton dernier bilan t'aide à te placer sans être un robot, puis l'IA recale tes épaules et tes hanches.</p>`}
    <div class="rangee" style="margin-top:10px">
      <button type="button" class="btn second mini" id="nbp-cam">Caméra + fantôme</button>
      <label class="btn second mini" style="cursor:pointer;margin:0" for="nbp-file">Choisir une photo</label>
      <input type="file" id="nbp-file" accept="image/*" class="cache">
    </div>
    <div id="nbp-zone"></div>`;

  $$('#nb-tabs button').forEach(b => b.onclick = () => { nbOnglet = b.dataset.t; arreterCameraBilan(); dessinerFeuilleNouveauBilan(); });
  $('#nbp-date').onchange = e => { if (e.target.value) { nbDate = e.target.value; nbCapture = null; arreterCameraBilan(); dessinerFeuilleNouveauBilan(); } };
  $$('#nbp-vues .ph-slot').forEach(b => b.onclick = () => { nbVue = b.dataset.v; nbCapture = null; arreterCameraBilan(); dessinerFeuilleNouveauBilan(); });
  $('#nbp-cam').onclick = ouvrirCameraFantome;
  $('#nbp-file').onchange = e => { if (e.target.files?.[0]) traiterFichierPhotoBilan(e.target.files[0]); };

  configurerPiedFeuille('aucun');
}

async function enregistrerNouveauBilan() {
  if (nbDate > AUJ) { toast('La date du bilan ne peut pas être dans le futur'); return; }
  const payload = { date: nbDate };
  let nbSaisis = 0;
  for (const [k, nom] of ORDRE_SAISIE_TOURS) {
    const brut = $('#nb-m-' + k)?.value.trim();
    if (!brut) continue;
    const v = nombre(brut);
    if (v == null || v < 18 || v > 165) { toast(`Valeur invalide pour « ${nom} »`); return; }
    payload[k] = Math.round(v * 10) / 10;
    nbSaisis++;
  }
  if (!nbSaisis) { toast('Saisis au moins une mensuration'); return; }
  const btn = $('#f-action');
  if (btn) { btn.disabled = true; btn.textContent = 'Enregistrement dans DieteLog…'; }
  try {
    const rep = await appel('enregistrer_bilan', payload);
    if (R) {
      if (rep.mensurations) R.mensurations = rep.mensurations;
      if (rep.bilan_physique) R.bilan_physique = rep.bilan_physique;
      garder('resume', R);
    }
    dessinerAccueil();
    if (ecranActuel === 'progres') dessinerProgres();
    toast('Mensurations écrites dans DieteLog BILAN ✓');
    nbOnglet = 'photos';
    dessinerFeuilleNouveauBilan();
  } catch (err) {
    toast('Erreur : ' + err.message);
    if (btn) { btn.disabled = false; btn.textContent = 'Enregistrer dans DieteLog BILAN'; }
  }
}

async function ouvrirCameraFantome() {
  arreterCameraBilan();
  const monSession = camSeq;
  const zone = $('#nbp-zone'); if (!zone) return;
  const estPose = !/^(face|dos|profil)$/.test(nbVue);
  const datesPose = estPose ? Object.keys(R?.poses || {}).filter(d => d < nbDate && R.poses[d].includes(nbVue)).sort() : [];
  const vueF = estPose && !datesPose.length ? POSE_VERS_VUE[nbVue] : nbVue;
  const dates = estPose && datesPose.length ? datesPose : (R?.photos || []).filter(d => d < nbDate);
  const derD = dates.length ? dates[dates.length - 1] : (estPose ? null : (R?.photos || []).slice(-1)[0]);
  const urlFantome = derD && vueF ? await photoUrl(`bilan-${derD}-${vueF}.jpg`) : null;
  if (monSession !== camSeq || !feuilleOuverte || !ongletPhoto() || !$('#nbp-zone')) return;

  zone.innerHTML = `<div class="cam-cadre">
      <video id="cam-vid" playsinline muted class="${cameraAvant ? 'miroir' : ''}"></video>
      ${urlFantome ? `<img id="cam-fant" class="cam-fantome" src="${urlFantome}" alt="">` : ''}
      <svg class="cam-guides" viewBox="0 0 300 500" preserveAspectRatio="none" aria-hidden="true">
        <line x1="150" y1="30" x2="150" y2="470" stroke="#ffffff44" stroke-dasharray="5 5"/>
        <line x1="40" y1="122" x2="260" y2="122" stroke="#FFE04A88" stroke-dasharray="4 4"/>
        <line x1="65" y1="260" x2="235" y2="260" stroke="#FFE04A88" stroke-dasharray="4 4"/>
      </svg>
      <div class="cam-compte cache" id="cam-compte"></div>
    </div>
    ${urlFantome ? `<div class="ph-opacite"><span>Fantôme (${esc(court(derD))})</span><input type="range" id="cam-op" min="0" max="75" value="36"><span>75 %</span></div>` : ''}
    <div class="rangee" style="margin-top:10px">
      <button type="button" class="btn second mini" id="cam-flip">↺ Caméra</button>
      <button type="button" class="btn jaune mini" id="cam-5s">Minuteur 5 s</button>
      <button type="button" class="btn principal mini" id="cam-10s">10 s</button>
    </div>`;

  if ($('#cam-op')) $('#cam-op').oninput = e => { $('#cam-fant').style.opacity = String(+e.target.value / 100); };
  $('#cam-flip').onclick = () => { cameraAvant = !cameraAvant; ouvrirCameraFantome(); };

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: cameraAvant ? 'user' : 'environment', width: { ideal: 1080 }, height: { ideal: 1800 } }, audio: false });
    if (monSession !== camSeq || !feuilleOuverte || !ongletPhoto() || !$('#cam-vid')) {
      stream.getTracks().forEach(t => t.stop());
      return;
    }
    fluxBilan = stream;
    const v = $('#cam-vid'); v.srcObject = fluxBilan; await v.play();
  } catch (e) {
    if (monSession === camSeq && $('#nbp-zone')) zone.innerHTML = `<p class="msg err">Caméra non disponible (${esc(e.message)}). Utilise « Choisir une photo ».</p>`;
    return;
  }

  const lancerCompte = sec => {
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { }
    let reste = sec;
    const cEl = $('#cam-compte'); if (!cEl) return;
    cEl.textContent = String(reste); cEl.classList.remove('cache');
    clearInterval(minuteurCam);
    minuteurCam = setInterval(() => {
      if (monSession !== camSeq || !feuilleOuverte) { clearInterval(minuteurCam); minuteurCam = null; return; }
      reste--;
      if (reste > 0) {
        cEl.textContent = String(reste);
        try { if (audio) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 660; g.gain.value = 0.08; o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.07); } } catch (e) { }
      } else {
        clearInterval(minuteurCam); minuteurCam = null; cEl.classList.add('cache');
        bip(); vibrer(60); capturerImageVideo();
      }
    }, 1000);
  };
  $('#cam-5s').onclick = () => lancerCompte(5);
  $('#cam-10s').onclick = () => lancerCompte(10);
}

async function capturerImageVideo() {
  const v = $('#cam-vid'); if (!v || !v.videoWidth) return;
  const cv = document.createElement('canvas');
  const ratio = v.videoWidth / v.videoHeight;
  cv.height = Math.min(900, v.videoHeight);
  cv.width = Math.round(cv.height * ratio);
  const g = cv.getContext('2d');
  if (cameraAvant) { g.translate(cv.width, 0); g.scale(-1, 1); }
  g.drawImage(v, 0, 0, cv.width, cv.height);
  arreterCameraBilan();
  await preparerApercuPhotoBilan(cv);
}

async function traiterFichierPhotoBilan(fichier) {
  arreterCameraBilan();
  const u = URL.createObjectURL(fichier);
  const im = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = u; });
  URL.revokeObjectURL(u);
  if (!im) { toast('Image illisible'); return; }
  const h = Math.min(900, im.naturalHeight || 900);
  const w = Math.round(h * ((im.naturalWidth || 540) / (im.naturalHeight || 900)));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  cv.getContext('2d').drawImage(im, 0, 0, w, h);
  await preparerApercuPhotoBilan(cv);
}

async function chargerDetecteurPose() {
  if (poseDetecteurProm) return poseDetecteurProm;
  poseDetecteurProm = (async () => {
    try {
      const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
      const wasm = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
      return await vision.PoseLandmarker.createFromOptions(wasm, {
        baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task' },
        runningMode: 'IMAGE', numPoses: 1, outputSegmentationMasks: true
      });
    } catch (e) { return null; }
  })();
  return poseDetecteurProm;
}

async function analyserPhotoLocale(cv, vue) {
  const W = cv.width, H = cv.height, g = cv.getContext('2d');
  const px = g.getImageData(0, 0, W, H).data;
  const lumaRect = (x0, y0, x1, y1) => {
    let s = 0, n = 0;
    for (let y = Math.max(0, Math.floor(y0 * H)); y < Math.min(H, Math.ceil(y1 * H)); y += 3) {
      for (let x = Math.max(0, Math.floor(x0 * W)); x < Math.min(W, Math.ceil(x1 * W)); x += 3) {
        const i = (y * W + x) * 4;
        s += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; n++;
      }
    }
    return n ? Math.round((s / n) * 10) / 10 : 110;
  };
  let ep = [0.5, 0.25], ha = [0.5, 0.50], repere = {}, detecte = false;
  let masqueSil = null, mw = 0, mh = 0;
  const det = await chargerDetecteurPose();
  if (det) {
    try {
      const r = det.detect(cv), lm = r?.landmarks?.[0];
      if (lm && lm[11] && lm[12] && lm[23] && lm[24]) {
        ep = [Math.round(((lm[11].x + lm[12].x) / 2) * 10000) / 10000, Math.round(((lm[11].y + lm[12].y) / 2) * 10000) / 10000];
        ha = [Math.round(((lm[23].x + lm[24].x) / 2) * 10000) / 10000, Math.round(((lm[23].y + lm[24].y) / 2) * 10000) / 10000];
        repere = { epaule_g: [lm[11].x, lm[11].y], epaule_d: [lm[12].x, lm[12].y], hanche_g: [lm[23].x, lm[23].y], hanche_d: [lm[24].x, lm[24].y] };
        detecte = true;
      }
      const msk = r?.segmentationMasks?.[0];
      if (msk && typeof msk.getAsFloat32Array === 'function') {
        mw = msk.width || W; mh = msk.height || H;
        masqueSil = new Float32Array(msk.getAsFloat32Array());
        msk.close?.();
      }
    } catch (e) { }
  }
  const tronc = Math.round(Math.hypot(ha[0] - ep[0], ha[1] - ep[1]) * 10000) / 10000;
  const lumaTorse = lumaRect(ep[0] - 0.10, ep[1] + 0.02, ep[0] + 0.10, ha[1] - 0.02);
  const lumaFond = Math.round(((lumaRect(0.03, 0.05, 0.16, 0.35) + lumaRect(0.84, 0.05, 0.97, 0.35)) / 2) * 10) / 10;
  const meta = { largeur_px: W, hauteur_px: H, centre_epaules: ep, centre_hanches: ha, hauteur_tronc: tronc, luma_torse: lumaTorse, luma_fond: lumaFond, repere, detecte_ia: detecte };

  // Mesure réelle de la silhouette via masque de segmentation uniquement (zéro coefficient inventé sur les os)
  if (masqueSil && mw > 30 && mh > 30 && tronc >= 0.10) {
    const largeurMasqueY = (yFrac, demiMax) => {
      const y = Math.max(0, Math.min(mh - 1, Math.round(yFrac * mh)));
      const cx = Math.max(0, Math.min(mw - 1, Math.round(ep[0] * mw)));
      const lim = Math.round((demiMax || 0.36) * mw);
      let gX = cx, dX = cx;
      for (let x = cx; x >= Math.max(0, cx - lim); x--) { if (masqueSil[y * mw + x] >= 0.5) gX = x; else if (cx - x > 8) break; }
      for (let x = cx; x <= Math.min(mw - 1, cx + lim); x++) { if (masqueSil[y * mw + x] >= 0.5) dX = x; else if (x - cx > 8) break; }
      return (dX - gX) / mw;
    };
    if (vue === 'profil') {
      const wPec = largeurMasqueY(ep[1] + tronc * 0.28, 0.28);
      const wVen = largeurMasqueY(ep[1] + tronc * 0.68, 0.28);
      if (wPec > 0.06 && wVen > 0.05) {
        meta.methode_silhouette = 'masque';
        meta.ratio_ventre_poitrine = Math.round((wVen / wPec) * 1000) / 1000;
      }
    } else {
      const wEp = largeurMasqueY(ep[1] + tronc * 0.06, 0.38);
      const wLat = largeurMasqueY(ep[1] + tronc * 0.34, 0.32);
      const wTa = largeurMasqueY(ep[1] + tronc * 0.68, 0.26);
      if (wTa > 0.06 && wEp > wTa) {
        meta.methode_silhouette = 'masque';
        meta.largeur_epaules = Math.round(wEp * 1000) / 1000;
        meta.largeur_taille = Math.round(wTa * 1000) / 1000;
        meta.ratio_vtaper = Math.round((wEp / wTa) * 1000) / 1000;
        if (vue === 'dos' && wLat > 0.06) meta.ratio_dorsaux_taille = Math.round((wLat / wTa) * 1000) / 1000;
      }
    }
  }
  return meta;
}

async function preparerApercuPhotoBilan(cv) {
  const monSession = camSeq, dateCapt = nbDate, vueCapt = nbVue;
  const zone = $('#nbp-zone'); if (!zone) return;
  zone.innerHTML = `<div class="cam-cadre"><div class="ph-vide" style="color:#fff">Détection du squelette &amp; recalage IA…</div></div>`;
  const dataUrl = cv.toDataURL('image/jpeg', 0.84);
  const meta = await analyserPhotoLocale(cv, vueAnalyse(vueCapt));
  if (monSession !== camSeq || !feuilleOuverte || !ongletPhoto() || !$('#nbp-zone')) return;
  const im = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = dataUrl; });
  if (monSession !== camSeq || !feuilleOuverte || !ongletPhoto() || !$('#nbp-zone')) return;
  const cvRecale = rendrePhotoAlignee(im, meta, { recaler: true, guides: true });
  nbCapture = { date: dateCapt, vue: vueCapt, dataUrl, base64: dataUrl.split(',')[1], meta };

  zone.innerHTML = `<div class="cam-cadre" id="nbp-apercu-cadre"><span class="ph-date-badge g">${esc(libVue(vueCapt).toUpperCase())} · Recalé IA</span></div>
    <p class="petit" style="text-align:center;margin-top:8px">${meta.detecte_ia ? '✓ Épaules &amp; hanches détectées localement (aucun envoi tiers)' : '✓ Cadrage &amp; luminosité calibrés'}</p>`;
  $('#nbp-apercu-cadre').prepend(cvRecale);
  configurerPiedFeuille('action', { texte: `Enregistrer « ${libVue(vueCapt)} » sur Google Drive`, action: envoyerPhotoBilan });
}

async function envoyerPhotoBilan() {
  if (!nbCapture) return;
  const btn = $('#f-action'), { date, vue, base64, meta } = nbCapture;
  const nom = `bilan-${date}-${vue}.jpg`;
  if (btn) { btn.disabled = true; btn.textContent = 'Envoi sécurisé vers ton Drive…'; }
  try {
    const rep = await appel('enregistrer_photo_bilan', { date, vue, base64, meta });
    if (!DEMO) {
      try {
        const bin = Uint8Array.from(atob(base64), ch => ch.charCodeAt(0));
        const c = await caches.open(PHOTOS_CACHE);
        await c.put('/photo/' + nom, new Response(new Blob([bin], { type: 'image/jpeg' })));
      } catch (e) { }
    } else {
      DEMO_URLS.delete(nom);
    }
    IMG_MEM.delete((DEMO ? 'd:' : 'r:') + nom);
    const alias = POSE_VERS_VUE[vue];
    if (alias) IMG_MEM.delete((DEMO ? 'd:' : 'r:') + `bilan-${date}-${alias}.jpg`), DEMO_URLS.delete(`bilan-${date}-${alias}.jpg`);
    if (R) {
      R.photos = rep.photos || [...new Set([...(R.photos || []), date])].sort();
      R.photos_meta = R.photos_meta || {};
      R.photos_meta[nom] = meta;
      if (alias) R.photos_meta[`bilan-${date}-${alias}.jpg`] = meta;
      if (rep.poses) R.poses = rep.poses;
      else if (!/^(face|dos|profil)$/.test(vue)) { R.poses = R.poses || {}; R.poses[date] = [...new Set([...(R.poses[date] || []), vue])]; }
      garder('resume', R);
    }
    phApres = date; vueP = alias || (/^(face|dos|profil)$/.test(vue) ? vue : vueP);
    if (ecranActuel === 'progres') dessinerPhotos();
    toast(`Photo « ${libVue(vue)} » enregistrée sur ton Drive ✓`);
    const ordre = nbOnglet === 'denis' ? POSES_DENIS.map(p => p[0]) : ['face', 'dos', 'profil'];
    nbVue = ordre[(ordre.indexOf(vue) + 1) % ordre.length];
    nbCapture = null;
    dessinerFeuilleNouveauBilan();
  } catch (err) {
    toast('Erreur photo : ' + err.message);
    if (btn) { btn.disabled = false; btn.textContent = `Enregistrer « ${libVue(vue)} » sur Google Drive`; }
  }
}

function dessinerRegulProgres() {
  const l = semainesCompletes().slice(-26); if (!l.length) return;
  const an = (R.seances || []).filter(s => s.faite && s.date.slice(0, 4) === AUJ.slice(0, 4)).length;
  const n = semainesCompletes().filter(x => !x.encours && x.complete && x.w.slice(0, 4) === AUJ.slice(0, 4)).length;
  $('#p-regul').innerHTML = `<div class="duo" style="margin-top:0"><div style="box-shadow:none;background:var(--carte-2)"><span>séances en ${AUJ.slice(0, 4)}</span><b>${an}</b></div><div style="box-shadow:none;background:var(--carte-2)"><span>semaines complètes</span><b>${n}</b></div></div>
    <div class="calendrier" aria-label="26 dernières semaines">${l.map(x => { const r = x.tot ? x.fait / x.tot : 0; return `<i class="${r >= 1 ? 'n3' : r >= .66 ? 'n2' : r > 0 ? 'n1' : ''}" title="semaine du ${court(x.w)} : ${x.fait}/${x.tot}"></i>`; }).join('')}</div>
    <p class="petit" style="margin-top:8px">1 case = 1 semaine · plus foncé = plus complet.</p>
    ${texteCharge() ? `<p class="charge-ligne">${texteCharge()}</p>` : ''}`;
}

// =====================================================================================
// NUTRITION, TON ASSIETTE (MYFITNESSPAL + CIQUAL) & OBJECTIFS
// =====================================================================================
let modeMacros = '7j', nutriJoursTout = false;
// OpenFoodFacts interrogé directement depuis le téléphone (base ouverte, autorisée depuis un navigateur).
// Le script Google n'a pas le droit d'appeler Internet : avant la 2.7, le scan de code-barres ne trouvait jamais rien.
async function chercherOFF(q) {
  if (DEMO) return [];
  const ean = /^\d{8,14}$/.test(q), champs = 'code,product_name,product_name_fr,brands,nova_group,nutriments';
  const ctrl = new AbortController(), m = setTimeout(() => ctrl.abort(), 8000);
  const produit = code => fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${champs}`, { signal: ctrl.signal }).then(r => r.json()).then(d => d.product || null, () => null);
  try {
    let produits;
    if (ean) produits = [await produit(q)];
    else {
      // Moteur de recherche d'OpenFoodFacts (les codes), puis la fiche nutrition de chaque produit.
      const r = await (await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=4&langs=fr&fields=code`, { signal: ctrl.signal })).json();
      produits = await Promise.all((r.hits || []).slice(0, 4).map(h => produit(h.code)));
    }
    const n = v => { const x = nombre(v); return x == null ? null : x; }, mg = (v, f = 1000) => n(v) == null ? null : Math.round(n(v) * f * 100) / 100;
    return produits.filter(p => p && (p.product_name_fr || p.product_name)).map(p => {
      const nu = p.nutriments || {}; let na = n(nu.sodium_100g); if (na == null && n(nu.salt_100g) != null) na = n(nu.salt_100g) * 0.4;
      return {
        nom: (p.product_name_fr || p.product_name) + (p.brands ? ' · ' + String(p.brands).split(',')[0] : ''),
        ean: p.code || null, nova: /^[1-4]$/.test(String(p.nova_group || '')) ? Number(p.nova_group) : null,
        par_100g: {
          kcal: n(nu['energy-kcal_100g']) || 0, p: n(nu.proteins_100g) || 0, g: n(nu.carbohydrates_100g) || 0, l: n(nu.fat_100g) || 0,
          fibres: n(nu.fiber_100g), sodium_mg: na != null ? Math.round(na * 1000) : null,
          potassium_mg: mg(nu.potassium_100g) != null ? Math.round(mg(nu.potassium_100g)) : null, magnesium_mg: mg(nu.magnesium_100g) != null ? Math.round(mg(nu.magnesium_100g)) : null,
          calcium_mg: mg(nu.calcium_100g) != null ? Math.round(mg(nu.calcium_100g)) : null, fer_mg: mg(nu.iron_100g), zinc_mg: mg(nu.zinc_100g)
        }
      };
    });
  } finally { clearTimeout(m); }
}
let assOnglet = 'mfp', assDate = AUJ, fluxAliment = null, scanAlimentActif = false, alimentChoisi = null;
function arreterScanAliment() {
  scanAlimentActif = false;
  if (fluxAliment) { fluxAliment.getTracks().forEach(t => t.stop()); fluxAliment = null; }
}

$$('#n-mode-macros button').forEach(b => b.onclick = () => {
  modeMacros = b.dataset.m;
  $$('#n-mode-macros button').forEach(x => x.classList.toggle('actif', x === b));
  dessinerCarteMacros();
});
$('#n-kcal-details').addEventListener('toggle', () => {
  if ($('#n-kcal-details').open) dessinerCourbeKcal();
});

function ouvrirMethodeEnergie() {
  const e = R?.energie;
  EXO = null;
  $('#f-etape').textContent = 'Méthode · 28 jours';
  $('#f-defile').innerHTML = `<h2 class="exo-titre">Comment la décision est calculée</h2>
    <div class="carte">
      <h3>Tendance sur 28 jours</h3>
      <p class="petit" style="margin-top:6px">D'un matin à l'autre, le poids bouge de ±0,5 kg à cause de l'eau, du sel et du glycogène. L'appli lisse tes pesées (${e?.pesees ? e.pesees + ' pesées du ' + esc(court(e.du)) + ' au ' + esc(court(e.au)) : '4 semaines'}) et ta moyenne sur 28 jours${e?.kcal_moy ? ` (<b>${ent(e.kcal_moy)} kcal/j</b>)` : ''} pour isoler la vraie variation de masse.</p>
    </div>
    <div class="carte">
      <h3>Dépense réelle &amp; prise propre</h3>
      <p class="petit" style="margin-top:6px">En croisant ce que tu manges réellement et ta tendance de poids, l'appli estime ta dépense quotidienne${e?.depense ? ' (<b>' + ent(e.depense) + ' kcal/j</b>)' : ''}. En prise de muscle, on vise environ <b>+0,5 % du poids par mois</b> (~+0,35 kg/mois) et on n'ajuste que par paliers doux.</p>
    </div>
    <p class="petit" style="margin-top:12px;text-align:center">Ton coach nutrition garde toujours le dernier mot sur tes réglages.</p>`;
  configurerPiedFeuille('action', { texte: 'Compris', second: true, action: fermerFeuille });
  $('#f-defile').scrollTop = 0;
  ouvrirFeuille();
}

function dessinerAssiette() {
  const box = $('#n-assiette'); if (!box) return;
  const ass = R?.assiette;
  if (!ass) {
    box.innerHTML = `<div class="rangee-tete"><h3>Ton assiette · 14 j</h3><button type="button" class="btn second mini" id="b-ass-mfp" style="min-height:36px;padding:0 11px;font-size:12.5px">+ Repas MFP</button></div>
      <p class="petit" style="margin-top:8px">Synchronisation de l'analyse micronutriments et aliments…</p>`;
    $('#b-ass-mfp').onclick = () => ouvrirAssietteMfp('mfp');
    return;
  }
  const leviers = ass.leviers || [], reperes = ass.reperes || [], tops = ass.top_aliments || [], prev = ass.prevention_sante || [];
  const eau = ass.eau_veille || ass.note_creatine || '';
  const susp = (ass.suspects_ballonnement_48h || []).length ? `<p class="petit" style="margin-top:8px"><b>Ballonnement / taille 48 h</b> : ${esc(ass.suspects_ballonnement_48h.join(', '))}.</p>` : '';

  box.innerHTML = `<div class="rangee-tete">
      <div style="display:flex;align-items:center;gap:6px">
        <h3 class="sr">Ton assiette</h3>
        <button type="button" class="info-btn" id="b-ass-info" aria-label="Méthode CIQUAL et prévention prise de sang">ⓘ</button>
      </div>
      <button type="button" class="btn second mini" id="b-ass-mfp" style="min-height:36px;padding:0 11px;font-size:12.5px">+ Repas MFP</button>
    </div>
    <div class="ass-phrase">${esc(ass.phrase)}</div>
    ${eau ? `<div class="eau-note"><b>Rétention d'eau / glycogène</b> · ${esc(eau)}</div>` : ''}
    ${leviers.length ? `<div class="ass-leviers">${leviers.map(lv => `<div class="ass-levier">
      <div class="ass-levier-tete"><span>${esc(lv.nom)}</span><span>${esc(lv.valeur)}</span></div>
      <div class="ass-levier-conseil">→ ${esc(lv.conseil)}</div>
    </div>`).join('')}</div>` : ''}
    ${ass.ok_resume ? `<div class="ass-ok">✓ ${esc(ass.ok_resume)}</div>` : ''}
    <details class="courbe-pli" style="margin-top:11px">
      <summary><span>Repères micro (${reperes.length}), diversité (${ass.vegetaux_7j || 0}/30) &amp; prévention</span><span class="chev-pli" aria-hidden="true">▾</span></summary>
      <div style="padding-top:6px">
        <p class="petit">Couverture micronutriments : <b>${ass.couverture_pct || 0} %</b> des kcal enrichies (table officielle ANSES CIQUAL) · Végétaux distincts sur 7 j : <b>${ass.vegetaux_7j || 0} / 30</b>.</p>
        ${reperes.length ? `<div class="ass-reperes">${reperes.map(r => `<div class="ass-rep">
          <div class="ass-rep-l1"><b>${esc(r.nom)}</b><span class="${r.statut === 'ok' ? 'bon' : ''}">${esc(String(r.moyenne).replace('.', ','))} ${esc(r.unite)} · cible ${esc(r.cible)}</span></div>
          ${r.note ? `<div class="ass-rep-note">${esc(r.note)}</div>` : ''}
        </div>`).join('')}</div>` : ''}
        ${tops.length ? `<div style="margin-top:10px"><div class="etiquette">Aliments piliers récents</div><div style="margin-top:4px">${tops.slice(0, 6).map(t => `<span class="pastille">${esc(t.nom)} · ${t.fois}×</span>`).join('')}</div></div>` : ''}
        ${susp}
        ${prev.length ? `<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--trait)">
          <div class="etiquette">Prévention &amp; Prise de sang du sportif</div>
          ${prev.map(p => `<p class="petit" style="margin-top:6px">• ${esc(p)}</p>`).join('')}
        </div>` : ''}
      </div>
    </details>`;
  $('#b-ass-info').onclick = ouvrirInfoAssiette;
  $('#b-ass-mfp').onclick = () => ouvrirAssietteMfp('mfp');
}

function ouvrirInfoAssiette() {
  const prev = R?.assiette?.prevention_sante || [];
  EXO = null;
  $('#f-etape').textContent = 'Méthode · Assiette & Prévention';
  $('#f-defile').innerHTML = `<h2 class="exo-titre">Comment Naab analyse ton assiette</h2>
    <div class="carte">
      <h3>1. Correction des trous MyFitnessPal via ANSES CIQUAL</h3>
      <p class="petit" style="margin-top:6px">Dans MyFitnessPal, la majorité des aliments créés par les utilisateurs n'ont ni magnésium, ni potassium, ni zinc, ni oméga-3. Naab croise automatiquement chaque aliment avec la table française <b>ANSES CIQUAL</b> et vérifie la densité calorique pour ne jamais confondre <b>poids cru et poids cuit</b> (riz, pâtes, viande).</p>
    </div>
    <div class="carte">
      <h3>2. Zéro fausse alerte de carence</h3>
      <p class="petit" style="margin-top:6px">Les micronutriments se jugent sur une moyenne glissante de <b>14 jours</b> (et jamais sur une seule journée). Tant que tu n'as pas au moins <b>5 jours détaillés et 70 % des calories identifiées</b>, l'appli n'affiche aucune fausse alerte.</p>
    </div>
    <div class="carte">
      <h3>3. Prévention &amp; Pièges prise de sang</h3>
      ${prev.map(p => `<p class="petit" style="margin-top:6px">• ${esc(p)}</p>`).join('')}
    </div>`;
  configurerPiedFeuille('action', { texte: 'Compris', second: true, action: fermerFeuille });
  $('#f-defile').scrollTop = 0;
  ouvrirFeuille();
}

function ouvrirAssietteMfp(ongletInit) {
  if (ongletInit) assOnglet = ongletInit;
  assDate = assDate || AUJ;
  EXO = null;
  arreterScanAliment();
  alimentChoisi = null;
  $('#f-etape').textContent = 'Ton assiette · MyFitnessPal & CIQUAL';
  dessinerFeuilleAssietteMfp();
  ouvrirFeuille();
}

function dessinerFeuilleAssietteMfp() {
  const reg = R?.assiette?.reglages || {};
  const tabs = `<div class="segments" id="ass-tabs" style="margin-top:4px">
    <button type="button" data-t="mfp" class="${assOnglet === 'mfp' ? 'actif' : ''}">MFP / Repas</button>
    <button type="button" data-t="scan" class="${assOnglet === 'scan' ? 'actif' : ''}">Chercher / Scan</button>
    <button type="button" data-t="supp" class="${assOnglet === 'supp' ? 'actif' : ''}">Compléments</button>
  </div>`;

  if (assOnglet === 'mfp') {
    const r = reglages();
    const modeleRaccourci = JSON.stringify({
      action: 'enregistrer_journal_mfp',
      jeton: r.jeton || 'TA_PHRASE_SECRETE',
      date: AUJ,
      source: 'raccourci_ios',
      totaux_sante: { kcal: 2450, p: 180, g: 255, l: 78, fibres: 28, sodium_mg: 2200, potassium_mg: 3600, magnesium_mg: 390, calcium_mg: 950, fer_mg: 12, zinc_mg: 11 }
    }, null, 2);

    $('#f-defile').innerHTML = `${tabs}
      <div class="nb-champ pleine" style="margin-top:10px">
        <label for="ass-date"><span>Jour du journal</span><small>enrichi via CIQUAL</small></label>
        <input type="date" id="ass-date" max="${esc(AUJ)}" value="${esc(assDate)}" style="font-size:16px;padding:0 10px;margin-top:5px">
      </div>
      <div class="carte" style="margin-top:10px">
        <h3>Coller un repas ou un journal MFP</h3>
        <p class="petit" style="margin-top:4px">Écris simplement ce que tu as mangé ou colle ton tableau MyFitnessPal : Naab calcule macros, fibres, minéraux, oméga-3 et leucine.</p>
        <textarea id="ass-texte" class="ass-zone-texte" placeholder="Ex : Petit-déjeuner&#10;80g flocons d'avoine, 250g skyr, 1 banane, 30g amandes&#10;Déjeuner : 180g poulet, 220g riz basmati cuit, 10g huile d'olive"></textarea>
        <button type="button" class="btn principal mini" id="ass-envoyer-texte" style="margin-top:8px">Analyser &amp; ajouter au journal</button>
      </div>
      <div class="carte" style="margin-top:10px">
        <h3>Synchronisation directe MyFitnessPal</h3>
        <p class="petit" style="margin-top:4px">Si ton journal MFP est en « Public » ou « Avec mot de passe » (MFP → Plus → Paramètres → Partage du journal), Naab le lit en direct et chaque matin automatiquement.</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
          <input id="ass-pseudo" class="obj-champ" style="height:42px;font-size:14px" placeholder="Pseudo MFP" value="${esc(reg.mfp_pseudo || '')}">
          <input id="ass-cle" type="password" class="obj-champ" style="height:42px;font-size:14px" placeholder="Mot de passe journal (opt.)">
        </div>
        <button type="button" class="btn second mini" id="ass-sync-web" style="width:100%;margin-top:8px">Synchroniser ce jour depuis MFP</button>
      </div>
      <details class="carte" style="margin-top:10px">
        <summary style="font-size:14px;font-weight:750;cursor:pointer">Automatisation iPhone sans aucun clic (Apple Santé → Naab)</summary>
        <p class="petit" style="margin-top:8px">1. Dans MyFitnessPal, active le partage vers <b>Santé Apple</b>.<br>2. Dans l'appli <b>Raccourcis → Automatisation → App : MyFitnessPal « est fermée »</b> (Exécuter immédiatement).<br>3. Ajoute « Obtenir le contenu de l'URL » en <b>POST JSON</b> vers ton script Google avec ce modèle :</p>
        <button type="button" class="btn second mini" id="ass-copier-json" style="width:100%;margin-top:8px">Copier le modèle JSON Raccourcis</button>
      </details>`;

    $$('#ass-tabs button').forEach(b => b.onclick = () => { assOnglet = b.dataset.t; arreterScanAliment(); dessinerFeuilleAssietteMfp(); });
    $('#ass-date').onchange = e => { if (e.target.value) assDate = e.target.value; };
    $('#ass-envoyer-texte').onclick = async () => {
      const texte = $('#ass-texte')?.value.trim();
      if (!texte) { toast('Écris ou colle au moins un aliment'); return; }
      const b = $('#ass-envoyer-texte'); b.disabled = true; b.textContent = 'Enrichissement CIQUAL…';
      try {
        const rep = await appel('enregistrer_journal_mfp', { date: assDate, texte, remplacer: false });
        if (R && rep.assiette) { R.assiette = rep.assiette; garder('resume', R); }
        dessinerAssiette();
        if (ecranActuel === 'progres') dessinerBilanPhysique();
        toast('Repas analysé et enregistré ✓');
        fermerFeuille();
      } catch (err) {
        toast('Erreur : ' + err.message);
        b.disabled = false; b.textContent = 'Analyser & ajouter au journal';
      }
    };
    $('#ass-sync-web').onclick = async () => {
      const mfp_pseudo = $('#ass-pseudo')?.value.trim(), mfp_cle = $('#ass-cle')?.value.trim();
      if (!mfp_pseudo) { toast('Saisis ton pseudo MyFitnessPal'); return; }
      const b = $('#ass-sync-web'); b.disabled = true; b.textContent = 'Lecture de MyFitnessPal…';
      try {
        const rep = await appel('enregistrer_journal_mfp', { date: assDate, sync_mfp: true, mfp_pseudo, ...(mfp_cle ? { mfp_cle } : {}) });
        if (R && rep.assiette) { R.assiette = rep.assiette; garder('resume', R); }
        dessinerAssiette();
        toast('Journal MFP synchronisé ✓');
        fermerFeuille();
      } catch (err) {
        toast(err.message);
        b.disabled = false; b.textContent = 'Synchroniser ce jour depuis MFP';
      }
    };
    $('#ass-copier-json').onclick = async () => {
      try { await navigator.clipboard.writeText(modeleRaccourci); toast('Modèle JSON copié ✓'); }
      catch (e) { toast('Copie indisponible sur ce navigateur'); }
    };
    configurerPiedFeuille('aucun');
    return;
  }

  if (assOnglet === 'scan') {
    $('#f-defile').innerHTML = `${tabs}
      <p class="petit" style="margin-top:10px">Recherche instantanée dans <b>ANSES CIQUAL</b> + <b>OpenFoodFacts</b> (nom ou code-barres EAN).</p>
      <div style="display:flex;gap:8px;margin-top:8px">
        <input id="ass-q" class="obj-champ" style="height:44px;font-size:15px;text-align:left;padding:0 12px;flex:1" placeholder="Ex : flocons d'avoine, skyr ou code EAN…" enterkeyhint="search">
        <button type="button" class="btn principal mini" id="ass-chercher" style="width:auto">Chercher</button>
      </div>
      <button type="button" class="btn second mini" id="ass-scan-ean" style="width:100%;margin-top:8px">Scanner un code-barres avec la caméra</button>
      <div id="ass-scan-zone" class="cache" style="margin-top:10px;position:relative;border-radius:16px;overflow:hidden;background:#000">
        <video id="ass-scan-vid" playsinline muted style="width:100%;max-height:220px;object-fit:cover;display:block"></video>
      </div>
      <div id="ass-choix-zone"></div>
      <div class="ass-res-liste" id="ass-resultats"></div>`;

    $$('#ass-tabs button').forEach(b => b.onclick = () => { assOnglet = b.dataset.t; arreterScanAliment(); dessinerFeuilleAssietteMfp(); });

    const afficherChoixAliment = it => {
      alimentChoisi = it;
      const p100 = it.par_100g || {};
      $('#ass-choix-zone').innerHTML = `<div class="carte" style="margin-top:10px">
        <div style="font-weight:750;font-size:14.5px">${esc(it.nom)}</div>
        <div class="petit" style="margin-top:3px">Pour 100 g : ${Math.round(p100.kcal || 0)} kcal · P ${fr(p100.p || 0, 1)}g · G ${fr(p100.g || 0, 1)}g · L ${fr(p100.l || 0, 1)}g${p100.fibres != null ? ' · Fibres ' + fr(p100.fibres, 1) + 'g' : ''}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
          <input id="ass-grammes" inputmode="decimal" class="obj-champ" style="height:42px;font-size:16px" value="100" aria-label="Quantité en grammes">
          <select id="ass-repas-sel" style="height:42px;border-radius:12px;border:1.5px solid var(--trait);background:var(--carte-2);color:var(--encre);padding:0 10px;font-weight:650">
            <option>Petit-déjeuner</option><option>Déjeuner</option><option>Collation</option><option>Dîner</option>
          </select>
        </div>
        <button type="button" class="btn principal mini" id="ass-valider-item" style="margin-top:8px">Ajouter ces grammes (${esc(court(assDate))})</button>
      </div>`;
      $('#ass-valider-item').onclick = async () => {
        const gr = Math.max(1, nombre($('#ass-grammes')?.value) || 100), f = gr / 100;
        const repas = $('#ass-repas-sel')?.value || 'Repas';
        const entree = { repas, nom: it.nom, grammes: gr, nova: it.nova || null };
        ['kcal', 'p', 'g', 'l', 'fibres', 'sodium_mg', 'potassium_mg', 'magnesium_mg', 'calcium_mg', 'fer_mg', 'zinc_mg', 'omega3_mg'].forEach(k => {
          if (p100[k] != null) entree[k] = Math.round(p100[k] * f * 10) / 10;
        });
        const b = $('#ass-valider-item'); b.disabled = true; b.textContent = 'Ajout…';
        try {
          const rep = await appel('enregistrer_journal_mfp', { date: assDate, entrees: [entree], remplacer: false });
          if (R && rep.assiette) { R.assiette = rep.assiette; garder('resume', R); }
          dessinerAssiette();
          toast(`${esc(it.nom)} (${gr} g) ajouté ✓`);
          fermerFeuille();
        } catch (err) {
          toast(err.message);
          b.disabled = false; b.textContent = 'Ajouter ces grammes';
        }
      };
    };

    const lancerRecherche = async qTxt => {
      const q = String(qTxt ?? $('#ass-q')?.value ?? '').trim();
      if (!q) return;
      const box = $('#ass-resultats'); box.innerHTML = '<p class="petit">Recherche CIQUAL &amp; OpenFoodFacts…</p>';
      try {
        const ean = /^\d{8,14}$/.test(q);
        const [rc, ro] = await Promise.allSettled([ean ? Promise.resolve({ resultats: [] }) : appel('rechercher_aliment', { q }), chercherOFF(q)]);
        if (rc.status === 'rejected' && ro.status === 'rejected') throw rc.reason;
        const liste = [...(rc.value?.resultats || []), ...(ro.value || [])].slice(0, 10);
        if (!liste.length) { box.innerHTML = `<p class="petit">${ean ? 'Code-barres inconnu d\'OpenFoodFacts.' : 'Aucun aliment trouvé pour cette recherche.'}${ro.status === 'rejected' ? ' (OpenFoodFacts ne répond pas.)' : ''}</p>`; return; }
        box.innerHTML = liste.map((it, idx) => `<button type="button" class="ass-res-item" data-idx="${idx}">
          <div><b>${esc(it.nom)}</b><br><small>${Math.round(it.par_100g?.kcal || 0)} kcal · P ${fr(it.par_100g?.p || 0, 1)}g · G ${fr(it.par_100g?.g || 0, 1)}g · L ${fr(it.par_100g?.l || 0, 1)}g / 100g</small></div>
          <span class="chev" aria-hidden="true">+</span>
        </button>`).join('');
        $$('#ass-resultats .ass-res-item').forEach(btn => btn.onclick = () => afficherChoixAliment(liste[+btn.dataset.idx]));
      } catch (err) {
        box.innerHTML = `<p class="msg err">${esc(err.message)}</p>`;
      }
    };

    $('#ass-chercher').onclick = () => lancerRecherche();
    $('#ass-q').addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); lancerRecherche(); } });
    $('#ass-scan-ean').onclick = async () => {
      arreterScanAliment();
      if (!('BarcodeDetector' in window)) {
        toast('Scan direct non supporté par ce navigateur : tape les chiffres du code-barres ci-dessus');
        $('#ass-q')?.focus();
        return;
      }
      try {
        const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] });
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (!feuilleOuverte || assOnglet !== 'scan' || !$('#ass-scan-vid')) { stream.getTracks().forEach(t => t.stop()); return; }
        fluxAliment = stream; scanAlimentActif = true;
        const z = $('#ass-scan-zone'), v = $('#ass-scan-vid');
        z.classList.remove('cache'); v.srcObject = stream; await v.play();
        const boucleEan = async () => {
          if (!scanAlimentActif || !fluxAliment) return;
          try {
            const codes = await det.detect(v);
            if (codes?.length && codes[0].rawValue) {
              const ean = codes[0].rawValue;
              arreterScanAliment(); z.classList.add('cache');
              $('#ass-q').value = ean; vibrer(40);
              lancerRecherche(ean);
              return;
            }
          } catch (e) { }
          requestAnimationFrame(boucleEan);
        };
        boucleEan();
      } catch (e) { toast('Caméra indisponible : saisis le code EAN à la main'); }
    };
    configurerPiedFeuille('aucun');
    return;
  }

  // Onglet Compléments & Sel iodé
  $('#f-defile').innerHTML = `${tabs}
    <p class="petit" style="margin-top:10px">Pris en compte dans tes totaux quotidiens et dans l'interprétation de ton poids / prise de sang.</p>
    <div class="nb-grille">
      <div class="nb-champ">
        <div><label for="sup-cre"><span>Créatine monohydrate</span><small>g / jour</small></label><div class="nb-aide">3 à 5 g/j · hydrate le muscle (+1 à 1,8 kg d'eau au début)</div></div>
        <input id="sup-cre" inputmode="decimal" value="${reg.creatine_g || 0}">
      </div>
      <div class="nb-champ pleine">
        <label for="sup-cre-d"><span>Date de début créatine</span><small>signale l'eau les 6 premières sem.</small></label>
        <input type="date" id="sup-cre-d" max="${esc(AUJ)}" value="${esc(reg.creatine_debut || '')}" style="font-size:16px;padding:0 10px;margin-top:4px">
      </div>
      <div class="nb-champ">
        <div><label for="sup-om3"><span>Oméga-3 (EPA + DHA)</span><small>mg / jour</small></label><div class="nb-aide">Total EPA+DHA des gélules (hors poissons déjà mangés)</div></div>
        <input id="sup-om3" inputmode="numeric" value="${reg.omega3_epa_dha_mg || 0}">
      </div>
      <div class="nb-champ">
        <div><label for="sup-mg"><span>Magnésium élément</span><small>mg / jour</small></label><div class="nb-aide">Ex : bisglycinate ou citrate pris le soir</div></div>
        <input id="sup-mg" inputmode="numeric" value="${reg.magnesium_supp_mg || 0}">
      </div>
      <div class="nb-champ">
        <div><label for="sup-vd"><span>Vitamine D3</span><small>UI / jour</small></label><div class="nb-aide">En hiver / après dosage sanguin 25(OH)D</div></div>
        <input id="sup-vd" inputmode="numeric" value="${reg.vitamine_d_ui || 0}">
      </div>
      <div class="nb-champ">
        <div><label for="sup-iode"><span>Sel iodé en cuisine</span></label><div class="nb-aide">Couvre l'iode thyroïdien si peu de poisson blanc</div></div>
        <input type="checkbox" id="sup-iode" ${reg.sel_iode !== false ? 'checked' : ''} style="width:28px;height:28px;justify-self:center;accent-color:var(--encre)">
      </div>
    </div>`;

  $$('#ass-tabs button').forEach(b => b.onclick = () => { assOnglet = b.dataset.t; arreterScanAliment(); dessinerFeuilleAssietteMfp(); });
  configurerPiedFeuille('action', {
    texte: 'Enregistrer mes compléments',
    action: async () => {
      const btn = $('#f-action'); if (btn) { btn.disabled = true; btn.textContent = 'Enregistrement…'; }
      try {
        const rep = await appel('reglages_assiette', {
          creatine_g: nombre($('#sup-cre')?.value) || 0,
          creatine_debut: $('#sup-cre-d')?.value || '',
          omega3_epa_dha_mg: Math.round(nombre($('#sup-om3')?.value) || 0),
          magnesium_supp_mg: Math.round(nombre($('#sup-mg')?.value) || 0),
          vitamine_d_ui: Math.round(nombre($('#sup-vd')?.value) || 0),
          sel_iode: !!$('#sup-iode')?.checked
        });
        if (R && rep.assiette) { R.assiette = rep.assiette; garder('resume', R); }
        dessinerAssiette();
        if (ecranActuel === 'progres') dessinerBilanPhysique();
        toast('Compléments enregistrés ✓');
        fermerFeuille();
      } catch (err) {
        toast(err.message);
        if (btn) { btn.disabled = false; btn.textContent = 'Enregistrer mes compléments'; }
      }
    }
  });
}

function dessinerCarteMacros() {
  const cibles = ciblesActuelles(), cm = cibles.macros;
  const tous = joursNutri().filter(x => x.date <= AUJ && (x.kcal > 0 || x.p > 0));
  let kVal = null, pVal = null, gVal = null, lVal = null, sous = '';
  if (modeMacros === '1j') {
    const der = tous[tous.length - 1];
    if (der) {
      kVal = der.kcal; pVal = der.p; gVal = der.g; lVal = der.l;
      sous = ecartJours(der.date, AUJ) === 0 ? 'Aujourd\'hui' : ecartJours(der.date, AUJ) === 1 ? 'Hier · ' + court(der.date) : court(der.date);
    } else sous = 'Aucun jour noté';
  } else {
    const r7 = tous.filter(x => ecartJours(x.date, AUJ) < 7);
    kVal = moyenne(r7.filter(x => x.kcal > 0).map(x => x.kcal));
    pVal = moyenne(r7.filter(x => x.p > 0).map(x => x.p));
    gVal = moyenne(r7.filter(x => x.g > 0).map(x => x.g));
    lVal = moyenne(r7.filter(x => x.l > 0).map(x => x.l));
    sous = 'Moyenne 7 jours';
  }
  const aMacros = pVal != null || gVal != null || lVal != null || cm;
  const macrosHtml = aMacros ? `<div class="macros-grille">
      <div class="macro-col">
        <span class="macro-nom">Protéines</span>
        <div class="macro-val">${pVal != null ? ent(pVal) : '–'} <span>/ ${cm ? ent(cm.p) + ' g' : 'g'}</span></div>
        <div class="jauge-fine p"><i style="width:${Math.min(100, (pVal || 0) / (cm?.p || 180) * 100)}%"></i></div>
      </div>
      <div class="macro-col">
        <span class="macro-nom">Glucides</span>
        <div class="macro-val">${gVal != null ? ent(gVal) : '–'} <span>/ ${cm ? ent(cm.g) + ' g' : 'g'}</span></div>
        <div class="jauge-fine g"><i style="width:${Math.min(100, (gVal || 0) / (cm?.g || 250) * 100)}%"></i></div>
      </div>
      <div class="macro-col">
        <span class="macro-nom">Lipides</span>
        <div class="macro-val">${lVal != null ? ent(lVal) : '–'} <span>/ ${cm ? ent(cm.l) + ' g' : 'g'}</span></div>
        <div class="jauge-fine l"><i style="width:${Math.min(100, (lVal || 0) / (cm?.l || 80) * 100)}%"></i></div>
      </div>
    </div>` : '';

  $('#n-macros-corps').innerHTML = `<div class="kcal-ligne">
      <div><span class="kcal-gros">${kVal != null ? ent(kVal) : '–'}</span><button type="button" class="cible-inline" data-ouvrir-obj="1" aria-label="Modifier la cible calories">/ ${ent(cibles.kcal)} kcal</button></div>
      <span class="etiquette">${esc(sous)}</span>
    </div>
    <div class="jauge-6"><i style="width:${Math.min(100, (kVal || 0) / cibles.kcal * 100)}%"></i></div>
    ${macrosHtml}`;
}

function dessinerCourbeKcal() {
  const e = R?.energie, cibles = ciblesActuelles();
  const j = joursNutri().filter(x => e?.du ? x.date >= e.du && x.date <= e.au : ecartJours(x.date, AUJ) < 28 && x.date <= AUJ);
  const kc = j.filter(x => x.kcal > 0);
  if (!kc.length) { $('#n-kcal-bulle').textContent = 'Pas de calories notées.'; return; }
  graphe($('#n-kcal'), {
    barres: kc.map(x => [jourNum(x.date), x.kcal, x.kcal < cibles.kcal - 100 ? 'sous' : '']),
    cible: cibles.kcal, min: Math.min(1500, ...kc.map(x => x.kcal)) - 100, format: v => ent(v),
    etiquettes: [[jourNum(kc[0].date), court(kc[0].date)], [jourNum(kc[kc.length - 1].date), court(kc[kc.length - 1].date)]],
    bulle: p => { const x = kc.find(y => jourNum(y.date) === p[0]); $('#n-kcal-bulle').innerHTML = `${esc(court(x.date))} : <b>${ent(x.kcal)} kcal</b> (${x.kcal >= cibles.kcal ? '+' : '−'}${ent(Math.abs(x.kcal - cibles.kcal))})`; }
  });
  $('#n-kcal-bulle').innerHTML = `Moy. 28 j : <b>${ent(e?.kcal_moy ?? moyenne(kc.map(x => x.kcal)))} kcal/j</b> · pointillé = ${ent(cibles.kcal)}`;
}

function dessinerNutrition() {
  const e = R?.energie, nrj = phraseEnergie(e), cibles = ciblesActuelles();
  if (nrj) {
    $('#n-decision').innerHTML = `<div class="decision-tete"><span class="etiquette">Cette semaine</span><button type="button" class="info-btn" id="b-info-nrj" aria-label="Méthode de calcul sur 28 jours">ⓘ</button></div>
      <div class="quoi"><span class="surligne">${esc(nrj.titre)}</span></div>
      <p class="pourquoi">${esc(nrj.txt)}</p>`;
    $('#b-info-nrj').onclick = ouvrirMethodeEnergie;
    
    const pk = (pesees().slice(-1)[0] || [0, 70])[1], kgMois = rythmePoidsMois();
    const ecDep = e?.depense && e?.kcal_moy ? Math.round(e.kcal_moy - e.depense) : null;
    const txtDepBas = ecDep != null ? (ecDep >= 0 ? `~+${ent(ecDep)} kcal/j de surplus` : `~−${ent(Math.abs(ecDep))} kcal/j de déficit`) : 'sur 28 jours';
    $('#n-duo').innerHTML = `<div><span>Dépense estimée</span><b>${e?.depense ? ent(e.depense) : '–'}<small> kcal/j</small></b><span class="duo-bas">${esc(txtDepBas)}</span></div>
      <div><span>Rythme poids</span><b>${kgMois != null ? signe(kgMois, 1) : '–'}<small> kg/mois</small></b><span class="duo-bas">visé ${signe(0.005 * pk, 2)}</span></div>`;
  } else {
    const err = !R && ETAT.resume !== 'attente' && ETAT.resume !== 'ok';
    $('#n-decision').innerHTML = err ? `<div class="etiquette">Cette semaine</div>${boiteErreur(ETAT.resume + '.')}`
      : `<div class="etiquette">Cette semaine</div><div class="quoi">${R ? 'Pas encore assez de pesées' : 'Lecture de tes fichiers…'}</div>`;
    $('#n-duo').innerHTML = '';
  }

  dessinerAssiette();
  dessinerCarteMacros();
  dessinerCourbeKcal();

  const j28 = joursNutri().filter(x => e?.du ? x.date >= e.du && x.date <= e.au : ecartJours(x.date, AUJ) < 28 && x.date <= AUJ);
  const ps = j28.filter(x => x.pas > 0);
  const moyPas = ps.length ? moyenne(ps.map(x => x.pas)) : null;
  $('#n-pas-cible').textContent = `${moyPas ? ent(moyPas) : '–'} par jour`;
  if (ps.length) graphe($('#n-pas'), {
    barres: ps.map(x => [jourNum(x.date), x.pas, x.pas < cibles.pas ? 'sous' : '']),
    cible: cibles.pas, min: 0, format: v => fr(v / 1000, 0) + 'k',
    etiquettes: [[jourNum(ps[0].date), court(ps[0].date)], [jourNum(ps[ps.length - 1].date), court(ps[ps.length - 1].date)]],
    bulle: p => { const x = ps.find(y => jourNum(y.date) === p[0]); $('#n-pas-bulle').innerHTML = `${esc(court(x.date))} : <b>${ent(x.pas)} pas</b>`; }
  });
  $('#n-pas-bulle').innerHTML = ps.length ? `Objectif : <b>${ent(cibles.pas)} pas/j</b> · glisse pour lire un jour` : 'Pas de pas notés.';

  dessinerTableauNutri();
}

function dessinerTableauNutri() {
  const cibles = ciblesActuelles(), pd = new Map(pesees());
  const recents = joursNutri().filter(x => x.date <= AUJ && (pd.get(x.date) || x.kcal || x.pas)).reverse().slice(0, 14);
  const nb = nutriJoursTout ? 14 : 5;
  const visibles = recents.slice(0, nb);
  $('#n-jours-sous').textContent = `${visibles.length} derniers jours`;
  $('#n-tableau').innerHTML = '<tr><th>Jour</th><th>Poids</th><th>Kcal</th><th>P/G/L</th><th>Pas</th></tr>' + visibles.map(x => {
    const pgl = x.p != null && x.g != null && x.l != null ? `${Math.round(x.p)}/${Math.round(x.g)}/${Math.round(x.l)}` : '–';
    const d = deIso(x.date);
    return `<tr>
      <td>${esc(JC[(d.getDay() + 6) % 7])} ${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}</td>
      <td>${pd.get(x.date) ? kg1(pd.get(x.date)) : '–'}</td>
      <td class="${x.kcal && x.kcal < cibles.kcal - 120 ? 'sous' : ''}">${x.kcal ? ent(x.kcal) : '–'}</td>
      <td class="pgl">${pgl}</td>
      <td class="${x.pas >= cibles.pas ? 'ok' : ''}">${x.pas ? ent(x.pas) : '–'}</td>
    </tr>`;
  }).join('');
  $('#n-tableau-plus').innerHTML = recents.length > 5
    ? `<button type="button" class="btn second mini" id="b-nutri-plus" style="width:100%;margin-top:10px">${nutriJoursTout ? 'Réduire à 5 jours' : 'Voir 14 jours'}</button>`
    : '';
  const btn = $('#b-nutri-plus');
  if (btn) btn.onclick = () => { nutriJoursTout = !nutriJoursTout; dessinerTableauNutri(); };
}

function ouvrirObjectifs() {
  const c = ciblesActuelles();
  const p0 = c.macros?.p ?? 179, g0 = c.macros?.g ?? 256, l0 = c.macros?.l ?? 79;
  EXO = null;
  $('#f-etape').textContent = 'Mes objectifs quotidiens';
  $('#f-defile').innerHTML = `<h2 class="exo-titre">Objectifs DieteLog</h2>
    <p class="petit" style="margin-top:4px">Écrits directement dans les cibles de ton carnet nutrition.</p>
    <div class="obj-bloc">
      <label class="obj-label" for="obj-kcal"><span>Calories / jour</span><span>kcal</span></label>
      <input class="obj-champ" id="obj-kcal" inputmode="numeric" value="${c.kcal}">
      <div class="obj-calc">
        <span id="obj-calc-txt"></span>
        <button type="button" class="btn second mini" id="obj-aligner" style="min-height:32px;padding:0 10px;font-size:12px">Aligner sur les macros</button>
      </div>
    </div>
    <div class="obj-bloc">
      <div class="obj-label"><span>Macronutriments</span><span>grammes / jour</span></div>
      <div class="obj-macros-3">
        <div><label for="obj-p">Protéines (g)</label><input class="obj-champ" id="obj-p" inputmode="numeric" value="${p0}"></div>
        <div><label for="obj-g">Glucides (g)</label><input class="obj-champ" id="obj-g" inputmode="numeric" value="${g0}"></div>
        <div><label for="obj-l">Lipides (g)</label><input class="obj-champ" id="obj-l" inputmode="numeric" value="${l0}"></div>
      </div>
    </div>
    <div class="obj-bloc">
      <label class="obj-label" for="obj-pas"><span>Pas / jour</span><span>objectif</span></label>
      <div class="obj-pas-rangee">
        <button type="button" class="obj-pas-btn" id="obj-pas-moins" aria-label="Retirer 1 000 pas">−1 000</button>
        <input class="obj-champ" id="obj-pas" inputmode="numeric" value="${ent(c.pas)}">
        <button type="button" class="obj-pas-btn" id="obj-pas-plus" aria-label="Ajouter 1 000 pas">+1 000</button>
      </div>
    </div>`;

  const lireMacrosCalc = () => {
    const p = Math.max(0, Math.round(nombre($('#obj-p').value) || 0));
    const g = Math.max(0, Math.round(nombre($('#obj-g').value) || 0));
    const l = Math.max(0, Math.round(nombre($('#obj-l').value) || 0));
    return { p, g, l, total: 4 * p + 4 * g + 9 * l };
  };
  const majCalc = () => {
    const { total } = lireMacrosCalc();
    $('#obj-calc-txt').innerHTML = `Total macros : <b>${ent(total)} kcal</b> (4P + 4G + 9L)`;
  };
  ['#obj-kcal', '#obj-p', '#obj-g', '#obj-l'].forEach(s => $(s).addEventListener('input', majCalc));
  $('#obj-aligner').onclick = () => { const { total } = lireMacrosCalc(); if (total > 0) { $('#obj-kcal').value = total; majCalc(); } };
  $('#obj-pas-moins').onclick = () => { const v = Math.max(1000, (Math.round(nombre($('#obj-pas').value) || 10000)) - 1000); $('#obj-pas').value = ent(v); };
  $('#obj-pas-plus').onclick = () => { const v = Math.min(50000, (Math.round(nombre($('#obj-pas').value) || 10000)) + 1000); $('#obj-pas').value = ent(v); };
  majCalc();

  configurerPiedFeuille('action', { texte: 'Enregistrer dans le DieteLog', action: enregistrerObjectifs });
  $('#f-defile').scrollTop = 0;
  ouvrirFeuille();
}

async function enregistrerObjectifs() {
  const kcal = Math.round(nombre($('#obj-kcal')?.value) || 0);
  const p = Math.round(nombre($('#obj-p')?.value) || 0);
  const g = Math.round(nombre($('#obj-g')?.value) || 0);
  const l = Math.round(nombre($('#obj-l')?.value) || 0);
  const pas = Math.round(nombre($('#obj-pas')?.value) || 0);
  if (kcal < 800 || kcal > 8000 || pas < 1000 || pas > 50000 || p < 20 || p > 500 || g < 0 || g > 1000 || l < 10 || l > 300) {
    toast('Vérifie les valeurs saisies avant d\'enregistrer');
    return;
  }
  const sauvA = A ? JSON.parse(JSON.stringify(A)) : null;
  const sauvR = R ? JSON.parse(JSON.stringify(R)) : null;
  const nouvCibles = { kcal, pas, macros: { p, g, l } };

  A = A || { nutrition: {} };
  A.nutrition = A.nutrition || {};
  A.nutrition.cibles = nouvCibles;
  A.nutrition.cible = kcal;
  if (R) {
    R.cible_kcal = kcal;
    R.cible_pas = pas;
    R.cible_macros = { p, g, l };
    if (R.energie) R.energie.cible_kcal = kcal;
  }
  garder('accueil', A);
  if (R) garder('resume', R);
  dessinerAccueil();
  if (ecranActuel === 'nutrition') dessinerNutrition();
  fermerFeuille();
  toast('Objectifs enregistrés dans le DieteLog ✓');

  try {
    const rep = await appel('ecrire_objectifs', { kcal, pas, p, g, l });
    if (rep?.cibles) {
      A.nutrition.cibles = rep.cibles;
      if (R) {
        R.cible_kcal = rep.cibles.kcal; R.cible_pas = rep.cibles.pas; R.cible_macros = rep.cibles.macros;
        if (rep.energie) R.energie = rep.energie;
      }
      garder('accueil', A); if (R) garder('resume', R);
    }
  } catch (err) {
    A = sauvA; R = sauvR;
    if (A) garder('accueil', A);
    if (R) garder('resume', R);
    dessinerAccueil();
    if (ecranActuel === 'nutrition') dessinerNutrition();
    toast('Erreur DieteLog : ' + err.message);
  }
}

// =====================================================================================
// RÉGLAGES, BRANCHEMENT, QR
// =====================================================================================
function dessinerReglages() {
  const r = reglages();
  $('#r-etat').innerHTML = DEMO ? 'Mode exemple : données inventées, rien n\'est lu ni écrit sur Google. <button class="lien-inline" id="r-quitter-demo" style="margin-left:4px">Quitter le mode exemple</button>' : r.url ? '✓ Branché sur ton script Google. Ta phrase secrète reste dans ce téléphone.' : 'Pas encore branché.';
  $('#r-quitter-demo') && ($('#r-quitter-demo').onclick = () => { sessionStorage.removeItem('naab_demo'); location.replace(location.pathname); });
  $('#r-url').value = r.url; $('#r-jeton').value = r.jeton;
  $('#r-donnees').textContent = (A?.lu_le ? 'Semaine lue à ' + new Date(A.lu_le).toLocaleString('fr-FR', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) + '. ' : '') + (R?.genere_le ? 'Historique recalculé le ' + new Date(R.genere_le).toLocaleString('fr-FR', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) + '.' : '');
  $('#r-version').textContent = 'Naab ' + VERSION;
}
$('#r-rafraichir').onclick = async () => { $('#r-rafraichir').disabled = true; toast('Rechargement…'); await charger(true); $('#r-rafraichir').disabled = false; dessinerReglages(); toast(ETAT.accueil === 'ok' ? 'À jour : Excel relu à l\'instant' : 'Pas pu recharger : ' + ETAT.accueil); };
$('#r-tester').onclick = async () => {
  localStorage.setItem('naab_url', $('#r-url').value.trim()); localStorage.setItem('naab_jeton', $('#r-jeton').value.trim());
  const m = $('#r-msg'); m.className = 'msg'; m.textContent = 'Test…';
  try { await appel('test'); m.className = 'msg ok'; m.textContent = 'Branché. Tes fichiers répondent.'; } catch (e) { m.className = 'msg err'; m.textContent = 'Ça ne répond pas : ' + e.message; }
};
function montrerQR() {
  const r = reglages(); if (!r.url || !r.jeton) { toast('Branche d\'abord cet appareil'); return; }
  const lien = location.origin + location.pathname + '#u=' + encodeURIComponent(r.url) + '&j=' + encodeURIComponent(r.jeton);
  const dessiner = () => { const q = qrcode(0, 'M'); q.addData(lien); q.make(); $('#qr').innerHTML = q.createSvgTag({ cellSize: 5, margin: 0 }); $('#qr-zone').classList.remove('cache'); };
  if (window.qrcode) return dessiner();
  const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js'; s.onload = dessiner; document.head.appendChild(s);
}
$('#r-qr').onclick = montrerQR;
let flux = null;
function arreterScan() { if (flux) flux.getTracks().forEach(p => p.stop()); flux = null; $('#scan-zone').classList.add('cache'); }
async function scanner(msgSel, zoneParent) {
  const m = $(msgSel); m.className = 'msg'; m.textContent = '';
  const zone = $('#scan-zone'); zoneParent.appendChild(zone);
  try {
    if (!window.jsQR) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
    flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch (e) { m.className = 'msg err'; m.textContent = 'Caméra impossible à ouvrir : autorise-la puis réessaie.'; return; }
  const v = $('#scan-video'); v.srcObject = flux; zone.classList.remove('cache'); await v.play();
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  const boucle = () => {
    if (!flux) return;
    if (v.videoWidth) {
      c.width = v.videoWidth; c.height = v.videoHeight; x.drawImage(v, 0, 0);
      const q = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
      const h = q && q.data.includes('#') ? new URLSearchParams(q.data.split('#')[1]) : null;
      if (h && h.get('u') && h.get('j') && urlScriptValide(h.get('u'))) {
        localStorage.setItem('naab_url', h.get('u').trim()); localStorage.setItem('naab_jeton', h.get('j').trim()); sessionStorage.removeItem('naab_demo');
        arreterScan(); m.className = 'msg ok'; m.textContent = 'Branché. Chargement…'; vibrer(60);
        setTimeout(() => location.replace(location.pathname), 600); return;
      }
    }
    requestAnimationFrame(boucle);
  };
  boucle();
}
$('#b-scanner').onclick = () => scanner('#b-msg', $('#e-bienvenue .bienvenue'));
$('#r-scanner').onclick = () => scanner('#r-msg', $('#e-reglages .reglage'));
$('#scan-fermer').onclick = arreterScan;
$('#b-demo').onclick = () => { sessionStorage.setItem('naab_demo', '1'); location.replace(location.pathname + '?demo'); };
function montrerBienvenue() { $$('.ecran').forEach(e => e.classList.toggle('actif', e.id === 'e-bienvenue')); $('#onglets').classList.add('cache'); ecranActuel = 'bienvenue'; }

// =====================================================================================
// v2.5 : NUIT EN 1 TAP, BOXE THAÏ, CE QUE LUCAS A CHANGÉ, FIN DE SEMAINE POUR LUCAS, CE QUI BLOQUE
// =====================================================================================
const NUITS = [['5h30', '< 6 h'], ['7h', '7 h'], ['8h', '8 h +']];
const nuitDe = h => h == null ? '' : h < 6.5 ? '5h30' : h < 7.75 ? '7h' : '8h';
function dessinerExtrasSeance(S) {
  const nuit = $('#seance-nuit'), lucas = $('#seance-lucas'), boxe = $('#seance-boxe');
  if (!nuit) return;
  if (!S || !S.trouve) { nuit.innerHTML = ''; lucas.innerHTML = ''; boxe.innerHTML = ''; return; }
  // Nuit (cellule « Sommeil : » du bas du jour dans la V2.7)
  // Séance faite en avance (ex. vendredi fait jeudi) : la nuit se note aussi (retour Nabih 03/12).
  const enAvance = S.date > AUJ && S.exercices.some(e => fait(e.rep) && !e.barre);
  if (S.bas && (S.date <= AUJ || enAvance)) {
    const choix = nuitDe(S.bas.heures);
    const repos = /rest|repos/i.test(S.nom || '') || !travailDe(S).length;
    nuit.innerHTML = `<div class="nuit-rangee">
        <span class="nuit-lib">${enAvance ? 'Ta nuit d\'avant' : 'Ta nuit' + (S.date === AUJ ? '' : ' (' + esc(court(S.date)) + ')')}</span>
        <div class="segments compact" role="group" aria-label="Durée de ta nuit">${NUITS.map(([v, l]) => `<button type="button" data-h="${v}" class="${choix === v ? 'actif' : ''}" aria-pressed="${choix === v}">${l}</button>`).join('')}</div>
      </div>
      ${choix === '5h30' && !repos ? '<p class="nuit-conseil">Nuit courte : allège ou décale le plus lourd aujourd\'hui. <span class="regle">E1 · Solide</span></p>' : ''}`;
    $$('#seance-nuit button[data-h]').forEach(b => b.onclick = () => noterNuit(S, b.dataset.h === choix ? '' : b.dataset.h));
  } else nuit.innerHTML = '';
  // Ce que Lucas a changé depuis la semaine d'avant
  const ch = S.changements || [];
  if (ch.length) {
    const ligne = c => {
      const n = c.nom ? `<b>${esc(c.nom)}</b> ` : '';
      const kg = v => /^\d/.test(v) ? esc(v) + ' kg' : esc(v);
      switch (c.type) {
        case 'nouveau': return `${n}<span class="lucas-tag nouveau">nouveau</span> ${esc(c.apres)}`;
        case 'retire': return `${n}<span class="lucas-tag retire">retiré</span>`;
        case 'series': return `${n}séries ${esc(c.avant)} → <b>${esc(c.apres)}</b>`;
        case 'charge': return `${n}charge prévue ${kg(c.avant)} → <b>${kg(c.apres)}</b>`;
        case 'rpe': return `${n}RPE ${esc(c.avant)} → <b>${esc(c.apres)}</b>`;
        case 'repos': return `${n}repos ${esc(c.avant)} → <b>${esc(c.apres)}</b>`;
        case 'seance': return `Séance : ${esc(nomCourt(c.avant))} → <b>${esc(nomCourt(c.apres))}</b>`;
        default: return n + esc(c.apres || '');
      }
    };
    const ouvert = lucas.querySelector('details')?.open;
    lucas.innerHTML = `<details class="lucas-carte"${ouvert ? ' open' : ''}><summary>Lucas a changé ${ch.length} chose${ch.length > 1 ? 's' : ''}<span class="chev-pli" aria-hidden="true"></span></summary>
      <ul>${ch.map(c => `<li>${ligne(c)}</li>`).join('')}</ul></details>`;
  } else lucas.innerHTML = '';
  // Boxe thaï (ligne « SEANCE BOXE THAI » de la V2.7 : on écrit seulement sa colonne Remarque)
  const bx = (S.exercices || []).find(e => e.boxe);
  if (!bx) { boxe.innerHTML = ''; return; }
  const st = bx.statut_boxe || '', ty = bx.type_boxe || '', chocs = /chocs t[êe]te : oui/i.test(bx.remarque || '');
  const enAttente = file().some(x => x.date === S.date && x.ligne === bx.ligne);
  const etiquette = st === 'faite' ? 'faite ✓' : st === 'absent' ? 'pas y allé' : st === 'ferme' ? 'club fermé' : S.date > AUJ ? 'prévue' : 'à noter';
  let corps;
  if (st === 'faite') {
    corps = `<div class="segments compact boxe-types" role="group" aria-label="Type de séance">${[['technique', 'Technique'], ['normal', 'Normale'], ['sparring', 'Sparring']].map(([v, l]) => `<button type="button" data-t="${v}" class="${ty === v ? 'actif' : ''}" aria-pressed="${ty === v}">${l}</button>`).join('')}</div>
      ${ty === 'sparring' ? `<div class="boxe-chocs"><span>Coups à la tête ?</span><div class="segments compact" role="group" aria-label="Coups à la tête">${[['non', 'Non'], ['oui', 'Oui']].map(([v, l]) => `<button type="button" data-c="${v}" class="${(chocs ? 'oui' : 'non') === v ? 'actif' : ''}">${l}</button>`).join('')}</div></div>
        ${chocs ? '<p class="boxe-alerte">Pas de lourd demain. Maux de tête, vertiges ou nausée : arrête et consulte.</p>' : ''}` : ''}
      <p class="petit boxe-pied">Comptée dans ta fatigue de la semaine. <button type="button" class="lien" data-b="">Annuler</button></p>`;
  } else if (st === 'absent' || st === 'ferme') {
    corps = `<p class="petit boxe-pied">${st === 'ferme' ? 'Club fermé : rien à rattraper.' : 'Aucune pénalité sur ta régularité.'} <button type="button" class="lien" data-b="">Annuler</button></p>`;
  } else {
    corps = `<div class="boxe-choix"><button type="button" class="btn principal" data-b="faite">Faite</button><button type="button" class="btn second" data-b="absent">Pas y allé</button></div>`;
  }
  boxe.innerHTML = `<div class="carte boxe-carte">
      <div class="rangee-tete"><h3>Boxe thaï · 1 h</h3><span class="etiquette">${etiquette}${enAttente ? ' · en attente réseau' : ''}</span></div>
      ${corps}
      ${st !== 'ferme' ? '<button type="button" class="lien boxe-ferme" id="bx-ferme">Club fermé cette semaine (vacances)</button>' : ''}
    </div>`;
  $$('#seance-boxe [data-b]').forEach(b => b.onclick = () => noterBoxe(S, bx, b.dataset.b, b.dataset.b === 'faite' ? 'normal' : ''));
  $$('#seance-boxe [data-t]').forEach(b => b.onclick = () => noterBoxe(S, bx, 'faite', b.dataset.t, false));
  $$('#seance-boxe [data-c]').forEach(b => b.onclick = () => noterBoxe(S, bx, 'faite', 'sparring', b.dataset.c === 'oui'));
  const bf = $('#bx-ferme'); if (bf) bf.onclick = () => clubFermeSemaine(S.date);
}
function texteBoxe(statut, type, chocs) {
  if (statut === 'faite') return '✓ Faite · 1 h · ' + ({ technique: 'Technique', sparring: 'Sparring', normal: 'Normale' }[type] || 'Normale') + (type === 'sparring' ? ' · chocs tête : ' + (chocs ? 'oui' : 'non') : '');
  if (statut === 'absent') return '✗ Pas y allé';
  if (statut === 'ferme') return 'Club fermé (vacances)';
  return '';
}
async function ecrireRemarque(date, e, remarque) {
  const res = await mettreEnFile({ date, ligne: e.ligne, nom: e.nom, remarque });
  if (res.refus) { toast('V2.7 : ' + res.refus); return false; }
  if (res.ok && res.r?.exercice) Object.assign(e, res.r.exercice);
  return true;
}
async function noterBoxe(S, e, statut, type, chocs) {
  const avant = { remarque: e.remarque, statut_boxe: e.statut_boxe, type_boxe: e.type_boxe };
  const rem = texteBoxe(statut, type, chocs);
  Object.assign(e, { remarque: rem, statut_boxe: statut, type_boxe: statut === 'faite' ? type : '' });
  garder('seance_' + S.date, S); vibrer(15); dessinerExtrasSeance(S);
  const ok = await ecrireRemarque(S.date, e, rem);
  if (!ok) Object.assign(e, avant);
  garder('seance_' + S.date, S);
  if (SEANCE === S) dessinerExtrasSeance(S);
  if (ok && statut) toast(statut === 'faite' ? 'Boxe notée dans ta V2.7 ✓' : statut === 'absent' ? 'Noté : pas y allé, sans pénalité' : 'Noté : club fermé');
}
async function clubFermeSemaine(date) {
  const lun = lundiDe(date), jours = Array.from({ length: 7 }, (_, k) => decaler(lun, k));
  toast('Je note la semaine sans boxe…');
  let n = 0;
  for (const d of jours) {
    let s = lire('seance_' + d) || A?.seances?.[d];
    if (!s) { try { s = await appel('seance', { date: d }); garder('seance_' + d, s); } catch (e) { continue; } }
    const e = (s.exercices || []).find(x => x.boxe);
    if (!e || e.statut_boxe === 'faite' || e.statut_boxe === 'ferme') continue;
    Object.assign(e, { remarque: texteBoxe('ferme'), statut_boxe: 'ferme', type_boxe: '' });
    garder('seance_' + d, s);
    if (SEANCE && SEANCE.date === d) { SEANCE = s; dessinerExtrasSeance(s); }
    if (await ecrireRemarque(d, e, e.remarque)) n++;
  }
  toast(n ? `Semaine sans boxe notée (${n} séance${n > 1 ? 's' : ''}) · aucune pénalité` : 'Rien à changer cette semaine');
}
async function noterNuit(S, h) {
  if (!S.bas) return;
  const avant = { ...S.bas };
  S.bas.heures = h === '5h30' ? 5.5 : h === '7h' ? 7 : h === '8h' ? 8 : null;
  S.bas.sommeil = h ? 'Sommeil : ' + h : 'Sommeil :';
  garder('seance_' + S.date, S); vibrer(15); dessinerExtrasSeance(S);
  const res = await mettreEnFile({ date: S.date, sommeil: h }, 'ecrire_bas');
  if (res.refus) { S.bas = avant; garder('seance_' + S.date, S); toast('Nuit non notée : ' + res.refus); }
  else if (!res.remplace) {
    if (res.ok && res.r?.bas) S.bas = res.r.bas;
    garder('seance_' + S.date, S);
    if (R?.suivi) { R.suivi.sommeil = (R.suivi.sommeil || []).filter(x => x[0] !== S.date); if (S.bas.heures != null) R.suivi.sommeil.push([S.date, S.bas.heures]); R.suivi.sommeil.sort((a, b) => a[0] < b[0] ? -1 : 1); garder('resume', R); }
    toast(res.attente ? 'Nuit gardée dans le téléphone' : h ? 'Nuit notée' : 'Nuit effacée');
  }
  if (SEANCE === S) dessinerExtrasSeance(S);
}

// ---------- Fin de semaine pour Lucas (blocs « Retour sur semaine » et « Informations Semaine » de la V2.7) ----------
const QUESTIONS_LUCAS = [
  ['retour', 'Ton retour sur la semaine'],
  ['fatigue_nerveuse', 'Fatigue nerveuse, sensation de fatigue', ['RAS', 'Un peu fatigué', 'Très fatigué']],
  ['courbatures', 'Courbatures', ['Aucune', 'Légères', 'Fortes']],
  ['conditions', 'Conditions inhabituelles, facteurs extérieurs', ['Rien de spécial', 'Salle bondée', 'Semaine de cours chargée']],
  ['douleurs', 'Douleurs, raideurs ou gênes', ['Aucune']],
  ['appreciation', 'Le choix des exercices te plaît ?', ['Tout me va']],
  ['technique', 'Technique à retravailler, doutes', ['RAS']],
  ['bilan', 'Bilan de la semaine', ['Bonne semaine']],
  ['infos', 'Conditions pour la semaine qui vient'],
  ['stress', 'Stress', ['Faible', 'Moyen', 'Élevé']],
  ['attenuation', 'Quelque chose qui te freine ?', ['Rien']],
  ['amenagement', 'Un aménagement à demander ?', ['Rien', 'Pas de boxe cette semaine']],
  ['autre', 'Autre', []]
];
let lucasLundi = null, lucasServeur = {};
const lundiLucasDefaut = () => { const d = deIso(AUJ).getDay(); return d === 1 ? decaler(lundiDe(AUJ), -7) : lundiDe(AUJ); };
function propositionsLucas(lun) {
  const dim = decaler(lun, 6), dans = d => d >= lun && d <= dim && d <= AUJ, p = {};
  const nu = (R?.nutrition || []).filter(x => dans(x[0]));
  const k = moyenne(nu.map(x => x[1]).filter(x => x > 0)), pas = moyenne(nu.map(x => x[2]).filter(x => x > 0));
  if (k || pas) p.autre = [pas ? 'Moy pas : ' + ent(pas) : '', k ? 'Moy kcal : ' + ent(k) : ''].filter(Boolean).join(' · ');
  const nuits = (R?.suivi?.sommeil || []).filter(x => dans(x[0])), courtes = nuits.filter(x => x[1] < 6.5);
  if (courtes.length >= 2) p.fatigue_nerveuse = courtes.length + ' nuits courtes (moins de 6 h 30)';
  else if (nuits.length >= 3) p.fatigue_nerveuse = 'RAS, ' + fr(moyenne(nuits.map(x => x[1])), 1) + ' h de sommeil en moyenne';
  const bx = (R?.suivi?.boxe || []).filter(x => dans(x[0]));
  const bF = bx.filter(x => x[1] === 'faite'), bS = bF.filter(x => x[2] === 'sparring'), bA = bx.filter(x => x[1] === 'absent');
  if (bx.some(x => x[1] === 'ferme')) p.conditions = 'Club de boxe fermé cette semaine (vacances)';
  else if (bA.length) p.conditions = 'Pas allé à la boxe ' + (bA.length > 1 ? bA.length + ' fois' : 'une fois');
  const seances = (R?.seances || []).filter(s => dans(s.date)), faites = seances.filter(s => s.faite).length;
  if (seances.length) p.bilan = faites + '/' + seances.length + ' séances faites' + (bF.length ? ' + ' + bF.length + ' boxe' + (bS.length ? ' (dont ' + bS.length + ' sparring)' : '') : '');
  return p;
}
async function ouvrirFinSemaineLucas(lun) {
  lucasLundi = lun || lucasLundi || lundiLucasDefaut();
  EXO = null;
  $('#f-etape').textContent = 'Fin de semaine · pour Lucas';
  $('#f-defile').innerHTML = '<div class="squelette" style="height:80px;margin-top:10px"></div><div class="squelette" style="height:80px;margin-top:10px"></div>';
  configurerPiedFeuille('action', { texte: 'Envoyer dans ma V2.7', action: envoyerFinSemaineLucas });
  ouvrirFeuille();
  let infos = null;
  try { infos = await appel('infos_semaine', { date: lucasLundi }); } catch (e) { $('#f-defile').innerHTML = `<p class="msg err" style="margin-top:12px">${esc(e.message === 'pas branché' ? 'Appli pas branchée.' : 'Pas de réseau ou semaine introuvable dans la V2.7.')}</p>`; return; }
  if (!feuilleOuverte) return;
  lucasServeur = {}; (infos.champs || []).forEach(c => lucasServeur[c.cle] = c.valeur || '');
  const prop = propositionsLucas(lucasLundi), autreLun = lucasLundi === lundiDe(AUJ) ? decaler(lucasLundi, -7) : lundiDe(AUJ);
  const champ = ([cle, lib, rapides]) => {
    if (!rapides) return `<h3 class="lucas-section">${esc(lib)}</h3>`;
    if (!(cle in lucasServeur)) return '';
    const val = lucasServeur[cle] || prop[cle] || '', propose = !lucasServeur[cle] && prop[cle];
    return `<div class="lucas-q">
      <label for="lq-${cle}"><span>${esc(lib)}</span>${propose ? '<small class="propose">proposé</small>' : lucasServeur[cle] ? '<small>déjà dans la V2.7</small>' : ''}</label>
      ${rapides.length ? `<div class="lucas-rapides">${rapides.map(r => `<button type="button" class="puce" data-q="${cle}" data-v="${esc(r)}">${esc(r)}</button>`).join('')}</div>` : ''}
      <textarea id="lq-${cle}" data-q="${cle}" rows="2" maxlength="500">${esc(val)}</textarea>
    </div>`;
  };
  $('#f-defile').innerHTML = `<h2 class="exo-titre">Semaine du ${esc(court(lucasLundi))}</h2>
    <p class="petit" style="margin-top:4px">Écrit dans ta V2.7 (blocs « Retour sur semaine » et « Informations Semaine »). Ce qui est marqué « proposé » vient de tes chiffres : corrige si besoin.</p>
    <button type="button" class="lien" id="lq-autre-sem" style="margin-top:6px">Plutôt la semaine du ${esc(court(autreLun))}</button>
    ${QUESTIONS_LUCAS.map(champ).join('')}`;
  $('#lq-autre-sem').onclick = () => ouvrirFinSemaineLucas(autreLun);
  $$('#f-defile .puce[data-q]').forEach(b => b.onclick = () => { const t = $('#lq-' + b.dataset.q); t.value = b.dataset.v; t.closest('.lucas-q')?.querySelector('.propose')?.remove(); vibrer(10); });
  $('#f-defile').scrollTop = 0;
}
async function envoyerFinSemaineLucas() {
  const valeurs = {};
  $$('#f-defile textarea[data-q]').forEach(t => { const v = t.value.trim(); if (v !== (lucasServeur[t.dataset.q] || '')) valeurs[t.dataset.q] = v; });
  if (!Object.keys(valeurs).length) { toast('Rien de nouveau à envoyer'); fermerFeuille(); return; }
  const btn = $('#f-action'); btn.disabled = true; btn.textContent = 'Envoi dans la V2.7…';
  try {
    await appel('ecrire_infos_semaine', { date: lucasLundi, valeurs });
    garder('lucas_' + lucasLundi, Date.now());
    toast('Envoyé dans ta V2.7 ✓ Lucas le verra');
    fermerFeuille(); dessinerCarteLucas();
  } catch (e) { toast('Pas envoyé : ' + e.message); }
  btn.disabled = false; btn.textContent = 'Envoyer dans ma V2.7';
}
function dessinerCarteLucas() {
  const el = $('#lucas-carte'); if (!el) return;
  const lun = lundiLucasDefaut(), jour = deIso(AUJ).getDay();
  el.classList.toggle('cache', !!lire('lucas_' + lun) || ![0, 1, 6].includes(jour));
  el.onclick = () => ouvrirFinSemaineLucas(lun);
}

// ---------- Ce qui bloque (diagnostic de stagnation par muscle, science/REGLES.md G1) ----------
function dessinerBlocages() {
  const box = $('#p-blocages'), tete = $('#p-blocages-ancre'); if (!box) return;
  const l = R?.suivi?.stagnation || [];
  tete.classList.toggle('cache', !l.length);
  if (!l.length) { box.innerHTML = ''; return; }
  const icone = { ok: ['✓', 'ok'], a_corriger: ['!', 'alerte'], inconnu: ['?', 'inconnu'], a_faire: ['→', 'action'], attendre: ['…', 'inconnu'] };
  box.innerHTML = l.map(m => {
    const prem = m.etapes.find(e => e.statut === 'a_corriger') || m.etapes[4];
    return `<div class="bloc-muscle">
      <div class="rangee-tete"><h3>${esc(m.muscle.replace(/^./, c => c.toUpperCase()))}</h3><span class="etiquette">${esc(m.exos.slice(0, 2).join(', '))}${m.exos.length > 2 ? '…' : ''}</span></div>
      <p class="bloc-conseil"><b>${esc(prem.titre)}</b> · ${esc(prem.texte)} <span class="regle">${esc(prem.regle)}</span></p>
      <details><summary>Les 5 vérifications, dans l'ordre</summary><ol class="etapes-g1">${m.etapes.map(e => { const [s, c] = icone[e.statut] || ['·', 'inconnu']; return `<li><i class="${c}" aria-label="${esc(e.statut)}">${s}</i><span><b>${esc(e.titre)}</b> <span class="regle">${esc(e.regle)}</span><br>${esc(e.texte)}</span></li>`; }).join('')}</ol></details>
    </div>`;
  }).join('');
}
function texteCharge() {
  const c = (R?.suivi?.charge || []).slice(-1)[0]; if (!c) return '';
  const [, mu, bx, sp, co, niv] = c;
  return `Cette semaine : <b>${mu} muscu</b> + <b>${bx} boxe</b>${sp ? ' (' + sp + ' sparring)' : ''}${co ? ' · ' + co + ' nuit' + (co > 1 ? 's' : '') + ' courte' + (co > 1 ? 's' : '') : ''} → fatigue <b>${niv === 'haute' ? 'haute' : niv === 'basse' ? 'basse' : 'normale'}</b>`;
}

// ---------- Pack des 10 poses de Denis (formulaire de bilan mensuel) ----------
const POSES_DENIS = [
  ['relache_face', 'Relâché face', 'Face à l\'objectif, bras le long du corps, pieds largeur de hanches.'],
  ['relache_gauche', 'Relâché gauche', 'Ton côté gauche vers l\'objectif, bras relâchés.'],
  ['relache_dos', 'Relâché dos', 'Dos à l\'objectif, bras relâchés.'],
  ['relache_droite', 'Relâché droite', 'Ton côté droit vers l\'objectif, bras relâchés.'],
  ['double_biceps_face', 'Double biceps face', 'Bras pliés à hauteur d\'épaules, biceps serrés.'],
  ['double_biceps_dos', 'Double biceps dos', 'Même pose, dos à l\'objectif, dos bien ouvert.'],
  ['biceps_cage_gauche', 'Biceps cage gauche', 'Profil gauche, bras plié devant toi, cage gonflée.'],
  ['biceps_cage_droite', 'Biceps cage droite', 'Profil droit, même pose.'],
  ['side_triceps_droite', 'Side triceps droite', 'Profil droit, bras tendu le long du corps, triceps serré.'],
  ['side_triceps_gauche', 'Side triceps gauche', 'Profil gauche, même pose.']
];
const POSE_VERS_VUE = { relache_face: 'face', relache_dos: 'dos', relache_droite: 'profil' };
const vueAnalyse = v => POSE_VERS_VUE[v] || (/dos/.test(v) ? 'dos' : /gauche|droite/.test(v) ? 'profil' : /^(face|dos|profil)$/.test(v) ? v : 'face');
const libVue = v => (POSES_DENIS.find(p => p[0] === v) || [v, v])[1];
const ongletPhoto = () => nbOnglet === 'photos' || nbOnglet === 'denis';
function posesFaites(date) { return R?.poses?.[date] || []; }

// =====================================================================================
// DÉMARRAGE & MISE À JOUR AUTOMATIQUE (code + données au retour sur l'iPhone)
// =====================================================================================
let swReg = null, dernierSync = Date.now(), rechargeEnCours = false;
afficherSync();
if (!branche()) montrerBienvenue();
else {
  if (DEMO) sessionStorage.setItem('naab_demo', '1');
  const dep = PARAMS.get('ecran');
  aller(ONGLETS.includes(dep) || dep === 'reglages' ? dep : 'accueil');
  if (PARAMS.has('qr')) { aller('reglages'); montrerQR(); }
  charger(); viderFile();
  if (!navigator.onLine) { bandeau('Hors ligne. Tes séries restent dans le téléphone.'); setTimeout(() => bandeau(''), 4000); }
  reprendreOuJenEtais();
}
function auRetourVisible() {
  if (document.visibilityState && document.visibilityState !== 'visible') return;
  swReg?.update().catch(() => { });
  if (!branche()) return;
  if (file().length) viderFile();
  const nouvJour = iso(new Date());
  const jourChange = nouvJour !== AUJ;
  if (jourChange) { AUJ = nouvJour; jourChoisi = AUJ; }
  if (jourChange || Date.now() - dernierSync > 60e3) {
    dernierSync = Date.now();
    charger(); viderFile();
    if (ecranActuel === 'seance' && !feuilleOuverte) chargerSeance(jourChoisi);
  }
}
// Appli laissée ouverte : nouveau jour ou 3 minutes sans lecture → on relit, sans attendre un retour sur l'appli.
setInterval(() => { if (document.visibilityState === 'visible' && !feuilleOuverte && !MODIFIE && (iso(new Date()) !== AUJ || Date.now() - dernierSync > 180e3)) auRetourVisible(); }, 30e3);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { try { if (EXO && EXO.modifie) sauverExo(EXO.i, true); } catch (e) { } } auRetourVisible(); });
window.addEventListener('pageshow', e => { if (e.persisted) auRetourVisible(); });
if ('serviceWorker' in navigator && !DEMO_LOCAL()) {
  const avaitControleur = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => { swReg = r; r.update().catch(() => { }); }).catch(() => { });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!avaitControleur || rechargeEnCours) return;
    if (feuilleOuverte || (EXO && EXO.modifie) || fluxBilan || fluxAliment) {
      toast('Nouvelle version prête : termine ta saisie puis touche Réglages → Recharger');
      return;
    }
    rechargeEnCours = true;
    location.reload();
  });
}
function DEMO_LOCAL() { return /^(127\.|localhost)/.test(location.hostname) && PARAMS.has('nosw'); }

// ---------- Retours pour Claude (08/12) ----------
// À la salle, sans PC : Nabih écrit (ou dicte au micro du clavier) une critique de l'appli. Elle part dans la feuille
// « Naab - retours appli » du Drive (action « retour »). Les IA la lisent au lancement (outils/retours-appli.sh) et corrigent.
function contexteRetour() {
  const noms = { accueil: 'Aujourd\'hui', seance: 'Séance', progres: 'Progrès', nutrition: 'Nutrition' };
  let c = noms[ecranActuel] || ecranActuel || '';
  if (ecranActuel === 'seance' && SEANCE) c += ' · ' + (nomCourt(SEANCE.nom) || '') + ' ' + court(SEANCE.date);
  if (feuilleOuverte) c += ' · fiche « ' + ($('#f-etape')?.textContent || '') + ' »';
  if (EXO && SEANCE?.exercices?.[EXO.i]) c += ' · ' + nomSans(SEANCE.exercices[EXO.i].nom);
  return c.trim();
}
function ouvrirRetour() {
  let b = $('#retour-boite');
  if (!b) {
    document.body.insertAdjacentHTML('beforeend', `<div class="retour-fond" id="retour-boite" role="dialog" aria-modal="true" aria-label="Retour pour Claude">
      <div class="retour-carte">
        <div class="retour-tete"><b>Un retour pour Claude</b><button type="button" class="btn mini second" id="retour-fermer">Fermer</button></div>
        <p class="petit" id="retour-ctx"></p>
        <textarea id="retour-texte" rows="5" placeholder="Ce qui te gêne, ce que tu voudrais… (touche le micro du clavier pour dicter)"></textarea>
        <div class="retour-captures" id="retour-captures"></div>
        <label class="btn second mini retour-joindre">📷 Joindre une capture ou une photo<input type="file" accept="image/*" multiple hidden id="retour-fichiers"></label>
        <button type="button" class="btn principal" id="retour-envoyer">Envoyer à Claude</button>
        <p class="petit retour-aide">Claude le lit à son prochain lancement, corrige et met l'appli à jour.</p>
      </div></div>`);
    b = $('#retour-boite');
    $('#retour-fermer').onclick = () => b.classList.remove('ouverte');
    b.onclick = ev => { if (ev.target === b) b.classList.remove('ouverte'); };
    $('#retour-texte').value = lire('retour_brouillon') || '';
    $('#retour-texte').addEventListener('input', ev => garder('retour_brouillon', ev.target.value));
    $('#retour-envoyer').onclick = envoyerRetour;
    $('#retour-fichiers').onchange = async ev => {
      for (const f of [...ev.target.files].slice(0, 4 - RETOUR_IMAGES.length)) { try { RETOUR_IMAGES.push(await reduireImage(f)); } catch (e) { toast('Image illisible'); } }
      ev.target.value = ''; dessinerCapturesRetour();
    };
  }
  b.dataset.ctx = contexteRetour();
  $('#retour-ctx').textContent = 'Écran : ' + (b.dataset.ctx || '–');
  b.classList.add('ouverte');
  setTimeout(() => $('#retour-texte').focus(), 50);
}
// Captures jointes : réduites dans le téléphone (1280 px, JPEG) pour partir vite, 4 au plus.
let RETOUR_IMAGES = [];
function reduireImage(f) {
  return new Promise((ok, ko) => {
    const u = URL.createObjectURL(f), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
      ok(c.toDataURL('image/jpeg', 0.72));
    };
    im.onerror = () => { URL.revokeObjectURL(u); ko(new Error('image')); };
    im.src = u;
  });
}
function dessinerCapturesRetour() {
  $('#retour-captures').innerHTML = RETOUR_IMAGES.map((d, k) => `<span class="retour-vignette"><img src="${d}" alt="Capture ${k + 1}"><button type="button" data-k="${k}" aria-label="Retirer la capture ${k + 1}">×</button></span>`).join('');
  $$('#retour-captures button').forEach(b => b.onclick = () => { RETOUR_IMAGES.splice(+b.dataset.k, 1); dessinerCapturesRetour(); });
}
async function envoyerRetour() {
  const t = $('#retour-texte').value.trim(), bt = $('#retour-envoyer');
  if (!t && !RETOUR_IMAGES.length) { $('#retour-texte').focus(); toast('Écris, dicte ou joins une capture'); return; }
  bt.disabled = true; bt.textContent = 'Envoi…';
  const envoi = { texte: t, images: RETOUR_IMAGES.map(d => ({ data: d.split(',')[1] })), ecran: $('#retour-boite').dataset.ctx || '', version: (document.querySelector('script[src*="app.js"]')?.src.match(/v=(\w+)/) || [])[1] || '' };
  try {
    const r = await appel('retour', envoi); if (r.erreur) throw new Error(r.erreur);
    $('#retour-texte').value = ''; garder('retour_brouillon', ''); RETOUR_IMAGES = []; dessinerCapturesRetour();
    $('#retour-boite').classList.remove('ouverte'); toast('Retour envoyé à Claude ✓'); vibrer(15);
  } catch (err) {
    const f = lire('retours_attente') || []; f.push(envoi); garder('retours_attente', f);
    $('#retour-texte').value = ''; garder('retour_brouillon', ''); RETOUR_IMAGES = []; dessinerCapturesRetour();
    $('#retour-boite').classList.remove('ouverte'); toast('Pas de réseau : retour gardé, il partira tout seul');
  }
  bt.disabled = false; bt.textContent = 'Envoyer à Claude';
}
async function viderRetoursAttente() {
  const f = lire('retours_attente') || []; if (!f.length) return;
  const reste = [];
  for (const r of f) { try { const x = await appel('retour', r); if (x.erreur) reste.push(r); } catch (e) { reste.push(r); } }
  garder('retours_attente', reste);
}
document.body.insertAdjacentHTML('beforeend', '<button type="button" class="retour-flottant" id="b-retour" aria-label="Faire un retour à Claude sur l\'appli"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-4L16.5 4.5a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L9 18z"/></svg></button>');
$('#b-retour').onclick = ouvrirRetour;
$('#feuille .haut').insertAdjacentHTML('afterbegin', '<button type="button" class="rond-btn retour-feuille" id="f-retour" aria-label="Faire un retour à Claude"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-4L16.5 4.5a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L9 18z"/></svg></button>');
$('#f-retour').onclick = ouvrirRetour;
setTimeout(viderRetoursAttente, 4000);
