'use strict';
/* Mode exemple (?demo) : données inventées mais réalistes, pour essayer l'appli sans compte et pour les tests.
   Rien n'est lu ni écrit ailleurs : « ecrire » ne fait que garder la séance dans la mémoire du téléphone. */
const DEMO_API = (function () {
  let graine = 7;
  const alea = () => { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; };
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const jour = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return iso(d); };
  const AUJ = jour(0), dow = (new Date().getDay() + 6) % 7; // 0 = lundi
  const lundi = n => jour(-dow + n);

  // Programme type sur la semaine (comme la V2.7 du coach)
  const PROG = ['Full Body 1', 'Repos', 'Full Body 2', 'Renfo + Thai', 'Full Body 3', 'Repos', 'Repos'];
  const EXOS = {
    'Full Body 1': [['Mobilité hanches', '', '', ''], ['Squat', 3, 8, 82.5, '2:30'], ['Tempo Bench', 3, 8, 67.5, '2:30'], ['Traction Pronation', 3, 10, 0, '2:00'], ['RDL', 3, 10, 90, '2:00'], ['Élévations latérales halt.', 3, 14, 10, '1:00']],
    'Full Body 2': [['Échauffement épaules', '', '', ''], ['Front Squat', 3, 8, 65, '2:30'], ['Ad Press', 3, 9, 47.5, '2:00'], ['Rowing barre', 3, 10, 70, '2:00'], ['Hip Thrust', 3, 10, 110, '2:00'], ['Curl incliné halt.', 3, 12, 12, '1:00']],
    'Full Body 3': [['Mobilité', '', '', ''], ['Squat', 3, 6, 87.5, '3:00'], ['Bench Press', 3, 7, 75, '2:30'], ['Rowing haltère', 3, 10, 32, '1:30'], ['Dips', 3, 10, 0, '1:30'], ['Leg curl machine', 3, 12, 45, '1:00']],
    'Renfo + Thai': [['Gainage', 3, '45 s', 0, '1:00'], ['Wrist Curl', 3, 15, 20, '1:00'], ['Neck rotation', 2, 15, 0, '0:45']]
  };
  const seance = (date, nom, etat) => {
    const l = EXOS[nom];
    if (!l) return { date, trouve: true, nom, exercices: [], total: 0, faites: 0 };
    if (etat === 'barre') return { date, trouve: true, nom, a_venir: true, exercices: l.map(([n, set], i) => ({ ligne: 10 + i, nom: n, set: String(set), rep: '', poids: '', barre: true })), total: 0, faites: 0 };
    const passe = etat === 'fait', partiel = etat === 'partiel';
    const ex = l.map(([n, set, rep, kg, repos], i) => {
      if (!set) return { ligne: 10 + i, nom: n, echauffement: true, set: '', rep: '', poids: '', rpe: '', repos: '', objectif: '', remarque: '', avant: null };
      const r = typeof rep === 'number' ? Array.from({ length: set }, (_, k) => rep + 1 - (k > 1 ? 1 : 0)).join(',') : rep;
      const fait = passe || (partiel && i < 3);
      const kgT = kg ? String(kg).replace('.', ',') : '';
      return {
        ligne: 10 + i, nom: (i > 3 ? '+ ' : '') + n, echauffement: false, set: String(set), rep: fait ? r : '?', poids: kgT, rpe: fait ? '8' : '', repos, objectif: typeof rep === 'number' ? rep + '-' + (rep + 2) + ' reps' : '', remarque: '',
        avant: { rep: /squat/i.test(n) && !/front/i.test(n) ? '9,9,9' : typeof rep === 'number' ? Array.from({ length: set }, (_, k) => rep - (k > 1 ? 1 : 0)).join(',') : rep, poids: kgT, rpe: '8', date: jour(-7) }
      };
    });
    return { date, trouve: true, onglet: 'NOV', col: 5, nom, exercices: ex, total: ex.filter(e => e.set).length, faites: ex.filter(e => e.set && e.rep !== '?').length };
  };
  const semaine = PROG.map((nom, i) => {
    const date = lundi(i);
    let etat = nom === 'Repos' ? 'repos' : date < AUJ ? (i === 3 ? 'manque' : 'fait') : date === AUJ ? 'aujourdhui' : i === 4 ? 'barre' : 'avenir';
    return { date, nom, etat, a_venir: etat === 'barre', total: etat === 'barre' ? 0 : (EXOS[nom] || []).filter(e => e[1]).length, faites: etat === 'fait' ? (EXOS[nom] || []).filter(e => e[1]).length : 0 };
  });
  const memoire = {};
  semaine.forEach(s => memoire[s.date] = seance(s.date, s.nom, s.etat));

  // Historique : 15 mois, sèche puis prise de muscle
  const poids = [], nutrition = [], seances = [];
  let kg = 76.8, lisse = null;
  for (let n = -460; n <= 0; n++) {
    const d = jour(n), t = n + 460;
    kg += t < 190 ? -0.028 : 0.0105; // sèche jusqu'à ~juin, puis prise lente
    const pesee = Math.round((kg + (alea() - 0.5) * 0.9) * 10) / 10;
    lisse = lisse == null ? pesee : lisse + 0.1 * (pesee - lisse);
    if (alea() > 0.12) poids.push([d, pesee, Math.round(lisse * 100) / 100]);
    if (n >= -150) nutrition.push([d, Math.round(2350 + (alea() - 0.55) * 420), Math.round(13500 + (alea() - 0.4) * 6000)]);
    const w = (new Date(d + 'T12:00').getDay() + 6) % 7, nom = PROG[w];
    if (nom !== 'Repos' && d < AUJ) seances.push({ date: d, nom, faite: alea() > 0.13 });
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

  // Tempo Bench bloqué : 5 dernières séances à la même charge et aux mêmes reps (cohérent avec le signal)
  { const t = exercices['tempo bench']; t.points.slice(-5).forEach(p => { p[1] = 67.5; p[2] = 8; p[3] = Math.round(67.5 * (1 + 8 / 30) * 10) / 10; }); }
  const objectifs = {
    'squat|full body 1': { action: 'monter', poids: 85, poids_txt: '85', reps_vise: null, seuil: 9, raison: '9 reps propres sur les 3 séries : on monte.' },
    'tempo bench|full body 1': { action: 'signaler', poids: 67.5, poids_txt: '67,5', reps_vise: 9, seuil: 9, raison: 'même charge depuis 4 séances sans progrès' },
    'traction pronation|full body 1': { action: 'garder', poids: 0, reps_vise: 12, seuil: 12, raison: '' },
    'rdl|full body 1': { action: 'garder', poids: 90, reps_vise: 11, seuil: 12, raison: '' }
  };
  const mens = (date, f) => ({ date, cou: 37 + f * .8, taille: 79 - f * 1.5 + (f > 1 ? (f - 1) * 1.6 : 0), epaules: 114 + f * 2.2, poitrine: 98 + f * 2, bras: 33.5 + f * 1.4, avant_bras: 28.4 + f * .6, cuisses: 55 + f * 1.8, mollets: 36.5 + f * .4 });
  const mensurations = [mens(jour(-400), 0), mens(jour(-300), .3), mens(jour(-220), .5), mens(jour(-150), 1), mens(jour(-90), 1.4), mens(jour(-40), 1.8), mens(jour(-8), 2.1)]
    .map(m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 10) / 10 : v])));

  const n14 = nutrition.slice(-28), kMoy = Math.round(n14.reduce((a, b) => a + b[1], 0) / n14.length);
  const resume = {
    genere_le: new Date(Date.now() - 50 * 60e3).toISOString(), phase: 'prise', poids, nutrition, cible_kcal: 2450,
    energie: { decision: 'manger_la_cible', kcal_moy: kMoy, cible_kcal: 2450, nouvelle_cible: 2450, pct_par_mois: 0.12, raison: 'sous la cible', pesees: 24, du: jour(-27), au: AUJ, depense: kMoy + 40 },
    seances, semaines: Object.values(semaines), exercices, objectifs,
    coach: { semaine: lundi(0), faites: semaine.filter(x => x.etat === 'fait').length, prevues: semaine.filter(x => x.etat !== 'repos').length, signaux: [{ exo: 'Tempo Bench', seance: 'Full Body 1', raison: 'même charge depuis 4 séances sans progrès : à regarder' }], montees: [{ exo: 'Squat', seance: 'Full Body 1', poids: '85' }] },
    mensurations, photos: []
  };
  const accueil = () => ({
    aujourdhui: AUJ, lu_le: new Date().toISOString(), semaine,
    nutrition: { cible: 2450, jours: Array.from({ length: 35 }, (_, k) => { const d = jour(k - 34), p = poids.find(x => x[0] === d), nu = nutrition.find(x => x[0] === d); return { date: d, kg: p ? p[1] : null, kcal: d < AUJ && nu ? nu[1] : null, pas: d < AUJ && nu ? nu[2] : null }; }) },
    seances: Object.fromEntries(semaine.filter(s => s.date >= jour(-1) && s.date <= jour(1)).map(s => [s.date, memoire[s.date]]))
  });

  return async function (action, d) {
    await new Promise(r => setTimeout(r, 180 + Math.random() * 220));
    switch (action) {
      case 'accueil': return accueil();
      case 'resume': return resume;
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
      case 'photo': throw new Error('pas de photos en mode exemple');
      default: throw new Error('action inconnue');
    }
  };
})();
