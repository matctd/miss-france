import { NextResponse } from 'next/server';
import { db, getSalon } from '@/lib/db';
import { FAVORITE_LIMIT } from '@/lib/misses';

const CATEGORIES: Record<string, string> = { beaute: 'beaute', demarche: 'demarche', oral: 'oral' };

// Vote par étoiles de la page « Les Miss » : une note (1-5) à la fois,
// enregistrée immédiatement (upsert par catégorie).
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const salon = getSalon(code);
  if (!salon) {
    return NextResponse.json({ error: 'Salon introuvable' }, { status: 404 });
  }
  const body = await request.json().catch(() => null);
  const me = body?.token
    ? (db.prepare('SELECT * FROM amis WHERE token = ? AND salon_id = ?').get(body.token, salon.id) as any)
    : undefined;
  if (!me) {
    return NextResponse.json({ error: 'Session invalide' }, { status: 403 });
  }
  const candidateId = Number(body?.candidateId);
  const candidate = db
    .prepare('SELECT id FROM candidates WHERE salon_id = ? AND id = ?')
    .get(salon.id, candidateId) as { id: number } | undefined;
  if (!candidate) {
    return NextResponse.json({ error: 'Miss invalide' }, { status: 400 });
  }
  const category = typeof body?.category === 'string' ? body.category : '';
  const column = CATEGORIES[category] ?? null;
  const hasCategory = column !== null;
  const value = Number(body?.value);
  if (hasCategory && (!Number.isInteger(value) || value < 1 || value > 5)) {
    return NextResponse.json({ error: 'La note doit être un entier de 1 à 5' }, { status: 400 });
  }
  const comment = body?.comment === undefined ? null : body.comment;
  if (comment !== null && (typeof comment !== 'string' || comment.trim().length > 300)) {
    return NextResponse.json({ error: 'Commentaire invalide (300 caractères maximum)' }, { status: 400 });
  }
  const favorite = body?.favorite === undefined ? null : body.favorite;
  if (favorite !== null && typeof favorite !== 'boolean') {
    return NextResponse.json({ error: 'Coche favorite invalide' }, { status: 400 });
  }
  if (favorite === true) {
    const favRow = db
      .prepare(
        'SELECT COUNT(*) AS n FROM votes WHERE salon_id = ? AND ami_id = ? AND favorite = 1 AND candidate_id != ?'
      )
      .get(salon.id, me.id, candidateId) as { n: number };
    if (favRow.n >= FAVORITE_LIMIT) {
      return NextResponse.json(
        { error: `Maximum ${FAVORITE_LIMIT} miss favorites — décoches-en une d'abord.` },
        { status: 400 }
      );
    }
  }
  if (!hasCategory && comment === null && favorite === null) {
    return NextResponse.json({ error: 'Rien à enregistrer' }, { status: 400 });
  }
  const cleanComment = comment === null ? '' : comment.trim();
  const sets = [
    ...(hasCategory ? [`${column} = excluded.${column}`] : []),
    ...(comment !== null ? ['comment = excluded.comment'] : []),
    ...(favorite !== null ? ['favorite = excluded.favorite'] : []),
    "updated_at = datetime('now')",
  ].join(', ');
  db.prepare(
    `INSERT INTO votes (salon_id, ami_id, candidate_id, beaute, demarche, oral, comment, favorite) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(salon_id, ami_id, candidate_id) DO UPDATE SET ${sets}`
  ).run(
    salon.id,
    me.id,
    candidateId,
    hasCategory && category === 'beaute' ? value : 0,
    hasCategory && category === 'demarche' ? value : 0,
    hasCategory && category === 'oral' ? value : 0,
    cleanComment,
    favorite === true ? 1 : 0
  );
  return NextResponse.json({ ok: true });
}
