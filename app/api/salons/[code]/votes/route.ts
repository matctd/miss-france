import { NextResponse } from 'next/server';
import { db, getSalon } from '@/lib/db';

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
  if (!hasCategory && comment === null) {
    return NextResponse.json({ error: 'Rien à enregistrer' }, { status: 400 });
  }
  const cleanComment = comment === null ? '' : comment.trim();
  const sets = [
    ...(hasCategory ? [`${column} = excluded.${column}`] : []),
    ...(comment !== null ? ['comment = excluded.comment'] : []),
    "updated_at = datetime('now')",
  ].join(', ');
  db.prepare(
    `INSERT INTO votes (salon_id, ami_id, candidate_id, beaute, demarche, oral, comment) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(salon_id, ami_id, candidate_id) DO UPDATE SET ${sets}`
  ).run(
    salon.id,
    me.id,
    candidateId,
    hasCategory && category === 'beaute' ? value : 0,
    hasCategory && category === 'demarche' ? value : 0,
    hasCategory && category === 'oral' ? value : 0,
    cleanComment
  );
  return NextResponse.json({ ok: true });
}
