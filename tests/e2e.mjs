const BASE = process.env.BASE || 'http://127.0.0.1:3112';

async function api(path, body, method) {
  const res = await fetch(BASE + path, {
    method: method || (body === undefined ? 'GET' : 'POST'),
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

function assert(cond, label) {
  if (!cond) throw new Error('ÉCHEC: ' + label);
  console.log('✓', label);
}

(async () => {
  const create = await api('/api/salons', { pseudo: 'Léa' });
  assert(create.status === 200 && create.json.code, 'salon créé, code=' + create.json.code);
  const code = create.json.code;
  const admin = create.json.token;

  let st = (await api(`/api/salons/${code}/state?token=${admin}`)).json;
  assert(st.stage === 'top15_open', 'étape top15 ouverte');
  assert(st.candidates.length === 31, '31 candidates Miss France 2027 préchargées');

  const karim = await api(`/api/salons/${code}/join`, { pseudo: 'Karim' });
  const sofia = await api(`/api/salons/${code}/join`, { pseudo: 'Sofia' });
  assert(karim.status === 200 && sofia.status === 200, '2 amis ont rejoint');

  st = (await api(`/api/salons/${code}/state?token=${admin}`)).json;

  const cands = st.candidates.slice().sort((a, b) => a.id - b.id);
  const real12 = cands.slice(0, 12).map((c) => String(c.id));
  const others = cands.slice(12).map((c) => String(c.id));

  await api(`/api/salons/${code}/picks`, { token: admin, stage: 'top15', data: [...real12.slice(0, 10), ...others.slice(0, 2)] });
  await api(`/api/salons/${code}/picks`, { token: karim.json.token, stage: 'top15', data: [...real12.slice(0, 8), ...others.slice(0, 4)] });
  await api(`/api/salons/${code}/picks`, { token: sofia.json.token, stage: 'top15', data: [...real12.slice(0, 6), ...others.slice(0, 6)] });
  st = (await api(`/api/salons/${code}/state?token=${admin}`)).json;
  assert(st.counts.top15 === 3, '3 picks top15 comptés');
  assert(!('Karim' in st.revealedPicks) && !('Sofia' in st.revealedPicks), 'picks des autres masqués pendant la fenêtre ouverte');

  const bad = await api(`/api/salons/${code}/picks`, { token: admin, stage: 'top15', data: ['x'] });
  assert(bad.status === 400, 'picks invalides refusés (400)');

  // Votes par étoiles (page Les Miss)
  const v1 = await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: cands[0].id, category: 'beaute', value: 4 });
  assert(v1.status === 200, 'vote beauté enregistré');
  await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: cands[0].id, category: 'oral', value: 5 });
  const vUp = await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: cands[0].id, category: 'beaute', value: 2 });
  assert(vUp.status === 200, 'vote beauté modifié (upsert)');
  const vBad = await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: cands[0].id, category: 'beaute', value: 9 });
  assert(vBad.status === 400, 'note hors 1-5 refusée (400)');
  const vCat = await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: cands[0].id, category: 'charme', value: 3 });
  assert(vCat.status === 400, 'catégorie inconnue refusée (400)');
  const vCand = await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: 99999, category: 'beaute', value: 3 });
  assert(vCand.status === 400, 'candidate inconnue refusée (400)');
  const vCom = await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: cands[1].id, comment: 'Très élégante' });
  assert(vCom.status === 200, 'commentaire enregistré');
  await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: cands[1].id, category: 'beaute', value: 3 });
  const vLong = await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: cands[1].id, comment: 'x'.repeat(301) });
  assert(vLong.status === 400, 'commentaire trop long refusé (400)');
  // Coche favorite (maximum 3)
  for (const c of [cands[2], cands[3], cands[4]]) {
    const f = await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: c.id, favorite: true });
    assert(f.status === 200, 'favorite cochée');
  }
  const f4 = await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: cands[5].id, favorite: true });
  assert(f4.status === 400, '4e favorite refusée (400)');
  await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: cands[2].id, favorite: false });
  const f4b = await api(`/api/salons/${code}/votes`, { token: karim.json.token, candidateId: cands[5].id, favorite: true });
  assert(f4b.status === 200, 'favorite possible après décochage');
  const stVotes = (await api(`/api/salons/${code}/state?token=${karim.json.token}`)).json;
  assert(stVotes.myVotes && stVotes.myVotes[String(cands[0].id)]?.beaute === 2 && stVotes.myVotes[String(cands[0].id)]?.oral === 5, 'myVotes renvoyé au joueur');
  assert(stVotes.myVotes[String(cands[1].id)]?.comment === 'Très élégante' && stVotes.myVotes[String(cands[1].id)]?.beaute === 3, 'commentaire conservé après un vote par étoile');
  assert(stVotes.myVotes[String(cands[3].id)]?.favorite === 1 && stVotes.myVotes[String(cands[2].id)]?.favorite === 0, 'coches favorite renvoyées dans myVotes');
  assert(stVotes.voteAverages === null, 'moyennes des votes masquées avant la fin de la soirée');

  await api(`/api/salons/${code}/admin`, { token: admin, action: 'lock' });
  st = (await api(`/api/salons/${code}/state?token=${admin}`)).json;
  assert(st.stage === 'top15_locked', 'top15 verrouillé');
  assert(Object.keys(st.revealedPicks).length === 3, 'picks révélés après verrouillage');
  assert(st.pending && st.pending.top15.length === 0, 'suivi : tout le monde a validé le top');
  assert(st.pending.top5.length === 3 && st.pending.order.length === 3, 'suivi : listes d’attente top5 et podium');

  const late = await api(`/api/salons/${code}/picks`, { token: karim.json.token, stage: 'top15', data: real12 });
  assert(late.status === 409, 'soumission après verrouillage refusée (409)');

  const noRes = await api(`/api/salons/${code}/admin`, { token: admin, action: 'open', stage: 'top5', minutes: 20 });
  assert(noRes.status === 409, 'ouverture top5 bloquée sans résultats top15');
  await api(`/api/salons/${code}/admin`, { token: admin, action: 'setResults', stage: 'top15', ids: real12.slice(0, 8) });
  await api(`/api/salons/${code}/admin`, { token: admin, action: 'setResults', stage: 'top15', ids: real12.slice(8) });
  const partial = (await api(`/api/salons/${code}/state?token=${admin}`)).json.results;
  assert(partial.top15.length === 12, 'saisie incrémentale du top 12 fusionnée (8+4)');
  await api(`/api/salons/${code}/admin`, { token: admin, action: 'open', stage: 'top5' });
  st = (await api(`/api/salons/${code}/state?token=${admin}`)).json;
  assert(st.stage === 'top5_open', 'fenêtre top5 ouverte');

  st = (await api(`/api/salons/${code}/state?token=${admin}`)).json;
  const scores = Object.fromEntries(st.classement.map((p) => [p.pseudo, p.score.top15]));
  assert(scores['Léa'] === 30 && scores['Karim'] === 24 && scores['Sofia'] === 18, `scores top15 corrects ${JSON.stringify(scores)}`);

  const real5 = [real12[2], real12[8], real12[0], real12[11], real12[6]];
  await api(`/api/salons/${code}/picks`, { token: admin, stage: 'top5', data: real5 });
  await api(`/api/salons/${code}/picks`, { token: karim.json.token, stage: 'top5', data: [real5[0], real5[1], real5[2], real5[3], others[0]] });
  await api(`/api/salons/${code}/picks`, { token: sofia.json.token, stage: 'top5', data: others.slice(0, 5) });

  await api(`/api/salons/${code}/admin`, { token: admin, action: 'lock' });
  await api(`/api/salons/${code}/admin`, { token: admin, action: 'setResults', stage: 'top5', ids: [real5[2], real5[4], real5[0], real5[3], real5[1]] });
  await api(`/api/salons/${code}/admin`, { token: admin, action: 'open', stage: 'final' });
  st = (await api(`/api/salons/${code}/state?token=${admin}`)).json;
  assert(st.stage === 'final_open', 'fenêtre classement ouverte');

  const badOrder = await api(`/api/salons/${code}/picks`, { token: sofia.json.token, stage: 'order', data: others.slice(0, 5) });
  assert(badOrder.status === 400, 'podium avec des misses hors top 5 refusé (400)');
  await api(`/api/salons/${code}/picks`, { token: admin, stage: 'order', data: real5 });
  await api(`/api/salons/${code}/picks`, { token: karim.json.token, stage: 'order', data: [real5[1], real5[0], real5[2], real5[3], real5[4]] });
  await api(`/api/salons/${code}/picks`, { token: sofia.json.token, stage: 'order', data: [real5[4], real5[3], real5[2], real5[1], real5[0]] });

  await api(`/api/salons/${code}/admin`, { token: admin, action: 'lock' });
  const noPodium = await api(`/api/salons/${code}/admin`, { token: admin, action: 'finish' });
  assert(noPodium.status === 409, 'fin de soirée bloquée sans podium saisi');
  // Saisie progressive : la gagnante seule suffit à compter les points en direct
  await api(`/api/salons/${code}/admin`, { token: admin, action: 'setResults', stage: 'podium', ids: [real5[0]] });
  st = (await api(`/api/salons/${code}/state?token=${admin}`)).json;
  const progressive = Object.fromEntries(st.classement.map((p) => [p.pseudo, p.score.total]));
  assert(progressive['Léa'] === 81, `points en direct avec podium partiel ${JSON.stringify(progressive)}`);

  await api(`/api/salons/${code}/admin`, { token: admin, action: 'setResults', stage: 'podium', ids: real5 });
  await api(`/api/salons/${code}/admin`, { token: admin, action: 'finish' });
  st = (await api(`/api/salons/${code}/state?token=${admin}`)).json;
  assert(st.stage === 'done', 'soirée terminée');

  // Attendu : Léa 30+30+36=96 | Karim 24+24+11=59 | Sofia 18+0+5=23
  const rank = st.classement.map((p) => `${p.pseudo}:${p.score.total}`);
  assert(rank[0] === 'Léa:96' && rank[1] === 'Karim:59' && rank[2] === 'Sofia:23', `classement final ${rank.join(' | ')}`);

  // Moyennes des votes révélées à la fin de la soirée
  await api(`/api/salons/${code}/votes`, { token: admin, candidateId: cands[0].id, category: 'beaute', value: 4 });
  st = (await api(`/api/salons/${code}/state?token=${admin}`)).json;
  const avg0 = st.voteAverages && st.voteAverages[String(cands[0].id)];
  assert(avg0 && avg0.beaute === 3 && avg0.oral === 5 && avg0.votes === 2, `moyennes révélées à la fin ${JSON.stringify(avg0)}`);

  console.log('\n🎉 Simulation complète réussie — ' + rank.join(' | '));
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
