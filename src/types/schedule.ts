export type AppTab = 'sk' | 'timetable' | 'weeks' | 'maintenance';

export interface SkSubjectRef {
  kssr2016?: number;
  kssr2017_36m?: number;
  kssr2018_36m?: number;
  t2_2018_36m?: number;
  t2_2019_39m?: number;
}

export interface SkSubject {
  id: string;
  name: string;
  tahun1Periods: number;
  tahap1MinHours: number;
  tahap1Periods: number;
  tahap2MinHours: number;
  tahap2Periods: number;
  refs?: SkSubjectRef;
}

export interface TimeSlot {
  id: string;
  label: string;
  timeRange: string;
  isBreak?: boolean;
  breakLetter?: string;
  fixedSubject?: string;
  countInQuota?: boolean;
}

export interface TimetableGrid {
  id: 'sk-y1' | 'sk-t1' | 'sk-t2';
  title: string;
  subtitle: string;
  days: string[];
  slots: TimeSlot[];
  /** grid[dayIndex][slotId] = subject code string or '' */
  cells: Record<string, string>[];
  /** Optional disabled slots per day (e.g. Friday afternoon slots on SK) */
  disabledSlotsByDay?: Record<number, string[]>;
}

export interface DeductionItem {
  id: string;
  name: string;
  dateRange: string;
  days: number;
  notes: string;
}

export interface WeekDeductionState {
  baseSchoolWeeks: number;
  daysPerWeek: number;
  items: DeductionItem[];
}
