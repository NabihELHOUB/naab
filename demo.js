'use strict';
/* Mode exemple (?demo) : données inventées mais réalistes, pour essayer l'appli sans compte et pour les tests.
   Rien n'est lu ni écrit ailleurs : « ecrire » et « ecrire_objectifs » ne modifient que la mémoire locale. */
const DEMO_API = (function () {
  let graine = 7;
  const alea = () => { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; };
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const jour = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
  const AUJ = jour(0), dow = (new Date().getDay() + 6) % 7; // 0 = lundi
  const lundi = n => jour(-dow + n);

  const ciblesDemo = { kcal: 2450, pas: 10000, macros: { p: 179, g: 256, l: 79 } };

  // Programme type sur la semaine (toujours une séance prête aujourd'hui + une séance barrée à venir en démo)
  const PROG = ['Full Body 1', 'Repos', 'Full Body 2', 'Renfo + Thai', 'Full Body 3', 'Repos', 'Repos'];
  if (PROG[dow] === 'Repos') { PROG[dow] = 'Full Body 2'; if (dow !== 2) PROG[2] = 'Repos'; }
  const idxBarre = dow < 4 ? 4 : (dow < 6 ? 6 : -1);
  if (idxBarre === 6) PROG[6] = 'Full Body 3';

  const EXOS = {
    'Full Body 1': [['Mobilité hanches', '', '', ''], ['Squat', 3, 8, 82.5, '2:30'], ['Tempo Bench', 3, 8, 67.5, '2:30'], ['Traction Pronation', 3, 10, 0, '2:00'], ['RDL', 3, 10, 90, 'Superset'], ['+ Élévations latérales halt.', 3, 14, 10, '1:00']],
    'Full Body 2': [['Échauffement épaules', '', '', ''], ['Front Squat', 3, 8, 65, '2:30', { video: true }], ['Ad Press', 3, 9, 47.5, '2:00'], ['Row Machine', 2, 12, 75, '2:00', { plus: true }], ['Soko Curl', 2, 12, 30, 'Superset'], ['+ French Press poulie', 2, 12, 45, '2-3min']],
    'Full Body 3': [['Mobilité', '', '', ''], ['Squat', 3, 6, 87.5, '3:00'], ['Bench Press', 3, 7, 75, '2:30'], ['Rowing haltère', 3, 10, 32, '1:30'], ['Dips', 3, 10, 0, '1:30'], ['Leg curl machine', 3, 12, 45, '1:00']],
    'Renfo + Thai': [['Gainage', 3, '45 s', 0, '1:00'], ['Wrist Curl', 3, 15, 20, '1:00'], ['Neck rotation', 2, 15, 0, '0:45'], ['SEANCE BOXE THAI ', '', '', '']]
  };
  const seance = (date, nom, etat) => {
    let l = EXOS[nom];
    const bas = { ligne: 40, sommeil: 'Sommeil :', kcal: date < AUJ ? 'Kcal : 2410' : 'Kcal : ', pas: date < AUJ ? 'Nbr de pas : 11200' : 'Nbr de pas :', fatigue: 'Fatigue :', heures: null };
    if (!l) return { date, trouve: true, nom, exercices: [], total: 0, faites: 0, bas, changements: [] };
    // En démo, la séance du jour a aussi sa ligne boxe (pour voir les boutons « Faite / Pas y allé »).
    if (date === AUJ && !l.some(x => /boxe/i.test(x[0]))) l = [...l, ['SEANCE BOXE THAI ', '', '', '']];
    const barre = etat === 'barre', passe = etat === 'fait', partiel = etat === 'partiel';
    const ex = l.map(([n, set, rep, kg, repos, opt = {}], i) => {
      if (!set && /boxe/i.test(n)) return { ligne: 10 + i, nom: n, echauffement: false, set: '', rep: '', poids: '', rpe: '', repos: '', objectif: '', remarque: date < AUJ ? '✓ Faite · 1 h · Technique' : '', barre, avant: null, boxe: true, statut_boxe: date < AUJ ? 'faite' : '', type_boxe: date < AUJ ? 'technique' : '' };
      if (!set) return { ligne: 10 + i, nom: n, echauffement: true, set: '', rep: '', poids: '', rpe: '', repos: '', objectif: '', remarque: '', barre, avant: null };
      const r = typeof rep === 'number' ? Array.from({ length: set }, (_, k) => rep + 1 - (k > 1 ? 1 : 0)).join(',') : rep;
      const rAv = opt.plus ? '12+3,11+3' : /squat/i.test(n) && !/front/i.test(n) ? '9,9,9' : typeof rep === 'number' ? Array.from({ length: set }, (_, k) => rep - (k > 1 ? 1 : 0)).join(',') : rep;
      const fait = passe || (partiel && i < 3);
      const kgT = kg ? String(kg).replace('.', ',') : '';
      return {
        ligne: 10 + i, nom: n, echauffement: false, set: String(set), video: !!opt.video,
        rep: barre ? rAv : (fait ? (opt.plus ? '12+4,12+3' : r) : '?'), poids: kgT, rpe: opt.plus ? 'Echec + 4' : (fait || barre) ? '8' : '', repos,
        objectif: typeof rep === 'number' ? rep + '-' + (rep + 2) + ' reps' : '', remarque: '', barre,
        avant: { rep: rAv, poids: kgT, rpe: '8', date: jour(-7) }
      };
    });
    const changements = date === AUJ ? [
      { type: 'charge', nom: 'Squat', avant: '82,5', apres: '85' }, { type: 'series', nom: 'RDL', avant: '2', apres: '3' },
      { type: 'nouveau', nom: 'Leg curl machine', avant: '', apres: '3 séries' }, { type: 'retire', nom: 'Hack squat', avant: '2 séries', apres: '' }] : [];
    return { date, trouve: true, onglet: 'DEC', col: 5, nom, a_venir: barre, exercices: ex, bas, changements, total: barre ? 0 : ex.filter(e => e.set).length, faites: passe ? ex.filter(e => e.set).length : (partiel ? ex.filter(e => e.set && e.rep !== '?').length : 0) };
  };
  const semaine = PROG.map((nom, i) => {
    const date = lundi(i);
    let etat = nom === 'Repos' ? 'repos' : date < AUJ ? (i === 3 ? 'manque' : 'fait') : date === AUJ ? 'aujourdhui' : i === idxBarre ? 'barre' : 'avenir';
    return { date, nom, etat, a_venir: etat === 'barre', total: etat === 'barre' ? 0 : (EXOS[nom] || []).filter(e => e[1]).length, faites: etat === 'fait' ? (EXOS[nom] || []).filter(e => e[1]).length : 0 };
  });
  const memoire = {};
  semaine.forEach(s => memoire[s.date] = seance(s.date, s.nom, s.etat));

  // Historique : 15 mois, sèche puis prise de muscle propre (+ macros P/G/L et pas autour de 10 000–12 000)
  const poids = [], nutrition = [], seances = [];
  let kg = 76.8, lisse = null;
  for (let n = -460; n <= 0; n++) {
    const d = jour(n), t = n + 460;
    kg += t < 190 ? -0.028 : 0.0105;
    const pesee = Math.round((kg + (alea() - 0.5) * 0.9) * 10) / 10;
    lisse = lisse == null ? pesee : lisse + 0.1 * (pesee - lisse);
    if (alea() > 0.12) poids.push([d, pesee, Math.round(lisse * 100) / 100]);
    if (n >= -150 && n < 0) {
      const p = Math.round(183 + (alea() - 0.5) * 22);
      const g = Math.round(244 + (alea() - 0.5) * 44);
      const l = Math.round(77 + (alea() - 0.5) * 16);
      const kcal = Math.round(4 * p + 4 * g + 9 * l);
      const pas = Math.round(11300 + (alea() - 0.45) * 3800);
      nutrition.push([d, kcal, pas, p, g, l]);
    }
    const w = (new Date(d + 'T12:00').getDay() + 6) % 7, nom = ['Full Body 1', 'Repos', 'Full Body 2', 'Renfo + Thai', 'Full Body 3', 'Repos', 'Repos'][w];
    if (nom !== 'Repos' && d < AUJ) seances.push({ date: d, nom, faite: alea() > 0.12 });
  }
  const semaines = {};
  seances.forEach(s => { const d = new Date(s.date + 'T12:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const w = iso(d); semaines[w] = semaines[w] || [w, 0, 0]; semaines[w][2]++; if (s.faite) semaines[w][1]++; });

  // Courbes de force par exercice (progression réaliste, avec plateaux)
  const exercices = {};
  const courbe = (cle, nom, fin, pas, reps, dernier) => {
    const pts = []; let c = fin;
    for (let n = -7; n >= -420; n -= 7) {
      if (n < -7 && alea() < 0.12) continue;
      const r = n === -7 && dernier ? dernier : reps + Math.floor(alea() * 3);
      pts.unshift([jour(n), c, r, r <= 12 ? Math.round(c * (1 + r / 30) * 10) / 10 : null]);
      if (alea() < 0.11) c = Math.max(pas * 4, c - pas);
    }
    const best = pts.reduce((m, p) => (p[3] || 0) > (m[3] || 0) ? p : m, pts[0]);
    exercices[cle] = { nom, points: pts, n: pts.length, record_kg: Math.max(...pts.map(p => p[1])), record_e1rm: best[3], record_date: best[0] };
  };
  courbe('squat', 'Squat', 82.5, 2.5, 7, 9); courbe('tempo bench', 'Tempo Bench', 67.5, 2.5, 7, 8); courbe('bench press', 'Bench Press', 75, 2.5, 6, 8);
  courbe('rdl', 'RDL', 90, 5, 8, 10); courbe('front squat', 'Front Squat', 65, 2.5, 7, 9); courbe('ad press', 'Ad Press', 47.5, 1.25, 8, 10);
  courbe('rowing barre', 'Rowing barre', 70, 2.5, 9, 11); courbe('hip thrust', 'Hip Thrust', 110, 5, 9, 11);

  // Tempo Bench bloqué : 5 dernières séances à la même charge et aux mêmes reps
  { const t = exercices['tempo bench']; t.points.slice(-5).forEach(p => { p[1] = 67.5; p[2] = 8; p[3] = Math.round(67.5 * (1 + 8 / 30) * 10) / 10; }); }
  const objectifs = {
    'squat|full body 1': { action: 'monter', poids: 85, poids_txt: '85', reps_vise: null, seuil: 9, raison: '9 reps propres sur les 3 séries : on monte.' },
    'tempo bench|full body 1': { action: 'signaler', poids: 67.5, poids_txt: '67,5', reps_vise: 9, seuil: 9, raison: 'même charge depuis 4 séances sans progrès' },
    'traction pronation|full body 1': { action: 'garder', poids: 0, reps_vise: 12, seuil: 12, raison: '' },
    'rdl|full body 1': { action: 'garder', poids: 90, reps_vise: 11, seuil: 12, raison: '' }
  };
  const mens = (date, f, tailleOverride) => ({
    date,
    taille: tailleOverride ?? (74.5 - f * 1.9),
    bras: 31.5 + f * 1.25,
    poitrine: 88.5 + f * 1.7,
    cuisses: 51.5 + f * 1.5,
    epaules: 107.5 + f * 2.2,
    hanches: 84.5 - f * 1.1,
    avant_bras: 26.2 + f * 0.65,
    mollets: 32.2 + f * 0.4,
    cou: 33.2 + f * 1.55
  });
  const mensurations = [
    mens(jour(-390), 0.0, 74.0),
    mens(jour(-300), 0.5, 72.5),
    mens(jour(-220), 0.9, 71.8),
    mens(jour(-150), 1.25, 71.5),
    mens(jour(-95), 1.55, 72.0),
    mens(jour(-63), 1.75, 72.0),
    mens(jour(-8), 2.05, 70.5)
  ].map(m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 10) / 10 : v])));

  const H_CM = 182;
  const enrichirDemo = () => mensurations.map(m => {
    const pr = poids.reduce((best, p) => Math.abs(new Date(p[0]) - new Date(m.date)) < Math.abs(new Date(best[0]) - new Date(m.date)) ? p : best, poids[0]);
    const kgBrut = pr ? pr[1] : 70.5, kgLisse = pr ? pr[2] : 70.9;
    const whtr = Math.round((m.taille / H_CM) * 1000) / 1000;
    const vtaper = Math.round((m.epaules / m.taille) * 100) / 100;
    const bf_rfm = Math.round((64 - 20 * (H_CM / m.taille)) * 10) / 10;
    const bf_rfm_entier = Math.round(bf_rfm);
    const mm = Math.round(kgLisse * (1 - bf_rfm / 100) * 10) / 10;
    const ffmi = Math.round((mm / ((H_CM / 100) ** 2) + 6.1 * (1.8 - H_CM / 100)) * 10) / 10;
    return { ...m, poids_brut: kgBrut, poids_lisse: kgLisse, whtr, vtaper, poitrine_taille: Math.round((m.poitrine / m.taille) * 100) / 100, bf_rfm, bf_rfm_entier, masse_maigre: mm, ffmi, biais_cou_navy: m.cou > 34 ? 3.2 : 0 };
  });

  // 4 dates de photos simulées (avec décalages réalistes de distance/cadrage corrigés par le recalage 4-DOF)
  const photosDates = [jour(-390), jour(-150), jour(-63), jour(-8)];
  const photosCustom = {};
  const photosMeta = {};
  const initMetaDemo = () => {
    const cfg = [
      { d: photosDates[0], prog: 0.0, cx: 0.46, sy: 0.27, tronc: 0.205, luma: 96 },
      { d: photosDates[1], prog: 0.45, cx: 0.53, sy: 0.24, tronc: 0.235, luma: 112 },
      { d: photosDates[2], prog: 0.75, cx: 0.48, sy: 0.26, tronc: 0.218, luma: 104 },
      { d: photosDates[3], prog: 1.0, cx: 0.55, sy: 0.25, tronc: 0.255, luma: 119 }
    ];
    cfg.forEach(c => {
      ['face', 'dos', 'profil'].forEach((vue, vi) => {
        const cx = c.cx + (vi === 1 ? -0.04 : vi === 2 ? -0.02 : 0);
        const sy = c.sy + (vi === 1 ? 0.01 : 0);
        const tr = c.tronc * (vi === 1 ? 1.08 : 1);
        const epW = tr * (1.52 + 0.28 * c.prog), taW = tr * (0.98 - 0.07 * c.prog);
        photosMeta[`bilan-${c.d}-${vue}.jpg`] = {
          largeur_px: 540, hauteur_px: 900,
          centre_epaules: [Math.round(cx * 1000) / 1000, Math.round(sy * 1000) / 1000],
          centre_hanches: [Math.round((cx + 0.004) * 1000) / 1000, Math.round((sy + tr) * 1000) / 1000],
          hauteur_tronc: Math.round(tr * 1000) / 1000,
          luma_torse: c.luma, luma_fond: c.luma - 6, asymetrie_lumiere: 8.5,
          methode_silhouette: 'masque',
          ...(vue === 'profil'
            ? { ratio_ventre_poitrine: Math.round((0.93 - 0.08 * c.prog) * 1000) / 1000 }
            : {
                largeur_epaules: Math.round(epW * 1000) / 1000,
                largeur_taille: Math.round(taW * 1000) / 1000,
                ratio_vtaper: Math.round((epW / taW) * 1000) / 1000,
                ratio_dorsaux_taille: Math.round(((epW * 1.05) / taW) * 1000) / 1000
              }),
          _prog: c.prog
        };
      });
    });
  };
  initMetaDemo();

  function genererPhotoDemoBase64(nom) {
    if (photosCustom[nom]) return photosCustom[nom];
    const m = photosMeta[nom];
    if (!m || typeof document === 'undefined') return null;
    const vue = /-dos\.jpg$/.test(nom) ? 'dos' : /-profil\.jpg$/.test(nom) ? 'profil' : 'face';
    const cv = document.createElement('canvas'); cv.width = 540; cv.height = 900;
    const g = cv.getContext('2d'), W = 540, H = 900;
    const lum = m.luma_torse || 110, fnd = Math.round(lum * 0.42);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, `rgb(${fnd + 18},${fnd + 19},${fnd + 22})`);
    bg.addColorStop(1, `rgb(${fnd - 8},${fnd - 7},${fnd - 4})`);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // Cadre de porte discret en fond pour visualiser le vrai changement d'échelle/cadrage en mode Brut vs Recalé IA
    g.strokeStyle = `rgba(255,255,255,0.07)`; g.lineWidth = 3;
    g.strokeRect(W * 0.16, H * 0.06, W * 0.68, H * 0.86);

    const sx = m.centre_epaules[0] * W, sy = m.centre_epaules[1] * H;
    const hy = m.centre_hanches[1] * H, tr = hy - sy, pr = m._prog ?? 0.8;
    const skin = Math.min(225, Math.round(lum * 1.55));
    g.fillStyle = `rgb(${skin},${Math.round(skin * 0.86)},${Math.round(skin * 0.74)})`;
    // Tête & cou
    g.beginPath(); g.ellipse(sx, sy - tr * 0.46, tr * 0.20, tr * 0.25, 0, 0, Math.PI * 2); g.fill();
    g.fillRect(sx - tr * 0.11 * (1 + 0.14 * pr), sy - tr * 0.24, tr * 0.22 * (1 + 0.14 * pr), tr * 0.26);

    if (vue === 'profil') {
      const pec = tr * (0.34 + 0.08 * pr), ventre = tr * (0.28 - 0.04 * pr), dosP = tr * (0.28 + 0.06 * pr);
      g.beginPath();
      g.moveTo(sx - dosP, sy);
      g.quadraticCurveTo(sx - dosP * 1.12, sy + tr * 0.35, sx - tr * 0.22, sy + tr * 0.72);
      g.quadraticCurveTo(sx - tr * 0.30, hy, sx - tr * 0.22, hy + tr * 0.18);
      g.lineTo(sx - tr * 0.18, hy + tr * 1.45);
      g.lineTo(sx + tr * 0.14, hy + tr * 1.45);
      g.lineTo(sx + tr * (0.20 + 0.04 * pr), hy + tr * 0.18);
      g.lineTo(sx + ventre, sy + tr * 0.68);
      g.quadraticCurveTo(sx + pec * 1.08, sy + tr * 0.30, sx + pec * 0.65, sy);
      g.closePath(); g.fill();
      g.fillStyle = '#1E2025';
      g.fillRect(sx - tr * 0.26, hy - tr * 0.06, tr * 0.48 + ventre * 0.25, tr * 0.26);
    } else {
      const ep = tr * (0.76 + 0.15 * pr), lat = tr * (0.66 + 0.17 * pr), tai = tr * (0.49 - 0.035 * pr), han = tr * 0.53;
      const bras = tr * (0.17 + 0.045 * pr), cuisse = tr * (0.25 + 0.045 * pr);
      g.beginPath();
      g.moveTo(sx - ep, sy);
      g.lineTo(sx + ep, sy);
      g.quadraticCurveTo(sx + ep + bras * 0.6, sy + tr * 0.35, sx + ep + bras * 0.35, sy + tr * 0.92);
      g.lineTo(sx + ep - bras * 0.45, sy + tr * 0.92);
      g.lineTo(sx + lat, sy + tr * 0.36);
      g.quadraticCurveTo(sx + tai, sy + tr * 0.70, sx + han, hy);
      g.lineTo(sx + han * 0.92, hy + tr * 1.45);
      g.lineTo(sx + han * 0.92 - cuisse, hy + tr * 1.45);
      g.lineTo(sx, hy + tr * 0.22);
      g.lineTo(sx - han * 0.92 + cuisse, hy + tr * 1.45);
      g.lineTo(sx - han * 0.92, hy + tr * 1.45);
      g.lineTo(sx - han, hy);
      g.quadraticCurveTo(sx - tai, sy + tr * 0.70, sx - lat, sy + tr * 0.36);
      g.lineTo(sx - ep + bras * 0.45, sy + tr * 0.92);
      g.lineTo(sx - ep - bras * 0.35, sy + tr * 0.92);
      g.quadraticCurveTo(sx - ep - bras * 0.6, sy + tr * 0.35, sx - ep, sy);
      g.closePath(); g.fill();
      // Ombres anatomiques discrètes (clavicules / grand dorsal)
      g.strokeStyle = `rgba(0,0,0,0.16)`; g.lineWidth = 2.5;
      if (vue === 'face') {
        g.beginPath(); g.moveTo(sx - ep * 0.55, sy + tr * 0.30); g.quadraticCurveTo(sx - ep * 0.1, sy + tr * 0.34, sx - ep * 0.05, sy + tr * 0.15); g.stroke();
        g.beginPath(); g.moveTo(sx + ep * 0.55, sy + tr * 0.30); g.quadraticCurveTo(sx + ep * 0.1, sy + tr * 0.34, sx + ep * 0.05, sy + tr * 0.15); g.stroke();
      } else {
        g.beginPath(); g.moveTo(sx, sy + tr * 0.06); g.lineTo(sx, sy + tr * 0.75); g.stroke();
      }
      // Slip sobre
      g.fillStyle = '#1E2025';
      g.beginPath();
      g.moveTo(sx - han, hy - tr * 0.05); g.lineTo(sx + han, hy - tr * 0.05);
      g.lineTo(sx + han * 0.95, hy + tr * 0.20); g.lineTo(sx, hy + tr * 0.25); g.lineTo(sx - han * 0.95, hy + tr * 0.20);
      g.closePath(); g.fill();
    }
    const b64 = cv.toDataURL('image/jpeg', 0.85).split(',')[1];
    photosCustom[nom] = b64;
    return b64;
  }

  const construireBilanPhysiqueDemo = () => {
    const bilans = enrichirDemo();
    const der = bilans[bilans.length - 1];
    const proch = jour(-8 + 35);
    const rest = Math.round((new Date(proch + 'T12:00') - new Date(AUJ + 'T12:00')) / 864e5);
    return {
      hauteur_cm: H_CM,
      cou_ref_cm: 33.2,
      seuils_bruit: { taille: 0.8, hanches: 0.8, epaules: 1.0, poitrine: 1.0, bras: 0.5, avant_bras: 0.5, cuisses: 1.0, mollets: 0.5, cou: 0.5 },
      echeance: {
        dernier_date: der.date,
        jours_ecoules: 8,
        cadence_jours: 35,
        prochain_date: proch,
        jours_restants: rest,
        statut: rest <= 0 ? 'a_faire' : rest <= 5 ? 'bientot' : 'ok',
        alerte_active: false,
        date_comparaison_conseillee: bilans[bilans.length - 2].date,
        raison: 'Prise de masse propre : toutes les 5 semaines (35 j) — plus tôt, le ruban ne mesure que l\'eau et l\'erreur de pose (±0,5 à 1 cm).'
      },
      bilans,
      verdict_recent: {
        du: bilans[bilans.length - 2].date, au: der.date, jours: 55, code: 'P_RECOMP', ton: 'bon',
        titre: 'Recomposition corporelle (taille en baisse, force en hausse)',
        resume: 'Poids lissé quasi stable (+0,2 kg) pendant que la taille perd −1,5 cm et que la force monte (+7 %).',
        action: 'Garde ta cible actuelle (2 450 kcal) jusqu\'au prochain bilan à 5 semaines.',
        dp_lisse: 0.2, dp_brut: 0.0, d_taille: -1.5, d_hanches: -0.5, d_force_pct: 7.2, a_plat: false, gains_muscle: [['epaules', 1.0]]
      },
      verdict_prise_masse: {
        du: bilans[0].date, au: der.date, jours: 382, code: 'P1_PEPITE', ton: 'bon',
        titre: 'Prise de muscle ultra-propre',
        resume: 'Taille en recul (−3,5 cm) pour +4,1 kg gagnés et 5 zones musculaires en hausse (force +22 %).',
        action: 'Ne change rien : le surplus construit du muscle sec.',
        dp_lisse: 4.1, dp_brut: 4.0, d_taille: -3.5, d_hanches: -2.2, d_force_pct: 22.0, a_plat: false, gains_muscle: [['epaules', 4.5], ['poitrine', 3.5], ['bras', 2.6], ['cuisses', 3.1], ['avant_bras', 1.3]]
      }
    };
  };

  const n28 = nutrition.slice(-28), kMoy = Math.round(n28.reduce((a, b) => a + b[1], 0) / n28.length);
  const semPasses = semaine.filter(x => x.date < AUJ && x.etat !== 'repos');
  const semPrec = seances.filter(s => s.date >= lundi(-7) && s.date < lundi(0));
  const coachSem = semPasses.length ? lundi(0) : lundi(-7);
  const coachFaites = semPasses.length ? semPasses.filter(x => x.etat === 'fait').length : semPrec.filter(x => x.faite).length;
  const coachPrev = semPasses.length ? semPasses.length : (semPrec.length || 4);

  // État démo « Ton assiette · 14 jours » (MyFitnessPal + table ANSES CIQUAL + compléments)
  const CIQUAL_DEMO = [
    { cles: ['avoine', 'flocon'], nom: 'Flocons d\'avoine (CIQUAL)', nova: 1, par_100g: { kcal: 369, p: 13.5, g: 58.7, l: 7.0, fibres: 10.2, sodium_mg: 4, potassium_mg: 360, magnesium_mg: 138, calcium_mg: 52, fer_mg: 4.2, zinc_mg: 3.6, omega3_mg: 0 } },
    { cles: ['skyr', 'fromage blanc', 'yaourt grec'], nom: 'Skyr 0 % nature (CIQUAL)', nova: 1, par_100g: { kcal: 63, p: 11.0, g: 4.0, l: 0.2, fibres: 0, sodium_mg: 44, potassium_mg: 150, magnesium_mg: 12, calcium_mg: 130, fer_mg: 0.1, zinc_mg: 0.5, omega3_mg: 0 } },
    { cles: ['poulet', 'dinde', 'escalope'], nom: 'Blanc de poulet cuit (CIQUAL)', nova: 1, par_100g: { kcal: 155, p: 31.0, g: 0, l: 3.2, fibres: 0, sodium_mg: 74, potassium_mg: 310, magnesium_mg: 29, calcium_mg: 13, fer_mg: 0.7, zinc_mg: 1.0, omega3_mg: 30 } },
    { cles: ['riz', 'basmati'], nom: 'Riz basmati cuit (CIQUAL)', nova: 1, par_100g: { kcal: 135, p: 3.1, g: 29.2, l: 0.4, fibres: 0.9, sodium_mg: 3, potassium_mg: 42, magnesium_mg: 14, calcium_mg: 10, fer_mg: 0.3, zinc_mg: 0.5, omega3_mg: 0 } },
    { cles: ['banane'], nom: 'Banane fraîche (CIQUAL)', nova: 1, par_100g: { kcal: 90, p: 1.1, g: 19.7, l: 0.2, fibres: 2.7, sodium_mg: 1, potassium_mg: 360, magnesium_mg: 28, calcium_mg: 5, fer_mg: 0.3, zinc_mg: 0.2, omega3_mg: 0 } },
    { cles: ['oeuf', 'œuf'], nom: 'Œuf entier cuit (CIQUAL)', nova: 1, par_100g: { kcal: 145, p: 12.6, g: 0.7, l: 10.3, fibres: 0, sodium_mg: 135, potassium_mg: 130, magnesium_mg: 12, calcium_mg: 52, fer_mg: 1.8, zinc_mg: 1.2, omega3_mg: 75 } },
    { cles: ['saumon', 'sardine', 'maquereau'], nom: 'Sardines / Saumon (CIQUAL)', nova: 2, par_100g: { kcal: 208, p: 22.5, g: 0, l: 13.0, fibres: 0, sodium_mg: 310, potassium_mg: 380, magnesium_mg: 34, calcium_mg: 240, fer_mg: 2.3, zinc_mg: 1.3, omega3_mg: 1850 } },
    { cles: ['amande', 'noix', 'cajou', 'chocolat'], nom: 'Amandes entières (CIQUAL)', nova: 1, par_100g: { kcal: 612, p: 21.2, g: 7.8, l: 53.4, fibres: 12.5, sodium_mg: 2, potassium_mg: 730, magnesium_mg: 270, calcium_mg: 260, fer_mg: 3.7, zinc_mg: 3.1, omega3_mg: 0 } },
    { cles: ['lentille', 'pois chiche', 'haricot'], nom: 'Lentilles cuites (CIQUAL)', nova: 1, par_100g: { kcal: 118, p: 9.0, g: 16.5, l: 0.5, fibres: 7.9, sodium_mg: 4, potassium_mg: 365, magnesium_mg: 36, calcium_mg: 19, fer_mg: 3.3, zinc_mg: 1.3, omega3_mg: 0 } }
  ];
  const assietteReglages = { mfp_pseudo: '', creatine_g: 5, creatine_debut: jour(-85), omega3_epa_dha_mg: 0, magnesium_supp_mg: 0, vitamine_d_ui: 1000, sel_iode: true };
  let assietteAjouts = 0, assietteFibresBonus = 0, assietteMgBonus = 0, assietteEauVeille = null;

  const construireAssietteDemo = () => {
    const nbJ = 8 + (assietteAjouts > 0 ? 1 : 0);
    const fibMoy = Math.min(36, Math.round(20 + assietteFibresBonus));
    const mgMoy = Math.min(480, Math.round(285 + assietteMgBonus + (assietteReglages.magnesium_supp_mg || 0)));
    const om3Moy = Math.round(290 + (assietteReglages.omega3_epa_dha_mg || 0));
    const leviers = [];
    if (fibMoy < 28) leviers.push({ nom: 'Fibres', valeur: `${fibMoy} / 30 g`, conseil: 'Ajoute 80 g de flocons d\'avoine le matin ou 150 g de lentilles / fruits rouges (+9 g de fibres).' });
    if (mgMoy < 380) leviers.push({ nom: 'Magnésium', valeur: `${mgMoy} / 420 mg`, conseil: '30 g d\'amandes + 2 carrés de chocolat noir 85 % (+130 mg) ou bisglycinate le soir.' });
    if (om3Moy < 250) leviers.push({ nom: 'Oméga-3 EPA+DHA', valeur: `${om3Moy} / 500 mg`, conseil: '2 portions de sardines, maquereau ou saumon par semaine (ou gélules EPA+DHA).' });
    const okNoms = ['Protéines / repas', 'Potassium', 'Zinc'];
    if (om3Moy >= 250) okNoms.push('Oméga-3');
    if (fibMoy >= 28) okNoms.unshift('Fibres');
    if (mgMoy >= 380) okNoms.push('Magnésium');

    let noteCreatine = null;
    if (assietteReglages.creatine_g > 0 && assietteReglages.creatine_debut) {
      const jCre = Math.round((new Date(AUJ + 'T12:00') - new Date(assietteReglages.creatine_debut + 'T12:00')) / 864e5);
      if (jCre >= 0 && jCre <= 42) noteCreatine = `Créatine démarrée il y a ${jCre} j : +1 à 1,8 kg d'eau intramusculaire est normal (muscle plus plein, pas du gras).`;
    }
    const seanceAuj = semaine.find(s => s.date === AUJ);
    const preSeance = seanceAuj && seanceAuj.etat !== 'repos' && seanceAuj.etat !== 'barre'
      ? `Repère carburant avant « ${seanceAuj.nom} » : ~65 g de glucides 1 à 3 h avant (+ eau & sel si boxe thaï).`
      : null;

    return {
      connecte_detail: true,
      jours_analyses: nbJ,
      couverture_pct: 92,
      phrase: leviers.length
        ? `Bonne base sur ${nbJ} jours. Tes priorités concrètes : ${leviers.slice(0, 2).map(x => x.nom.toLowerCase()).join(' et ')}.`
        : `Assiette très complète sur ${nbJ} jours : macros, fibres et minéraux clés sont dans le vert.`,
      leviers: leviers.slice(0, 3),
      ok_resume: 'Couverts : ' + okNoms.slice(0, 4).join(', '),
      reperes: [
        { cle: 'prot_repas', nom: 'Distribution protéines', moyenne: 3.4, cible: '3–4 prises ≥ 27g', unite: 'prises/j', couverture_pct: 95, statut: 'ok', note: 'Synthèse musculaire stimulée sur chaque repas (~3 g de leucine).' },
        { cle: 'fibres', nom: 'Fibres alimentaires', moyenne: fibMoy, cible: '30–38', unite: 'g/j', couverture_pct: 92, statut: fibMoy >= 28 ? 'ok' : 'levier', note: 'Satiété, transit régulier et tour de nombril plus plat.' },
        { cle: 'na_k', nom: 'Équilibre Sodium / Potassium', moyenne: 0.78, cible: '< 1,0', unite: 'ratio', couverture_pct: 90, statut: 'ok', note: 'Sodium 2 150 mg · Potassium 3 780 mg/j — rétention d\'eau minimale.' },
        { cle: 'magnesium', nom: 'Magnésium', moyenne: mgMoy, cible: '420', unite: 'mg/j', couverture_pct: 90, statut: mgMoy >= 380 ? 'ok' : 'levier', note: 'Sommeil profond, système nerveux et récupération musculaire.' },
        { cle: 'calcium', nom: 'Calcium', moyenne: 980, cible: '950', unite: 'mg/j', couverture_pct: 92, statut: 'ok', note: 'Solidité osseuse (impacts boxe thaï et charges lourdes).' },
        { cle: 'zinc', nom: 'Zinc', moyenne: 12.4, cible: '11', unite: 'mg/j', couverture_pct: 89, statut: 'ok', note: 'Récupération hormonale et immunité.' },
        { cle: 'omega3', nom: 'Oméga-3 (EPA + DHA)', moyenne: om3Moy, cible: '500', unite: 'mg/j', couverture_pct: 88, statut: om3Moy >= 250 ? 'ok' : 'levier', note: 'Articulations, tendinites et récupération nerveuse.' },
        { cle: 'nova4', nom: 'Ultra-transformé (NOVA 4)', moyenne: 14, cible: '< 25', unite: '% kcal', couverture_pct: 92, statut: 'ok', note: '86 % d\'aliments bruts ou peu transformés.' }
      ],
      vegetaux_7j: Math.min(30, 14 + assietteAjouts * 2),
      top_aliments: [
        { nom: 'Riz basmati cuit', fois: 7, kcal_moy: 380, p_moy: 9 },
        { nom: 'Blanc de poulet', fois: 7, kcal_moy: 295, p_moy: 58 },
        { nom: 'Flocons d\'avoine', fois: 6, kcal_moy: 260, p_moy: 10 },
        { nom: 'Skyr 0 % nature', fois: 6, kcal_moy: 155, p_moy: 27 },
        { nom: 'Œufs entiers', fois: 5, kcal_moy: 210, p_moy: 18 },
        { nom: 'Banane', fois: 5, kcal_moy: 108, p_moy: 1 }
      ],
      eau_veille: assietteEauVeille,
      pre_seance: preSeance,
      note_creatine: noteCreatine,
      suspects_ballonnement_48h: [],
      reglages: { ...assietteReglages },
      prevention_sante: [
        'Vitamine D (25-OH-D) : l\'assiette couvre peu en hiver — dosage sanguin conseillé en février-mars avant de supplémenter.',
        'Ferritine & Vitamine B12 : se vérifient par prise de sang annuelle (ne jamais prendre de fer sans dosage chez l\'homme).',
        'Piège prise de sang n° 1 (Créatine) : la créatine monte artificiellement la créatinine sans atteinte rénale — prévenir le médecin (cystatine C).',
        'Piège prise de sang n° 2 (Muscu & Boxe) : garder 48 h sans séance lourde ni sparring avant la prise de sang (sinon CK et ASAT « foie » faussement hauts).'
      ]
    };
  };

  const resume = () => ({
    genere_le: new Date(Date.now() - 50 * 60e3).toISOString(), phase: 'prise', poids, nutrition,
    cible_kcal: ciblesDemo.kcal, cible_pas: ciblesDemo.pas, cible_macros: { ...ciblesDemo.macros },
    energie: { decision: 'garder', kcal_moy: kMoy, cible_kcal: ciblesDemo.kcal, nouvelle_cible: ciblesDemo.kcal, pct_par_mois: 0.42, raison: 'rythme optimal', pesees: 25, du: jour(-27), au: AUJ, depense: kMoy - 85 },
    seances, semaines: Object.values(semaines), exercices, objectifs,
    coach: {
      semaine: coachSem, faites: coachFaites, prevues: coachPrev,
      signaux: [{ exo: 'Tempo Bench', seance: 'Full Body 1', raison: 'même charge depuis 4 séances sans progrès : à regarder' }],
      montees: [{ exo: 'Squat', seance: 'Full Body 1', poids: '85' }, { exo: 'Rowing barre', seance: 'Full Body 2', poids: '72,5' }]
    },
    mensurations,
    bilan_physique: construireBilanPhysiqueDemo(),
    assiette: construireAssietteDemo(),
    photos: [...photosDates].sort(),
    photos_meta: JSON.parse(JSON.stringify(photosMeta)),
    poses: JSON.parse(JSON.stringify(posesDemo)),
    suivi: suiviDemo()
  });
  // v2.5 : nuits, boxe, charge, stagnation (même forme que rSuivi du script Google)
  const posesDemo = {};
  const infosDemo = { stress: '', attenuation: '', amenagement: '', autre: '', fatigue_nerveuse: '', courbatures: '', conditions: '', douleurs: '', appreciation: '', technique: '', bilan: '' };
  const LIB_INFOS = { stress: 'Stress ?', attenuation: "Facteur D'attenuation ?", amenagement: 'Aménagement désiré ?', autre: 'Autre ?',
    fatigue_nerveuse: 'Fatigue nerveuse, sensation de fatigue', courbatures: 'Courbatures', conditions: "Conditions inhabituelles d'entraînement ? Facteurs extérieurs ?",
    douleurs: 'Douleur(s), raideur(s) ou gêne(s) ?', appreciation: "Appréciation de la séléction d'exercice", technique: "Technique(s) à retravailler ? Incertitudes d'éxécution ?", bilan: 'Bilan' };
  const suiviDemo = () => {
    const sommeil = [], boxe = [];
    for (let n = -27; n < 0; n++) { const h = [7, 8, 7, 5.5, 7, 8, 7][(n + 28) % 7]; sommeil.push([jour(n), h]); }
    Object.values(memoire).forEach(s => { if (s.bas && s.bas.heures != null && !sommeil.some(x => x[0] === s.date)) sommeil.push([s.date, s.bas.heures]); });
    sommeil.sort((a, b) => a[0] < b[0] ? -1 : 1);
    for (let w = 3; w >= 1; w--) boxe.push([lundi(3 - 7 * w), w === 2 ? 'ferme' : 'faite', w === 1 ? 'sparring' : w === 2 ? '' : 'normal']);
    const charge = [3, 2, 1, 0].map(w => [lundi(-7 * w), w ? 4 : 2, w === 2 ? 0 : 1, w === 1 ? 1 : 0, 1, w === 1 ? 'normale' : w ? 'normale' : 'basse']);
    const etapes = [
      { n: 1, titre: 'Sommeil', regle: 'E1 · Solide', statut: 'a_corriger', texte: '3 nuits sous 6 h 30 ces 14 derniers jours : une nuit courte retire environ 7,6 % de performance. Dors plus avant de toucher aux charges.' },
      { n: 2, titre: 'Calories et poids', regle: 'B2 · Solide', statut: 'ok', texte: kMoy + ' kcal par jour en moyenne : pas de manque d\'énergie.' },
      { n: 3, titre: 'Protéines', regle: 'C1 · Solide', statut: 'ok', texte: '183 g par jour (2,43 g/kg) : repère de 1,6 g/kg atteint.' },
      { n: 4, titre: 'Boxe la veille', regle: 'A15 · Solide/Probable', statut: 'ok', texte: 'Pas de boxe juste avant ces séances (0 sur 4).' },
      { n: 5, titre: 'Volume, puis variante', regle: 'A1 · Solide, puis A12 · Solide', statut: 'attendre', texte: 'Environ 6 séries par semaine sur pectoraux. D\'abord régler les étapes au-dessus, ensuite seulement +1 à 2 séries par semaine. Changer d\'exercice, seulement en dernier.' }
    ];
    return { sommeil, boxe, charge, stagnation: [{ muscle: 'pectoraux', exos: ['Tempo Bench'], etapes, conseil: 'Sommeil (E1 · Solide) : ' + etapes[0].texte }] };
  };
  const accueil = () => ({
    aujourdhui: AUJ, lu_le: new Date().toISOString(), semaine,
    nutrition: {
      cible: ciblesDemo.kcal,
      cibles: JSON.parse(JSON.stringify(ciblesDemo)),
      jours: Array.from({ length: 35 }, (_, k) => {
        const d = jour(k - 34), pw = poids.find(x => x[0] === d), nu = nutrition.find(x => x[0] === d);
        const ok = d < AUJ && nu;
        return { date: d, kg: pw ? pw[1] : null, kcal: ok ? nu[1] : null, pas: ok ? nu[2] : null, p: ok ? nu[3] : null, g: ok ? nu[4] : null, l: ok ? nu[5] : null };
      })
    },
    seances: Object.fromEntries(semaine.filter(s => s.date >= jour(-1) && s.date <= jour(1)).map(s => [s.date, memoire[s.date]]))
  });

  return async function (action, d) {
    await new Promise(r => setTimeout(r, 90 + Math.random() * 110));
    switch (action) {
      case 'accueil': return accueil();
      case 'resume': return resume();
      case 'test': return { ok: true };
      case 'seance': {
        if (!memoire[d.date]) { const w = (new Date(d.date + 'T12:00').getDay() + 6) % 7, nom = PROG[w]; memoire[d.date] = seance(d.date, nom, d.date < AUJ ? (nom === 'Repos' ? 'repos' : 'fait') : 'avenir'); }
        return JSON.parse(JSON.stringify(memoire[d.date]));
      }
      case 'ecrire': {
        const s = memoire[d.date], e = s && s.exercices.find(x => x.ligne === d.ligne);
        if (e && e.boxe) {
          e.remarque = d.remarque || '';
          e.statut_boxe = /ferm|vacances|[ée]cole/i.test(e.remarque) ? 'ferme' : /pas y all|✗/i.test(e.remarque) ? 'absent' : /✓|fait/i.test(e.remarque) ? 'faite' : '';
          e.type_boxe = e.statut_boxe === 'faite' ? (/sparring/i.test(e.remarque) ? 'sparring' : /technique/i.test(e.remarque) ? 'technique' : 'normal') : '';
        } else if (e) Object.assign(e, { rep: d.rep, poids: d.poids, remarque: d.remarque || '' }, d.rpe ? { rpe: d.rpe } : {});
        return { ok: true, changes: [], exercice: e ? JSON.parse(JSON.stringify(e)) : null };
      }
      case 'programmer': {
        const src = memoire[d.source]; if (!src) return { erreur: 'la séance choisie est vide' };
        const s = JSON.parse(JSON.stringify(src)); s.date = d.date; s.a_venir = false;
        s.exercices.forEach(e => { if (String(e.set).trim()) { e.avant = { rep: e.rep, poids: e.poids, rpe: e.rpe, date: d.source }; e.rep = Array(+e.set || 1).fill('?').join(','); if (d.poids && d.poids[e.ligne] != null) e.poids = d.poids[e.ligne]; e.barre = false; } });
        s.total = s.exercices.filter(e => String(e.set).trim()).length; s.faites = 0;
        memoire[d.date] = s; return { ok: true, seance: JSON.parse(JSON.stringify(s)) };
      }
      case 'retour': return { ok: true, n: 1 };
      case 'debarrer': {
        const s = memoire[d.date]; if (!s) return { ok: true, debarre: 0, seance: null };
        s.exercices.forEach(e => { if (e.barre) { e.barre = false; if (String(e.set).trim()) e.rep = Array(+e.set || 1).fill('?').join(','); } });
        s.a_venir = false; s.total = s.exercices.filter(e => String(e.set).trim()).length;
        return { ok: true, debarre: 1, seance: JSON.parse(JSON.stringify(s)) };
      }
      case 'ecrire_bas': {
        if (!memoire[d.date]) memoire[d.date] = seance(d.date, 'Repos', 'repos');
        const b = memoire[d.date].bas;
        if (d.sommeil !== undefined) { b.sommeil = d.sommeil ? 'Sommeil : ' + d.sommeil : 'Sommeil :'; const m = String(d.sommeil).match(/^(\d+)h(\d\d)?$/); b.heures = m ? +m[1] + (+(m[2] || 0)) / 60 : null; }
        if (d.fatigue !== undefined) b.fatigue = d.fatigue ? 'Fatigue : ' + d.fatigue : 'Fatigue :';
        return { ok: true, changes: [], bas: JSON.parse(JSON.stringify(b)) };
      }
      case 'infos_semaine': return { lundi: lundi(0), onglet: 'DEC', champs: Object.keys(infosDemo).map(cle => ({ cle, libelle: LIB_INFOS[cle], valeur: infosDemo[cle] })) };
      case 'ecrire_infos_semaine': {
        Object.entries(d.valeurs || {}).forEach(([k, v]) => { if (k in infosDemo) infosDemo[k] = String(v); });
        return { ok: true, changes: [], infos: { lundi: lundi(0), champs: Object.keys(infosDemo).map(cle => ({ cle, libelle: LIB_INFOS[cle], valeur: infosDemo[cle] })) } };
      }
      case 'ecrire_objectifs': {
        ciblesDemo.kcal = Math.round(+d.kcal || ciblesDemo.kcal);
        ciblesDemo.pas = Math.round(+d.pas || ciblesDemo.pas);
        ciblesDemo.macros = {
          p: Math.round(+d.p || ciblesDemo.macros.p),
          g: Math.round(+d.g || ciblesDemo.macros.g),
          l: Math.round(+d.l || ciblesDemo.macros.l)
        };
        return { ok: true, changes: ['H13', 'H15', 'H25'], cibles: JSON.parse(JSON.stringify(ciblesDemo)) };
      }
      case 'enregistrer_bilan': {
        const entree = { date: d.date };
        ['cou', 'taille', 'hanches', 'epaules', 'poitrine', 'bras', 'avant_bras', 'cuisses', 'mollets'].forEach(k => {
          if (d[k] != null && d[k] !== '') entree[k] = Math.round(parseFloat(String(d[k]).replace(',', '.')) * 10) / 10;
        });
        const idx = mensurations.findIndex(m => m.date === d.date);
        if (idx >= 0) Object.assign(mensurations[idx], entree);
        else { mensurations.push(entree); mensurations.sort((a, b) => a.date < b.date ? -1 : 1); }
        return { ok: true, date: d.date, mensurations: JSON.parse(JSON.stringify(mensurations)), bilan_physique: construireBilanPhysiqueDemo() };
      }
      case 'enregistrer_photo_bilan': {
        const nom = `bilan-${d.date}-${d.vue}.jpg`;
        photosCustom[nom] = String(d.base64 || '').replace(/^data:image\/\w+;base64,/, '');
        if (d.meta) photosMeta[nom] = d.meta;
        const alias = { relache_face: 'face', relache_dos: 'dos', relache_droite: 'profil' }[d.vue];
        if (alias) { photosCustom[`bilan-${d.date}-${alias}.jpg`] = photosCustom[nom]; if (d.meta) photosMeta[`bilan-${d.date}-${alias}.jpg`] = d.meta; }
        if (!/^(face|dos|profil)$/.test(d.vue)) { posesDemo[d.date] = [...new Set([...(posesDemo[d.date] || []), d.vue])]; }
        if ((alias || /^(face|dos|profil)$/.test(d.vue)) && !photosDates.includes(d.date)) { photosDates.push(d.date); photosDates.sort(); }
        return { ok: true, nom, photos: [...photosDates], poses: JSON.parse(JSON.stringify(posesDemo)), meta: photosMeta[nom] || null };
      }
      case 'photo': {
        const base64 = genererPhotoDemoBase64(d.nom);
        if (!base64) throw new Error('photo introuvable');
        return { base64, type: 'image/jpeg' };
      }
      case 'enregistrer_journal_mfp': {
        if (d.sync_mfp && !String(d.mfp_pseudo || assietteReglages.mfp_pseudo || '').trim()) throw new Error('Indique d\'abord ton pseudo MyFitnessPal');
        if (d.mfp_pseudo) assietteReglages.mfp_pseudo = String(d.mfp_pseudo).trim();
        const txt = String(d.texte || '').toLowerCase();
        assietteAjouts++;
        if (/avoine|lentille|banane|amande/.test(txt) || Array.isArray(d.entrees)) assietteFibresBonus += 5;
        if (/amande|chocolat|avoine/.test(txt)) assietteMgBonus += 55;
        if (/sushi|sauce soja|pizza|burger|ramen/.test(txt)) {
          assietteEauVeille = 'Hier : 3,8 g de sodium (+1,6 g vs habitude) — peut gonfler temporairement l\'eau corporelle et le tour de nombril (+0,5 à 1 cm) sans prise de gras.';
        }
        return { ok: true, date: d.date || AUJ, assiette: construireAssietteDemo() };
      }
      case 'reglages_assiette': {
        ['mfp_pseudo', 'creatine_debut'].forEach(k => { if (d[k] !== undefined) assietteReglages[k] = String(d[k] || '').trim(); });
        ['creatine_g', 'omega3_epa_dha_mg', 'magnesium_supp_mg', 'vitamine_d_ui'].forEach(k => { if (d[k] !== undefined) assietteReglages[k] = Math.max(0, +d[k] || 0); });
        if (d.sel_iode !== undefined) assietteReglages.sel_iode = !!d.sel_iode;
        return { ok: true, assiette: construireAssietteDemo() };
      }
      case 'rechercher_aliment': {
        const q = String(d.q || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
        if (!q) return { resultats: [] };
        const res = CIQUAL_DEMO.filter(c => c.cles.some(k => q.includes(k) || k.includes(q)) || c.nom.toLowerCase().includes(q));
        if (!res.length && /^\d{8,14}$/.test(q)) {
          res.push({ nom: 'Skyr Nature 0 % · Danone', ean: q, nova: 1, par_100g: { kcal: 57, p: 10.0, g: 3.7, l: 0.2, fibres: 0, sodium_mg: 40, calcium_mg: 125 } });
        }
        return { resultats: (res.length ? res : CIQUAL_DEMO.slice(0, 4)).map(x => JSON.parse(JSON.stringify(x))) };
      }
      default: throw new Error('action inconnue');
    }
  };
})();
