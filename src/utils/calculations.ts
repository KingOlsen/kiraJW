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

export function getSkSubjectPalette(
  gridId: TimetableGrid['id'],
  skSubjects: SkSubject[]
): { name: string; target: number | null }[] {
  const getPeriods = (s: SkSubject) => {
    if (gridId === 'sk-y1') return s.tahun1Periods || 0;
    if (gridId === 'sk-t1') return s.tahap1Periods;
    return s.tahap2Periods;
  };

  const items: { name: string; target: number | null }[] = skSubjects
    .filter((s) => {
      const upper = s.name.trim().toUpperCase();
      if (gridId === 'sk-y1' && upper === 'ROLL CALL') return false;
      if (gridId !== 'sk-y1' && upper === 'PPK') return false;
      return getPeriods(s) > 0;
    })
    .map((s) => ({
      name: s.name,
      target: getPeriods(s),
    }));

  if (gridId === 'sk-y1') {
    if (!items.some((i) => i.name.trim().toUpperCase() === 'PPK')) {
      items.push({ name: 'PPK', target: null });
    }
  } else {
    if (!items.some((i) => i.name.trim().toUpperCase() === 'ROLL CALL')) {
      items.push({ name: 'Roll Call', target: null });
    }
  }

  return items;
}

export function autoFillSkGrid(grid: TimetableGrid, skSubjects: SkSubject[]): TimetableGrid {
  const palette = getSkSubjectPalette(grid.id, skSubjects);
  const fixedSubjects = new Set(
    grid.slots
      .filter((s) => s.fixedSubject)
      .map((s) => s.fixedSubject!.trim().toUpperCase())
  );

  const queue: string[] = [];
  const perhimpunan = palette.find((s) => s.name === 'PERHIMPUNAN');
  palette.forEach((s) => {
    if (s.name === 'PERHIMPUNAN') return;
    if (fixedSubjects.has(s.name.trim().toUpperCase())) return;
    const count = s.target || 0;
    for (let i = 0; i < count; i += 1) {
      queue.push(s.name);
    }
  });

  const teachingSlotIds = grid.slots
    .filter((s) => !s.isBreak && !s.fixedSubject)
    .map((s) => s.id);
  const nextCells: Record<string, string>[] = grid.days.map(() => ({}));

  if (perhimpunan && (perhimpunan.target || 0) > 0 && teachingSlotIds.length > 0) {
    nextCells[0][teachingSlotIds[0]] = 'PERHIMPUNAN';
  }

  let qIdx = 0;
  for (const slotId of teachingSlotIds) {
    for (let d = 0; d < grid.days.length; d += 1) {
      const disabled = grid.disabledSlotsByDay?.[d] || [];
      if (disabled.includes(slotId)) continue;
      if (nextCells[d][slotId]) continue;
      if (qIdx < queue.length) {
        nextCells[d][slotId] = queue[qIdx];
        qIdx += 1;
      } else {
        nextCells[d][slotId] = '';
      }
    }
  }

  return { ...grid, cells: nextCells };
}
