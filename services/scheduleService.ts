import { createScheduleStore, DayItem } from './scheduleStore';

export interface ScheduleItem extends DayItem {
  activityId: string;
}

export const scheduleService = createScheduleStore<ScheduleItem>({
  itemsKey: 'legeaftale.schedule.v1',
  rulesKey: 'legeaftale.schedule.weekly.v1',
  prefix: 'sch',
  refOf: (i) => i.activityId,
  make: (base, activityId) => ({ ...base, activityId }),
});
