'use strict';
/* Naab V2 — l'appli. Données : script Google (accueil, seance, resume, photo, ecrire). Décisions : da/APPLI-V2.md */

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
const VERSION = '2.0 · 30/11/2026';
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
const AUJ = iso(new Date());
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
  el.classList.add('visible'); clearTimeout(toastMinuteur); toastMinuteur = setTimeout(() => el.classList.remove('visible'), annuler ? 5000 : 2600);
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
  el.textContent = n ? n + ' exercice' + (n > 1 ? 's' : '') + ' en attente de réseau' : (DEMO ? 'Mode exemple : rien n\'est écrit' : 'Écrit directement dans ta V2.7');
  el.style.color = n ? 'var(--rouge)' : '';
  try { if (SEANCE && !feuilleOuverte && $('#liste-exos .ligne-exo')) dessinerSeance(); } catch (e) { /* pas encore prêt au démarrage */ }
}
function statutEnvoi(S, e, ok) {
  if (file().some(x => x.date === S.date && x.ligne === e.ligne)) return '<span class="envoi attente">· en attente de réseau</span>';
  return ok && !DEMO ? '<span class="envoi ok">· ✓ dans la V2.7</span>' : '';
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
document.addEventListener('click', e => { const b = e.target.closest('[data-aller]'); if (b) aller(b.dataset.aller, b.dataset.ancre); });
$('#b-reglages').onclick = () => aller('reglages');

// ---------- Données ----------
let A = null, R = null, jourChoisi = AUJ;
async function charger() {
  A = lire('accueil'); R = lire('resume');
  if (A) dessinerAccueil();
  if (!A || A.aujourdhui !== AUJ || Date.now() - new Date(A.lu_le || 0) > 5 * 60e3) $('#maj').textContent = 'Mise à jour depuis tes fichiers…';
  const pA = appel('accueil', { date: AUJ }).then(x => { A = x; garder('accueil', x); Object.entries(x.seances || {}).forEach(([d, s]) => garder('seance_' + d, s)); dessinerAccueil(); if (ecranActuel === 'seance') rafraichirSeance(x.seances?.[jourChoisi]); })
    .catch(e => { if (e.message === 'pas branché') return montrerBienvenue(); if (!A) $('#salut').textContent = 'Pas de réseau pour l\'instant.'; bandeau(navigator.onLine ? 'Le script Google ne répond pas' : 'Hors ligne'); setTimeout(() => bandeau(''), 3500); });
  const pR = appel('resume').then(x => { R = x; garder('resume', x); dessinerAccueil(); if (ecranActuel === 'progres') dessinerProgres(); if (ecranActuel === 'nutrition') dessinerNutrition(); }).catch(() => { });
  await Promise.allSettled([pA, pR]);
}

// =====================================================================================
// AUJOURD'HUI
// =====================================================================================
function dessinerAccueil() {
  $('#date-jour').textContent = joli(AUJ).replace(/^./, c => c.toUpperCase());
  if (!A) return;
  const auj = (A.semaine || []).find(s => s.date === AUJ);
  const se = lire('seance_' + AUJ);
  const nom = auj ? nomCourt(auj.nom) : '';
  const travail = se?.exercices?.filter(e => String(e.set).trim()) || [];
  const faites = travail.filter(e => fait(e.rep)).length;
  let salut, quoi = '', bouton = 'Commencer la séance', cible = AUJ;
  const vide = (A.semaine || []).length && A.semaine.every(s => s.etat === 'repos' && !s.total);
  if (A.aujourdhui && A.aujourdhui !== AUJ) { salut = 'Salut Naab.'; quoi = 'Je lis ta semaine dans la V2.7…'; bouton = 'Ouvrir la séance du jour'; }
  else if (vide) {
    salut = 'Semaine <span class="surligne">pas encore écrite</span>.';
    quoi = 'Ton coach n\'a pas encore rempli la semaine du ' + court(A.semaine[0].date) + ' dans la V2.7. En attendant : marche, dors, mange ta cible.';
    bouton = 'Voir mes progrès'; cible = null;
  }
  else if (!auj || auj.etat === 'vide') { salut = 'Salut Naab.'; quoi = 'Rien de prévu dans la V2.7 aujourd\'hui.'; bouton = 'Voir ma semaine'; }
  else if (auj.etat === 'barre') {
    salut = 'Séance <span class="surligne">pas encore programmée</span>.';
    const proch = (A.semaine || []).find(s => s.date > AUJ && s.etat !== 'repos' && s.etat !== 'barre');
    quoi = 'Ton coach a barré ' + (nom ? '<b>' + esc(nom) + '</b>' : 'la séance du jour') + ' dans la V2.7 : il ne l\'a pas encore écrite.' + (proch ? ' Prochaine séance prévue : <b>' + esc(nomCourt(proch.nom)) + '</b>, ' + JOURS[deIso(proch.date).getDay()] + '.' : '');
    if (proch) { bouton = 'Préparer ' + nomCourt(proch.nom); cible = proch.date; } else { bouton = 'Voir mes progrès'; cible = null; }
  }
  else if (auj.etat === 'repos') {
    salut = 'Aujourd\'hui, <span class="surligne">repos</span>.';
    const proch = (A.semaine || []).find(s => s.date > AUJ && s.etat !== 'repos' && s.etat !== 'barre');
    quoi = proch ? 'Prochaine séance : <b>' + esc(nomCourt(proch.nom)) + '</b>, ' + JOURS[deIso(proch.date).getDay()] + '. Marche, dors, mange ta cible.' : 'Marche, dors, mange ta cible.';
    if (proch) { bouton = 'Préparer ' + nomCourt(proch.nom); cible = proch.date; } else { bouton = 'Voir la séance de demain'; cible = decaler(AUJ, 1); }
  } else if (auj.etat === 'fait' || (travail.length && faites === travail.length)) {
    salut = 'Séance faite, <span class="surligne">bien joué</span>.'; quoi = esc(nom) + ' : ' + travail.length + ' exercices notés dans la V2.7.'; bouton = 'Revoir la séance';
  } else {
    salut = 'Aujourd\'hui c\'est <span class="surligne">' + esc(nom) + '</span>.';
    const premier = travail.find(e => !fait(e.rep));
    const o = premier && objectif(premier, se.nom);
    quoi = travail.length ? travail.length + ' exercices' + (premier ? ' · on commence par <b>' + esc(premier.nom.replace(/^\+\s*/, '')) + '</b>' + (o ? ' : ' + esc(o.court) : '') : '') : '';
    if (faites) bouton = 'Reprendre la séance (' + faites + '/' + travail.length + ')';
  }
  $('#salut').innerHTML = salut; $('#quoi').innerHTML = quoi;
  $('#b-seance-jour').textContent = bouton;
  $('#b-seance-jour').onclick = () => { if (!cible) return aller('progres'); jourChoisi = cible; aller('seance'); };
  dessinerSemaine(); dessinerTuiles(); dessinerMot(); dessinerRegularite();
  const lu = A.lu_le ? new Date(A.lu_le) : null;
  $('#maj').textContent = (lu ? 'Mis à jour à ' + lu.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '') + (R?.genere_le ? ' · historique recalculé à ' + new Date(R.genere_le).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '') + (DEMO ? ' · données d\'exemple' : '');
}
function dessinerSemaine() {
  if (A.aujourdhui && A.aujourdhui !== AUJ) { $('#semaine').innerHTML = '<div class="squelette" style="height:64px;flex:1"></div>'; return; }
  $('#semaine').innerHTML = (A.semaine || []).map((s, i) => {
    const sym = { fait: '✓', repos: '–', aujourdhui: '•', partiel: '½', manque: '×', avenir: '', vide: '', barre: '…' }[s.etat] || '';
    const lib = s.etat === 'repos' ? 'Repos' : s.etat === 'barre' ? 'à venir' : nomCourt(s.nom).replace(/Full Body/i, 'FB');
    return `<button class="jour ${s.etat}" data-d="${s.date}" aria-label="${JOURS[deIso(s.date).getDay()]} : ${esc(lib)}, ${s.etat === 'barre' ? 'pas encore programmée' : s.etat}"><div class="j">${JC[i]}</div><div class="r">${sym}</div><div class="n">${esc(lib)}</div></button>`;
  }).join('');
  $$('#semaine .jour').forEach(b => b.onclick = () => { jourChoisi = b.dataset.d; aller('seance'); });
}
function pesees() {
  // Fusion : historique complet (résumé) + 35 derniers jours en direct
  const m = new Map();
  (R?.poids || []).forEach(([d, kg]) => m.set(d, kg));
  (A?.nutrition?.jours || []).forEach(j => { if (j.kg) m.set(j.date, j.kg); });
  return [...m.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1);
}
function joursNutri() {
  const m = new Map();
  (R?.nutrition || []).forEach(([d, kcal, pas]) => m.set(d, { date: d, kcal, pas }));
  (A?.nutrition?.jours || []).forEach(j => m.set(j.date, { date: j.date, kcal: j.kcal, pas: j.pas, kg: j.kg }));
  return [...m.values()].sort((a, b) => a.date < b.date ? -1 : 1);
}
function dessinerTuiles() {
  const p = pesees(), der = p.filter(x => ecartJours(x[0], AUJ) < 7), av = p.filter(x => { const e = ecartJours(x[0], AUJ); return e >= 7 && e < 14; });
  const m7 = moyenne(der.map(x => x[1])), m14 = moyenne(av.map(x => x[1])), dp = m7 != null && m14 != null ? m7 - m14 : null;
  const n = joursNutri().filter(j => ecartJours(j.date, AUJ) < 7 && ecartJours(j.date, AUJ) >= 0);
  const k7 = moyenne(n.map(j => j.kcal)), p7 = moyenne(n.map(j => j.pas)), cible = R?.cible_kcal || 2450;
  const tend = (R?.poids || []).length ? R.poids[R.poids.length - 1][2] : null;
  const tPoids = dp == null ? '' : (Math.abs(dp) < .1 ? '<span class="s">stable sur 7 jours</span>' : `<span class="s ${dp > 0 ? 'bon' : ''}">${signe(dp)} kg sur 7 jours</span>`);
  const ek = k7 != null ? k7 - cible : null;
  $('#tuiles').innerHTML =
    `<button class="tuile" data-aller="progres" aria-label="Poids moyen"><span class="l">Poids · tendance</span><span class="v">${kg1(tend ?? m7)}<small>kg</small></span>${tPoids}</button>` +
    `<button class="tuile" data-aller="nutrition" aria-label="Calories"><span class="l">Calories · 7 derniers j</span><span class="v">${ent(k7)}</span><span class="s ${ek != null && ek < -150 ? 'mauvais' : ek != null && Math.abs(ek) <= 30 ? 'bon' : ''}">${ek == null ? '' : Math.abs(ek) <= 30 ? 'pile la cible' : (ek > 0 ? '+' : '−') + ent(Math.abs(ek)) + ' kcal vs cible'}</span><div class="jauge"><i style="width:${Math.min(100, (k7 || 0) / cible * 100)}%"></i></div></button>` +
    `<button class="tuile" data-aller="nutrition" aria-label="Pas"><span class="l">Pas · 7 j</span><span class="v">${p7 ? ent(p7) : '–'}</span><span class="s ${p7 >= 15000 ? 'bon' : p7 < 12000 ? 'mauvais' : ''}">${p7 ? (p7 >= 15000 ? 'objectif atteint' : 'objectif 15 k') : ''}</span><div class="jauge"><i style="width:${Math.min(100, (p7 || 0) / 150)}%"></i></div></button>`;
}
function phraseEnergie(e) {
  if (!e || !e.decision) return null;
  const k = e.kcal_moy, c = e.cible_kcal;
  const pk = (pesees().slice(-1)[0] || [0, 70])[1], km = (e.pct_par_mois || 0) * pk / 100, vise = signe(0.005 * pk, 1);
  switch (e.decision) {
    case 'manger_la_cible': return { titre: 'Mange ta cible', cls: 'jaune', txt: `Tu manges ${ent(k)} kcal par jour pour ${ent(c)} visées, et ton poids ne bouge pas. Atteins d'abord ta cible avant de la monter.` };
    case 'monter': return { titre: `Monte à ${ent(e.nouvelle_cible)} kcal`, cls: 'jaune', txt: `Ton poids avance trop lentement pour une prise de muscle (${signe(km, 1)} kg par mois, visé ${vise}). On ajoute ${ent(e.nouvelle_cible - c)} kcal, pas plus.` };
    case 'baisser': return { titre: `Descends à ${ent(e.nouvelle_cible)} kcal`, cls: 'alerte', txt: `Ton poids monte plus vite que prévu (${signe(km, 1)} kg par mois). On retire ${ent(c - e.nouvelle_cible)} kcal.` };
    case 'garder': return { titre: 'On ne touche à rien', cls: 'bon', txt: /pas ont changé/.test(e.raison) ? 'Tes pas ont beaucoup changé : un seul réglage à la fois, on attend une semaine.' : `Ton rythme est bon (${signe(km, 1)} kg par mois). Garde ${ent(c)} kcal.` };
    default: return { titre: 'Encore quelques pesées', cls: '', txt: 'Il faut au moins 20 pesées sur 4 semaines pour calculer ta dépense réelle.' };
  }
}
function dessinerMot() {
  if (!R) return;
  const c = R.coach || {}, l = [], nrj = phraseEnergie(R.energie);
  const manque = c.prevues - c.faites;
  $('#mot-date').textContent = c.semaine ? 'semaine du ' + court(c.semaine) : '';
  if (c.prevues) l.push({ cls: manque <= 0 ? 'bon' : manque === 1 ? '' : 'alerte', t: `<b>${c.faites} séance${c.faites > 1 ? 's' : ''} faite${c.faites > 1 ? 's' : ''} sur ${c.prevues}</b>${manque > 0 ? '. La prochaine compte, pas celles d\'avant.' : ', semaine complète.'}` });
  (c.montees || []).slice(0, 3).forEach(m => l.push({ cls: 'bon', t: nombre(m.poids) ? `<b>${esc(m.exo)}</b> : monte à ${esc(String(m.poids).replace('.', ','))} kg à la prochaine ${esc(nomCourt(m.seance))}.` : `<b>${esc(m.exo)}</b> : objectif atteint, ajoute du lest ou passe à la variante plus dure.` }));
  (c.signaux || []).filter(s => !/neck|wrist|wrsit|poignet/i.test(s.exo)).slice(0, 2).forEach(s => l.push({ cls: 'alerte', t: `<b>${esc(s.exo)}</b> bloque : ${esc(s.raison.replace(/ : à regarder.*/, ''))}. Regarde sommeil et calories avant de toucher au poids.` }));
  if (nrj) l.push({ cls: nrj.cls, t: `<b>${esc(nrj.titre)}.</b> ${esc(nrj.txt)}` });
  const titre = manque > 1 ? 'On repart cette semaine.' : (c.montees || []).length ? 'Ça monte, continue.' : 'Semaine solide.';
  $('#mot').innerHTML = `<div class="tete"><img src="img/avatar.jpg" alt=""></div><div style="flex:1;min-width:0"><div class="ecrit">${titre}</div><ul>${l.map(x => `<li class="${x.cls}">${x.t}</li>`).join('')}</ul></div>`;
}
// Semaine complète = tous les Full Body prévus faits (le reste compte en bonus). Comme la maquette : 1 joker par mois.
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
function serieActuelle(l) {
  let n = 0;
  for (let i = l.length - 1; i >= 0; i--) { if (l[i].encours) continue; if (l[i].complete) n++; else break; }
  return n;
}
function dessinerRegularite() {
  const l = semainesCompletes(); if (!l.length) return;
  const der = l.slice(-12), passees = der.filter(x => !x.encours), n = passees.filter(x => x.complete).length;
  const enCours = l[l.length - 1].encours ? l[l.length - 1] : null;
  $('#regularite').innerHTML = `<div class="serie-semaines"><div class="nb">${n}<small style="font-size:15px;opacity:.6">/${passees.length}</small></div><div><h3>semaines complètes sur les ${passees.length} dernières</h3>
    <p class="petit" style="margin-top:2px">${enCours ? `Cette semaine : ${enCours.fbFait} full body sur ${enCours.fb || '?'}.` : 'Semaine complète = tous tes full body prévus faits.'}</p></div></div>
    <div class="carres" aria-label="12 dernières semaines">${der.map(x => `<i class="${x.encours ? 'encours' : x.complete ? 'plein' : x.fait ? 'moitie' : ''}" title="${court(x.w)}"></i>`).join('')}</div>`;
}

// =====================================================================================
// SÉANCE
// =====================================================================================
// Notation du coach : Rep « 8,7 » = 2 séries ; « 6+2,6+1/7+1 » avec Poids « 17,5/15 » ; « ? » = pas faite.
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

// Objectif « Bats ça » (calculé par Google à partir de tout ton historique)
function objectif(e, nomSeance) {
  const o = R?.objectifs?.[cle(e.nom) + '|' + famille(nomSeance)];
  const av = e.avant ? lireSeries(e.avant.rep, e.avant.poids, e.set).filter(x => fait(x.rep)) : [];
  const avMax = av.length ? Math.max(...av.map(x => repsDe(x.rep))) : null;
  if (o && o.action === 'monter') return { action: 'monter', poids: o.poids, poidsTxt: o.poids_txt || fr(o.poids, 2), reps: null, court: fr(o.poids, 2) + ' kg', grand: 'Monte à ' + (o.poids_txt || fr(o.poids, 2)) + ' kg', note: (o.seuil ? 'Tu as fait ' + o.seuil + ' reps propres sur toutes les séries : le poids monte (règle tirée de ton historique avec ton coach).' : o.raison) };
  if (o && o.reps_vise) return { action: o.action, poids: o.poids, reps: o.reps_vise, court: o.reps_vise + ' reps', grand: 'Bats ça : ' + o.reps_vise + ' reps', note: o.action === 'signaler' ? 'Bloqué depuis 4 séances à ce poids. Vise une rep de plus. Si ça ne passe toujours pas : retire 10 % et remonte en 2 à 3 semaines, ou demande une variante à ton coach. Regarde aussi sommeil et calories.' : 'Le poids montera à ' + fr(o.seuil, 1) + ' reps propres sur toutes les séries.' };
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
  else { SEANCE = null; $('#seance-nom').textContent = ''; $('#fil').innerHTML = ''; $('#seance-resume').textContent = ''; $('#seance-action').innerHTML = ''; $('#liste-exos').innerHTML = '<div class="squelette" style="height:68px"></div><div class="squelette" style="height:68px"></div><div class="squelette" style="height:68px"></div>'; }
  try {
    const frais = await appel('seance', { date });
    garder('seance_' + date, frais);
    if (jourChoisi !== date) return;
    if (!SEANCE) { SEANCE = frais; dessinerSeance(); } else rafraichirSeance(frais);
  } catch (e) { if (!SEANCE) $('#liste-exos').innerHTML = `<div class="vide-etat"><span class="main-ecrite">Pas de réseau.</span>Ta séance s'affichera dès que ça revient.<br><button class="btn second mini" style="margin-top:12px" onclick="chargerSeance(jourChoisi)">Réessayer</button></div>`; }
}
// Les exercices BARRÉS dans la V2.7 (pas encore programmés) ne comptent pas comme travail à faire.
const travailDe = S => S.exercices.map((e, i) => ({ e, i })).filter(x => String(x.e.set).trim() && !x.e.barre);
function dessinerSeance() {
  const S = SEANCE;
  if (!S.trouve) { $('#seance-nom').textContent = ''; $('#fil').innerHTML = ''; $('#seance-action').innerHTML = ''; $('#seance-resume').textContent = ''; $('#liste-exos').innerHTML = '<div class="vide-etat"><span class="main-ecrite">Rien dans la V2.7 ce jour-là.</span>Le coach n\'a peut-être pas encore préparé ce mois.</div>'; return; }
  const T = travailDe(S), nf = T.filter(x => fait(x.e.rep)).length;
  $('#seance-nom').textContent = nomCourt(S.nom) || 'Séance';
  if (S.a_venir) {
    $('#fil').innerHTML = ''; $('#seance-action').innerHTML = ''; $('#seance-resume').textContent = 'Pas encore programmée';
    $('#liste-exos').innerHTML = '<div class="vide-etat"><span class="main-ecrite">Pas encore programmée.</span>Ton coach a barré cette séance dans la V2.7 : il ne l\'a pas encore écrite. Elle apparaîtra ici dès qu\'il l\'aura fait.</div>';
    return;
  }
  if (/rest|repos/i.test(S.nom) || !T.length) {
    const semVide = A && (A.semaine || []).some(x => x.date === S.date) && A.semaine.every(x => x.etat === 'repos' && !x.total);
    $('#fil').innerHTML = ''; $('#seance-action').innerHTML = ''; $('#seance-resume').textContent = '';
    $('#liste-exos').innerHTML = semVide ? '<div class="vide-etat"><span class="main-ecrite">Pas encore écrite.</span>Ton coach n\'a pas encore rempli cette semaine dans la V2.7. Elle apparaîtra ici dès qu\'il l\'aura fait.</div>' : '<div class="vide-etat"><span class="main-ecrite">Jour de repos.</span>Marche, dors, mange ta cible.</div>';
    return;
  }
  $('#fil').innerHTML = T.map(x => `<i class="${fait(x.e.rep) ? 'fait' : ''}"></i>`).join('');
  $('#seance-resume').textContent = nf === T.length ? 'Séance complète : ' + T.length + ' exercices notés.' : nf + ' sur ' + T.length + ' exercices notés';
  const premier = T.find(x => !fait(x.e.rep));
  $('#seance-action').innerHTML = premier ? `<button class="btn principal" style="margin-top:14px" id="b-go">${nf ? 'Continuer · ' + esc(premier.e.nom.replace(/^\+\s*/, '')) : 'Commencer la séance'}</button>` : `<button class="btn second" style="margin-top:14px;width:100%" id="b-go">Voir le bilan de la séance</button>`;
  $('#b-go').onclick = () => premier ? ouvrirExo(premier.i) : ouvrirBilan();
  let num = 0;
  $('#liste-exos').innerHTML = S.exercices.map((e, i) => {
    if (!String(e.set).trim()) return `<div class="ligne-exo echauf"><div class="nom">${esc(e.nom)}</div></div>`;
    if (e.barre) return `<div class="ligne-exo barre"><div class="rond">–</div><div style="min-width:0"><div class="nom">${esc(e.nom.replace(/^\+\s*/, ''))}</div><div class="info">pas encore programmé par ton coach</div></div></div>`;
    num++;
    const ok = fait(e.rep), o = objectif(e, S.nom);
    const objHtml = ok ? `<div class="obj"><b>${esc(e.rep)}</b>${esc(e.poids)} kg</div>` : o ? `<div class="obj">${o.action === 'monter' ? 'monte à' : 'bats ça'}<b>${esc(o.court)}</b></div>` : '';
    return `<button class="ligne-exo ${ok ? 'fini' : ''}" data-i="${i}"><div class="rond">${ok ? '✓' : num}</div><div style="min-width:0"><div class="nom">${esc(e.nom.replace(/^\+\s*/, ''))}</div>
      <div class="info">${esc(e.set)} série${String(e.set).trim() === '1' ? '' : 's'}${e.poids ? ' · ' + esc(e.poids) + ' kg' : ''}${e.rpe ? ' · effort ' + esc(e.rpe) + '/10' : ''}${statutEnvoi(S, e, ok)}</div></div>${objHtml}</button>`;
  }).join('');
  $$('#liste-exos .ligne-exo[data-i]').forEach(b => b.onclick = () => ouvrirExo(+b.dataset.i));
}
$('#jour-moins').onclick = () => { jourChoisi = decaler(jourChoisi, -1); chargerSeance(jourChoisi); };
$('#jour-plus').onclick = () => { jourChoisi = decaler(jourChoisi, 1); chargerSeance(jourChoisi); };

// ---------- Feuille : un exercice à la fois ----------
let feuilleOuverte = false, EXO = null, minuteur = null, finRepos = 0, sauveMinuteur = null;
function ouvrirFeuille() { feuilleOuverte = true; $('#feuille').classList.add('ouverte'); $('#feuille-fond').classList.add('ouverte'); document.body.style.overflow = 'hidden'; }
function fermerFeuille() {
  if (EXO && EXO.modifie) sauverExo(EXO.i);
  feuilleOuverte = false; EXO = null; $('#feuille').classList.remove('ouverte'); $('#feuille-fond').classList.remove('ouverte'); document.body.style.overflow = '';
  if (SEANCE && ecranActuel === 'seance') dessinerSeance();
}
$('#f-fermer').onclick = fermerFeuille; $('#feuille-fond').onclick = fermerFeuille;
document.addEventListener('keydown', e => { if (e.key === 'Escape' && feuilleOuverte) fermerFeuille(); });
// Glisser la poignée vers le bas ferme la feuille (geste iOS)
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
  const txt = d.length ? `<b>${fr(kg, 2)} kg</b> = barre 20 + ${fr(parCote, 2)} kg de chaque côté (${d.map(x => fr(x, 2)).join(' + ')})` : '';
  return `<div class="barre"><svg viewBox="0 0 340 84" aria-hidden="true"><rect x="14" y="39" width="312" height="6" rx="3" fill="var(--encre-3)"/><rect x="104" y="33" width="8" height="18" rx="2" fill="var(--encre-2)"/><rect x="228" y="33" width="8" height="18" rx="2" fill="var(--encre-2)"/>${g}</svg><div class="legende">${txt}</div></div>`;
}
function ouvrirExo(i) {
  const S = SEANCE, e = S.exercices[i], T = travailDe(S), pos = T.findIndex(x => x.i === i);
  const o = objectif(e, S.nom);
  EXO = { i, modifie: false, series: lireSeries(e.rep, e.poids, e.set).map(x => ({ ...x, ok: fait(x.rep) })) };
  // Montée de charge : les séries pas encore faites partent directement au nouveau poids
  if (o?.action === 'monter' && !EXO.series.some(x => x.ok)) EXO.series.forEach(x => { x.poids = o.poidsTxt || fr(o.poids, 2); });
  const av = e.avant ? `<div class="avant">la semaine dernière<b>${esc(e.avant.rep)}</b>${esc(e.avant.poids)} kg</div>` : '';
  const bats = o ? `<div class="bats ${o.action}"><div><div class="t">${o.action === 'monter' ? 'Objectif du jour' : o.action === 'signaler' ? 'Objectif du jour · à surveiller' : 'Objectif du jour'}</div><div class="v">${esc(o.grand)}</div>${o.action !== 'garder' && o.note ? `<div class="note">${esc(o.note)}</div>` : ''}</div>${av}</div>`
    : (av ? `<div class="bats"><div><div class="t">Objectif du jour</div><div class="v">Fais mieux qu'avant</div></div>${av}</div>` : '');
  const kg = nombre(String(e.poids).split('/')[0]);
  const barre = kg && kg > 20 && BARRE.test(e.nom) && !PAS_BARRE.test(e.nom) ? dessinBarre(o?.action === 'monter' ? o.poids : kg) : '';
  const cibleReps = o?.reps || '';
  $('#f-etape').textContent = 'Exercice ' + (pos + 1) + ' sur ' + T.length;
  $('#f-defile').innerHTML = `<h2 class="exo-titre">${esc(e.nom.replace(/^\+\s*/, ''))}</h2>
    <div>${e.set ? `<span class="pastille">${esc(e.set)} série${String(e.set).trim() === '1' ? '' : 's'}</span>` : ''}${e.rpe ? `<span class="pastille">effort ${esc(e.rpe)}/10</span>` : ''}${e.repos ? `<span class="pastille">repos ${esc(e.repos)}</span>` : ''}${e.objectif ? `<span class="pastille">${esc(e.objectif)}</span>` : ''}</div>
    ${bats}${barre}
    <div class="series-tete"><span>#</span><span>Reps</span><span>Kg</span><span>✓</span></div>
    <div id="f-series"></div>
    <button class="btn second mini ajout-serie" id="f-ajout">+ Ajouter une série</button>
    <div class="champ-libre"><input id="f-rpe" inputmode="decimal" placeholder="Effort /10" value="${esc(e.rpe && fait(e.rep) ? e.rpe : '')}" aria-label="RPE ressenti"><textarea id="f-rem" rows="1" placeholder="Remarque (réglage, sensations…)" aria-label="Remarque">${esc(e.remarque)}</textarea></div>
    <p class="aide-effort"><b>Effort /10</b> = combien de reps il te restait. <b>10</b> : plus une seule possible · <b>9</b> : encore 1 · <b>8</b> : encore 2 · <b>7</b> : encore 3.</p>
    ${e.remarque && !fait(e.rep) ? '' : ''}<div class="etat-envoi" id="f-etat"></div>`;
  dessinerSeriesExo(cibleReps, o);
  $('#f-ajout').onclick = () => { const d = EXO.series[EXO.series.length - 1]; EXO.series.push({ rep: '?', poids: d ? d.poids : '', g: d ? d.g : 0, ok: false }); EXO.modifie = true; dessinerSeriesExo(cibleReps, o); };
  ['#f-rpe', '#f-rem'].forEach(s => $(s).addEventListener('input', () => { EXO.modifie = true; }));
  // Pied : repos + suivant
  const suiv = T[pos + 1];
  $('#f-suivant-t').textContent = suiv ? 'ENSUITE' : 'DERNIER EXERCICE';
  $('#f-suivant-n').textContent = suiv ? suiv.e.nom.replace(/^\+\s*/, '') : 'Terminer la séance';
  $('#f-suivant').onclick = () => { sauverExo(i); if (suiv) ouvrirExo(suiv.i); else { fermerFeuille(); ouvrirBilan(); } };
  EXO.cleRepos = 'repos_' + e.nom.replace(/^\+\s*/, '').toLowerCase();
  EXO.repos = lire(EXO.cleRepos) || repEnSec(e.repos);
  majRepos();
  $('#f-repos').onclick = () => finRepos > Date.now() ? arreterRepos() : lancerRepos();
  $('#f-defile').scrollTop = 0;
  ouvrirFeuille();
}
function dessinerSeriesExo(cibleReps, o) {
  const e = SEANCE.exercices[EXO.i];
  const avant = e.avant ? lireSeries(e.avant.rep, e.avant.poids, e.set) : [];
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
      // Une charge changée se recopie dans les séries suivantes pas encore faites
      EXO.series.forEach((y, m) => { if (m > k && !y.ok) { y.poids = x.poids; const inp = $$('#f-series .in-kg')[m]; if (inp) inp.value = x.poids; } });
    });
    l.querySelector('.valider').onclick = () => {
      if (x.ok) { x.ok = false; x.rep = '?'; EXO.modifie = true; dessinerSeriesExo(cibleReps, o); return; }
      const inp = l.querySelector('.in-rep'), kgInp = l.querySelector('.in-kg');
      if (!inp.value.trim()) {
        if (!inp.placeholder) { inp.focus(); toast('Note le nombre de reps'); return; }
        inp.value = inp.placeholder; x.rep = inp.placeholder; EXO.modifie = true; l.classList.add('pre');
        toast('Tu as fait ' + inp.placeholder + ' reps ? Touche ✓ encore pour valider, ou corrige.'); return;
      }
      const r = inp.value.trim();
      x.rep = r.replace(/\s/g, ''); x.poids = (kgInp.value.trim() || x.poids).replace('.', ','); x.ok = true; EXO.modifie = true;
      const av = avant[k] && fait(avant[k].rep) ? avant[k] : null;
      const record = av && ((nombre(x.poids) || 0) > (nombre(av.poids) || 0) || ((nombre(x.poids) || 0) === (nombre(av.poids) || 0) && repsDe(x.rep) > repsDe(av.rep)));
      dessinerSeriesExo(cibleReps, o);
      const defaire = () => { x.ok = false; x.rep = '?'; EXO.modifie = true; arreterRepos(); dessinerSeriesExo(cibleReps, o); sauverExo(EXO.i, true); };
      if (record) { $$('#f-series .serie')[k]?.classList.add('record'); toast('Mieux que la semaine dernière : ' + x.rep + ' × ' + x.poids + ' kg', defaire); vibrer([30, 40, 30]); }
      else { toast('Série ' + (k + 1) + ' notée : ' + x.rep + ' × ' + x.poids + ' kg', defaire); vibrer(20); }
      sauverExo(EXO.i, true);
      if (EXO.series.some(y => !y.ok)) lancerRepos();
    };
  });
}
async function sauverExo(i, silencieux) {
  const S = SEANCE, e = S.exercices[i], ex = EXO && EXO.i === i ? EXO : null;
  if (!ex) return;
  const series = ex.series.map(x => ({ rep: x.ok ? x.rep : '?', poids: x.poids, g: x.g }));
  const { rep, poids } = ecrireSeries(series, e.poids);
  const rpe = $('#f-rpe')?.value.trim() || '', rem = $('#f-rem')?.value || '';
  const envoi = { date: S.date, ligne: e.ligne, nom: e.nom, rep, poids, remarque: rem };
  if (rpe) envoi.rpe = rpe;
  if (rep === e.rep && poids === e.poids && rem === (e.remarque || '') && (!rpe || rpe === e.rpe)) { ex.modifie = false; return; }
  Object.assign(e, { rep, poids, remarque: rem }); if (rpe) e.rpe = rpe;
  garder('seance_' + S.date, S); ex.modifie = false;
  const etat = $('#f-etat'); if (etat) { etat.className = 'etat-envoi'; etat.textContent = 'Enregistrement…'; }
  clearTimeout(sauveMinuteur);
  try {
    const r = await appel('ecrire', envoi);
    if (r.exercice) Object.assign(e, r.exercice);
    garder('seance_' + S.date, S);
    if ($('#f-etat') && EXO && EXO.i === i) { $('#f-etat').className = 'etat-envoi ok'; $('#f-etat').textContent = DEMO ? 'Mode exemple : rien n\'est écrit' : '✓ Écrit dans la V2.7'; sauveMinuteur = setTimeout(() => { if ($('#f-etat')) $('#f-etat').textContent = ''; }, 2500); }
  } catch (err) {
    if (/refuse|introuvable|change|reconnue|branché/.test(err.message)) { if ($('#f-etat')) { $('#f-etat').className = 'etat-envoi err'; $('#f-etat').textContent = err.message; } }
    else { const f = file().filter(x => !(x.date === envoi.date && x.ligne === envoi.ligne)); f.push(envoi); ecrireFile(f); if ($('#f-etat')) { $('#f-etat').className = 'etat-envoi err'; $('#f-etat').textContent = 'Pas de réseau : gardé dans le téléphone, envoi dès que ça revient.'; } }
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
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { } finRepos = Date.now() + (EXO?.repos || 120) * 1000; clearInterval(minuteur); minuteur = setInterval(majRepos, 250); majRepos(); }
function ajusterRepos(d) {
  if (!EXO) return;
  if (finRepos > Date.now()) { finRepos = Math.max(Date.now() + 5000, finRepos + d * 1000); majRepos(); return; }
  EXO.repos = Math.min(600, Math.max(30, (EXO.repos || 120) + d)); garder(EXO.cleRepos, EXO.repos); majRepos();
  toast('Repos de cet exercice : ' + Math.floor(EXO.repos / 60) + ':' + String(EXO.repos % 60).padStart(2, '0') + ' (retenu)');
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
  let series = 0, records = [], plus = 0, comp = [], tonnage = 0;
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
    else if (kg === kgA) { plus += tot - totA; if (tot > totA) records.push(`${nom} · ${tot - totA > 1 ? '+' + (tot - totA) + ' reps' : '+1 rep'}`); comp.push({ nom, d: tot === totA ? '=' : (tot > totA ? '+' : '−') + Math.abs(tot - totA) + ' rep' + (Math.abs(tot - totA) > 1 ? 's' : ''), cls: tot > totA ? 'bon' : tot < totA ? 'mauvais' : '' }); }
    else comp.push({ nom, d: '−' + fr(kgA - kg, 2) + ' kg', cls: 'mauvais' });
  });
  $('#f-etape').textContent = nomCourt(S.nom);
  $('#f-defile').innerHTML = `<div class="bravo"><img class="perso-fin" src="img/perso-detoure.png" alt=""><h2>Séance <span class="surligne">validée</span></h2>
    <p class="petit">${esc(joli(S.date))} · ${DEMO ? 'mode exemple' : 'écrite dans ta V2.7'}</p></div>
    <div class="chiffres3"><div><b>${records.length}</b><span>record${records.length > 1 ? 's' : ''}</span></div><div><b>${series}</b><span>séries</span></div><div><b>${ent(tonnage)}</b><span>kg soulevés</span></div></div>
    ${comp.length ? `<div class="carte"><h3>Comparé à la semaine dernière</h3><div class="liste">${comp.map(c => `<div class="l"><span>${esc(c.nom)}</span><span class="d ${c.cls}">${esc(c.d)}</span></div>`).join('')}</div></div>` : ''}`;
  const proch = (A?.semaine || []).find(x => x.date > S.date && x.etat !== 'repos' && x.etat !== 'barre');
  if (proch) $('#f-defile').insertAdjacentHTML('beforeend', `<p class="petit" style="text-align:center;margin:14px 0 8px">Prochaine séance : <b>${esc(nomCourt(proch.nom))}</b>, ${JOURS[deIso(proch.date).getDay()]}.</p>`);
  ['#f-repos', '#f-ajuste'].forEach(q => $(q).classList.add('cache'));
  $('#f-suivant-t').textContent = 'TERMINÉ'; $('#f-suivant-n').textContent = 'Retour à aujourd\'hui';
  $('#f-suivant').onclick = () => { ['#f-repos', '#f-ajuste'].forEach(q => $(q).classList.remove('cache')); fermerFeuille(); aller('accueil'); };
  $('#f-fermer').onclick = () => { ['#f-repos', '#f-ajuste'].forEach(q => $(q).classList.remove('cache')); $('#f-fermer').onclick = fermerFeuille; fermerFeuille(); };
  EXO = null; ouvrirFeuille();
  if (records.length) vibrer([30, 50, 30, 50, 60]);
}

// =====================================================================================
// GRAPHIQUES (SVG faits main, glisser le doigt pour lire une valeur)
// =====================================================================================
function graphe(svg, o) {
  // o : { pts:[[x(jour), y]], ligne:[[x,y]], barres:[[x,y,cls]], cible, min, max, etiquettes:[[x,txt]], format, bulle }
  const W = 340, H = +svg.getAttribute('viewBox').split(' ')[3], pad = { h: 10, b: 20, g: 0, d: 34 };
  const xs = [...(o.pts || []), ...(o.ligne || []), ...(o.barres || [])].map(p => p[0]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs) || 1;
  const ys = [...(o.pts || []), ...(o.ligne || []), ...(o.barres || [])].map(p => p[1]).concat(o.cible != null ? [o.cible] : []);
  let y0 = o.min ?? Math.min(...ys), y1 = o.max ?? Math.max(...ys); if (y1 - y0 < 1e-9) { y0 -= 1; y1 += 1; }
  const marge = (y1 - y0) * .08; if (o.min == null) y0 -= marge; if (o.max == null) y1 += marge;
  const X = x => pad.g + (x - x0) / ((x1 - x0) || 1) * (W - pad.g - pad.d), Y = y => pad.h + (1 - (y - y0) / (y1 - y0)) * (H - pad.h - pad.b);
  // Graduations « rondes » (73,5 · 74 · 74,5 ; 2 000 · 2 250 · 2 500…)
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
  const lireX = ev => { const r = svg.getBoundingClientRect(); const px = (ev.clientX - r.left) / r.width * W; let best = ref[0], bd = 1e9; ref.forEach(p => { const d = Math.abs(X(p[0]) - px); if (d < bd) { bd = d; best = p; } }); return best; };
  const montrer = ev => { const p = lireX(ev); $('#' + svg.id + '-c').setAttribute('x1', X(p[0])); $('#' + svg.id + '-c').setAttribute('x2', X(p[0])); $('#' + svg.id + '-p').setAttribute('cx', X(p[0])); $('#' + svg.id + '-p').setAttribute('cy', Y(p[1])); $('#' + svg.id + '-p').setAttribute('opacity', 1); o.bulle(p); };
  svg.onpointerdown = e => { montrer(e); svg.setPointerCapture?.(e.pointerId); };
  svg.onpointermove = e => { if (e.buttons || e.pointerType === 'mouse') montrer(e); };
}
const jourNum = d => Math.round(deIso(d) / 864e5);
const deJourNum = n => iso(new Date(n * 864e5));

// =====================================================================================
// PROGRÈS
// =====================================================================================
let periode = 90, vueP = 'face';
$$('#pp-periode button').forEach(b => b.onclick = () => { periode = +b.dataset.j; $$('#pp-periode button').forEach(x => x.classList.toggle('actif', x === b)); dessinerPoids(); });
function dessinerProgres() {
  if (!R) { $('#p-force').innerHTML = '<div class="squelette" style="height:130px"></div><div class="squelette" style="height:130px"></div>'; return; }
  const p = R.poids || []; if (p.length) $('#progres-sous').textContent = 'Depuis ' + MOIS[deIso(p[0][0]).getMonth()] + ' ' + deIso(p[0][0]).getFullYear();
  dessinerPoids(); dessinerForce(); dessinerTours(); dessinerPhotos(); dessinerRegulProgres();
}
function dessinerPoids() {
  const tout = R?.poids || []; if (!tout.length) return;
  const debut = periode ? decaler(AUJ, -periode) : tout[0][0];
  const l = tout.filter(x => x[0] >= debut);
  const der = l[l.length - 1], prem = l[0], d = der[2] - prem[2];
  $('#pp-valeur').innerHTML = kg1(der[2]) + '<span class="u">kg</span>';
  const txtP = periode === 30 ? 'en 1 mois' : periode === 90 ? 'en 3 mois' : periode === 365 ? 'en 1 an' : 'depuis le début';
  $('#pp-delta').className = 'delta ' + (Math.abs(d) < .2 ? 'neutre' : 'bon'); $('#pp-delta').textContent = signe(d) + ' kg ' + txtP;
  const etiq = [[jourNum(l[0][0]), court(l[0][0])], [jourNum(der[0]), court(der[0])]];
  if (l.length > 20) { const m = l[Math.floor(l.length / 2)]; etiq.splice(1, 0, [jourNum(m[0]), periode && periode <= 90 ? court(m[0]) : moisAn(m[0])]); }
  graphe($('#pp-graphe'), {
    pts: l.map(x => [jourNum(x[0]), x[1]]), ligne: l.map(x => [jourNum(x[0]), x[2]]), etiquettes: etiq,
    bulle: p => { const x = l.find(y => jourNum(y[0]) === p[0]); $('#pp-bulle').innerHTML = `${esc(joli(x[0]))} : pesée <b>${kg1(x[1])} kg</b>, tendance <b>${kg1(x[2])} kg</b>`; }
  });
  $('#pp-bulle').innerHTML = 'Ligne = tendance (moyenne lissée), points = pesées du matin. <b>Glisse le doigt</b> pour lire.';
}
// Exercices montrés : les gros mouvements encore au programme, puis les plus suivis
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
  $('#p-force').innerHTML = l.map((x, i) => {
    const pts = x.points, der = pts[pts.length - 1], il3 = decaler(der[0], -91);
    const recent = Math.max(...pts.slice(-3).map(forceDe));
    const ancien = pts.filter(p => p[0] <= il3); const base = ancien.length ? Math.max(...ancien.slice(-3).map(forceDe)) : null;
    const pct = base ? (recent / base - 1) * 100 : null;
    const bloque = Object.entries(R.objectifs || {}).some(([k, o]) => k.split('|')[0] === x.k && o.action === 'signaler');
    const an = pts.filter(p => p[0] >= decaler(AUJ, -365));
    const ys = an.map(forceDe), mn = Math.min(...ys), mx = Math.max(...ys);
    const sp = an.map((p, j) => `${(j / Math.max(1, an.length - 1) * 100).toFixed(1)},${(30 - (forceDe(p) - mn) / ((mx - mn) || 1) * 26).toFixed(1)}`).join(' ');
    return `<button class="force" data-k="${esc(x.k)}"><span class="n">${esc(x.nom)}</span><span class="v">${fr(der[1], 2)}<small> kg × ${der[2]}</small></span>
      <span class="d ${bloque ? 'mauvais' : pct == null ? 'neutre' : pct > 1 ? 'bon' : pct < -1 ? 'mauvais' : 'neutre'}">${bloque ? 'stable depuis 4 séances' : pct == null ? x.n + ' séances' : (pct >= 0 ? '+' : '−') + fr(Math.abs(pct), 0) + ' % de force en 3 mois'}</span>
      <svg viewBox="0 0 100 32" preserveAspectRatio="none"><polyline fill="none" stroke="var(--encre)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" points="${sp}"/></svg></button>`;
  }).join('') || '<p class="petit">Pas encore assez de séances notées.</p>';
  $$('#p-force .force').forEach(b => b.onclick = () => ouvrirDetailExo(b.dataset.k));
}
function ouvrirDetailExo(k) {
  const x = R.exercices[k], pts = x.points;
  $('#f-etape').textContent = 'Progrès'; EXO = null;
  const lignes = pts.slice().reverse().slice(0, 30);
  $('#f-defile').innerHTML = `<h2 class="exo-titre">${esc(x.nom)}</h2>
    <p class="petit" style="margin-top:4px">${pts.length} séances depuis le ${esc(joli(pts[0][0]))}. Record de charge : <b>${fr(x.record_kg, 2)} kg</b>${x.record_e1rm ? ` · meilleure force estimée : <b>${fr(x.record_e1rm, 1)} kg</b> (le ${esc(court(x.record_date))})` : ''}.</p>
    <div class="carte"><div class="etiquette">Force estimée (charge × reps)</div><svg class="graphe" id="d-graphe" viewBox="0 0 340 170" preserveAspectRatio="none" style="height:170px;margin-top:8px"></svg><div class="bulle-graphe" id="d-bulle">Glisse le doigt pour lire une séance.</div></div>
    <div class="carte"><h3>Séance par séance</h3><table class="tableau"><tr><th>Jour</th><th>Charge</th><th>Reps</th><th>Force</th></tr>${lignes.map(p => `<tr><td>${esc(court(p[0]))} ${deIso(p[0]).getFullYear() !== new Date().getFullYear() ? deIso(p[0]).getFullYear() : ''}</td><td>${fr(p[1], 2)} kg</td><td>${p[2]}</td><td>${p[3] ? fr(p[3], 1) : '–'}</td></tr>`).join('')}</table></div>`;
  ['#f-repos', '#f-ajuste'].forEach(q => $(q).classList.add('cache'));
  $('#f-suivant-t').textContent = 'FERMER'; $('#f-suivant-n').textContent = 'Retour aux progrès';
  $('#f-suivant').onclick = () => { ['#f-repos', '#f-ajuste'].forEach(q => $(q).classList.remove('cache')); fermerFeuille(); };
  $('#f-fermer').onclick = () => { ['#f-repos', '#f-ajuste'].forEach(q => $(q).classList.remove('cache')); $('#f-fermer').onclick = fermerFeuille; fermerFeuille(); };
  ouvrirFeuille();
  requestAnimationFrame(() => graphe($('#d-graphe'), {
    pts: pts.map(p => [jourNum(p[0]), forceDe(p)]), ligne: lisser(pts.map(p => [jourNum(p[0]), forceDe(p)])),
    etiquettes: [[jourNum(pts[0][0]), moisAn(pts[0][0])], [jourNum(pts[pts.length - 1][0]), moisAn(pts[pts.length - 1][0])]],
    bulle: q => { const p = pts.reduce((m, y) => Math.abs(jourNum(y[0]) - q[0]) < Math.abs(jourNum(m[0]) - q[0]) ? y : m, pts[0]); $('#d-bulle').innerHTML = `${esc(joli(p[0]))} : <b>${fr(p[1], 2)} kg × ${p[2]}</b>${p[3] ? ' · force ' + fr(p[3], 1) + ' kg' : ''}`; }
  }));
}
function lisser(l, a = .25) { let v = null; return l.map(([x, y]) => { v = v == null ? y : v + a * (y - v); return [x, v]; }); }
const TOURS = [['bras', 'Bras', 1], ['epaules', 'Épaules', 1], ['poitrine', 'Poitrine', 1], ['cuisses', 'Cuisses', 1], ['mollets', 'Mollets', 1], ['taille', 'Taille', -1], ['cou', 'Cou', 1], ['avant_bras', 'Avant-bras', 1]];
function dessinerTours() {
  const M = (R?.mensurations || []).filter(m => m.date <= AUJ); if (!M.length) { $('#p-tours').innerHTML = '<p class="petit">Pas encore de mensurations.</p>'; return; }
  const der = M[M.length - 1]; $('#p-tours-date').textContent = 'dernier bilan : ' + court(der.date);
  // Référence : le point bas de la sèche (bilan du poids le plus léger) quand il existe, sinon le premier bilan
  // Référence : le bilan le plus proche de ton poids le plus bas (fin de sèche), sinon le premier
  const P = R?.poids || [], bas = P.length ? P.reduce((m, x) => x[2] < m[2] ? x : m, P[0])[0] : null;
  const ref = bas ? M.slice(0, -1).reduce((m, x) => Math.abs(ecartJours(x.date, bas)) < Math.abs(ecartJours(m.date, bas)) ? x : m, M[0]) : M[0];
  $('#p-tours').innerHTML = `<p class="petit">Au mètre ruban, comparé au <b>${esc(court(ref.date))} ${deIso(ref.date).getFullYear()}</b> (ton poids le plus bas). Trait rouge = aujourd'hui, trait gris = alors.</p>` +
    TOURS.filter(([k]) => der[k] != null).map(([k, nom, sens]) => {
      const hist = M.filter(m => m[k] != null).map(m => m[k]), v = der[k], r = ref[k] ?? hist[0];
      const mn = Math.floor(Math.min(...hist) - 1), mx = Math.ceil(Math.max(...hist) + 1), pos = x => (x - mn) / (mx - mn) * 100;
      const d = v - r, cls = Math.abs(d) < .3 ? 'neutre' : (d * sens > 0 ? 'bon' : 'mauvais');
      return `<div class="ruban"><div class="tete"><span style="font-weight:650">${nom}</span><span><b>${fr(v)} cm</b> <span class="delta ${cls}" style="margin-left:4px">${signe(d)} cm</span></span></div>
        <div class="bande" role="img" aria-label="${nom} ${fr(v)} centimètres"><i class="marque-r avant" style="left:${pos(r)}%"></i><i class="marque-r" style="left:${pos(v)}%"></i></div>
        <div class="echelle"><span>${mn} cm</span><span>${mx} cm</span></div></div>`;
    }).join('');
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
  if (!dates.length) { $('#p-photos').innerHTML = `<p class="petit">${DEMO ? 'Pas de photos en mode exemple : tes vraies photos de bilan s\'affichent ici, côte à côte.' : 'Pas encore de photos de bilan.'}</p>`; return; }
  if (!sessionStorage.getItem('naab_photos')) {
    $('#p-photos').innerHTML = `<p class="petit">${dates.length} bilans photo, du ${esc(court(dates[0]))} ${deIso(dates[0]).getFullYear()} au ${esc(court(dates[dates.length - 1]))} ${deIso(dates[dates.length - 1]).getFullYear()}. Elles restent sur ton Drive et ne s'affichent que si tu le demandes.</p><button class="btn second" style="width:100%;margin-top:12px" id="ph-voir">Voir mes photos avant / après</button>`;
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
  $('#p-regul').innerHTML = `<div class="duo" style="margin-top:0"><div style="box-shadow:none;background:var(--carte-2)"><span>séances en ${AUJ.slice(0, 4)}</span><b>${an}</b></div><div style="box-shadow:none;background:var(--carte-2)"><span>semaines complètes en ${AUJ.slice(0, 4)}</span><b>${n}</b></div></div>
    <div class="calendrier" aria-label="Une case par semaine, plus foncée quand tu as fait plus de séances">${l.map(x => { const r = x.tot ? x.fait / x.tot : 0; return `<i class="${r >= 1 ? 'n3' : r >= .66 ? 'n2' : r > 0 ? 'n1' : ''}" title="semaine du ${court(x.w)} : ${x.fait}/${x.tot}"></i>`; }).join('')}</div>
    <p class="petit" style="margin-top:8px">Une case = une semaine. Plus elle est foncée, plus tu as fait de séances prévues.</p>`;
}

// =====================================================================================
// NUTRITION
// =====================================================================================
function dessinerNutrition() {
  const e = R?.energie, nrj = phraseEnergie(e);
  if (nrj) {
    $('#n-decision').innerHTML = `<div class="etiquette">Décision de la semaine</div><div class="quoi"><span class="surligne">${esc(nrj.titre)}</span></div><p class="pourquoi">${esc(nrj.txt)}</p>
      <p class="petit" style="margin-top:8px">Calculé sur tes ${e.pesees} pesées et tes calories du ${esc(court(e.du))} au ${esc(court(e.au))} : on regarde la moyenne, pas un jour isolé. C'est un calcul de l'appli, ton coach nutrition garde le dernier mot.</p>`;
    $('#n-sous').textContent = 'Du ' + court(e.du) + ' au ' + court(e.au);
    const pk = (pesees().slice(-1)[0] || [0, 70])[1], kgMois = e.pct_par_mois != null ? e.pct_par_mois * pk / 100 : null;
    $('#n-duo').innerHTML = `<div><span>Ton corps brûle environ</span><b>${ent(e.depense)}<small> kcal/j</small></b><span>calculé avec ce que tu manges et l'évolution de ton poids</span></div>
      <div><span>Ton poids bouge de (4 sem.)</span><b>${kgMois != null ? signe(kgMois, 1) : '–'}<small> kg/mois</small></b><span>visé en prise de muscle : ${signe(0.005 * pk, 1)} kg/mois</span></div>`;
  }
  const j = joursNutri().filter(x => e?.du ? x.date >= e.du && x.date <= e.au : ecartJours(x.date, AUJ) < 28 && x.date <= AUJ), cible = R?.cible_kcal || 2450;
  $('#n-kcal-cible').textContent = 'cible ' + ent(cible) + ' kcal';
  const kc = j.filter(x => x.kcal);
  if (kc.length) graphe($('#n-kcal'), { barres: kc.map(x => [jourNum(x.date), x.kcal, x.kcal < cible - 100 ? 'sous' : '']), cible, min: Math.min(1500, ...kc.map(x => x.kcal)) - 100, format: v => ent(v),
    etiquettes: [[jourNum(kc[0].date), court(kc[0].date)], [jourNum(kc[kc.length - 1].date), court(kc[kc.length - 1].date)]],
    bulle: p => { const x = kc.find(y => jourNum(y.date) === p[0]); $('#n-kcal-bulle').innerHTML = `${esc(joli(x.date))} : <b>${ent(x.kcal)} kcal</b> (${x.kcal >= cible ? '+' : '−'}${ent(Math.abs(x.kcal - cible))} vs cible)`; } });
  $('#n-kcal-bulle').innerHTML = kc.length ? `Moyenne du ${esc(court(kc[0].date))} au ${esc(court(kc[kc.length - 1].date))} : <b>${ent(e?.kcal_moy ?? moyenne(kc.map(x => x.kcal)))} kcal</b> par jour. Les barres grises sont sous la cible.` : 'Pas de calories notées.';
  const ps = j.filter(x => x.pas);
  if (ps.length) graphe($('#n-pas'), { barres: ps.map(x => [jourNum(x.date), x.pas, x.pas < 15000 ? 'sous' : '']), cible: 15000, min: 0, format: v => fr(v / 1000, 0) + 'k',
    etiquettes: [[jourNum(ps[0].date), court(ps[0].date)], [jourNum(ps[ps.length - 1].date), court(ps[ps.length - 1].date)]],
    bulle: p => { const x = ps.find(y => jourNum(y.date) === p[0]); $('#n-pas-bulle').innerHTML = `${esc(joli(x.date))} : <b>${ent(x.pas)} pas</b>`; } });
  $('#n-pas-bulle').innerHTML = ps.length ? `Moyenne : <b>${ent(moyenne(ps.map(x => x.pas)))} pas</b> par jour.` : 'Pas de pas notés.';
  const pd = new Map(pesees());
  $('#n-tableau').innerHTML = '<tr><th>Jour</th><th>Poids</th><th>Kcal</th><th>Pas</th></tr>' + j.slice().reverse().slice(0, 14).map(x =>
    `<tr><td>${esc(JOURS[deIso(x.date).getDay()].slice(0, 3))}. ${esc(court(x.date))}</td><td>${pd.get(x.date) ? kg1(pd.get(x.date)) : '–'}</td><td class="${x.kcal && x.kcal < cible - 100 ? 'sous' : ''}">${x.kcal ? ent(x.kcal) : '–'}</td><td class="${x.pas >= 15000 ? 'ok' : ''}">${x.pas ? ent(x.pas) : '–'}</td></tr>`).join('');
}

// =====================================================================================
// RÉGLAGES, BRANCHEMENT, QR
// =====================================================================================
function dessinerReglages() {
  const r = reglages();
  $('#r-etat').innerHTML = DEMO ? 'Mode exemple : données inventées, rien n\'est lu ni écrit. <button class="lien" id="r-quitter-demo" style="color:var(--bleu);font-weight:600">Quitter le mode exemple</button>' : r.url ? '✓ Branché sur ton script Google. Ta phrase secrète reste dans ce téléphone.' : 'Pas encore branché.';
  $('#r-quitter-demo') && ($('#r-quitter-demo').onclick = () => { sessionStorage.removeItem('naab_demo'); location.replace(location.pathname); });
  $('#r-url').value = r.url; $('#r-jeton').value = r.jeton;
  $('#r-donnees').textContent = (A?.lu_le ? 'Semaine lue à ' + new Date(A.lu_le).toLocaleString('fr-FR', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) + '. ' : '') + (R?.genere_le ? 'Historique recalculé par Google le ' + new Date(R.genere_le).toLocaleString('fr-FR', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) + ' (toutes les 2 h).' : '');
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
  } catch (e) { m.className = 'msg err'; m.textContent = 'Caméra impossible à ouvrir : autorise-la quand l\'iPhone le demande, puis réessaie.'; return; }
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
        arreterScan(); m.className = 'msg ok'; m.textContent = 'Branché. Chargement de tes données…'; vibrer(60);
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
// DÉMARRAGE
// =====================================================================================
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
if ('serviceWorker' in navigator && !DEMO_LOCAL()) navigator.serviceWorker.register('sw.js');
function DEMO_LOCAL() { return /^(127\.|localhost)/.test(location.hostname) && PARAMS.has('nosw'); }
