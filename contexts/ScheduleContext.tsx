import { ScheduleItem, scheduleService } from '@/services/scheduleService';
import { createScheduleContext } from './createScheduleContext';

const schedule = createScheduleContext<ScheduleItem>('useSchedule', scheduleService);

export const ScheduleProvider = schedule.Provider;
export const useScheduleContext = schedule.useValue;
