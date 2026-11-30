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
    'Full Body 1': [['Mobilité hanches', '', '', ''], ['Squat', 3, 8, 82.5, '2:30'], ['Tempo Bench', 3, 8, 67.5, '2:30'], ['Traction Pronation', 3, 10, 0, '2:00'], ['RDL', 3, 10, 90, '2:00'], ['Élévations latérales halt.', 3, 14, 10, '1:00']],
    'Full Body 2': [['Échauffement épaules', '', '', ''], ['Front Squat', 3, 8, 65, '2:30'], ['Ad Press', 3, 9, 47.5, '2:00'], ['Rowing barre', 3, 10, 70, '2:00'], ['Hip Thrust', 3, 10, 110, '2:00'], ['Curl incliné halt.', 3, 12, 12, '1:00']],
    'Full Body 3': [['Mobilité', '', '', ''], ['Squat', 3, 6, 87.5, '3:00'], ['Bench Press', 3, 7, 75, '2:30'], ['Rowing haltère', 3, 10, 32, '1:30'], ['Dips', 3, 10, 0, '1:30'], ['Leg curl machine', 3, 12, 45, '1:00']],
    'Renfo + Thai': [['Gainage', 3, '45 s', 0, '1:00'], ['Wrist Curl', 3, 15, 20, '1:00'], ['Neck rotation', 2, 15, 0, '0:45']]
  };
  const seance = (date, nom, etat) => {
    const l = EXOS[nom];
    if (!l) return { date, trouve: true, nom, exercices: [], total: 0, faites: 0 };
    const barre = etat === 'barre', passe = etat === 'fait', partiel = etat === 'partiel';
    const ex = l.map(([n, set, rep, kg, repos], i) => {
      if (!set) return { ligne: 10 + i, nom: n, echauffement: true, set: '', rep: '', poids: '', rpe: '', repos: '', objectif: '', remarque: '', barre, avant: null };
      const r = typeof rep === 'number' ? Array.from({ length: set }, (_, k) => rep + 1 - (k > 1 ? 1 : 0)).join(',') : rep;
      const rAv = /squat/i.test(n) && !/front/i.test(n) ? '9,9,9' : typeof rep === 'number' ? Array.from({ length: set }, (_, k) => rep - (k > 1 ? 1 : 0)).join(',') : rep;
      const fait = passe || (partiel && i < 3);
      const kgT = kg ? String(kg).replace('.', ',') : '';
      return {
        ligne: 10 + i, nom: (i > 3 ? '+ ' : '') + n, echauffement: false, set: String(set),
        rep: barre ? rAv : (fait ? r : '?'), poids: kgT, rpe: (fait || barre) ? '8' : '', repos,
        objectif: typeof rep === 'number' ? rep + '-' + (rep + 2) + ' reps' : '', remarque: '', barre,
        avant: { rep: rAv, poids: kgT, rpe: '8', date: jour(-7) }
      };
    });
    return { date, trouve: true, onglet: 'DEC', col: 5, nom, a_venir: barre, exercices: ex, total: barre ? 0 : ex.filter(e => e.set).length, faites: passe ? ex.filter(e => e.set).length : (partiel ? ex.filter(e => e.set && e.rep !== '?').length : 0) };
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
  const mens = (date, f) => ({ date, taille: 79 - f * 1.5 + (f > 1 ? (f - 1) * 1.6 : 0), bras: 33.5 + f * 1.4, poitrine: 98 + f * 2, cuisses: 55 + f * 1.8, epaules: 114 + f * 2.2, hanches: 94 + f * 1.1, avant_bras: 28.4 + f * .6, mollets: 36.5 + f * .4, cou: 37 + f * .8 });
  const mensurations = [mens(jour(-400), 0), mens(jour(-300), .3), mens(jour(-220), .5), mens(jour(-150), 1), mens(jour(-90), 1.4), mens(jour(-40), 1.8), mens(jour(-8), 2.1)]
    .map(m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 10) / 10 : v])));

  const n28 = nutrition.slice(-28), kMoy = Math.round(n28.reduce((a, b) => a + b[1], 0) / n28.length);
  const semPasses = semaine.filter(x => x.date < AUJ && x.etat !== 'repos');
  const semPrec = seances.filter(s => s.date >= lundi(-7) && s.date < lundi(0));
  const coachSem = semPasses.length ? lundi(0) : lundi(-7);
  const coachFaites = semPasses.length ? semPasses.filter(x => x.etat === 'fait').length : semPrec.filter(x => x.faite).length;
  const coachPrev = semPasses.length ? semPasses.length : (semPrec.length || 4);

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
    mensurations, photos: []
  });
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
    await new Promise(r => setTimeout(r, 120 + Math.random() * 140));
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
        if (e) Object.assign(e, { rep: d.rep, poids: d.poids, remarque: d.remarque || '' }, d.rpe ? { rpe: d.rpe } : {});
        return { ok: true, changes: [], exercice: e ? JSON.parse(JSON.stringify(e)) : null };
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
      case 'photo': throw new Error('pas de photos en mode exemple');
      default: throw new Error('action inconnue');
    }
  };
})();
