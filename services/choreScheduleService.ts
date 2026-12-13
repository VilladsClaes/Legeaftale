import { createScheduleStore, DayItem } from './scheduleStore';

export interface ChoreScheduleItem extends DayItem {
  choreId: string;
}

export const choreScheduleService = createScheduleStore<ChoreScheduleItem>({
  itemsKey: 'legeaftale.choreSchedule.v1',
  rulesKey: 'legeaftale.choreSchedule.weekly.v1',
  prefix: 'csh',
  refOf: (i) => i.choreId,
  make: (base, choreId) => ({ ...base, choreId }),
});
