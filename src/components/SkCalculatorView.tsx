import React, { useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  ArrowRight,
  Search,
} from 'lucide-react';
import { SkSubject, TimetableGrid } from '../types/schedule';
import { calculateSkMetrics, recommendSkPeriods } from '../utils/calculations';

interface SkCalculatorViewProps {
  subjects: SkSubject[];
  weeks: number;
  periodMinutes: number;
  onChangeWeeks: (weeks: number) => void;
  onChangePeriodMinutes: (mins: number) => void;
  onChangeSubjects: (subjects: SkSubject[]) => void;
  onOpenTimetable: (gridId: TimetableGrid['id']) => void;
}

type StageFilter = 'all' | 'y1' | 't1' | 't2';

export const SkCalculatorView: React.FC<SkCalculatorViewProps> = ({
  subjects,
  weeks,
  periodMinutes,
  onChangeWeeks,
  onChangePeriodMinutes,
  onChangeSubjects,
  onOpenTimetable,
}) => {
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [newSubjectName, setNewSubjectName] = useState('');

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter((s) => s.name.toLowerCase().includes(q));
  }, [subjects, searchQuery]);

  const totals = useMemo(() => {
    return subjects.reduce(
      (acc, sub) => {
        const t1 = calculateSkMetrics(sub.tahap1MinHours, sub.tahap1Periods, weeks, periodMinutes);
        const t2 = calculateSkMetrics(sub.tahap2MinHours, sub.tahap2Periods, weeks, periodMinutes);
        return {
          y1Periods: acc.y1Periods + (sub.tahun1Periods || 0),
          t1Min: acc.t1Min + sub.tahap1MinHours,
          t1Avg: acc.t1Avg + t1.avgHoursPerWeek,
          t1Periods: acc.t1Periods + t1.periodsPerWeek,
          t1Annual: acc.t1Annual + t1.annualHours,
          t1Variance: acc.t1Variance + t1.varianceHours,
          t2Min: acc.t2Min + sub.tahap2MinHours,
          t2Avg: acc.t2Avg + t2.avgHoursPerWeek,
          t2Periods: acc.t2Periods + t2.periodsPerWeek,
          t2Annual: acc.t2Annual + t2.annualHours,
          t2Variance: acc.t2Variance + t2.varianceHours,
        };
      },
      {
        y1Periods: 0,
        t1Min: 0,
        t1Avg: 0,
        t1Periods: 0,
        t1Annual: 0,
        t1Variance: 0,
        t2Min: 0,
        t2Avg: 0,
        t2Periods: 0,
        t2Annual: 0,
        t2Variance: 0,
      }
    );
  }, [subjects, weeks, periodMinutes]);

  // Kira Waktu Optimum only updates formula-driven Tahap 1 (T2-3) & Tahap 2 (T4-6), leaving Tahun 1 untouched
  const handleAutoCalculateAll = () => {
    onChangeSubjects(
      subjects.map((sub) => ({
        ...sub,
        tahap1Periods: recommendSkPeriods(sub.tahap1MinHours, weeks, periodMinutes),
        tahap2Periods: recommendSkPeriods(sub.tahap2MinHours, weeks, periodMinutes),
      }))
    );
  };

  const handleUpdateSubject = (id: string, patch: Partial<SkSubject>) => {
    onChangeSubjects(subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSubjectName.trim().toUpperCase();
    if (!trimmed) return;
    const newItem: SkSubject = {
      id: `custom-${Date.now()}`,
      name: trimmed,
      tahun1Periods: 0,
      tahap1MinHours: 32,
      tahap1Periods: recommendSkPeriods(32, weeks, periodMinutes),
      tahap2MinHours: 32,
      tahap2Periods: recommendSkPeriods(32, weeks, periodMinutes),
    };
    onChangeSubjects([...subjects, newItem]);
    setNewSubjectName('');
  };

  const handleDeleteSubject = (id: string) => {
    onChangeSubjects(subjects.filter((s) => s.id !== id));
  };

  const renderVarianceBadge = (variance: number, minHours: number) => {
    if (minHours === 0 && variance === 0) {
      return <span className="text-slate-400 font-mono text-xs">—</span>;
    }
    if (variance < 0) {
      return (
        <span className="inline-flex items-center justify-end gap-1 font-mono text-xs font-medium text-red-700">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{variance.toFixed(0)}j (Kurang)</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-end gap-1 font-mono text-xs font-medium text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>+{variance.toFixed(0)}j</span>
      </span>
    );
  };

  const showY1 = stageFilter === 'all' || stageFilter === 'y1';
  const showT1 = stageFilter === 'all' || stageFilter === 't1';
  const showT2 = stageFilter === 'all' || stageFilter === 't2';

  return (
    <div className="space-y-6">
      {/* Workspace Toolbar */}
      <div className="bg-gradient-to-b from-[#FFA31F] to-[#FF9500] border border-[#E08300]/80 rounded-[22px] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_28px_-8px_rgba(255,149,0,0.35)] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label htmlFor="sk-weeks" className="block text-xs font-semibold text-slate-950 mb-1">
              Bil. Minggu PdP Setahun
            </label>
            <div className="flex items-center gap-2">
              <input
                id="sk-weeks"
                type="number"
                min={10}
                max={52}
                value={weeks}
                onChange={(e) => onChangeWeeks(Math.max(1, Math.min(52, Number(e.target.value) || 1)))}
                className="w-20 px-3 py-1.5 text-sm font-mono tabular-nums border border-black/[0.1] bg-white/95 text-[#1C1C1E] rounded-xl shadow-xs focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50 focus:border-[#007AFF] transition-all"
              />
              <span className="text-xs font-semibold text-slate-950">minggu</span>
            </div>
          </div>

          <div className="h-9 w-px bg-black/[0.14] hidden sm:block" />

          <div>
            <label htmlFor="sk-period-mins" className="block text-xs font-semibold text-slate-950 mb-1">
              Tempoh 1 Waktu
            </label>
            <select
              id="sk-period-mins"
              value={periodMinutes}
              onChange={(e) => onChangePeriodMinutes(Number(e.target.value))}
              className="px-3 py-1.5 text-sm font-mono tabular-nums border border-black/[0.1] rounded-xl bg-white/95 text-[#1C1C1E] shadow-xs focus:outline-none focus:ring-2 focus:ring-[#007AFF]/50 focus:border-[#007AFF] transition-all cursor-pointer"
            >
              <option value={30}>30 minit (2 waktu/jam)</option>
              <option value={35}>35 minit</option>
              <option value={40}>40 minit</option>
              <option value={60}>60 minit (1 waktu/jam)</option>
            </select>
          </div>

          <div className="h-9 w-px bg-black/[0.14] hidden sm:block" />

          <div>
            <span className="block text-xs font-semibold text-slate-950 mb-1">Paparan Tahap</span>
            <div className="inline-flex flex-wrap items-center p-1 bg-black/[0.1] backdrop-blur-sm rounded-[14px] border border-black/[0.06]">
              <button
                type="button"
                onClick={() => setStageFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-[10px] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  stageFilter === 'all'
                    ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.14)] font-semibold'
                    : 'text-slate-950/85 hover:text-slate-950 hover:bg-white/30'
                }`}
              >
                Semua (3 Bahagian)
              </button>
              <button
                type="button"
                onClick={() => setStageFilter('y1')}
                className={`px-3 py-1.5 text-xs font-medium rounded-[10px] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  stageFilter === 'y1'
                    ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.14)] font-semibold'
                    : 'text-slate-950/85 hover:text-slate-950 hover:bg-white/30'
                }`}
              >
                Tahun 1
              </button>
              <button
                type="button"
                onClick={() => setStageFilter('t1')}
                className={`px-3 py-1.5 text-xs font-medium rounded-[10px] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  stageFilter === 't1'
                    ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.14)] font-semibold'
                    : 'text-slate-950/85 hover:text-slate-950 hover:bg-white/30'
                }`}
              >
                Tahap 1 (T2–3)
              </button>
              <button
                type="button"
                onClick={() => setStageFilter('t2')}
                className={`px-3 py-1.5 text-xs font-medium rounded-[10px] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  stageFilter === 't2'
                    ? 'bg-white text-[#1C1C1E] shadow-[0_1px_3px_rgba(0,0,0,0.14)] font-semibold'
                    : 'text-slate-950/85 hover:text-slate-950 hover:bg-white/30'
                }`}
              >
                Tahap 2 (T4–6)
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleAutoCalculateAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] rounded-full shadow-[0_2px_10px_rgba(0,122,255,0.32),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Kira Waktu Optimum</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="bg-[#F5E2E7]/90 backdrop-blur-xl border border-[#E4C2CB]/90 rounded-[22px] shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_8px_24px_-8px_rgba(107,29,47,0.12)] overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E4C2CB]/75">
        <div className="p-5">
          <div className="text-xs font-medium text-[#7A283B]">Tahun 1 · Bil. Waktu Seminggu</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold tracking-tight text-[#4A1220] font-mono tabular-nums">
              {totals.y1Periods}
            </span>
            <span className="text-xs text-[#7A283B]">Suntingan terus</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#7A283B]">
            <span>Tiada formula automatik</span>
            <button
              type="button"
              onClick={() => onOpenTimetable('sk-y1')}
              className="inline-flex items-center gap-1 text-[#6B1D2F] hover:text-[#4A1220] hover:underline font-semibold whitespace-nowrap cursor-pointer"
            >
              <span>Jadual Y1</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#7A283B]">Tahap 1 (Tahun 2–3) · Waktu</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold tracking-tight text-[#4A1220] font-mono tabular-nums">
              {totals.t1Periods}
            </span>
            <span
              className={`text-xs font-mono tabular-nums font-semibold ${
                totals.t1Variance >= 0 ? 'text-emerald-800' : 'text-red-800'
              }`}
            >
              {totals.t1Variance >= 0 ? `+${totals.t1Variance.toFixed(0)}j` : `${totals.t1Variance.toFixed(0)}j`}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#7A283B]">
            <span>Min {totals.t1Min}j · Operasi {totals.t1Annual.toFixed(0)}j</span>
            <button
              type="button"
              onClick={() => onOpenTimetable('sk-t1')}
              className="inline-flex items-center gap-1 text-[#6B1D2F] hover:text-[#4A1220] hover:underline font-semibold whitespace-nowrap cursor-pointer"
            >
              <span>Jadual T1</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#7A283B]">Tahap 2 (Tahun 4–6) · Waktu</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold tracking-tight text-[#4A1220] font-mono tabular-nums">
              {totals.t2Periods}
            </span>
            <span
              className={`text-xs font-mono tabular-nums font-semibold ${
                totals.t2Variance >= 0 ? 'text-emerald-800' : 'text-red-800'
              }`}
            >
              {totals.t2Variance >= 0 ? `+${totals.t2Variance.toFixed(0)}j` : `${totals.t2Variance.toFixed(0)}j`}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#7A283B]">
            <span>Min {totals.t2Min}j · Operasi {totals.t2Annual.toFixed(0)}j</span>
            <button
              type="button"
              onClick={() => onOpenTimetable('sk-t2')}
              className="inline-flex items-center gap-1 text-[#6B1D2F] hover:text-[#4A1220] hover:underline font-semibold whitespace-nowrap cursor-pointer"
            >
              <span>Jadual T2</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#7A283B]">Parameter PdP Semasa</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold tracking-tight text-[#4A1220] font-mono tabular-nums">
              {weeks} mgg
            </span>
            <span className="text-xs text-[#7A283B] font-mono tabular-nums">
              {periodMinutes} min/waktu
            </span>
          </div>
          <div className="mt-2 text-xs text-[#7A283B] font-mono tabular-nums">
            Formula digunakan pada Tahap 1 &amp; Tahap 2
          </div>
        </div>
      </div>

      {/* Main Data Table */}
      <div className="bg-white/85 backdrop-blur-xl border border-black/[0.06] rounded-[22px] shadow-[0_10px_30px_-10px_rgba(15,23,42,0.08)] overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-b from-[#E5F0FA]/95 to-[#DCE9F5]/95 border-b border-[#BDD3E8]/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#1C1C1E]">
              Kiraan Kredit Jam Setahun &amp; Bilangan Waktu Seminggu (SK)
            </h2>
            <p className="text-xs text-slate-700 mt-0.5">
              Bahagian Tahun 1 menerima nilai Waktu (C) secara terus tanpa formula. Tahap 1 (Tahun 2–3) dan Tahap 2 (Tahun 4–6) dikira mengikut kredit jam.
            </p>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari subjek..."
              aria-label="Cari subjek SK"
              className="pl-9 pr-3.5 py-1.5 text-xs bg-white/95 text-[#1C1C1E] border border-[#B0C8DF] rounded-full w-52 shadow-xs focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF] transition-all"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-3 text-left w-10" rowSpan={2}>Bil</th>
                <th className="py-2.5 px-3 text-left min-w-36" rowSpan={2}>Subjek</th>
                {showY1 && (
                  <th
                    colSpan={1}
                    className="py-2 px-3 text-center border-l border-slate-200 bg-amber-50/70 text-slate-900"
                  >
                    Tahun 1
                  </th>
                )}
                {showT1 && (
                  <th
                    colSpan={5}
                    className="py-2 px-3 text-center border-l border-slate-200 bg-slate-100/70 text-slate-800"
                  >
                    Tahap 1 (Tahun 2–3)
                  </th>
                )}
                {showT2 && (
                  <th
                    colSpan={5}
                    className="py-2 px-3 text-center border-l border-slate-200 bg-blue-50/50 text-slate-800"
                  >
                    Tahap 2 (Tahun 4–6)
                  </th>
                )}
                <th className="py-2.5 px-2 text-center border-l border-slate-200 w-10" rowSpan={2}>
                  <span className="sr-only">Tindakan</span>
                </th>
              </tr>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-medium text-slate-500">
                {showY1 && (
                  <th className="py-2 px-3 text-right border-l border-slate-200 whitespace-nowrap">
                    Waktu (C)
                  </th>
                )}
                {showT1 && (
                  <>
                    <th className="py-2 px-2.5 text-right border-l border-slate-200">Min Jam (A)</th>
                    <th className="py-2 px-2.5 text-right">Jam/Mgg (B)</th>
                    <th className="py-2 px-2.5 text-right">Waktu (C)</th>
                    <th className="py-2 px-2.5 text-right">Jam Thn (D)</th>
                    <th className="py-2 px-2.5 text-right">Beza (E)</th>
                  </>
                )}
                {showT2 && (
                  <>
                    <th className="py-2 px-2.5 text-right border-l border-slate-200">Min Jam (A)</th>
                    <th className="py-2 px-2.5 text-right">Jam/Mgg (B)</th>
                    <th className="py-2 px-2.5 text-right">Waktu (C)</th>
                    <th className="py-2 px-2.5 text-right">Jam Thn (D)</th>
                    <th className="py-2 px-2.5 text-right">Beza (E)</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredSubjects.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-10 text-center text-sm text-slate-500">
                    Tiada subjek sepadan dengan carian &ldquo;{searchQuery}&rdquo;.
                  </td>
                </tr>
              ) : (
                filteredSubjects.map((sub, idx) => {
                  const t1 = calculateSkMetrics(sub.tahap1MinHours, sub.tahap1Periods, weeks, periodMinutes);
                  const t2 = calculateSkMetrics(sub.tahap2MinHours, sub.tahap2Periods, weeks, periodMinutes);

                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2 px-3 text-xs text-slate-500 font-mono tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900">
                        <input
                          type="text"
                          value={sub.name}
                          onChange={(e) => handleUpdateSubject(sub.id, { name: e.target.value })}
                          aria-label={`Nama subjek ${sub.name}`}
                          className="w-full bg-transparent font-medium text-slate-900 focus:outline-none focus:bg-white focus:ring-1 focus:ring-blue-600 rounded px-1 -mx-1 py-0.5"
                        />
                      </td>

                      {showY1 && (
                        <td className="py-1.5 px-2.5 text-right border-l border-slate-200 bg-amber-50/20">
                          <input
                            type="number"
                            min={0}
                            max={30}
                            value={sub.tahun1Periods}
                            onChange={(e) =>
                              handleUpdateSubject(sub.id, {
                                tahun1Periods: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            aria-label={`${sub.name} Tahun 1 bilangan waktu`}
                            className="w-16 text-right font-mono tabular-nums text-xs font-semibold px-2 py-1 border border-amber-300 rounded bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </td>
                      )}

                      {showT1 && (
                        <>
                          <td className="py-1.5 px-2 text-right border-l border-slate-200">
                            <input
                              type="number"
                              min={0}
                              step={4}
                              value={sub.tahap1MinHours}
                              onChange={(e) =>
                                handleUpdateSubject(sub.id, {
                                  tahap1MinHours: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              aria-label={`${sub.name} Tahap 1 minimum jam`}
                              className="w-16 text-right font-mono tabular-nums text-xs px-2 py-1 border border-slate-200 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono tabular-nums text-xs text-slate-600">
                            {sub.tahap1MinHours > 0 ? t1.avgHoursPerWeek.toFixed(2) : '—'}
                          </td>
                          <td className="py-1.5 px-2 text-right">
                            <input
                              type="number"
                              min={0}
                              max={30}
                              value={sub.tahap1Periods}
                              onChange={(e) =>
                                handleUpdateSubject(sub.id, {
                                  tahap1Periods: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              aria-label={`${sub.name} Tahap 1 bilangan waktu`}
                              className="w-14 text-right font-mono tabular-nums text-xs font-semibold px-2 py-1 border border-slate-300 rounded bg-blue-50/40 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono tabular-nums text-xs text-slate-700">
                            {t1.annualHours.toFixed(0)}
                          </td>
                          <td className="py-2 px-2.5 text-right">
                            {renderVarianceBadge(t1.varianceHours, sub.tahap1MinHours)}
                          </td>
                        </>
                      )}

                      {showT2 && (
                        <>
                          <td className="py-1.5 px-2 text-right border-l border-slate-200">
                            <input
                              type="number"
                              min={0}
                              step={4}
                              value={sub.tahap2MinHours}
                              onChange={(e) =>
                                handleUpdateSubject(sub.id, {
                                  tahap2MinHours: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              aria-label={`${sub.name} Tahap 2 minimum jam`}
                              className="w-16 text-right font-mono tabular-nums text-xs px-2 py-1 border border-slate-200 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono tabular-nums text-xs text-slate-600">
                            {sub.tahap2MinHours > 0 ? t2.avgHoursPerWeek.toFixed(2) : '—'}
                          </td>
                          <td className="py-1.5 px-2 text-right">
                            <input
                              type="number"
                              min={0}
                              max={30}
                              value={sub.tahap2Periods}
                              onChange={(e) =>
                                handleUpdateSubject(sub.id, {
                                  tahap2Periods: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              aria-label={`${sub.name} Tahap 2 bilangan waktu`}
                              className="w-14 text-right font-mono tabular-nums text-xs font-semibold px-2 py-1 border border-slate-300 rounded bg-blue-50/40 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono tabular-nums text-xs text-slate-700">
                            {t2.annualHours.toFixed(0)}
                          </td>
                          <td className="py-2 px-2.5 text-right">
                            {renderVarianceBadge(t2.varianceHours, sub.tahap2MinHours)}
                          </td>
                        </>
                      )}

                      <td className="py-2 px-2 text-center border-l border-slate-200">
                        <button
                          type="button"
                          onClick={() => handleDeleteSubject(sub.id)}
                          title={`Padam ${sub.name}`}
                          className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#1C1C1E] text-white font-semibold text-xs">
                <td className="py-3.5 px-3" colSpan={2}>
                  JUMLAH KESELURUHAN
                </td>
                {showY1 && (
                  <td className="py-3.5 px-2.5 text-right font-mono tabular-nums text-amber-300 border-l border-white/15">
                    {totals.y1Periods}
                  </td>
                )}
                {showT1 && (
                  <>
                    <td className="py-3.5 px-2.5 text-right font-mono tabular-nums border-l border-white/15">
                      {totals.t1Min}
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono tabular-nums">
                      {totals.t1Avg.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono tabular-nums text-sky-300">
                      {totals.t1Periods}
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono tabular-nums">
                      {totals.t1Annual.toFixed(0)}
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono tabular-nums">
                      {totals.t1Variance >= 0 ? `+${totals.t1Variance.toFixed(0)}` : totals.t1Variance.toFixed(0)}
                    </td>
                  </>
                )}
                {showT2 && (
                  <>
                    <td className="py-3.5 px-2.5 text-right font-mono tabular-nums border-l border-white/15">
                      {totals.t2Min}
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono tabular-nums">
                      {totals.t2Avg.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono tabular-nums text-sky-300">
                      {totals.t2Periods}
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono tabular-nums">
                      {totals.t2Annual.toFixed(0)}
                    </td>
                    <td className="py-3.5 px-2.5 text-right font-mono tabular-nums">
                      {totals.t2Variance >= 0 ? `+${totals.t2Variance.toFixed(0)}` : totals.t2Variance.toFixed(0)}
                    </td>
                  </>
                )}
                <td className="py-3.5 px-2 border-l border-white/15" />
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Add Custom Subject Footer */}
        <form
          onSubmit={handleAddSubject}
          className="px-5 py-3.5 bg-[#F9F9FB] border-t border-black/[0.06] flex flex-wrap items-center gap-3"
        >
          <input
            type="text"
            value={newSubjectName}
            onChange={(e) => setNewSubjectName(e.target.value)}
            placeholder="Tambah subjek baharu (cth. BAHASA CINA)..."
            className="px-3.5 py-1.5 text-xs bg-white border border-black/[0.1] rounded-xl w-64 focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF] transition-all"
          />
          <button
            type="submit"
            disabled={!newSubjectName.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-white border border-black/[0.1] text-[#1C1C1E] hover:bg-slate-100 disabled:opacity-50 rounded-full shadow-xs transition-all duration-150 active:scale-[0.97] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#007AFF]" />
            <span>Tambah Subjek</span>
          </button>
          <span className="text-xs text-slate-500 ml-auto">
            Tahun 1: Waktu (C) manual · Tahap 1 &amp; 2: Jam/Mgg = A ÷ {weeks}, Jam Thn = (Waktu ÷ {(60 / periodMinutes).toFixed(1)}) × {weeks}
          </span>
        </form>
      </div>
    </div>
  );
};
