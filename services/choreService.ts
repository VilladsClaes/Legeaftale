import catalog from '@/data/choreCatalog.json';
import { storage } from './storage';

/** The Techtree life-skill goal (content/hjem) a chore practises, and the sub-goal it ticks off when there is one. */
export interface TechtreeLink {
  goal: string;
  goalTitle: string;
  subgoal?: string;
}

export interface Chore {
  id: string;
  title: string;
  emoji: string;
  color: string;
  description: string;
  createdAt: number;
  /** Catalog chores have a category; chores the family creates themselves do not. */
  category?: string;
  ages?: string;
  techtree?: TechtreeLink;
}

export interface ChoreCategory {
  id: string;
  name: string;
  emoji: string;
}

export const CHORE_CATEGORIES: ChoreCategory[] = catalog.categories;

// Catalog chores ship with the app and are never stored, so a new app version brings its new chores along.
export const CATALOG_CHORES: Chore[] = catalog.chores.map((c) => ({ ...c, createdAt: 0 }));
const CATALOG_IDS = new Set(CATALOG_CHORES.map((c) => c.id));

// Holds only the family's own chores. Before the catalog existed it also held five seed chores;
// those now live in the catalog under the same ids and are skipped here.
const KEY = 'legeaftale.chores.v1';

async function ownChores(): Promise<Chore[]> {
  const all = await storage.get<Chore[]>(KEY, []);
  return all.filter((c) => !CATALOG_IDS.has(c.id));
}

export const choreService = {
  async list(): Promise<Chore[]> {
    return [...(await ownChores()), ...CATALOG_CHORES];
  },
  async save(chore: Chore): Promise<void> {
    if (CATALOG_IDS.has(chore.id)) return;
    const own = await ownChores();
    const idx = own.findIndex((c) => c.id === chore.id);
    if (idx >= 0) own[idx] = chore;
    else own.unshift(chore);
    await storage.set(KEY, own);
  },
  async remove(id: string): Promise<void> {
    const own = await ownChores();
    await storage.set(
      KEY,
      own.filter((c) => c.id !== id),
    );
  },
  create(input: Omit<Chore, 'id' | 'createdAt'>): Chore {
    return {
      ...input,
      id: `chore-${Date.now()}-${Math.round(Math.random() * 1000)}`,
      createdAt: Date.now(),
    };
  },
};
