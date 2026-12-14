'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, getToken, type StateResponse } from '@/lib/client';
import { FAVORITE_LIMIT, MISSES } from '@/lib/misses';
import { LABELS } from '@/lib/labels';
import { MissPhoto } from '@/app/_components/MissPhoto';
import { Footer } from '@/app/_components/Footer';

const CATEGORIES = ['beaute', 'demarche', 'oral'] as const;
type Category = (typeof CATEGORIES)[number];
type MyVotes = NonNullable<StateResponse['myVotes']>;
type VoteAverages = NonNullable<StateResponse['voteAverages']>;

const EMPTY_VOTE = { beaute: 0, demarche: 0, oral: 0, comment: '', favorite: 0 };

function fmt(n: number): string {
  return n.toFixed(1).replace('.', ',');
}

function Stars({ value, onPick }: { value: number; onPick: (n: number) => void }) {
  return (
    <span className="stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={'star-btn' + (n <= value ? ' on' : '')}
          onClick={() => onPick(n)}
          aria-label={`${n}/5`}
        >
          ★
        </button>
      ))}
    </span>
  );
}

/**
 * Zone de commentaire à agrandissement automatique :
 * la hauteur suit le texte (y compris au chargement d'un commentaire enregistré).
 * Entrée = enregistrer ; Maj+Entrée = retour à la ligne.
 */
function CommentBox({
  value,
  placeholder,
  saved,
  onChange,
  onSave,
  onEdit,
}: {
  value: string;
  placeholder: string;
  saved: boolean;
  onChange: (v: string) => void;
  onSave: () => void;
  onEdit: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <>
      <textarea
        ref={ref}
        className="comment-input"
        placeholder={placeholder}
        value={value}
        maxLength={300}
        rows={1}
        onChange={(e) => {
          onEdit();
          onChange(e.target.value);
        }}
        onBlur={onSave}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            (e.target as HTMLTextAreaElement).blur();
          }
        }}
      />
      <span className="comment-saved">{saved ? LABELS.misses.saved : ''}</span>
    </>
  );
}

export default function MissesPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code || '').toUpperCase();
  const L = LABELS.misses;
  const [token, setTok] = useState<string | null>(null);
  const [checkedToken, setCheckedToken] = useState(false);
  const [state, setState] = useState<StateResponse | null>(null);
  const [votes, setVotes] = useState<MyVotes>({});
  const [savedFlash, setSavedFlash] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [comments, setComments] = useState<Record<string, string>>({});
  const dirtyComments = useRef<Set<string>>(new Set());

  useEffect(() => {
    setTok(getToken(code));
    setCheckedToken(true);
  }, [code]);

  const refresh = useCallback(async () => {
    const t = getToken(code);
    if (!t) return;
    try {
      const s = await api<StateResponse>(`/api/salons/${code}/state?token=${t}`);
      setState(s);
      setVotes(s.myVotes ?? {});
      const serverComments = Object.fromEntries(
        Object.entries(s.myVotes ?? {}).map(([k, v]) => [k, v.comment ?? ''])
      );
      setComments((prev) => {
        const next = { ...serverComments };
        // Ne pas écraser un commentaire en cours de frappe (pas encore enregistré).
        for (const k of dirtyComments.current) {
          if (prev[k] !== undefined) next[k] = prev[k];
        }
        return next;
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [code]);

  useEffect(() => {
    if (!checkedToken) return;
    refresh();
    const id = setInterval(refresh, 4000);
    return () => clearInterval(id);
  }, [checkedToken, refresh]);

  async function vote(candidateId: number, category: Category, value: number) {
    const t = getToken(code);
    if (!t) return;
    const key = String(candidateId);
    const prev = votes[key] ?? { ...EMPTY_VOTE };
    const next = { ...prev, [category]: value };
    setVotes((v) => ({ ...v, [key]: next }));
    setSavedFlash(`${key}:${category}`);
    try {
      await api(`/api/salons/${code}/votes`, { token: t, candidateId, category, value });
      setTimeout(() => setSavedFlash((cur) => (cur === `${key}:${category}` ? '' : cur)), 1500);
    } catch (e) {
      setError((e as Error).message);
      setVotes((v) => ({ ...v, [key]: prev }));
    }
  }

  function favCount(): number {
    return Object.values(votes).filter((v) => v.favorite === 1).length;
  }

  async function toggleFavorite(candidateId: number) {
    const t = getToken(code);
    if (!t) return;
    const key = String(candidateId);
    const next = votes[key]?.favorite !== 1;
    if (next && favCount() >= FAVORITE_LIMIT) {
      setError(LABELS.misses.favoritesLimit);
      return;
    }
    setError('');
    const snapshot = votes;
    setVotes((v) => ({
      ...v,
      [key]: { ...(v[key] ?? { ...EMPTY_VOTE }), favorite: next ? 1 : 0 },
    }));
    try {
      await api(`/api/salons/${code}/votes`, { token: t, candidateId, favorite: next });
    } catch (e) {
      setError((e as Error).message);
      setVotes(snapshot);
    }
  }

  async function saveComment(candidateId: number) {
    const t = getToken(code);
    if (!t) return;
    const key = String(candidateId);
    const comment = (comments[key] ?? '').trim();
    setSavedFlash(`${key}:comment`);
    try {
      await api(`/api/salons/${code}/votes`, { token: t, candidateId, comment });
      dirtyComments.current.delete(key);
      setTimeout(() => setSavedFlash((cur) => (cur === `${key}:comment` ? '' : cur)), 1500);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!checkedToken) {
    return (
      <main className="container">
        <Footer />
      </main>
    );
  }

  if (!token) {
    return (
      <main className="container">
        <div className="logo" style={{ fontSize: 20, padding: '16px 0 4px' }}>
          {LABELS.app.title}
        </div>
        <div className="card">
          <h2>{L.title}</h2>
          <p className="hint">{L.joinHint}</p>
          <p style={{ textAlign: 'center', marginTop: 12 }}>
            <a className="link" href={`/salon/${code}`}>
              {L.backLink}
            </a>
          </p>
        </div>
        <Footer />
      </main>
    );
  }

  const averages: VoteAverages = state?.voteAverages ?? {};

  // Grisage basé sur les tops validés côté admin (résultats réels, visibles de tous) :
  // dès que le top 12 est saisi, seules les cartes du top 12 restent normales ;
  // dès que le top 5 est saisi, seules les cartes du top 5 restent normales.
  const liveResults = state?.results ?? {};
  const realTop15: string[] = liveResults.top15 ?? [];
  const realTop5: string[] = liveResults.top5 ?? [];
  const dimmed = (id: number) => {
    const idStr = String(id);
    if (realTop5.length > 0) return !realTop5.includes(idStr);
    if (realTop15.length > 0) return !realTop15.includes(idStr);
    return false;
  };

  const norm = (v: string) => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const query = norm(search.trim());
  const filtered = (state?.candidates ?? []).filter((c) => {
    if (!query) return true;
    return norm(c.region).includes(query);
  });

  return (
    <main className="container">
      <div className="logo" style={{ fontSize: 20, padding: '16px 0 4px' }}>
        {LABELS.app.title}
      </div>
      <div className="card">
        <h2>{L.title}</h2>
        <p className="hint">{L.averagesHint}</p>
        <p className="hint" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span>{L.favoritesHint}</span>
          <strong style={{ color: 'var(--gold)', whiteSpace: 'nowrap' }}>{L.favoritesCount(favCount())}</strong>
        </p>
        <p style={{ textAlign: 'center', marginTop: 8 }}>
          <a className="link" href={`/salon/${code}`}>
            {L.backLink}
          </a>
        </p>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="search-wrap">
        <input
          className="search"
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={L.searchPlaceholder}
        />
        {search && (
          <button
            type="button"
            className="search-clear"
            onClick={() => setSearch('')}
            aria-label="Effacer la recherche"
          >
            ✕
          </button>
        )}
      </div>

      {query && (
        <p className="hint" style={{ marginTop: 0 }}>
          {filtered.length} miss{filtered.length > 1 ? 's' : ''} trouvée{filtered.length > 1 ? 's' : ''}
        </p>
      )}

      <div className="misses-grid">
        {filtered.map((c) => {
          const info = MISSES[c.region];
          const my = votes[String(c.id)] ?? { ...EMPTY_VOTE };
          const avg = averages[String(c.id)];
          return (
            <div className={'card miss-card' + (dimmed(c.id) ? ' dimmed' : '')} key={c.id}>
              <MissPhoto region={c.region} size={96} />
              <div className="miss-card-region">{c.region}</div>
              <div className="miss-card-name">{info?.name ?? c.region}</div>
              <div className="miss-card-meta">{info ? `${info.age} ans · ${info.height}` : ''}</div>
              <button
                type="button"
                className={'fav-toggle' + ((votes[String(c.id)]?.favorite === 1) ? ' on' : '')}
                onClick={() => toggleFavorite(c.id)}
              >
                {votes[String(c.id)]?.favorite === 1 ? '★' : '☆'} {L.favoriteToggle}
              </button>
              {CATEGORIES.map((cat) => (
                <div className="vote-row" key={cat}>
                  <span className="vote-cat">{L.categories[cat]}</span>
                  <Stars value={my[cat]} onPick={(n) => vote(c.id, cat, n)} />
                  <span className="vote-saved">{savedFlash === `${c.id}:${cat}` ? '✓' : ''}</span>
                </div>
              ))}
              <CommentBox
                value={comments[String(c.id)] ?? ''}
                placeholder={L.commentPlaceholder}
                saved={savedFlash === `${c.id}:comment`}
                onChange={(v) => setComments((m) => ({ ...m, [String(c.id)]: v }))}
                onSave={() => saveComment(c.id)}
                onEdit={() => dirtyComments.current.add(String(c.id))}
              />
              {avg && (
                <div className="miss-card-avg">
                  {L.averagesTitle} — {L.categories.beaute} {fmt(avg.beaute)} · {L.categories.demarche}{' '}
                  {fmt(avg.demarche)} · {L.categories.oral} {fmt(avg.oral)} ({L.votesCount(avg.votes)})
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Footer />
    </main>
  );
}
