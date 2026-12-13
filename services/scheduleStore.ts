import { fromDayKey, toDayKey } from './dateUtils';
import { storage } from './storage';

/** What plays and chores on a day have in common. */
export interface DayItem {
  id: string;
  dayKey: string;
  completed: boolean;
  completedAt?: number;
  addedAt: number;
  /** Set when the item was made by a weekly rule (or turned into one). */
  ruleId?: string;
}

/** "Every <weekday>": the item is put on each matching day from fromDayKey on, except days in skip. */
export interface WeeklyRule {
  id: string;
  refId: string;
  weekday: number;
  fromDayKey: string;
  /** Order within the day, taken from the item the rule was made from. */
  addedAt: number;
  skip: string[];
}

export interface ScheduleState<T extends DayItem> {
  items: T[];
  rules: WeeklyRule[];
}

interface Options<T extends DayItem> {
  itemsKey: string;
  rulesKey: string;
  prefix: string;
  refOf: (item: T) => string;
  make: (base: DayItem, refId: string) => T;
}

const newId = (prefix: string) => `${prefix}-${Date.now()}-${Math.round(Math.random() * 100000)}`;

/**
 * A day schedule (plays or chores) in AsyncStorage, with weekly rules. Every change runs through one queue,
 * so a toggle and the weekly fill-in can never overwrite each other's read-modify-write.
 */
export function createScheduleStore<T extends DayItem>(o: Options<T>) {
  let queue: Promise<unknown> = Promise.resolve();

  const load = async (): Promise<ScheduleState<T>> => ({
    items: await storage.get<T[]>(o.itemsKey, []),
    rules: await storage.get<WeeklyRule[]>(o.rulesKey, []),
  });

  /** Runs fn on the current state and saves what it returns. */
  const change = (fn: (s: ScheduleState<T>) => ScheduleState<T> | null): Promise<ScheduleState<T>> => {
    const run = queue.then(async () => {
      const s = await load();
      const next = fn(s);
      if (!next) return s;
      if (next.items !== s.items) await storage.set(o.itemsKey, next.items);
      if (next.rules !== s.rules) await storage.set(o.rulesKey, next.rules);
      return next;
    });
    queue = run.catch(() => undefined);
    return run;
  };

  const updateItem = (id: string, fn: (i: T) => T) =>
    change((s) => ({ ...s, items: s.items.map((i) => (i.id === id ? fn(i) : i)) }));

  return {
    load,

    add: (dayKey: string, refId: string) =>
      change((s) => ({
        ...s,
        items: [...s.items, o.make({ id: newId(o.prefix), dayKey, completed: false, addedAt: Date.now() }, refId)],
      })),

    toggle: (id: string) =>
      updateItem(id, (i) => ({ ...i, completed: !i.completed, completedAt: i.completed ? undefined : Date.now() })),

    move: (id: string, dayKey: string) =>
      updateItem(id, (i) => ({ ...i, dayKey, completed: false, completedAt: undefined, ruleId: undefined })),

    copyTo: (id: string, dayKey: string) =>
      change((s) => {
        const src = s.items.find((i) => i.id === id);
        if (!src) return null;
        const copy = o.make({ id: newId(o.prefix), dayKey, completed: false, addedAt: Date.now() }, o.refOf(src));
        return { ...s, items: [...s.items, copy] };
      }),

    /** Removes the item from its day. A weekly item stays away on that day only; the rule goes on. */
    remove: (id: string) =>
      change((s) => {
        const item = s.items.find((i) => i.id === id);
        if (!item) return null;
        const rules = item.ruleId
          ? s.rules.map((r) => (r.id === item.ruleId ? { ...r, skip: [...r.skip, item.dayKey] } : r))
          : s.rules;
        return { items: s.items.filter((i) => i.id !== id), rules };
      }),

    makeWeekly: (id: string) =>
      change((s) => {
        const item = s.items.find((i) => i.id === id);
        if (!item || item.ruleId) return null;
        const rule: WeeklyRule = {
          id: newId('weekly'),
          refId: o.refOf(item),
          weekday: fromDayKey(item.dayKey).getDay(),
          fromDayKey: item.dayKey,
          addedAt: item.addedAt,
          skip: [],
        };
        return {
          items: s.items.map((i) => (i.id === id ? { ...i, ruleId: rule.id } : i)),
          rules: [...s.rules, rule],
        };
      }),

    /** Ends a weekly rule. Days already done are kept; coming days that are not done yet are cleared. */
    stopWeekly: (ruleId: string) =>
      change((s) => {
        const today = toDayKey(new Date());
        const rule = s.rules.find((r) => r.id === ruleId);
        if (!rule) return null;
        return {
          rules: s.rules.filter((r) => r.id !== ruleId),
          items: s.items
            .filter(
              (i) =>
                !(i.ruleId === ruleId && i.dayKey > today && i.dayKey !== rule.fromDayKey && !i.completed),
            )
            .map((i) => (i.ruleId === ruleId ? { ...i, ruleId: undefined } : i)),
        };
      }),

    /** Puts the weekly items on the given days, where they are missing. */
    fillWeekly: (dayKeys: string[]) =>
      change((s) => {
        const added: T[] = [];
        for (const rule of s.rules) {
          for (const dayKey of dayKeys) {
            if (dayKey < rule.fromDayKey || rule.skip.includes(dayKey)) continue;
            if (fromDayKey(dayKey).getDay() !== rule.weekday) continue;
            if (s.items.some((i) => i.ruleId === rule.id && i.dayKey === dayKey)) continue;
            added.push(
              o.make(
                { id: newId(o.prefix), dayKey, completed: false, addedAt: rule.addedAt, ruleId: rule.id },
                rule.refId,
              ),
            );
          }
        }
        return added.length ? { ...s, items: [...s.items, ...added] } : null;
      }),
  };
}
