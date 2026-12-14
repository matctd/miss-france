export type StateResponse = {
  code: string;
  stage: string;
  isAdmin: boolean;
  me: { pseudo: string; picks: Record<string, string[]> } | null;
  candidates: { id: number; region: string }[];
  counts: { players: number; top15: number; top5: number; order: number };
  pending?: { top15: string[]; top5: string[]; order: string[] } | null;
  myVotes: Record<
    string,
    { beaute: number; demarche: number; oral: number; comment: string; favorite: number }
  > | null;
  voteAverages: Record<string, { beaute: number; demarche: number; oral: number; votes: number }> | null;
  revealedPicks: Record<string, Record<string, string[]>>;
  results: Record<string, string[]>;
  classement: {
    pseudo: string;
    rank: number;
    score: { top15: number; top5: number; order: number; total: number };
  }[];
};

export type Candidate = StateResponse['candidates'][number];

export function tokenKey(code: string): string {
  return `mp_token_${code.toUpperCase()}`;
}

export function getToken(code: string): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(tokenKey(code));
}

export function setToken(code: string, token: string): void {
  window.localStorage.setItem(tokenKey(code.toUpperCase()), token);
}

export async function api<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as { error?: string }).error || 'Erreur inconnue');
  return json as T;
}
