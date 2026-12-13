'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, getToken, type StateResponse } from '@/lib/client';
import { MISSES } from '@/lib/misses';
import { LABELS } from '@/lib/labels';
import { MissPhoto } from '@/app/_components/MissPhoto';
import { Footer } from '@/app/_components/Footer';

const CATEGORIES = ['beaute', 'demarche', 'oral'] as const;
type Category = (typeof CATEGORIES)[number];
type MyVotes = NonNullable<StateResponse['myVotes']>;
type VoteAverages = NonNullable<StateResponse['voteAverages']>;

const EMPTY_VOTE = { beaute: 0, demarche: 0, oral: 0 };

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
    } catch (e) {
      setError((e as Error).message);
    }
  }, [code]);

  useEffect(() => {
    if (!checkedToken) return;
    refresh();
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

  return (
    <main className="container">
      <div className="logo" style={{ fontSize: 20, padding: '16px 0 4px' }}>
        {LABELS.app.title}
      </div>
      <div className="card">
        <h2>{L.title}</h2>
        <p className="hint">{L.averagesHint}</p>
        <p style={{ textAlign: 'center', marginTop: 8 }}>
          <a className="link" href={`/salon/${code}`}>
            {L.backLink}
          </a>
        </p>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="misses-grid">
        {(state?.candidates ?? []).map((c) => {
          const info = MISSES[c.region];
          const my = votes[String(c.id)] ?? { ...EMPTY_VOTE };
          const avg = averages[String(c.id)];
          return (
            <div className="card miss-card" key={c.id}>
              <MissPhoto region={c.region} size={96} />
              <div className="miss-card-region">{c.region}</div>
              <div className="miss-card-name">{info?.name ?? c.region}</div>
              <div className="miss-card-meta">{info ? `${info.age} ans · ${info.height}` : ''}</div>
              {CATEGORIES.map((cat) => (
                <div className="vote-row" key={cat}>
                  <span className="vote-cat">{L.categories[cat]}</span>
                  <Stars value={my[cat]} onPick={(n) => vote(c.id, cat, n)} />
                  <span className="vote-saved">{savedFlash === `${c.id}:${cat}` ? '✓' : ''}</span>
                </div>
              ))}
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
