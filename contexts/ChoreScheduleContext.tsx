import { ChoreScheduleItem, choreScheduleService } from '@/services/choreScheduleService';
import { techtreeService } from '@/services/techtreeService';
import { createScheduleContext } from './createScheduleContext';

// Completing a chore (and opening the app, to catch up after being offline) may tick a Techtree sub-goal.
const choreSchedule = createScheduleContext<ChoreScheduleItem>('useChoreSchedule', choreScheduleService, (s) => {
  techtreeService.sync(s.items);
});

export const ChoreScheduleProvider = choreSchedule.Provider;
export const useChoreScheduleContext = choreSchedule.useValue;
