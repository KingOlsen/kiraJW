import {
  SkSubject,
  TimetableGrid,
  WeekDeductionState,
} from '../types/schedule';

export interface SkCalculatedRow {
  avgHoursPerWeek: number;
  periodsPerWeek: number;
  annualHours: number;
  varianceHours: number;
}

export function calculateSkMetrics(
  minAnnualHours: number,
  periodsPerWeek: number,
  teachingWeeks: number,
  periodMinutes: number
): SkCalculatedRow {
  const safeWeeks = Math.max(1, teachingWeeks);
  const periodsPerHour = 60 / Math.max(10, periodMinutes);
  const avgHoursPerWeek = minAnnualHours / safeWeeks;
  const annualHours = (periodsPerWeek / periodsPerHour) * safeWeeks;
  const varianceHours = annualHours - minAnnualHours;
  return {
    avgHoursPerWeek,
    periodsPerWeek,
    annualHours,
    varianceHours,
  };
}

export function recommendSkPeriods(
  minAnnualHours: number,
  teachingWeeks: number,
  periodMinutes: number
): number {
  if (minAnnualHours <= 0) return 0;
  const safeWeeks = Math.max(1, teachingWeeks);
  const periodsPerHour = 60 / Math.max(10, periodMinutes);
  return Math.ceil((minAnnualHours / safeWeeks) * periodsPerHour);
}

export function calculateWeekDeduction(state: WeekDeductionState) {
  const totalDeductedDays = state.items.reduce((acc, item) => acc + Math.max(0, item.days || 0), 0);
  const daysPerWeek = Math.max(1, state.daysPerWeek);
  const deductedWeeksExact = totalDeductedDays / daysPerWeek;
  const deductedWeeksRounded = Math.round(deductedWeeksExact);
  const baseDays = state.baseSchoolWeeks * daysPerWeek;
  const effectiveDays = Math.max(0, baseDays - totalDeductedDays);
  const effectiveWeeksExact = effectiveDays / daysPerWeek;
  const effectiveWeeksRounded = Math.floor(effectiveWeeksExact);

  return {
    totalDeductedDays,
    deductedWeeksExact,
    deductedWeeksRounded,
    baseDays,
    effectiveDays,
    effectiveWeeksExact,
    effectiveWeeksRounded,
  };
}

export function countGridPeriods(grid: TimetableGrid): {
  perDay: number[];
  total: number;
  bySubject: Record<string, number>;
} {
  const bySubject: Record<string, number> = {};
  const perDay = grid.days.map((_, dayIdx) => {
    const disabled = grid.disabledSlotsByDay?.[dayIdx] || [];
    const dayRow = grid.cells[dayIdx] || {};
    let count = 0;
    for (const slot of grid.slots) {
      if (slot.isBreak || disabled.includes(slot.id)) continue;
      if (slot.fixedSubject) {
        if (slot.countInQuota) {
          count += 1;
          bySubject[slot.fixedSubject] = (bySubject[slot.fixedSubject] || 0) + 1;
        }
        continue;
      }
      const val = (dayRow[slot.id] || '').trim();
      if (val) {
        count += 1;
        bySubject[val] = (bySubject[val] || 0) + 1;
      }
    }
    return count;
  });

  const total = perDay.reduce((sum, n) => sum + n, 0);
  return { perDay, total, bySubject };
}

export function buildCsvExport(
  skSubjects: SkSubject[],
  skWeeks: number,
  periodMinutes: number,
  activeGrid: TimetableGrid
): string {
  const lines: string[] = [];
  lines.push(`KIRAAN BILANGAN WAKTU SEMINGGU SK (${skWeeks} Minggu, ${periodMinutes} min/waktu)`);
  lines.push('Bil,Subjek,Tahun 1 Waktu (C),T1 (Thn 2-3) Min Jam,T1 Jam/Mgg,T1 Waktu,T1 Jam Tahun,T1 Beza,T2 (Thn 4-6) Min Jam,T2 Jam/Mgg,T2 Waktu,T2 Jam Tahun,T2 Beza');
  skSubjects.forEach((s, idx) => {
    const t1 = calculateSkMetrics(s.tahap1MinHours, s.tahap1Periods, skWeeks, periodMinutes);
    const t2 = calculateSkMetrics(s.tahap2MinHours, s.tahap2Periods, skWeeks, periodMinutes);
    lines.push(
      [
        idx + 1,
        `"${s.name}"`,
        s.tahun1Periods,
        s.tahap1MinHours,
        t1.avgHoursPerWeek.toFixed(2),
        t1.periodsPerWeek,
        t1.annualHours,
        t1.varianceHours,
        s.tahap2MinHours,
        t2.avgHoursPerWeek.toFixed(2),
        t2.periodsPerWeek,
        t2.annualHours,
        t2.varianceHours,
      ].join(',')
    );
  });

  lines.push('');
  lines.push(`"${activeGrid.title}"`);
  const slotHeaders = activeGrid.slots.map((sl) => `"${sl.isBreak ? 'REHAT' : sl.label} (${sl.timeRange})"`).join(',');
  lines.push(`Hari,${slotHeaders},Jumlah Waktu`);
  const stats = countGridPeriods(activeGrid);
  activeGrid.days.forEach((day, dayIdx) => {
    const disabled = activeGrid.disabledSlotsByDay?.[dayIdx] || [];
    const cells = activeGrid.slots
      .map((sl) => {
        if (sl.isBreak) return `"${sl.breakLetter || 'REHAT'}"`;
        if (sl.fixedSubject) return `"${sl.fixedSubject}"`;
        if (disabled.includes(sl.id)) return '""';
        return `"${activeGrid.cells[dayIdx]?.[sl.id] || ''}"`;
      })
      .join(',');
    lines.push(`"${day}",${cells},${stats.perDay[dayIdx]}`);
  });

  return lines.join('\n');
}
