import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { createScheduleStore, DayItem, ScheduleState, WeeklyRule } from '@/services/scheduleStore';

type Store<T extends DayItem> = ReturnType<typeof createScheduleStore<T>>;

export interface ScheduleContextValue<T extends DayItem> {
  items: T[];
  rules: WeeklyRule[];
  loading: boolean;
  forDay: (dayKey: string) => T[];
  ruleOf: (item: T) => WeeklyRule | undefined;
  add: (dayKey: string, refId: string) => Promise<void>;
  toggle: (id: string) => Promise<void>;
  move: (id: string, dayKey: string) => Promise<void>;
  copyTo: (id: string, dayKey: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  makeWeekly: (id: string) => Promise<void>;
  stopWeekly: (ruleId: string) => Promise<void>;
  fillWeekly: (dayKeys: string[]) => Promise<void>;
}

/**
 * A React provider and hook around a schedule store. onChange runs after every load and change, with the
 * new state and the id of the item that was just completed, if any.
 */
export function createScheduleContext<T extends DayItem>(
  name: string,
  store: Store<T>,
  onChange?: (state: ScheduleState<T>, completedId?: string) => void,
) {
  const Ctx = createContext<ScheduleContextValue<T> | undefined>(undefined);

  function Provider({ children }: { children: ReactNode }) {
    const [state, setState] = useState<ScheduleState<T>>({ items: [], rules: [] });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
      store.load().then((s) => {
        setState(s);
        setLoading(false);
        onChange?.(s);
      });
    }, []);

    const run = useCallback(async (p: Promise<ScheduleState<T>>) => setState(await p), []);

    const toggle = useCallback(async (id: string) => {
      const s = await store.toggle(id);
      setState(s);
      if (s.items.find((i) => i.id === id)?.completed) onChange?.(s, id);
    }, []);

    const value = useMemo<ScheduleContextValue<T>>(
      () => ({
        ...state,
        loading,
        forDay: (dayKey) =>
          state.items.filter((i) => i.dayKey === dayKey).sort((a, b) => a.addedAt - b.addedAt),
        ruleOf: (item) => (item.ruleId ? state.rules.find((r) => r.id === item.ruleId) : undefined),
        add: (dayKey, refId) => run(store.add(dayKey, refId)),
        toggle,
        move: (id, dayKey) => run(store.move(id, dayKey)),
        copyTo: (id, dayKey) => run(store.copyTo(id, dayKey)),
        remove: (id) => run(store.remove(id)),
        makeWeekly: (id) => run(store.makeWeekly(id)),
        stopWeekly: (ruleId) => run(store.stopWeekly(ruleId)),
        fillWeekly: (dayKeys) => run(store.fillWeekly(dayKeys)),
      }),
      [state, loading, run, toggle],
    );

    return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
  }

  function useValue() {
    const ctx = useContext(Ctx);
    if (!ctx) throw new Error(`${name} must be used within its provider`);
    return ctx;
  }

  return { Provider, useValue };
}
