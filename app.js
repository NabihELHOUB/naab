'use strict';
/* Naab V2 — l'appli. Données : script Google (accueil, seance, resume, photo, ecrire, ecrire_objectifs). */

// ---------- Branchement : lien magique #u=…&j=… (la partie après # ne part jamais sur le réseau) ----------
(function () {
  if (!location.hash) return;
  const p = new URLSearchParams(location.hash.slice(1));
  if (p.get('u')) localStorage.setItem('naab_url', p.get('u'));
  if (p.get('j')) localStorage.setItem('naab_jeton', p.get('j'));
  history.replaceState(null, '', location.pathname + location.search);
})();
const PARAMS = new URLSearchParams(location.search);
let DEMO = PARAMS.has('demo') || sessionStorage.getItem('naab_demo') === '1';
const VERSION = '2.1 · 30/11/2026';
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
const garder = (k, v) => { try { localStorage.setItem(CLE(k), JSON.stringify(v)); } catch (e) { /* plein : tant pis pour le cache */ } };
let toastMinuteur = null;
function toast(t, annuler) {
  const el = $('#toast'); el.textContent = t;
  if (annuler) { const b = document.createElement('button'); b.className = 'annuler'; b.textContent = 'Annuler'; b.onclick = () => { el.classList.remove('visible'); annuler(); }; el.appendChild(b); }
  el.classList.add('visible'); clearTimeout(toastMinuteur); toastMinuteur = setTimeout(() => el.classList.remove('visible'), annuler ? 5000 : 2800);
}
function vibrer(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } }

// ---------- Appels au script Google ----------
async function appel(action, donnees = {}) {
  if (DEMO) return DEMO_API(action, donnees);
  const r = reglages();
  if (!r.url || !r.jeton) throw new Error('pas branché');
  const rep = await fetch(r.url, { method: 'POST', body: JSON.stringify(Object.assign({ action, jeton: r.jeton }, donnees)) });
  const json = await rep.json();
  if (json.erreur) throw new Error(json.erreur);
  return json;
}

// ---------- File d'attente (pas de réseau à la salle) ----------
const file = () => lire('file') || [];
const ecrireFile = f => { garder('file', f); afficherSync(); };
function afficherSync() {
  const n = file().length, el = $('#seance-sync');
  el.textContent = n ? n + ' exercice' + (n > 1 ? 's' : '') + ' en attente de réseau' : (DEMO ? 'Mode exemple · mémoire locale' : 'Synchronisé avec ta V2.7');
  el.style.color = n ? 'var(--rouge)' : '';
  try { if (SEANCE && !feuilleOuverte && $('#liste-exos .ligne-exo')) dessinerSeance(); } catch (e) { }
}
function statutEnvoi(S, e, ok) {
  if (file().some(x => x.date === S.date && x.ligne === e.ligne)) return '<span class="envoi attente">· en attente réseau</span>';
  return ok ? '<span class="envoi ok" aria-label="Enregistré">✓</span>' : '';
}
async function viderFile() {
  let f = file();
  while (f.length) {
    try { await appel('ecrire', f[0]); } catch (e) { if (!/refuse|introuvable|change|reconnue/.test(e.message)) break; }
    f.shift(); ecrireFile(f);
  }
}
window.addEventListener('online', () => { bandeau(''); viderFile(); });
window.addEventListener('offline', () => bandeau('Hors ligne : tes séries attendent dans le téléphone'));
function bandeau(t) { const b = $('#reseau'); b.textContent = t; b.classList.toggle('visible', !!t); }

// ---------- Navigation (chaque onglet garde sa position, comme sur iOS) ----------
const ONGLETS = ['accueil', 'seance', 'progres', 'nutrition'];
let ecranActuel = null; const positions = {};
function aller(nom, ancre) {
  if (ecranActuel) positions[ecranActuel] = window.scrollY;
  $$('.ecran').forEach(e => e.classList.toggle('actif', e.id === 'e-' + nom));
  $$('#onglets button').forEach(b => b.classList.toggle('actif', b.dataset.e === nom));
  $('#onglets').classList.toggle('cache', !ONGLETS.includes(nom));
  ecranActuel = nom;
  if (ancre) requestAnimationFrame(() => document.getElementById(ancre)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  else window.scrollTo(0, positions[nom] || 0);
  if (nom === 'seance') chargerSeance(jourChoisi);
  if (nom === 'progres') dessinerProgres();
  if (nom === 'nutrition') dessinerNutrition();
  if (nom === 'reglages') dessinerReglages();
}
$$('#onglets button').forEach(b => b.onclick = () => { if (b.dataset.e === ecranActuel) window.scrollTo({ top: 0, behavior: 'smooth' }); else aller(b.dataset.e); });
document.addEventListener('click', e => {
  const obj = e.target.closest('[data-ouvrir-obj]');
  if (obj) { e.preventDefault(); ouvrirObjectifs(); return; }
  const b = e.target.closest('[data-aller]');
  if (b) aller(b.dataset.aller, b.dataset.ancre);
});
$('#b-reglages').onclick = () => aller('reglages');
$('#b-objectifs').onclick = () => ouvrirObjectifs();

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

async function charger() {
  A = lire('accueil'); R = lire('resume');
  if (A) dessinerAccueil();
  if (!A || A.aujourdhui !== AUJ || Date.now() - new Date(A.lu_le || 0) > 5 * 60e3) $('#maj').textContent = 'Mise à jour depuis tes fichiers…';
  const pA = appel('accueil', { date: AUJ }).then(x => { A = x; garder('accueil', x); Object.entries(x.seances || {}).forEach(([d, s]) => garder('seance_' + d, s)); dessinerAccueil(); if (ecranActuel === 'seance') rafraichirSeance(x.seances?.[jourChoisi]); if (ecranActuel === 'nutrition') dessinerNutrition(); })
    .catch(e => { if (e.message === 'pas branché') return montrerBienvenue(); if (!A) $('#salut').textContent = 'Pas de réseau pour l\'instant.'; bandeau(navigator.onLine ? 'Le script Google ne répond pas' : 'Hors ligne'); setTimeout(() => bandeau(''), 3500); });
  const pR = appel('resume').then(x => { R = x; garder('resume', x); dessinerAccueil(); if (ecranActuel === 'progres') dessinerProgres(); if (ecranActuel === 'nutrition') dessinerNutrition(); }).catch(() => { });
  await Promise.allSettled([pA, pR]);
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
  let salut, quoi = '', bouton = 'Commencer la séance', cible = AUJ;
  const vide = (A.semaine || []).length && A.semaine.every(s => s.etat === 'repos' && !s.total);
  if (A.aujourdhui && A.aujourdhui !== AUJ) { salut = 'Salut Naab.'; quoi = 'Lecture de ta semaine…'; bouton = 'Ouvrir la séance'; }
  else if (vide) {
    salut = 'Semaine <span class="surligne">à venir</span>.';
    quoi = 'Semaine du ' + court(A.semaine[0].date) + ' pas encore écrite par ton coach.';
    bouton = 'Voir mes progrès'; cible = null;
  }
  else if (!auj || auj.etat === 'vide') { salut = 'Salut Naab.'; quoi = 'Rien de prévu aujourd\'hui.'; bouton = 'Voir ma semaine'; }
  else if (auj.etat === 'barre') {
    if (tousExos.length && !/rest|repos/i.test(auj.nom)) {
      salut = 'Aujourd\'hui : <span class="surligne">' + esc(nom) + '</span>.';
      quoi = tousExos.length + ' exos copiés (texte barré · en attente de Lucas).';
      bouton = 'Voir les ' + tousExos.length + ' exos copiés'; cible = AUJ;
    } else {
      salut = 'Aujourd\'hui, <span class="surligne">repos</span>.';
      quoi = 'Copie provisoire barrée par ton coach.'; bouton = 'Voir ma semaine'; cible = AUJ;
    }
  }
  else if (auj.etat === 'repos') {
    salut = 'Aujourd\'hui, <span class="surligne">repos</span>.';
    const proch = (A.semaine || []).find(s => s.date > AUJ && s.etat !== 'repos');
    quoi = proch ? 'Prochaine : <b>' + esc(nomCourt(proch.nom)) + '</b> (' + JOURS[deIso(proch.date).getDay()] + (proch.etat === 'barre' ? ', copie' : '') + ').' : 'Marche, dors, mange ta cible.';
    if (proch) { bouton = (proch.etat === 'barre' ? 'Voir ' : 'Préparer ') + nomCourt(proch.nom); cible = proch.date; } else { bouton = 'Voir demain'; cible = decaler(AUJ, 1); }
  } else if (auj.etat === 'fait' || (travail.length && faites === travail.length)) {
    salut = 'Séance faite, <span class="surligne">bien joué</span>.';
    quoi = esc(nom) + ' · ' + travail.length + ' exercices notés.';
    bouton = 'Revoir la séance';
  } else {
    salut = 'Aujourd\'hui c\'est <span class="surligne">' + esc(nom) + '</span>.';
    const premier = travail.find(e => !fait(e.rep));
    const o = premier && objectif(premier, se.nom);
    quoi = travail.length ? travail.length + ' exos' + (premier ? ' · début : <b>' + esc(premier.nom.replace(/^\+\s*/, '')) + '</b>' + (o ? ' (' + esc(o.court) + ')' : '') : '') : '';
    if (faites) bouton = 'Reprendre la séance (' + faites + '/' + travail.length + ')';
  }
  $('#salut').innerHTML = salut; $('#quoi').innerHTML = quoi;
  $('#b-seance-jour').textContent = bouton;
  $('#b-seance-jour').onclick = () => { if (!cible) return aller('progres'); jourChoisi = cible; aller('seance'); };
  dessinerSemaine(); dessinerTuiles(); dessinerMot(); dessinerRegularite();
  const lu = A.lu_le ? new Date(A.lu_le) : null;
  $('#maj').textContent = (lu ? 'Mis à jour à ' + lu.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '') + (DEMO ? ' · mode exemple' : '');
}

function dessinerSemaine() {
  if (A.aujourdhui && A.aujourdhui !== AUJ) { $('#semaine').innerHTML = '<div class="squelette" style="height:56px;flex:1"></div>'; return; }
  $('#semaine').innerHTML = (A.semaine || []).map((s, i) => {
    const sym = { fait: '✓', repos: '–', aujourdhui: '•', partiel: '½', manque: '×', avenir: '', vide: '', barre: '≈' }[s.etat] || '';
    const lib = s.etat === 'repos' ? 'Repos' : nomCourt(s.nom);
    return `<button class="jour ${s.etat}" data-d="${s.date}" aria-label="${JOURS[deIso(s.date).getDay()]} : ${esc(lib)}, ${s.etat === 'barre' ? 'copie barrée en attente du coach' : s.etat}"><div class="j">${JC[i]}</div><div class="r">${sym}</div></button>`;
  }).join('');
  $$('#semaine .jour').forEach(b => b.onclick = () => { jourChoisi = b.dataset.d; aller('seance'); });
}

function dessinerTuiles() {
  const cibles = ciblesActuelles();
  const p = pesees(), der = p.filter(x => ecartJours(x[0], AUJ) < 7);
  const m7 = moyenne(der.map(x => x[1]));
  const tend = (R?.poids || []).length ? R.poids[R.poids.length - 1][2] : null;
  const rm = rythmePoidsMois();
  const clsPoids = rm == null || Math.abs(rm) < 0.08 ? '' : (rm >= 0.1 && rm <= 0.55 ? 'bon' : rm > 0.8 ? 'mauvais' : '');
  const txtPoids = rm == null ? 'tendance lissée' : Math.abs(rm) < 0.08 ? 'stable' : `${signe(rm, 1)} kg/mois`;

  const n = joursNutri().filter(j => ecartJours(j.date, AUJ) < 7 && ecartJours(j.date, AUJ) >= 0);
  const k7 = moyenne(n.filter(j => j.kcal > 0).map(j => j.kcal));
  const pas7 = moyenne(n.filter(j => j.pas > 0).map(j => j.pas));
  const p7 = moyenne(n.filter(j => j.p > 0).map(j => j.p));
  const g7 = moyenne(n.filter(j => j.g > 0).map(j => j.g));
  const l7 = moyenne(n.filter(j => j.l > 0).map(j => j.l));
  const aMacros = p7 != null && g7 != null && l7 != null;
  const cm = cibles.macros;

  const blocNutriDroite = aMacros
    ? `<div class="nutri-pgl">
        <div class="mini-m"><span><em>P</em>${ent(p7)}g</span><div class="jauge-fine p"><i style="width:${Math.min(100, p7 / (cm?.p || 180) * 100)}%"></i></div></div>
        <div class="mini-m"><span><em>G</em>${ent(g7)}g</span><div class="jauge-fine g"><i style="width:${Math.min(100, g7 / (cm?.g || 250) * 100)}%"></i></div></div>
        <div class="mini-m"><span><em>L</em>${ent(l7)}g</span><div class="jauge-fine l"><i style="width:${Math.min(100, l7 / (cm?.l || 80) * 100)}%"></i></div></div>
      </div>`
    : `<div style="flex:1;max-width:150px"><div class="jauge"><i style="width:${Math.min(100, (k7 || 0) / cibles.kcal * 100)}%"></i></div></div>`;

  $('#tuiles').innerHTML =
    `<button type="button" class="tuile" data-aller="progres" aria-label="Poids lissé">
      <div class="tuile-tete"><span class="l">Poids</span><span class="chev" aria-hidden="true">›</span></div>
      <div><div class="v">${kg1(tend ?? m7)}<small>kg</small></div><div class="s ${clsPoids}">${esc(txtPoids)}</div></div>
    </button>` +
    `<button type="button" class="tuile" data-aller="nutrition" aria-label="Pas quotidiens">
      <div class="tuile-tete"><span class="l">Pas</span><span class="chev" aria-hidden="true">›</span></div>
      <div><div class="v">${pas7 ? ent(pas7) : '–'}</div><div class="s ${pas7 >= cibles.pas ? 'bon' : ''}">/ ${ent(cibles.pas)} · 7 j</div></div>
    </button>` +
    `<button type="button" class="tuile pleine" data-aller="nutrition" aria-label="Nutrition et macros">
      <div class="tuile-tete"><span class="l">Nutrition</span><span class="chev" aria-hidden="true">›</span></div>
      <div class="nutri-resume">
        <div class="nutri-kcal"><div class="v">${ent(k7)}<small>/ ${ent(cibles.kcal)} kcal</small></div><div class="s">moy. 7 jours</div></div>
        ${blocNutriDroite}
      </div>
    </button>`;
}

function phraseEnergie(e) {
  if (!e || !e.decision) return null;
  const k = e.kcal_moy, c = ciblesActuelles().kcal || e.cible_kcal;
  const pk = (pesees().slice(-1)[0] || [0, 70])[1], km = (e.pct_par_mois || 0) * pk / 100, vise = signe(0.005 * pk, 2);
  switch (e.decision) {
    case 'manger_la_cible': return { titre: 'Mange ta cible', cls: 'jaune', txt: `Moyenne à ${ent(k)} kcal/j pour ${ent(c)} visées : atteins d'abord ta cible actuelle.` };
    case 'monter': return { titre: `Monte à ${ent(e.nouvelle_cible)} kcal`, cls: 'jaune', txt: `Rythme trop lent (${signe(km, 1)} kg/mois, visé ${vise}) : +${ent(e.nouvelle_cible - c)} kcal/j.` };
    case 'baisser': return { titre: `Descends à ${ent(e.nouvelle_cible)} kcal`, cls: 'alerte', txt: `Hausse un peu rapide (${signe(km, 1)} kg/mois) : −${ent(c - e.nouvelle_cible)} kcal/j.` };
    case 'garder': return { titre: `Garde ${ent(c)} kcal`, cls: 'bon', txt: /pas ont changé/.test(e.raison) ? 'Tes pas ont beaucoup bougé : on attend une semaine stable avant d\'ajuster.' : `Rythme propre (${signe(km, 1)} kg/mois) avec ${ent(k)} kcal/j en moyenne.` };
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
  if (c.prevues) l.push({ cls: manque <= 0 ? 'bon' : manque === 1 ? '' : 'alerte', t: `<b>${c.faites}/${c.prevues} séances faites</b>${manque > 0 ? ' sur la période suivie. La prochaine séance est celle qui compte.' : ' — semaine complète.'}` });
  (c.montees || []).slice(0, 3).forEach(m => {
    const pTxt = nombre(m.poids) ? String(m.poids).replace('.', ',') + ' kg' : '+lest';
    pastilles.push(`<span class="pastille monter">↑ ${esc(nomExoCourt(m.exo))} ${esc(pTxt)}</span>`);
    l.push({ cls: 'bon', t: nombre(m.poids) ? `<b>${esc(m.exo)}</b> : monte à ${esc(pTxt)} à la prochaine ${esc(nomCourt(m.seance))}.` : `<b>${esc(m.exo)}</b> : objectif validé, ajoute du lest.` });
  });
  (c.signaux || []).filter(s => !/neck|wrist|wrsit|poignet/i.test(s.exo)).slice(0, 2).forEach(s => {
    pastilles.push(`<span class="pastille signaler">⚠ ${esc(nomExoCourt(s.exo))}</span>`);
    l.push({ cls: 'alerte', t: `<b>${esc(s.exo)}</b> stagne (${esc(s.raison.replace(/ : à regarder.*/, ''))}). Vérifie sommeil et calories avant de baisser de 10 %.` });
  });
  if (nrj) l.push({ cls: nrj.cls, t: `<b>${esc(nrj.titre)}.</b> ${esc(nrj.txt)}` });
  const segSeances = c.prevues ? `${c.faites}/${c.prevues} séances` : 'Point coach';
  const segNutri = nrj ? nrj.titre.toLowerCase() : 'continue comme ça';
  const phrase = `${segSeances} · ${segNutri}.`;
  const titre = manque > 1 ? 'On repart proprement' : (c.montees || []).length ? 'Ça monte, continue' : 'Semaine solide';
  return { titre, phrase, pastilles: pastilles.slice(0, 3), lignes: l, dateTxt: c.semaine ? 'depuis le ' + court(c.semaine) : '' };
}
function dessinerMot() {
  const d = construirePointSemaine();
  if (!d) return;
  $('#mot-date').textContent = d.dateTxt;
  $('#mot').innerHTML = `<div class="tete"><img src="img/avatar.jpg" alt=""></div>
    <div class="mot-corps">
      <div class="mot-phrase">${esc(d.phrase)}</div>
      ${d.pastilles.length ? `<div class="mot-pastilles">${d.pastilles.join('')}</div>` : ''}
    </div>
    <span class="chev" aria-hidden="true">›</span>`;
}
function ouvrirMotDetail() {
  const d = construirePointSemaine();
  if (!d) return;
  EXO = null;
  $('#f-etape').textContent = 'Le point de la semaine' + (d.dateTxt ? ' · ' + d.dateTxt : '');
  $('#f-defile').innerHTML = `<div style="display:flex;align-items:center;gap:12px;margin-top:4px">
      <div class="avatar"><img src="img/avatar.jpg" alt=""></div>
      <div><h2 class="exo-titre" style="font-size:23px">${esc(d.titre)}</h2><p class="petit">Synthèse automatique de tes carnets</p></div>
    </div>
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
function dessinerRegularite() {
  const l = semainesCompletes(); if (!l.length) return;
  const der = l.slice(-12), passees = der.filter(x => !x.encours), n = passees.filter(x => x.complete).length;
  $('#regularite').innerHTML = `<span class="reg-txt"><b>${n}/${passees.length}</b> semaines complètes</span>
    <span class="reg-droite">
      <span class="carres" aria-hidden="true">${der.map(x => `<i class="${x.encours ? 'encours' : x.complete ? 'plein' : x.fait ? 'moitie' : ''}" title="${court(x.w)}"></i>`).join('')}</span>
      <span class="chev" aria-hidden="true">›</span>
    </span>`;
}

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
  const o = R?.objectifs?.[cle(e.nom) + '|' + famille(nomSeance)];
  const av = e.avant ? lireSeries(e.avant.rep, e.avant.poids, e.set).filter(x => fait(x.rep)) : [];
  const avMax = av.length ? Math.max(...av.map(x => repsDe(x.rep))) : null;
  if (o && o.action === 'monter') return { action: 'monter', poids: o.poids, poidsTxt: o.poids_txt || fr(o.poids, 2), reps: null, court: fr(o.poids, 2) + ' kg', grand: 'Monte à ' + (o.poids_txt || fr(o.poids, 2)) + ' kg', note: (o.seuil ? 'Tu as validé ' + o.seuil + ' reps propres sur toutes les séries : le poids monte.' : o.raison) };
  if (o && o.reps_vise) return { action: o.action, poids: o.poids, reps: o.reps_vise, court: o.reps_vise + ' reps', grand: 'Bats ça : ' + o.reps_vise + ' reps', note: o.action === 'signaler' ? 'Bloqué depuis 4 séances. Vise +1 rep ; sinon −10 % sur 2 semaines ou variante coach.' : 'Le poids montera à ' + fr(o.seuil, 1) + ' reps sur toutes les séries.' };
  if (avMax) return { action: 'garder', poids: nombre(e.avant.poids), reps: avMax + 1, court: (avMax + 1) + ' reps', grand: 'Bats ça : ' + (avMax + 1) + ' reps', note: 'Une rep de plus que la semaine dernière.' };
  return null;
}

let SEANCE = null, MODIFIE = false;
function rafraichirSeance(se) { if (!se || !SEANCE || se.date !== SEANCE.date || MODIFIE || feuilleOuverte) return; if (JSON.stringify(se) !== JSON.stringify(SEANCE)) { SEANCE = se; dessinerSeance(); } }
async function chargerSeance(date) {
  $('#jour-lib').textContent = (date === AUJ ? 'Aujourd\'hui · ' : '') + joli(date);
  afficherSync(); MODIFIE = false;
  const g = lire('seance_' + date);
  if (g) { SEANCE = g; dessinerSeance(); }
  else { SEANCE = null; $('#seance-nom').textContent = ''; $('#fil').innerHTML = ''; $('#seance-resume').textContent = ''; $('#seance-action').innerHTML = ''; $('#liste-exos').innerHTML = '<div class="squelette" style="height:66px"></div><div class="squelette" style="height:66px"></div><div class="squelette" style="height:66px"></div>'; }
  try {
    const frais = await appel('seance', { date });
    garder('seance_' + date, frais);
    if (jourChoisi !== date) return;
    if (!SEANCE) { SEANCE = frais; dessinerSeance(); } else rafraichirSeance(frais);
  } catch (e) { if (!SEANCE) $('#liste-exos').innerHTML = `<div class="vide-etat"><span class="main-ecrite">Pas de réseau.</span>Ta séance s'affichera dès que ça revient.<br><button class="btn second mini" style="margin-top:12px" onclick="chargerSeance(jourChoisi)">Réessayer</button></div>`; }
}

const tousTravailDe = S => S.exercices.map((e, i) => ({ e, i })).filter(x => String(x.e.set).trim());
const travailDe = S => tousTravailDe(S).filter(x => !x.e.barre);
function dessinerSeance() {
  const S = SEANCE;
  if (!S.trouve) { $('#seance-nom').textContent = ''; $('#fil').innerHTML = ''; $('#seance-action').innerHTML = ''; $('#seance-resume').textContent = ''; $('#liste-exos').innerHTML = '<div class="vide-etat"><span class="main-ecrite">Rien dans la V2.7 ce jour-là.</span>Le coach n\'a peut-être pas encore préparé ce mois.</div>'; return; }
  const Ttous = tousTravailDe(S), T = travailDe(S), nf = T.filter(x => fait(x.e.rep)).length;
  $('#seance-nom').textContent = nomCourt(S.nom) || 'Séance';
  if (S.a_venir && (/rest|repos/i.test(S.nom) || !Ttous.length)) {
    $('#fil').innerHTML = ''; $('#seance-action').innerHTML = ''; $('#seance-resume').textContent = 'Repos provisoire';
    $('#liste-exos').innerHTML = '<div class="vide-etat"><span class="main-ecrite">Jour de repos.</span>Texte barré par ton coach dans la V2.7 en attendant d\'ajuster la semaine.</div>';
    return;
  }
  if (!S.a_venir && (/rest|repos/i.test(S.nom) || !T.length)) {
    const semVide = A && (A.semaine || []).some(x => x.date === S.date) && A.semaine.every(x => x.etat === 'repos' && !x.total);
    $('#fil').innerHTML = ''; $('#seance-action').innerHTML = ''; $('#seance-resume').textContent = '';
    $('#liste-exos').innerHTML = semVide ? '<div class="vide-etat"><span class="main-ecrite">Pas encore écrite.</span>Ton coach n\'a pas encore rempli cette semaine dans la V2.7.</div>' : '<div class="vide-etat"><span class="main-ecrite">Jour de repos.</span>Marche, dors, mange ta cible.</div>';
    return;
  }
  if (S.a_venir) {
    $('#fil').innerHTML = '';
    $('#seance-resume').textContent = Ttous.length + ' exercices copiés · texte barré dans la V2.7';
    $('#seance-action').innerHTML = '<div class="bandeau-copie"><b>Copie de la semaine dernière (texte barré)</b><span>Lucas a collé cette trame en la barrant en attendant de la reprogrammer. Tous les exercices restent consultables ci-dessous.</span></div>';
  } else {
    $('#fil').innerHTML = T.map(x => `<i class="${fait(x.e.rep) ? 'fait' : ''}"></i>`).join('');
    $('#seance-resume').textContent = nf === T.length ? 'Séance complète · ' + T.length + ' exercices notés' : nf + ' sur ' + T.length + ' exercices notés';
    const premier = T.find(x => !fait(x.e.rep));
    $('#seance-action').innerHTML = premier ? `<button class="btn principal" style="margin-top:12px" id="b-go">${nf ? 'Continuer · ' + esc(premier.e.nom.replace(/^\+\s*/, '')) : 'Commencer la séance'}</button>` : `<button class="btn second" style="margin-top:12px;width:100%" id="b-go">Voir le bilan de la séance</button>`;
    $('#b-go').onclick = () => premier ? ouvrirExo(premier.i) : ouvrirBilan();
  }
  let num = 0;
  $('#liste-exos').innerHTML = S.exercices.map((e, i) => {
    if (!String(e.set).trim()) return `<div class="ligne-exo echauf"><div class="nom">${esc(e.nom)}</div></div>`;
    num++;
    const sousLigne = `${esc(e.set)}${e.poids ? ' × ' + esc(e.poids) + (/^\d/.test(String(e.poids).trim()) ? ' kg' : '') : ' série' + (String(e.set).trim() === '1' ? '' : 's')}`;
    if (e.barre) {
      const repCopie = e.rep && !String(e.rep).includes('?') ? `<div class="obj">copié<b>${esc(e.rep)}</b></div>` : `<div class="obj">barré<b>à venir</b></div>`;
      return `<button class="ligne-exo copie-barree" data-i="${i}">
        <div class="rond">${num}</div>
        <div style="min-width:0"><div class="nom">${esc(e.nom.replace(/^\+\s*/, ''))}</div><div class="info">${sousLigne} · barré</div></div>
        ${repCopie}
      </button>`;
    }
    const ok = fait(e.rep), o = objectif(e, S.nom);
    const objCls = !ok && o ? (o.action === 'monter' ? 'monter' : o.action === 'signaler' ? 'signaler' : '') : '';
    const objHtml = ok
      ? `<div class="obj"><b>${esc(e.rep)}</b>reps</div>`
      : o ? `<div class="obj ${objCls}">${o.action === 'monter' ? 'monte à' : o.action === 'signaler' ? 'bloqué' : 'bats ça'}<b>${esc(o.court)}</b></div>` : '';
    return `<button class="ligne-exo ${ok ? 'fini' : ''}" data-i="${i}">
      <div class="rond">${ok ? '✓' : num}</div>
      <div style="min-width:0"><div class="nom">${esc(e.nom.replace(/^\+\s*/, ''))}</div><div class="info">${sousLigne}${statutEnvoi(S, e, ok)}</div></div>
      ${objHtml}
    </button>`;
  }).join('');
  $$('#liste-exos .ligne-exo[data-i]').forEach(b => b.onclick = () => ouvrirExo(+b.dataset.i));
}
$('#jour-moins').onclick = () => { jourChoisi = decaler(jourChoisi, -1); chargerSeance(jourChoisi); };
$('#jour-plus').onclick = () => { jourChoisi = decaler(jourChoisi, 1); chargerSeance(jourChoisi); };

// ---------- Feuille polyvalente ----------
let feuilleOuverte = false, EXO = null, minuteur = null, finRepos = 0, sauveMinuteur = null;
function configurerPiedFeuille(mode, opts = {}) {
  const exo = mode === 'exo';
  ['#f-ajuste', '#f-repos', '#f-suivant'].forEach(s => $(s).classList.toggle('cache', !exo));
  const act = $('#f-action');
  act.classList.toggle('cache', exo);
  if (!exo) {
    act.className = 'btn ' + (opts.second ? 'second' : 'principal');
    act.textContent = opts.texte || 'Fermer';
    act.onclick = opts.action || fermerFeuille;
  }
  $('#f-fermer').onclick = fermerFeuille;
}
function ouvrirFeuille() { feuilleOuverte = true; $('#feuille').classList.add('ouverte'); $('#feuille-fond').classList.add('ouverte'); document.body.style.overflow = 'hidden'; }
function fermerFeuille() {
  if (EXO && EXO.modifie) sauverExo(EXO.i);
  feuilleOuverte = false; EXO = null;
  $('#feuille').classList.remove('ouverte'); $('#feuille-fond').classList.remove('ouverte');
  document.body.style.overflow = '';
  if (SEANCE && ecranActuel === 'seance') dessinerSeance();
}
$('#f-fermer').onclick = fermerFeuille; $('#feuille-fond').onclick = fermerFeuille;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && feuilleOuverte) fermerFeuille(); });
(function () {
  let y0 = null; const f = $('#feuille');
  f.querySelector('.poignee').addEventListener('pointerdown', e => { y0 = e.clientY; f.style.transition = 'none'; });
  window.addEventListener('pointermove', e => { if (y0 != null) f.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  window.addEventListener('pointerup', e => { if (y0 == null) return; const d = e.clientY - y0; y0 = null; f.style.transition = ''; f.style.transform = ''; if (d > 110) fermerFeuille(); });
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
  const parCote = disques(kg).reduce((a, b) => a + b, 0);
  const txt = d.length ? `<b>${fr(kg, 2)} kg</b> = barre 20 + ${fr(parCote, 2)} kg / côté (${d.map(x => fr(x, 2)).join(' + ')})` : '';
  return `<div class="barre"><svg viewBox="0 0 340 84" aria-hidden="true"><rect x="14" y="39" width="312" height="6" rx="3" fill="var(--encre-3)"/><rect x="104" y="33" width="8" height="18" rx="2" fill="var(--encre-2)"/><rect x="228" y="33" width="8" height="18" rx="2" fill="var(--encre-2)"/>${g}</svg><div class="legende">${txt}</div></div>`;
}

function ouvrirExo(i) {
  configurerPiedFeuille('exo');
  const S = SEANCE, e = S.exercices[i], T = (S.a_venir || e.barre) ? tousTravailDe(S) : travailDe(S), pos = T.findIndex(x => x.i === i);
  const o = objectif(e, S.nom);
  EXO = { i, modifie: false, series: lireSeries(e.rep, e.poids, e.set).map(x => ({ ...x, rep: e.barre ? '?' : x.rep, ok: !e.barre && fait(x.rep) })) };
  if (o?.action === 'monter' && !EXO.series.some(x => x.ok)) EXO.series.forEach(x => { x.poids = o.poidsTxt || fr(o.poids, 2); });
  const refAvant = e.avant || (e.barre && e.rep ? { rep: e.rep, poids: e.poids } : null);
  const av = refAvant ? `<div class="avant">${e.barre && !e.avant ? 'copié' : 'dernière fois'}<b>${esc(refAvant.rep)}</b>${esc(refAvant.poids)}${/^\d/.test(String(refAvant.poids || '').trim()) ? ' kg' : ''}</div>` : '';
  const bats = o ? `<div class="bats ${o.action}"><div><div class="t">${o.action === 'monter' ? 'Objectif du jour' : o.action === 'signaler' ? 'Objectif · à surveiller' : 'Objectif du jour'}</div><div class="v">${esc(o.grand)}</div>${o.action !== 'garder' && o.note ? `<div class="note">${esc(o.note)}</div>` : ''}</div>${av}</div>`
    : (av ? `<div class="bats"><div><div class="t">Objectif du jour</div><div class="v">Fais mieux qu'avant</div></div>${av}</div>` : '');
  const avisCopie = e.barre ? `<div class="bandeau-copie" style="margin-top:10px"><b>Texte barré dans la V2.7</b><span>Trame copiée par Lucas (${esc(e.rep || '–')}${e.poids ? ' × ' + esc(e.poids) + ' kg' : ''}). En attente d'ajustement.</span></div>` : '';
  const kg = nombre(String(e.poids).split('/')[0]);
  const barre = kg && kg > 20 && BARRE.test(e.nom) && !PAS_BARRE.test(e.nom) ? dessinBarre(o?.action === 'monter' ? o.poids : kg) : '';
  const cibleReps = o?.reps || '';
  $('#f-etape').textContent = 'Exercice ' + (pos + 1) + ' sur ' + T.length + (e.barre ? ' · copie barrée' : '');
  $('#f-defile').innerHTML = `<h2 class="exo-titre">${esc(e.nom.replace(/^\+\s*/, ''))}</h2>
    <div>${e.set ? `<span class="pastille">${esc(e.set)} série${String(e.set).trim() === '1' ? '' : 's'}</span>` : ''}${e.rpe ? `<span class="pastille">effort ${esc(e.rpe)}/10</span>` : ''}${e.repos ? `<span class="pastille">repos ${esc(e.repos)}</span>` : ''}${e.objectif ? `<span class="pastille">${esc(e.objectif)}</span>` : ''}</div>
    ${avisCopie}${bats}${barre}
    <div class="series-tete"><span>#</span><span>Reps</span><span>Kg</span><span>✓</span></div>
    <div id="f-series"></div>
    <button class="btn second mini ajout-serie" id="f-ajout">+ Ajouter une série</button>
    <div class="champs-exo">
      <div>
        <div class="champ-entete"><label for="f-rpe">Effort /10</label><button type="button" class="aide-btn" id="f-aide-btn" aria-expanded="false" aria-controls="f-aide-effort" aria-label="Comprendre Effort sur 10">?</button></div>
        <input id="f-rpe" inputmode="decimal" placeholder="ex. 8" value="${esc(e.rpe && !e.barre && fait(e.rep) ? e.rpe : '')}">
      </div>
      <div>
        <div class="champ-entete"><label for="f-rem">Remarque</label></div>
        <textarea id="f-rem" rows="1" placeholder="Réglage, sensations…">${esc(e.remarque)}</textarea>
      </div>
    </div>
    <p class="aide-effort cache" id="f-aide-effort"><b>Effort /10</b> = combien de reps il te restait. <b>10</b> : plus une seule · <b>9</b> : encore 1 · <b>8</b> : encore 2 · <b>7</b> : encore 3.</p>
    <div class="repere-repos">Repère : 2–3 min lourd · 60–90 s isolation</div>
    <div class="etat-envoi" id="f-etat"></div>`;
  dessinerSeriesExo(cibleReps, o);
  $('#f-aide-btn').onclick = () => {
    const el = $('#f-aide-effort'), b = $('#f-aide-btn'), ouv = el.classList.toggle('cache') === false;
    b.setAttribute('aria-expanded', ouv ? 'true' : 'false');
  };
  $('#f-ajout').onclick = () => { const d = EXO.series[EXO.series.length - 1]; EXO.series.push({ rep: '?', poids: d ? d.poids : '', g: d ? d.g : 0, ok: false }); EXO.modifie = true; dessinerSeriesExo(cibleReps, o); };
  ['#f-rpe', '#f-rem'].forEach(s => $(s).addEventListener('input', () => { EXO.modifie = true; }));
  const suiv = T[pos + 1];
  $('#f-suivant-t').textContent = suiv ? 'ENSUITE' : (S.a_venir ? 'FIN DE COPIE' : 'DERNIER EXERCICE');
  $('#f-suivant-n').textContent = suiv ? suiv.e.nom.replace(/^\+\s*/, '') : (S.a_venir ? 'Fermer l\'aperçu' : 'Terminer la séance');
  $('#f-suivant').onclick = () => { if (EXO && EXO.modifie) sauverExo(i); if (suiv) ouvrirExo(suiv.i); else { fermerFeuille(); if (!S.a_venir) ouvrirBilan(); } };
  EXO.cleRepos = 'repos_' + e.nom.replace(/^\+\s*/, '').toLowerCase();
  EXO.repos = lire(EXO.cleRepos) || repEnSec(e.repos);
  majRepos();
  $('#f-repos').onclick = () => finRepos > Date.now() ? arreterRepos() : lancerRepos();
  $('#f-defile').scrollTop = 0;
  ouvrirFeuille();
}

function dessinerSeriesExo(cibleReps, o) {
  const e = SEANCE.exercices[EXO.i];
  const srcAvant = e.avant || (e.barre && e.rep ? { rep: e.rep, poids: e.poids } : null);
  const avant = srcAvant ? lireSeries(srcAvant.rep, srcAvant.poids, e.set) : [];
  $('#f-series').innerHTML = EXO.series.map((x, k) => {
    const ph = cibleReps || repsDe(avant[k]?.rep) || '';
    const pd = x.poids || (o?.action === 'monter' ? fr(o.poids, 2) : '');
    return `<div class="serie ${x.ok ? 'faite' : ''}" data-k="${k}"><div class="num">${k + 1}</div>
      <input class="in-rep" inputmode="numeric" enterkeyhint="done" aria-label="Reps de la série ${k + 1}" placeholder="${esc(ph)}" value="${x.rep === '?' ? '' : esc(x.rep)}">
      <input class="in-kg" inputmode="decimal" enterkeyhint="done" aria-label="Kilos de la série ${k + 1}" value="${esc(pd)}">
      <button class="valider" aria-label="Valider la série ${k + 1}">✓</button></div>`;
  }).join('');
  $$('#f-series .serie').forEach(l => {
    const k = +l.dataset.k, x = EXO.series[k];
    l.querySelector('.in-rep').addEventListener('input', ev => { x.rep = ev.target.value.trim() || '?'; EXO.modifie = true; });
    l.querySelector('.in-kg').addEventListener('input', ev => {
      x.poids = ev.target.value.trim().replace('.', ','); EXO.modifie = true;
      EXO.series.forEach((y, m) => { if (m > k && !y.ok) { y.poids = x.poids; const inp = $$('#f-series .in-kg')[m]; if (inp) inp.value = x.poids; } });
    });
    l.querySelector('.valider').onclick = () => {
      if (x.ok) { x.ok = false; x.rep = '?'; EXO.modifie = true; dessinerSeriesExo(cibleReps, o); return; }
      const inp = l.querySelector('.in-rep'), kgInp = l.querySelector('.in-kg');
      if (!inp.value.trim()) {
        if (!inp.placeholder) { inp.focus(); toast('Note le nombre de reps'); return; }
        inp.value = inp.placeholder; x.rep = inp.placeholder; EXO.modifie = true; l.classList.add('pre');
        toast('Tu as fait ' + inp.placeholder + ' reps ? Touche ✓ encore pour valider.'); return;
      }
      const r = inp.value.trim();
      x.rep = r.replace(/\s/g, ''); x.poids = (kgInp.value.trim() || x.poids).replace('.', ','); x.ok = true; EXO.modifie = true;
      const av = avant[k] && fait(avant[k].rep) ? avant[k] : null;
      const record = av && ((nombre(x.poids) || 0) > (nombre(av.poids) || 0) || ((nombre(x.poids) || 0) === (nombre(av.poids) || 0) && repsDe(x.rep) > repsDe(av.rep)));
      dessinerSeriesExo(cibleReps, o);
      const defaire = () => { x.ok = false; x.rep = '?'; EXO.modifie = true; arreterRepos(); dessinerSeriesExo(cibleReps, o); sauverExo(EXO.i, true); };
      if (record) { $$('#f-series .serie')[k]?.classList.add('record'); toast('Record : ' + x.rep + ' × ' + x.poids + ' kg', defaire); vibrer([30, 40, 30]); }
      else { toast('Série ' + (k + 1) + ' notée : ' + x.rep + ' × ' + x.poids + ' kg', defaire); vibrer(20); }
      sauverExo(EXO.i, true);
      if (EXO.series.some(y => !y.ok)) lancerRepos();
    };
  });
}

async function sauverExo(i, silencieux) {
  const S = SEANCE, e = S.exercices[i], ex = EXO && EXO.i === i ? EXO : null;
  if (!ex || !ex.modifie) return;
  const series = ex.series.map(x => ({ rep: x.ok ? x.rep : '?', poids: x.poids, g: x.g }));
  const { rep, poids } = ecrireSeries(series, e.poids);
  const rpe = $('#f-rpe')?.value.trim() || '', rem = $('#f-rem')?.value || '';
  const envoi = { date: S.date, ligne: e.ligne, nom: e.nom, rep, poids, remarque: rem };
  if (rpe) envoi.rpe = rpe;
  if (rep === e.rep && poids === e.poids && rem === (e.remarque || '') && (!rpe || rpe === e.rpe)) { ex.modifie = false; return; }
  Object.assign(e, { rep, poids, remarque: rem }); if (rpe) e.rpe = rpe; if (series.some(x => x.rep !== '?')) e.barre = false;
  garder('seance_' + S.date, S); ex.modifie = false;
  const etat = $('#f-etat'); if (etat) { etat.className = 'etat-envoi'; etat.textContent = 'Enregistrement…'; }
  clearTimeout(sauveMinuteur);
  try {
    const r = await appel('ecrire', envoi);
    if (r.exercice) Object.assign(e, r.exercice);
    garder('seance_' + S.date, S);
    if ($('#f-etat') && EXO && EXO.i === i) { $('#f-etat').className = 'etat-envoi ok'; $('#f-etat').textContent = DEMO ? '✓ Gardé en mode exemple' : '✓ Écrit dans la V2.7'; sauveMinuteur = setTimeout(() => { if ($('#f-etat')) $('#f-etat').textContent = ''; }, 2500); }
  } catch (err) {
    if (/refuse|introuvable|change|reconnue|branché/.test(err.message)) { if ($('#f-etat')) { $('#f-etat').className = 'etat-envoi err'; $('#f-etat').textContent = err.message; } }
    else { const f = file().filter(x => !(x.date === envoi.date && x.ligne === envoi.ligne)); f.push(envoi); ecrireFile(f); if ($('#f-etat')) { $('#f-etat').className = 'etat-envoi err'; $('#f-etat').textContent = 'Hors ligne : gardé dans le téléphone.'; } }
  }
  if (!silencieux) dessinerAccueil();
}

let audio = null;
function bip() {
  try {
    if (!audio) return;
    [0, 0.25].forEach(t => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, audio.currentTime + t); g.gain.exponentialRampToValueAtTime(0.4, audio.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.18); o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.2); });
  } catch (e) { }
}
function lancerRepos() {
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { }
  finRepos = Date.now() + (EXO?.repos || 120) * 1000; clearInterval(minuteur); minuteur = setInterval(majRepos, 250); majRepos();
}
function ajusterRepos(d) {
  if (!EXO) return;
  if (finRepos > Date.now()) { finRepos = Math.max(Date.now() + 5000, finRepos + d * 1000); majRepos(); return; }
  EXO.repos = Math.min(600, Math.max(30, (EXO.repos || 120) + d)); garder(EXO.cleRepos, EXO.repos); majRepos();
  toast('Repos réglé à ' + Math.floor(EXO.repos / 60) + ':' + String(EXO.repos % 60).padStart(2, '0'));
}
$$('#f-ajuste button').forEach(b => b.onclick = () => ajusterRepos(+b.dataset.d));
function arreterRepos() { finRepos = 0; clearInterval(minuteur); majRepos(); }
function majRepos() {
  const b = $('#f-repos'), v = $('#f-repos-v'), reste = Math.ceil((finRepos - Date.now()) / 1000);
  if (finRepos && reste <= 0) { arreterRepos(); vibrer([200, 100, 200]); bip(); toast('Repos fini : série suivante'); return; }
  if (finRepos) { b.classList.add('actif'); b.querySelector('span').textContent = 'repos · stop'; v.textContent = Math.floor(reste / 60) + ':' + String(reste % 60).padStart(2, '0'); }
  else { b.classList.remove('actif'); b.querySelector('span').textContent = 'repos'; const s = EXO?.repos || 120; v.textContent = Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0'); }
}

// ---------- Bilan de la séance ----------
function ouvrirBilan() {
  const S = SEANCE, T = travailDe(S);
  let series = 0, records = [], comp = [], tonnage = 0;
  T.forEach(({ e }) => {
    const s = lireSeries(e.rep, e.poids, e.set).filter(x => fait(x.rep)); series += s.length;
    s.forEach(x => { tonnage += (repsDe(x.rep) || 0) * (nombre(x.poids) || 0); });
    if (!e.avant) return;
    const a = lireSeries(e.avant.rep, e.avant.poids, e.set).filter(x => fait(x.rep));
    const tot = s.reduce((t, x) => t + repsDe(x.rep), 0), totA = a.reduce((t, x) => t + repsDe(x.rep), 0);
    const kg = Math.max(0, ...s.map(x => nombre(x.poids) || 0)), kgA = Math.max(0, ...a.map(x => nombre(x.poids) || 0));
    const nom = e.nom.replace(/^\+\s*/, '');
    if (!s.length || !a.length) return;
    if (kg > kgA) { records.push(`${nom} · ${fr(kg, 2)} kg`); comp.push({ nom, d: '+' + fr(kg - kgA, 2) + ' kg', cls: 'bon' }); }
    else if (kg === kgA) { if (tot > totA) records.push(`${nom} · +${tot - totA}`); comp.push({ nom, d: tot === totA ? '=' : (tot > totA ? '+' : '−') + Math.abs(tot - totA) + ' rep' + (Math.abs(tot - totA) > 1 ? 's' : ''), cls: tot > totA ? 'bon' : tot < totA ? 'mauvais' : '' }); }
    else comp.push({ nom, d: '−' + fr(kgA - kg, 2) + ' kg', cls: 'mauvais' });
  });
  EXO = null;
  $('#f-etape').textContent = nomCourt(S.nom);
  $('#f-defile').innerHTML = `<div class="bravo"><img class="perso-fin" src="img/perso-detoure.png" alt=""><h2>Séance <span class="surligne">validée</span></h2>
    <p class="petit">${esc(joli(S.date))} · ${DEMO ? 'mode exemple' : 'écrite dans ta V2.7'}</p></div>
    <div class="chiffres3"><div><b>${records.length}</b><span>record${records.length > 1 ? 's' : ''}</span></div><div><b>${series}</b><span>séries</span></div><div><b>${ent(tonnage)}</b><span>kg soulevés</span></div></div>
    ${comp.length ? `<div class="carte"><h3>Comparé à la semaine dernière</h3><div class="liste">${comp.map(c => `<div class="l"><span>${esc(c.nom)}</span><span class="d ${c.cls}">${esc(c.d)}</span></div>`).join('')}</div></div>` : ''}`;
  const proch = (A?.semaine || []).find(x => x.date > S.date && x.etat !== 'repos' && x.etat !== 'barre');
  if (proch) $('#f-defile').insertAdjacentHTML('beforeend', `<p class="petit" style="text-align:center;margin:14px 0 8px">Prochaine séance : <b>${esc(nomCourt(proch.nom))}</b>, ${JOURS[deIso(proch.date).getDay()]}.</p>`);
  configurerPiedFeuille('action', { texte: 'Retour à aujourd\'hui', action: () => { fermerFeuille(); aller('accueil'); } });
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
$$('#pp-periode button').forEach(b => b.onclick = () => { periode = +b.dataset.j; $$('#pp-periode button').forEach(x => x.classList.toggle('actif', x === b)); dessinerPoids(); });

function dessinerProgres() {
  if (!R) { $('#p-force').innerHTML = '<div class="squelette" style="height:112px"></div><div class="squelette" style="height:112px"></div>'; return; }
  const p = R.poids || []; if (p.length) $('#progres-sous').textContent = 'Depuis ' + MOIS[deIso(p[0][0]).getMonth()] + ' ' + deIso(p[0][0]).getFullYear();
  dessinerPoids(); dessinerForce(); dessinerTours(); dessinerPhotos(); dessinerRegulProgres();
}

function dessinerPoids() {
  const tout = R?.poids || []; if (!tout.length) return;
  const debut = periode ? decaler(AUJ, -periode) : tout[0][0];
  const l = tout.filter(x => x[0] >= debut);
  if (!l.length) return;
  const der = l[l.length - 1], prem = l[0], d = der[2] - prem[2];
  const rm = rythmePoidsMois();
  $('#pp-valeur').innerHTML = kg1(der[2]) + '<span class="u">kg</span>';
  $('#pp-rythme').textContent = rm == null ? '' : (Math.abs(rm) < 0.08 ? 'Rythme : stable' : `Rythme : ${signe(rm, 1)} kg/mois`);
  const txtP = periode === 30 ? '1 mois' : periode === 90 ? '3 mois' : periode === 365 ? '1 an' : 'total';
  $('#pp-delta').className = 'delta ' + (Math.abs(d) < .2 ? 'neutre' : 'bon');
  $('#pp-delta').textContent = signe(d) + ' kg · ' + txtP;
  const etiq = [[jourNum(l[0][0]), court(l[0][0])], [jourNum(der[0]), court(der[0])]];
  if (l.length > 20) { const m = l[Math.floor(l.length / 2)]; etiq.splice(1, 0, [jourNum(m[0]), periode && periode <= 90 ? court(m[0]) : moisAn(m[0])]); }
  graphe($('#pp-graphe'), {
    pts: l.map(x => [jourNum(x[0]), x[1]]), ligne: l.map(x => [jourNum(x[0]), x[2]]), etiquettes: etiq,
    bulle: p => { const x = l.find(y => jourNum(y[0]) === p[0]); $('#pp-bulle').innerHTML = `${esc(court(x[0]))} · pesée <b>${kg1(x[1])} kg</b> · tendance <b>${kg1(x[2])} kg</b>`; }
  });
  $('#pp-bulle').textContent = 'Trait = tendance · Points = pesées';
}

const PRINCIPAUX = /squat|bench|rdl|deadlift|traction|press|rowing|row|dips|hip thrust/i;
function exosSuivis() {
  const E = R?.exercices || {}, limite = decaler(AUJ, -70);
  return Object.entries(E).filter(([, x]) => x.points[x.points.length - 1][0] >= limite && x.points.length >= 6)
    .map(([k, x]) => ({ k, ...x, score: (PRINCIPAUX.test(x.nom) ? 1000 : 0) + x.points.length }))
    .sort((a, b) => b.score - a.score).slice(0, 8);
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
    const an = pts.filter(p => p[0] >= decaler(AUJ, -365));
    const ys = an.map(forceDe), mn = Math.min(...ys), mx = Math.max(...ys);
    const sp = an.map((p, j) => `${(j / Math.max(1, an.length - 1) * 100).toFixed(1)},${(24 - (forceDe(p) - mn) / ((mx - mn) || 1) * 20).toFixed(1)}`).join(' ');
    const cls = bloque ? 'mauvais' : pct == null ? 'neutre' : pct > 1.2 ? 'bon' : pct < -1.2 ? 'mauvais' : 'neutre';
    const badge = bloque ? 'bloqué' : pct == null || Math.abs(pct) <= 1.2 ? 'stable' : (pct > 0 ? '+' : '−') + fr(Math.abs(pct), 0) + ' %';
    return `<button type="button" class="force" data-k="${esc(x.k)}">
      <div class="force-tete"><span class="n">${esc(x.nom)}</span><span class="chev" aria-hidden="true">›</span></div>
      <div class="v">${fr(der[1], 2)}<small> kg × ${der[2]}</small></div>
      <div class="force-bas">
        <svg viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="var(--encre)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" points="${sp}"/></svg>
        <span class="delta force-badge ${cls}">${badge}</span>
      </div>
    </button>`;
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
// 4 mensurations clés d'abord (Taille, Bras, Poitrine, Cuisses), puis le reste pliable
const TOURS = [
  ['taille', 'Taille', -1], ['bras', 'Bras', 1], ['poitrine', 'Poitrine', 1], ['cuisses', 'Cuisses', 1],
  ['epaules', 'Épaules', 1], ['hanches', 'Hanches', 1], ['avant_bras', 'Avant-bras', 1], ['mollets', 'Mollets', 1], ['cou', 'Cou', 1]
];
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

const PHOTOS_CACHE = 'naab-photos-v1';
async function photoUrl(nom) {
  if (DEMO) return null;
  try {
    const c = await caches.open(PHOTOS_CACHE), url = '/photo/' + nom, vu = await c.match(url);
    if (vu) return URL.createObjectURL(await vu.blob());
    const r = await appel('photo', { nom });
    const bin = Uint8Array.from(atob(r.base64), ch => ch.charCodeAt(0)), blob = new Blob([bin], { type: r.type || 'image/jpeg' });
    await c.put(url, new Response(blob)); return URL.createObjectURL(blob);
  } catch (e) { return null; }
}
function dessinerPhotos() {
  const dates = R?.photos || [];
  if (!dates.length) { $('#p-photos').innerHTML = `<p class="petit">${DEMO ? 'Tes photos avant / après depuis ton Drive s\'affichent ici une fois l\'appli branchée.' : 'Pas encore de photos de bilan.'}</p>`; return; }
  if (!sessionStorage.getItem('naab_photos')) {
    $('#p-photos').innerHTML = `<p class="petit">${dates.length} bilans photo (${esc(court(dates[0]))} ${deIso(dates[0]).getFullYear()} → ${esc(court(dates[dates.length - 1]))} ${deIso(dates[dates.length - 1]).getFullYear()}).</p><button class="btn second mini" style="width:100%;margin-top:10px" id="ph-voir">Afficher avant / après</button>`;
    $('#ph-voir').onclick = () => { sessionStorage.setItem('naab_photos', '1'); dessinerPhotos(); };
    return;
  }
  const a = dates[0], b = dates[dates.length - 1];
  const opt = sel => dates.map(d => `<option value="${d}" ${d === sel ? 'selected' : ''}>${esc(court(d))} ${deIso(d).getFullYear()}</option>`).join('');
  $('#p-photos').innerHTML = `<div class="segments" id="ph-vue"><button data-v="face" class="${vueP === 'face' ? 'actif' : ''}">Face</button><button data-v="profil" class="${vueP === 'profil' ? 'actif' : ''}">Profil</button><button data-v="dos" class="${vueP === 'dos' ? 'actif' : ''}">Dos</button></div>
    <div class="choix-dates"><select id="ph-a" aria-label="Photo avant">${opt(a)}</select><select id="ph-b" aria-label="Photo après">${opt(b)}</select></div>
    <div class="photos-comp"><div class="photo-cadre" id="ph-ca"><div class="vide">Chargement…</div></div><div class="photo-cadre" id="ph-cb"><div class="vide">Chargement…</div></div></div>`;
  const charger1 = async (cadre, d) => { $(cadre).innerHTML = '<div class="vide">Chargement…</div>'; const u = await photoUrl(`bilan-${d}-${vueP}.jpg`); $(cadre).innerHTML = u ? `<img src="${u}" alt="Photo ${vueP} du ${esc(court(d))}"><span class="date">${esc(court(d))} ${deIso(d).getFullYear()}</span>` : '<div class="vide">Photo indisponible</div>'; };
  const maj = () => { charger1('#ph-ca', $('#ph-a').value); charger1('#ph-cb', $('#ph-b').value); };
  $('#ph-a').onchange = maj; $('#ph-b').onchange = maj;
  $$('#ph-vue button').forEach(btn => btn.onclick = () => { vueP = btn.dataset.v; $$('#ph-vue button').forEach(x => x.classList.toggle('actif', x === btn)); maj(); });
  maj();
}

function dessinerRegulProgres() {
  const l = semainesCompletes().slice(-26); if (!l.length) return;
  const an = (R.seances || []).filter(s => s.faite && s.date.slice(0, 4) === AUJ.slice(0, 4)).length;
  const n = semainesCompletes().filter(x => !x.encours && x.complete && x.w.slice(0, 4) === AUJ.slice(0, 4)).length;
  $('#p-regul').innerHTML = `<div class="duo" style="margin-top:0"><div style="box-shadow:none;background:var(--carte-2)"><span>séances en ${AUJ.slice(0, 4)}</span><b>${an}</b></div><div style="box-shadow:none;background:var(--carte-2)"><span>semaines complètes</span><b>${n}</b></div></div>
    <div class="calendrier" aria-label="26 dernières semaines">${l.map(x => { const r = x.tot ? x.fait / x.tot : 0; return `<i class="${r >= 1 ? 'n3' : r >= .66 ? 'n2' : r > 0 ? 'n1' : ''}" title="semaine du ${court(x.w)} : ${x.fait}/${x.tot}"></i>`; }).join('')}</div>
    <p class="petit" style="margin-top:8px">1 case = 1 semaine · plus foncé = plus complet.</p>`;
}

// =====================================================================================
// NUTRITION & OBJECTIFS
// =====================================================================================
let modeMacros = '7j', nutriJoursTout = false;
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
      <p class="petit" style="margin-top:6px">D'un matin à l'autre, le poids bouge de ±0,5 kg à cause de l'eau, du sel et du glycogène. L'appli lisse tes pesées (${e?.pesees ? e.pesees + ' pesées du ' + esc(court(e.du)) + ' au ' + esc(court(e.au)) : '4 semaines'}) pour isoler la vraie variation de masse.</p>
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
      <div><span class="kcal-gros">${kVal != null ? ent(kVal) : '–'}</span><button type="button" class="cible-inline" data-ouvrir-obj="1" aria-label="Modifier la cible calories">/ ${ent(cibles.kcal)} kcal ✎</button></div>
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
    $('#n-decision').innerHTML = `<div class="decision-tete"><span class="etiquette">Décision de la semaine</span><button type="button" class="info-btn" id="b-info-nrj" aria-label="Méthode de calcul sur 28 jours">ⓘ</button></div>
      <div class="quoi"><span class="surligne">${esc(nrj.titre)}</span></div>
      <p class="pourquoi">${esc(nrj.txt)}</p>`;
    $('#b-info-nrj').onclick = ouvrirMethodeEnergie;
    if (e?.du && e?.au) $('#n-sous').textContent = 'Du ' + court(e.du) + ' au ' + court(e.au);
    const pk = (pesees().slice(-1)[0] || [0, 70])[1], kgMois = rythmePoidsMois();
    $('#n-duo').innerHTML = `<div><span>Dépense estimée</span><b>${e?.depense ? ent(e.depense) : '–'}<small> kcal/j</small></b><span class="duo-bas">sur 28 jours</span></div>
      <div><span>Rythme poids</span><b>${kgMois != null ? signe(kgMois, 1) : '–'}<small> kg/mois</small></b><span class="duo-bas">visé ${signe(0.005 * pk, 2)}</span></div>`;
  } else {
    $('#n-decision').innerHTML = `<div class="etiquette">Décision de la semaine</div><div class="quoi">Synchronisation…</div>`;
    $('#n-duo').innerHTML = '';
  }

  dessinerCarteMacros();
  dessinerCourbeKcal();

  const j28 = joursNutri().filter(x => e?.du ? x.date >= e.du && x.date <= e.au : ecartJours(x.date, AUJ) < 28 && x.date <= AUJ);
  const ps = j28.filter(x => x.pas > 0);
  const moyPas = ps.length ? moyenne(ps.map(x => x.pas)) : null;
  $('#n-pas-cible').textContent = `moy. ${moyPas ? ent(moyPas) : '–'} / ${ent(cibles.pas)} ✎`;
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
        <button type="button" class="lien-inline" id="obj-aligner">Aligner les kcal sur les macros</button>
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
        <input class="obj-champ" id="obj-pas" inputmode="numeric" value="${c.pas}">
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
  $('#obj-pas-moins').onclick = () => { const v = Math.max(1000, (Math.round(nombre($('#obj-pas').value) || 10000)) - 1000); $('#obj-pas').value = v; };
  $('#obj-pas-plus').onclick = () => { const v = Math.min(50000, (Math.round(nombre($('#obj-pas').value) || 10000)) + 1000); $('#obj-pas').value = v; };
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
      if (R) { R.cible_kcal = rep.cibles.kcal; R.cible_pas = rep.cibles.pas; R.cible_macros = rep.cibles.macros; }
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
$('#r-rafraichir').onclick = async () => { $('#r-rafraichir').disabled = true; toast('Rechargement…'); await charger(); $('#r-rafraichir').disabled = false; dessinerReglages(); toast('À jour'); };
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
      if (h && h.get('u') && h.get('j')) {
        localStorage.setItem('naab_url', h.get('u')); localStorage.setItem('naab_jeton', h.get('j')); sessionStorage.removeItem('naab_demo');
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
  if (!navigator.onLine) bandeau('Hors ligne : tes séries attendent dans le téléphone');
}
function auRetourVisible() {
  if (document.visibilityState && document.visibilityState !== 'visible') return;
  swReg?.update().catch(() => { });
  if (!branche()) return;
  const nouvJour = iso(new Date());
  const jourChange = nouvJour !== AUJ;
  if (jourChange) { AUJ = nouvJour; jourChoisi = AUJ; }
  if (jourChange || Date.now() - dernierSync > 60e3) {
    dernierSync = Date.now();
    charger(); viderFile();
  }
}
document.addEventListener('visibilitychange', auRetourVisible);
window.addEventListener('pageshow', e => { if (e.persisted) auRetourVisible(); });
if ('serviceWorker' in navigator && !DEMO_LOCAL()) {
  const avaitControleur = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => { swReg = r; r.update().catch(() => { }); }).catch(() => { });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!avaitControleur || rechargeEnCours) return;
    if (EXO && EXO.modifie) { toast('Nouvelle version prête : ferme l\'exercice puis touche Réglages → Recharger'); return; }
    rechargeEnCours = true;
    location.reload();
  });
}
function DEMO_LOCAL() { return /^(127\.|localhost)/.test(location.hostname) && PARAMS.has('nosw'); }
