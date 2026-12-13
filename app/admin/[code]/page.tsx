'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api, getToken, type StateResponse } from '@/lib/client';
import { LABELS } from '@/lib/labels';
import { RULES } from '@/lib/rules';
import { MissPhoto } from '@/app/_components/MissPhoto';
import { Footer } from '@/app/_components/Footer';

const STAGE_TEXT: Record<string, string> = LABELS.admin.stageText;

export default function AdminPage() {
  const params = useParams<{ code: string }>();
  const code = (params.code || '').toUpperCase();
  const [token, setTok] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [state, setState] = useState<StateResponse | null>(null);
  const [error, setError] = useState('');
  const [infos, setInfos] = useState<Record<string, string>>({});
  const [top15Sel, setTop15Sel] = useState('');
  const [top5Sel, setTop5Sel] = useState('');
  const [podiumRanks, setPodiumRanks] = useState<Record<string, string>>({});
  const [podiumError, setPodiumError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setTok(getToken(code));
    setChecked(true);
  }, [code]);

  useEffect(() => {
    const saved = state?.results.podium ?? [];
    setPodiumRanks((prev) => {
      if (Object.keys(prev).length > 0 || saved.length === 0) return prev;
      return Object.fromEntries(saved.map((id, i) => [id, String(i + 1)]));
    });
  }, [state?.results.podium]);

  const refresh = useCallback(async () => {
    try {
      const s = await api<StateResponse>(`/api/salons/${code}/state${token ? `?token=${token}` : ''}`);
      setState(s);
      if (!s.isAdmin) setError(LABELS.admin.notAdmin);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [code, token]);

  useEffect(() => {
    if (!checked) return;
    refresh();
    const id = setInterval(refresh, 4000);
    return () => clearInterval(id);
  }, [checked, refresh]);

  async function act(payload: Record<string, unknown>, okMsg: string, infoKey: string) {
    setError('');
    try {
      await api(`/api/salons/${code}/admin`, { token, ...payload });
      setInfos({ [infoKey]: okMsg });
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/salon/${code}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError(LABELS.admin.copyError);
    }
  }

  if (!checked) return <main className="container" />;
  if (!state) {
    return (
      <main className="container">
        <div className="logo">{LABELS.admin.title}</div>
        <p className="tagline">{LABELS.admin.loading}</p>
        {error && <p className="error">{error}</p>}
      </main>
    );
  }

  const byId = new Map(state.candidates.map((c) => [String(c.id), c]));
  const stage = state.stage;
  const top15 = state.results.top15 ?? [];
  const top5 = state.results.top5 ?? [];
  const podium = state.results.podium ?? [];
  const top15Pool = state.candidates;
  const top5Pool = state.candidates.filter((c) => top15.includes(String(c.id)));

  function medal(rank: number): string {
    return rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}.`;
  }

  function regionsOf(ids: string[]): string {
    return ids.map((id) => byId.get(id)?.region ?? '?').join(', ');
  }

  // Sauvegarde automatique : à chaque position choisie, le podium (même partiel)
  // est enregistré et le classement des amis recalcule les points en direct.
  async function autoSavePodium(ranks: Record<string, string>) {
    const assigned = top5.filter((cid) => ranks[cid]);
    if (assigned.length === 0) return;
    const values = assigned.map((cid) => ranks[cid]);
    if (new Set(values).size !== values.length) {
      setPodiumError(LABELS.admin.podiumDuplicateError);
      return;
    }
    setPodiumError('');
    const ordered = assigned.sort((a, b) => Number(ranks[a]) - Number(ranks[b]));
    await act({ action: 'setResults', stage: 'podium', ids: ordered }, LABELS.admin.podiumAutoSaved(assigned.length), 'results-podium');
  }

  function ResultsBlock({
    resStage,
    max,
    label,
    saved,
    addLabel,
    chooseLabel,
    savedLabel,
    selected,
    setSelected,
    candidates,
    emptyPoolHint,
  }: {
    resStage: 'top15' | 'top5' | 'podium';
    max: number;
    label: string;
    saved: string[];
    addLabel: string;
    chooseLabel: string;
    savedLabel: (regions: string) => string;
    selected: string;
    setSelected: (v: string) => void;
    candidates: StateResponse['candidates'];
    emptyPoolHint?: string;
  }) {
    const complete = saved.length === max;
    const available = candidates.filter((c) => !saved.includes(String(c.id)));
    return (
      <div className="admin-section">
        <label>{label}</label>
        {available.length === 0 && !complete ? (
          <p className="hint">{emptyPoolHint}</p>
        ) : (
          <select value={selected} onChange={(e) => setSelected(e.target.value)} disabled={complete}>
            <option value="">{chooseLabel}</option>
            {available.map((c) => (
              <option key={c.id} value={c.id}>
                {c.region}
              </option>
            ))}
          </select>
        )}
        <button
          className="small"
          disabled={complete || !selected}
          onClick={() =>
            act(
              {
                action: 'setResults',
                stage: resStage,
                ids: [...saved, selected],
              },
              LABELS.admin.resultsSaved(resStage === 'podium' ? 'Podium' : resStage === 'top15' ? LABELS.admin.top15Name : 'Top 5'),
              `results-${resStage}`
            ).then(() => setSelected(''))
          }
        >
          {complete ? `✔ ${saved.length}/${max}` : `➕ ${addLabel} (${saved.length}/${max})`}
        </button>
        {infos[`results-${resStage}`] && <p className="success">{infos[`results-${resStage}`]}</p>}
        {saved.length > 0 && (
          <>
            <p className="hint">{savedLabel(regionsOf(saved))}</p>
            <button
              className="small secondary danger"
              onClick={() => act({ action: 'resetResults', stage: resStage }, 'Résultats réinitialisés', `reset-${resStage}`)}
            >
              Réinitialiser
            </button>
            {infos[`reset-${resStage}`] && <p className="success">{infos[`reset-${resStage}`]}</p>}
          </>
        )}
      </div>
    );
  }

  return (
    <main className="container">
      <div className="logo" style={{ fontSize: 20, padding: '16px 0 4px' }}>
        {LABELS.admin.title} · {state.code}
      </div>
      <p style={{ textAlign: 'center', marginTop: 4 }}>
        <button className="small" onClick={copyInvite}>
          {LABELS.admin.copyInvite}
        </button>
        {copied && <span className="success" style={{ marginLeft: 8 }}>{LABELS.admin.inviteCopied}</span>}
      </p>
      <div className="card">
        <h2>{STAGE_TEXT[stage] ?? stage}</h2>
        {stage === 'top15_open' && (
          <>
            <button onClick={() => act({ action: 'lock' }, LABELS.admin.lockMsg, 'stage')}>{LABELS.admin.lockButton}</button>
            {infos.stage && <p className="success">{infos.stage}</p>}
          </>
        )}
        {stage === 'top15_locked' && (
          <>
            <button onClick={() => act({ action: 'open', stage: 'top5' }, LABELS.admin.openTop5Msg, 'stage')}>{LABELS.admin.openTop5Button}</button>
            {infos.stage && <p className="success">{infos.stage}</p>}
          </>
        )}
        {stage === 'top5_open' && (
          <>
            <button onClick={() => act({ action: 'lock' }, LABELS.admin.lockTop5Msg, 'stage')}>{LABELS.admin.lockTop5Button}</button>
            {infos.stage && <p className="success">{infos.stage}</p>}
            <p className="hint">Saisis les 5 finalistes ci-dessous pendant l’annonce, puis verrouille.</p>
          </>
        )}
        {stage === 'top5_locked' && (
          <>
            <button onClick={() => act({ action: 'open', stage: 'final' }, LABELS.admin.openFinalMsg, 'stage')}>{LABELS.admin.openFinalButton}</button>
            {infos.stage && <p className="success">{infos.stage}</p>}
          </>
        )}
        {stage === 'final_open' && (
          <>
            <button onClick={() => act({ action: 'lock' }, LABELS.admin.lockFinalMsg, 'stage')}>{LABELS.admin.lockFinalButton}</button>
            {infos.stage && <p className="success">{infos.stage}</p>}
            <p className="hint">Saisis le podium ci-dessous pendant le couronnement, puis verrouille.</p>
          </>
        )}
        {stage === 'final_locked' && (
          <>
            <button onClick={() => act({ action: 'finish' }, LABELS.admin.finishMsg, 'stage')}>{LABELS.admin.finishButton}</button>
            {infos.stage && <p className="success">{infos.stage}</p>}
          </>
        )}
        {stage === 'done' && <p className="success">{LABELS.admin.doneText}</p>}
      </div>

      {state.pending && (
        <div className="card">
          <h2>{LABELS.admin.pendingTitle}</h2>
          {([['top15', LABELS.admin.top15Name], ['top5', 'Top 5'], ['order', 'Podium']] as const).map(([key, name]) => {
            const waiting = state.pending![key];
            const done = state.counts[key];
            const total = state.counts.players;
            return (
              <div className="order-row" key={key}>
                <span className="names">{name}</span>
                <span className="hint">
                  ✅ {done}/{total} validés —{' '}
                  {waiting.length === 0 ? LABELS.admin.pendingAll : `${LABELS.admin.pendingWaiting} ${waiting.join(', ')}`}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {stage.startsWith('final') && state.classement.length > 0 && (
        <div className="card">
          <h2>{LABELS.admin.liveTitle}</h2>
          <p className="hint">{LABELS.admin.liveHint}</p>
          <table className="scores">
            <thead>
              <tr>
                <th />
                <th>{LABELS.joueur.scoresHead.player}</th>
                <th>{LABELS.joueur.scoresHead.top15}</th>
                <th>{LABELS.joueur.scoresHead.top5}</th>
                <th>{LABELS.joueur.scoresHead.order}</th>
                <th>{LABELS.joueur.scoresHead.total}</th>
              </tr>
            </thead>
            <tbody>
              {state.classement.map((p) => (
                <tr key={p.pseudo} style={p.pseudo === state.me?.pseudo ? { color: 'var(--gold)' } : undefined}>
                  <td>{medal(p.rank)}</td>
                  <td>{p.pseudo}</td>
                  <td>{p.score.top15}</td>
                  <td>{p.score.top5}</td>
                  <td>{p.score.order}</td>
                  <td>
                    <strong>{p.score.total}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card">
        <h2>{LABELS.admin.resultsTitle}</h2>

        <ResultsBlock
          resStage="top15"
          max={RULES.top15.size}
          label={LABELS.admin.top15Label}
          saved={top15}
          addLabel={LABELS.admin.top15Save}
          chooseLabel={LABELS.admin.chooseMiss}
          savedLabel={LABELS.admin.top15Saved}
          selected={top15Sel}
          setSelected={setTop15Sel}
          candidates={top15Pool}
        />

        <ResultsBlock
          resStage="top5"
          max={5}
          label={LABELS.admin.top5Label}
          saved={top5}
          addLabel={LABELS.admin.top5Save}
          chooseLabel={LABELS.admin.chooseMiss}
          savedLabel={LABELS.admin.top5Saved}
          selected={top5Sel}
          setSelected={setTop5Sel}
          candidates={top5Pool}
          emptyPoolHint={LABELS.admin.top5NeedTop15}
        />

        {top5.length === 5 ? (
          <div className="admin-section">
            <label>{LABELS.admin.podiumLabel}</label>
            <p className="hint">{LABELS.admin.podiumHint}</p>
            {top5.map((id) => (
              <div className="order-row" key={id}>
                <MissPhoto region={byId.get(id)?.region ?? id} size={36} />
                <span className="names">{byId.get(id)?.region ?? id}</span>
                <select
                  value={podiumRanks[id] ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const next = { ...podiumRanks };
                    if (val) next[id] = val;
                    else delete next[id];
                    setPodiumRanks(next);
                    autoSavePodium(next);
                  }}
                >
                  <option value="">{LABELS.admin.podiumChoosePosition}</option>
                  {LABELS.admin.podiumPositions.map((lbl, i) => (
                    <option key={String(i + 1)} value={String(i + 1)}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            {podiumError && <p className="error">{podiumError}</p>}
            {infos['results-podium'] && <p className="success">{infos['results-podium']}</p>}
            <button
              className="small secondary danger"
              onClick={() =>
                act({ action: 'resetResults', stage: 'podium' }, 'Résultats réinitialisés', 'reset-podium').then(() => setPodiumRanks({}))
              }
            >
              Réinitialiser
            </button>
            {infos['reset-podium'] && <p className="success">{infos['reset-podium']}</p>}
          </div>
        ) : (
          <div className="admin-section">
            <label>{LABELS.admin.podiumLabel}</label>
            <p className="hint">{LABELS.admin.podiumNeedTop5}</p>
          </div>
        )}
      </div>

      <div className="card">
        <h2>{LABELS.admin.candidatesTitle(state.candidates.length)}</h2>
        <p className="hint">{LABELS.admin.candidatesHint}</p>
        <div style={{ marginTop: 12 }}>
          {state.candidates.map((c) => (
            <span className="chip" key={c.id}>
              {c.region}
            </span>
          ))}
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      <p style={{ textAlign: 'center', marginTop: 16 }}>
        <a className="link" href={`/salon/${code}`}>
          {LABELS.admin.backLink}
        </a>
      </p>

      <Footer />
    </main>
  );
}
