import type { DayEntry } from './dayPlan';

/** The kitchen-screen page (cast/index.html, published with GitHub Pages). */
export const CAST_PAGE_URL = 'https://villadsclaes.github.io/Legeaftale/';

interface Lookup {
  activity: (id: string) => { title: string; emoji: string } | undefined;
  chore: (id: string) => { title: string; emoji: string } | undefined;
}

/** The page URL with the day's plan in the fragment, in the shape cast/index.html reads. */
export function castUrl(title: string, plan: DayEntry[], find: Lookup): string {
  const e = plan.flatMap((entry) => {
    if (entry.kind === 'chore-slot') return [{ k: 's' }];
    const ref =
      entry.kind === 'chore' ? find.chore(entry.item.choreId) : find.activity(entry.item.activityId);
    if (!ref) return [];
    return [
      {
        k: entry.kind === 'chore' ? 'c' : 'p',
        m: ref.emoji,
        n: ref.title,
        d: entry.item.completed,
        l: entry.kind === 'play' && !!entry.lockedLabel,
      },
    ];
  });
  return `${CAST_PAGE_URL}#${encodeURIComponent(JSON.stringify({ t: title, e }))}`;
}
