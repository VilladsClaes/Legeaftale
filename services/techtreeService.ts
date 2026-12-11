import { CATALOG_CHORES } from './choreService';
import type { ChoreScheduleItem } from './choreScheduleService';
import { storage } from './storage';

/**
 * Techtree (techtree.villadsclaes.dk) syncing.
 *
 * A parent connects the app with the parent code the teacher gave them. Techtree answers with a session
 * cookie (60 days, renewed on use) that the phone's HTTP stack keeps; the code itself is never stored.
 *
 * When the child has completed a catalog chore TIMES_TO_TICK times, the matching sub-goal of the Techtree
 * home goal is ticked off via the parent API. Goals are found by their stable slug and sub-goals by their
 * title, never by database ids.
 */
export const TECHTREE_URL = 'https://techtree.villadsclaes.dk';
export const TIMES_TO_TICK = 3;

const KEY = 'legeaftale.techtree.v1';

export interface TechtreeState {
  connected: boolean;
  childName?: string;
  /** "goalSlug|sub-goal title" keys that Techtree has confirmed as ticked. */
  ticked: string[];
  lastSyncAt?: number;
  lastError?: string;
}

export interface SyncResult {
  ticked: string[];
  error?: string;
}

const EMPTY: TechtreeState = { connected: false, ticked: [] };

interface TreeGoal {
  slug: string;
  subGoals: { id: number; title: string }[];
}

class NotSignedIn extends Error {}

const linkKey = (goal: string, subgoal: string) => `${goal}|${subgoal.trim()}`;

async function api<T>(path: string, init?: RequestInit): Promise<T | null> {
  const res = await fetch(`${TECHTREE_URL}${path}`, {
    credentials: 'include',
    ...init,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...init?.headers },
  });
  if (res.status === 401) throw new NotSignedIn();
  if (!res.ok) {
    // 403 (not a home goal), 404 and 409 (goal locked / needs evidence) are answers about one sub-goal.
    if ([403, 404, 409].includes(res.status)) return null;
    throw new Error(`Techtree svarede ${res.status}`);
  }
  return (await res.json()) as T;
}

async function save(state: TechtreeState) {
  await storage.set(KEY, state);
  listeners.forEach((l) => l(state));
}

const listeners = new Set<(s: TechtreeState) => void>();
let running: Promise<SyncResult> | null = null;

/** How many times each chore has been completed, over every day. */
export function completionCounts(items: ChoreScheduleItem[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const i of items) if (i.completed) counts.set(i.choreId, (counts.get(i.choreId) ?? 0) + 1);
  return counts;
}

export const techtreeService = {
  async state(): Promise<TechtreeState> {
    return storage.get<TechtreeState>(KEY, EMPTY);
  },

  subscribe(listener: (s: TechtreeState) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /** Signs in with the parent code. Returns the child's name, or throws with a message for the parent. */
  async connect(code: string): Promise<string> {
    const res = await fetch(`${TECHTREE_URL}/api/auth/parent/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: code.trim() }),
    });
    if (res.status === 401) throw new Error('Koden passer ikke. Tjek den forældrekode, du har fået fra skolen.');
    if (res.status === 429) throw new Error('For mange forsøg. Vent et øjeblik og prøv igen.');
    if (!res.ok) throw new Error(`Techtree svarede ${res.status}. Prøv igen senere.`);
    const session = (await res.json()) as { parent?: { childName?: string } };
    const childName = session.parent?.childName ?? 'dit barn';
    const prev = await techtreeService.state();
    await save({ ...prev, connected: true, childName, lastError: undefined });
    return childName;
  },

  async disconnect(): Promise<void> {
    try {
      await fetch(`${TECHTREE_URL}/api/auth/logout`, { method: 'POST', credentials: 'include' });
    } catch {
      // Offline: the cookie simply runs out.
    }
    await save(EMPTY);
  },

  /**
   * Ticks off the Techtree sub-goals of every chore completed TIMES_TO_TICK times or more that has not been
   * ticked yet. Safe to call often: it does nothing when nothing is due, and only one sync runs at a time.
   */
  sync(items: ChoreScheduleItem[]): Promise<SyncResult> {
    running ??= doSync(items).finally(() => {
      running = null;
    });
    return running;
  },
};

async function doSync(items: ChoreScheduleItem[]): Promise<SyncResult> {
  const state = await techtreeService.state();
  if (!state.connected) return { ticked: [] };

  const done = new Set(state.ticked);
  const counts = completionCounts(items);
  const due = CATALOG_CHORES.filter((c) => {
    const t = c.techtree;
    return t?.subgoal && (counts.get(c.id) ?? 0) >= TIMES_TO_TICK && !done.has(linkKey(t.goal, t.subgoal));
  });
  if (due.length === 0) return { ticked: [] };

  const ticked: string[] = [];
  try {
    const tree = await api<{ goals: TreeGoal[] }>('/api/tree');
    const progress = await api<{ completedSubGoals: number[] }>('/api/parent/progress');
    const already = new Set(progress?.completedSubGoals ?? []);
    const bySlug = new Map((tree?.goals ?? []).map((g) => [g.slug, g]));

    for (const chore of due) {
      const { goal, subgoal } = chore.techtree!;
      const sub = bySlug.get(goal)?.subGoals.find((s) => s.title.trim() === subgoal!.trim());
      if (!sub) continue;
      const ok = already.has(sub.id)
        || (await api(`/api/parent/subgoals/${sub.id}`, { method: 'PUT', body: JSON.stringify({ completed: true }) })) !== null;
      if (ok) {
        done.add(linkKey(goal, subgoal!));
        if (!already.has(sub.id)) ticked.push(chore.title);
      }
    }
    await save({ ...state, ticked: [...done], lastSyncAt: Date.now(), lastError: undefined });
    return { ticked };
  } catch (e) {
    const signedOut = e instanceof NotSignedIn;
    const error = signedOut
      ? 'Forbindelsen til Techtree er udløbet. Forbind igen med forældrekoden.'
      : 'Kunne ikke nå Techtree. Prøver igen næste gang.';
    await save({ ...state, connected: !signedOut && state.connected, ticked: [...done], lastError: error });
    return { ticked, error };
  }
}
