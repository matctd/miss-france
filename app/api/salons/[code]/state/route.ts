import { NextResponse } from 'next/server';
import { db, getSalon, effectiveStage, parseUtc } from '@/lib/db';
import { rankPlayers, type Picks, type Results, type Stage } from '@/lib/rules';

const ORDER_AFTER: Record<string, Stage[]> = {
  top15: ['top15_locked', 'top5_open', 'top5_locked', 'final_open', 'final_locked', 'done'],
  top5: ['top5_locked', 'final_open', 'final_locked', 'done'],
  order: ['final_locked', 'done'],
};

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const salon = getSalon(code);
  if (!salon) {
    return NextResponse.json({ error: 'Salon introuvable' }, { status: 404 });
  }
  const stage = effectiveStage(salon);
  const token = new URL(request.url).searchParams.get('token');

  const amis = db.prepare('SELECT * FROM amis WHERE salon_id = ? ORDER BY created_at').all(salon.id) as any[];
  const me = token ? amis.find((a) => a.token === token) : undefined;
  const isAdmin = Boolean(me?.is_admin);

  const candidates = db
    .prepare('SELECT * FROM candidates WHERE salon_id = ? ORDER BY id')
    .all(salon.id) as any[];

  const picksRows = db
    .prepare(
      `SELECT p.* FROM picks p JOIN amis a ON a.id = p.ami_id WHERE a.salon_id = ?`
    )
    .all(salon.id) as any[];

  const picksByAmi = new Map<number, Picks>();
  const submittedAtByAmi = new Map<number, number>();
  for (const row of picksRows) {
    const current = picksByAmi.get(row.ami_id) || {};
    current[row.stage as keyof Picks] = JSON.parse(row.data);
    picksByAmi.set(row.ami_id, current);
    const ts = parseUtc(row.submitted_at);
    submittedAtByAmi.set(row.ami_id, Math.min(submittedAtByAmi.get(row.ami_id) ?? Infinity, ts));
  }

  const resultsRows = db
    .prepare('SELECT stage, data FROM resultats WHERE salon_id = ?')
    .all(salon.id) as any[];
  const results: Results = {};
  for (const row of resultsRows) {
    results[row.stage as keyof Results] = JSON.parse(row.data);
  }

  const revealedPicks: Record<string, Picks> = {};
  if (me) {
    for (const ami of amis) {
      const p = picksByAmi.get(ami.id);
      if (!p) continue;
      if (ami.id === me.id) {
        revealedPicks[ami.pseudo] = p;
        continue;
      }
      const visible: Picks = {};
      for (const key of ['top15', 'top5', 'order'] as const) {
        if (p[key] && ORDER_AFTER[key].includes(stage as Stage)) {
          visible[key] = p[key];
        }
      }
      if (Object.keys(visible).length > 0) revealedPicks[ami.pseudo] = visible;
    }
  }

  const players = amis.map((a) => ({
    pseudo: a.pseudo,
    picks: picksByAmi.get(a.id) || {},
    earliestSubmittedAt: submittedAtByAmi.get(a.id) ?? Number.MAX_SAFE_INTEGER,
  }));
  const classement = me ? rankPlayers(players, results) : [];

  const counts = {
    players: amis.length,
    top15: picksRows.filter((r) => r.stage === 'top15').length,
    top5: picksRows.filter((r) => r.stage === 'top5').length,
    order: picksRows.filter((r) => r.stage === 'order').length,
  };

  // Noms des joueurs n'ayant pas encore validé chaque étape (admin uniquement).
  const pending: Record<string, string[]> | null = isAdmin
    ? Object.fromEntries(
        (['top15', 'top5', 'order'] as const).map((st) => [
          st,
          amis
            .filter((a) => !picksRows.some((r) => r.ami_id === a.id && r.stage === st))
            .map((a) => a.pseudo),
        ])
      )
    : null;

  // Votes par étoiles (page « Les Miss ») : mes notes, et les moyennes des amis
  // ne sont révélées qu'à la fin de la soirée (stage === 'done').
  const myVotes: Record<
    string,
    { beaute: number; demarche: number; oral: number; comment: string; favorite: number }
  > = {};
  if (me) {
    const myRows = db
      .prepare('SELECT candidate_id, beaute, demarche, oral, comment, favorite FROM votes WHERE salon_id = ? AND ami_id = ?')
      .all(salon.id, me.id) as any[];
    for (const row of myRows) {
      myVotes[String(row.candidate_id)] = {
        beaute: row.beaute,
        demarche: row.demarche,
        oral: row.oral,
        comment: row.comment ?? '',
        favorite: row.favorite ?? 0,
      };
    }
  }

  let voteAverages: Record<string, { beaute: number; demarche: number; oral: number; votes: number }> | null = null;
  if (stage === 'done') {
    voteAverages = {};
    const avgRows = db
      .prepare(
        `SELECT candidate_id,
                AVG(CASE WHEN beaute > 0 THEN beaute END) AS beaute,
                AVG(CASE WHEN demarche > 0 THEN demarche END) AS demarche,
                AVG(CASE WHEN oral > 0 THEN oral END) AS oral,
                COUNT(CASE WHEN beaute > 0 OR demarche > 0 OR oral > 0 THEN 1 END) AS votes
         FROM votes WHERE salon_id = ? GROUP BY candidate_id`
      )
      .all(salon.id) as any[];
    const round1 = (v: number | null) => (v == null ? 0 : Math.round(v * 10) / 10);
    for (const row of avgRows) {
      voteAverages[String(row.candidate_id)] = {
        beaute: round1(row.beaute),
        demarche: round1(row.demarche),
        oral: round1(row.oral),
        votes: row.votes,
      };
    }
  }

  return NextResponse.json({
    code: salon.code,
    stage,
    isAdmin,
    me: me ? { pseudo: me.pseudo, picks: picksByAmi.get(me.id) || {} } : null,
    candidates,
    counts,
    pending,
    myVotes,
    voteAverages,
    revealedPicks,
    results,
    classement,
  });
}
