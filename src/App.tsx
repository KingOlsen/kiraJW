import { useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkCheck, Check, Download, RotateCcw } from 'lucide-react';
import {
  DEFAULT_PERIOD_MINUTES,
  DEFAULT_SK_SUBJECTS,
  DEFAULT_SK_WEEKS,
  DEFAULT_TIMETABLES,
  DEFAULT_WEEK_DEDUCTION,
} from './data/defaultData';
import {
  AppTab,
  SkSubject,
  TimetableGrid,
  WeekDeductionState,
} from './types/schedule';
import { SkCalculatorView } from './components/SkCalculatorView';
import { TimetableSimulatorView } from './components/TimetableSimulatorView';
import { WeekDeductionView } from './components/WeekDeductionView';
import { MaintenanceView } from './components/MaintenanceView';
import { autoFillSkGrid, buildCsvExport, recommendSkPeriods } from './utils/calculations';

const STORAGE_KEY = 'simulasi-jw-workspace-v1';
const DEMO_REF_KEY = 'simulasi-jw-demo-ref-v1';
const WORKSPACE_VERSION = 2;

interface SavedWorkspace {
  version?: number;
  skWeeks: number;
  periodMinutes: number;
  skSubjects: SkSubject[];
  timetables: TimetableGrid[];
  weekDeduction: WeekDeductionState;
}

function cloneData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function loadFromStorage(key: string): SavedWorkspace | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as SavedWorkspace;
  } catch {
    return null;
  }
}

export default function App() {
  const saved = useMemo(() => loadFromStorage(STORAGE_KEY), []);
  const [demoReference, setDemoReference] = useState<SavedWorkspace | null>(() =>
    loadFromStorage(DEMO_REF_KEY)
  );
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const initialSource = saved ?? demoReference;

  const [activeTab, setActiveTab] = useState<AppTab>('sk');
  const [skWeeks, setSkWeeks] = useState<number>(initialSource?.skWeeks ?? DEFAULT_SK_WEEKS);
  const [periodMinutes, setPeriodMinutes] = useState<number>(
    initialSource?.periodMinutes ?? DEFAULT_PERIOD_MINUTES
  );
  const [skSubjects, setSkSubjects] = useState<SkSubject[]>(() => {
    if (!initialSource?.skSubjects || initialSource.skSubjects.length === 0) return DEFAULT_SK_SUBJECTS;
    const defaultById = new Map(DEFAULT_SK_SUBJECTS.map((d) => [d.id, d]));
    const migrated = initialSource.skSubjects.map((s) => ({
      ...s,
      name: s.id === 'ba' && s.name.trim().toUpperCase() === 'BAHASA ARAB' ? 'BA' : s.name,
      tahun1Periods:
        typeof s.tahun1Periods === 'number'
          ? s.tahun1Periods
          : defaultById.get(s.id)?.tahun1Periods ?? 0,
    }));
    const admDefault = defaultById.get('adm');
    if (admDefault && !migrated.some((s) => s.id === 'adm' || s.name.trim().toUpperCase() === 'ADM')) {
      const mtIndex = migrated.findIndex((s) => s.id === 'mt' || s.name.trim().toUpperCase() === 'MT');
      migrated.splice(mtIndex >= 0 ? mtIndex + 1 : 0, 0, admDefault);
    }
    const ppkDefault = defaultById.get('ppk');
    if (ppkDefault && !migrated.some((s) => s.id === 'ppk' || s.name.trim().toUpperCase() === 'PPK')) {
      const admIndex = migrated.findIndex((s) => s.id === 'adm' || s.name.trim().toUpperCase() === 'ADM');
      migrated.splice(admIndex >= 0 ? admIndex + 1 : 0, 0, ppkDefault);
    }
    return migrated;
  });

  const [timetables, setTimetables] = useState<TimetableGrid[]>(() => {
    const allowedIds = new Set<TimetableGrid['id']>(['sk-y1', 'sk-t1', 'sk-t2']);
    const savedValid = (initialSource?.timetables || []).filter((g) => allowedIds.has(g.id));
    if (savedValid.length === 0) return DEFAULT_TIMETABLES;
    const byId = new Map(savedValid.map((g) => [g.id, g]));
    const isV2 = (initialSource?.version ?? 1) >= WORKSPACE_VERSION;
    return DEFAULT_TIMETABLES.map((def) => {
      const existing = byId.get(def.id);
      if (!existing) return def;
      const defaultFixed = def.slots.find((s) => s.fixedSubject);
      let nextSlots = existing.slots;
      if (!isV2 && defaultFixed && !existing.slots.some((s) => s.fixedSubject === defaultFixed.fixedSubject)) {
        nextSlots = [defaultFixed, ...existing.slots];
      }
      const nextCells = existing.cells.map((row) => {
        const updatedRow: Record<string, string> = {};
        for (const [k, v] of Object.entries(row)) {
          updatedRow[k] = v === 'BAHASA ARAB' ? 'BA' : v;
        }
        return updatedRow;
      });
      return { ...existing, title: def.title, slots: nextSlots, cells: nextCells };
    });
  });
  const [activeGridId, setActiveGridId] = useState<TimetableGrid['id']>('sk-t1');

  const [weekDeduction, setWeekDeduction] = useState<WeekDeductionState>(() => {
    const base = initialSource?.weekDeduction ?? DEFAULT_WEEK_DEDUCTION;
    return {
      ...base,
      items: base.items.map((item) =>
        item.id === 'd1' && item.name === 'Peperiksaan LK2, LK3, LK5, LK6'
          ? { ...item, name: 'Ujian & Peperiksaan' }
          : item
      ),
    };
  });

  const effectiveDefaults = useMemo(
    () => ({
      skWeeks: demoReference?.skWeeks ?? DEFAULT_SK_WEEKS,
      periodMinutes: demoReference?.periodMinutes ?? DEFAULT_PERIOD_MINUTES,
      skSubjects: demoReference?.skSubjects ?? DEFAULT_SK_SUBJECTS,
      timetables: demoReference?.timetables ?? DEFAULT_TIMETABLES,
      weekDeduction: demoReference?.weekDeduction ?? DEFAULT_WEEK_DEDUCTION,
    }),
    [demoReference]
  );

  const showNotice = (msg: string) => {
    setDemoNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setDemoNotice(null);
      noticeTimerRef.current = null;
    }, 4000);
  };

  useEffect(() => {
    try {
      const payload: SavedWorkspace = {
        version: WORKSPACE_VERSION,
        skWeeks,
        periodMinutes,
        skSubjects,
        timetables,
        weekDeduction,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    skWeeks,
    periodMinutes,
    skSubjects,
    timetables,
    weekDeduction,
  ]);

  const handleSelectTab = (tab: AppTab) => {
    if (tab === 'timetable' && activeTab !== 'timetable') {
      setTimetables((prev) => prev.map((g) => autoFillSkGrid(g, skSubjects)));
    }
    setActiveTab(tab);
  };

  const handleOpenTimetable = (gridId: TimetableGrid['id']) => {
    if (activeTab !== 'timetable') {
      setTimetables((prev) => prev.map((g) => autoFillSkGrid(g, skSubjects)));
    }
    setActiveGridId(gridId);
    setActiveTab('timetable');
  };

  const handleUpdateGrid = (updated: TimetableGrid) => {
    setTimetables((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
  };

  const handleResetGrid = (gridId: TimetableGrid['id']) => {
    const original = effectiveDefaults.timetables.find((g) => g.id === gridId);
    if (!original) return;
    setTimetables((prev) => prev.map((g) => (g.id === gridId ? cloneData(original) : g)));
  };

  const handleResetGridSlots = (gridId: TimetableGrid['id']) => {
    const original = effectiveDefaults.timetables.find((g) => g.id === gridId);
    if (!original) return;
    setTimetables((prev) =>
      prev.map((g) =>
        g.id === gridId
          ? { ...g, slots: cloneData(original.slots), subtitle: original.subtitle }
          : g
      )
    );
  };

  const handleWeeksChange = (nextWeeks: number) => {
    setSkWeeks(nextWeeks);
    setSkSubjects((prev) =>
      prev.map((sub) => ({
        ...sub,
        tahap1Periods: recommendSkPeriods(sub.tahap1MinHours, nextWeeks, periodMinutes),
        tahap2Periods: recommendSkPeriods(sub.tahap2MinHours, nextWeeks, periodMinutes),
      }))
    );
  };

  const handleApplyWeeksToCalculators = (weeks: number) => {
    handleWeeksChange(weeks);
  };

  const handleSetCurrentAsDemo = () => {
    const snapshot: SavedWorkspace = cloneData({
      version: WORKSPACE_VERSION,
      skWeeks,
      periodMinutes,
      skSubjects,
      timetables,
      weekDeduction,
    });
    try {
      window.localStorage.setItem(DEMO_REF_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors
    }
    setDemoReference(snapshot);
    showNotice('Data semasa telah ditetapkan sebagai rujukan lalai (demo).');
  };

  const handleClearDemoReference = () => {
    try {
      window.localStorage.removeItem(DEMO_REF_KEY);
    } catch {
      // Ignore storage errors
    }
    setDemoReference(null);
    showNotice('Rujukan demo tersimpan dipadam. Tetapan asal sistem digunakan semula.');
  };

  const handleResetAll = () => {
    setSkWeeks(effectiveDefaults.skWeeks);
    setPeriodMinutes(effectiveDefaults.periodMinutes);
    setSkSubjects(cloneData(effectiveDefaults.skSubjects));
    setTimetables(cloneData(effectiveDefaults.timetables));
    setWeekDeduction(cloneData(effectiveDefaults.weekDeduction));
    if (!demoReference) {
      window.localStorage.removeItem(STORAGE_KEY);
      showNotice('Semua data telah ditetapkan semula ke tetapan asal.');
    } else {
      showNotice('Semua data telah dipulihkan mengikut rujukan demo tersimpan.');
    }
  };

  const handleExportCsv = () => {
    const activeGrid = timetables.find((g) => g.id === activeGridId) || timetables[0];
    const csv = buildCsvExport(
      skSubjects,
      skWeeks,
      periodMinutes,
      activeGrid
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'simulasi-jadual-waktu.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const navItems: { id: AppTab; label: string }[] = [
    { id: 'sk', label: 'Kalkulator SK' },
    { id: 'maintenance', label: 'Selenggara Masa' },
    { id: 'timetable', label: 'Simulasi Jadual Waktu' },
    { id: 'weeks', label: 'Minggu PdP' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F2F7] text-[#1C1C1E] relative">
      {/* Subtle iOS 27 Ambient Backdrop for Liquid Glass Refraction */}
      <div
        aria-hidden="true"
        className="no-print pointer-events-none fixed inset-x-0 top-0 h-96 bg-[radial-gradient(ellipse_at_top_left,rgba(0,122,255,0.08),transparent_55%),radial-gradient(ellipse_at_top_right,rgba(255,149,0,0.07),transparent_50%)]"
      />

      {/* 3-Zone Liquid Glass Top Bar */}
      <header className="no-print bg-white/75 backdrop-blur-2xl border-b border-black/[0.07] shadow-[inset_0_-1px_0_rgba(255,255,255,0.6),0_2px_20px_rgba(0,0,0,0.04)] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleSelectTab('sk');
            }}
            className="text-base sm:text-lg font-bold tracking-[-0.02em] text-[#1C1C1E] whitespace-nowrap shrink-0 transition-opacity hover:opacity-80"
          >
            Simulasi Jadual Waktu
          </a>

          <nav aria-label="Navigasi Utama" className="hidden md:flex items-center gap-7">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`relative py-5 text-sm transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'font-semibold text-[#007AFF]'
                      : 'font-medium text-slate-600 hover:text-[#1C1C1E]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#007AFF]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] rounded-full shadow-[0_2px_10px_rgba(0,122,255,0.28),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Eksport CSV</span>
            </button>
          </div>
        </div>

        {/* Mobile Segmented Tab Strip */}
        <div className="md:hidden border-t border-black/[0.06] px-3 py-1.5 flex items-center gap-1 overflow-x-auto bg-white/50">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-all duration-150 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#007AFF] text-white shadow-xs'
                    : 'text-slate-700 hover:bg-black/[0.05]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Viewport */}
      <main id="top" className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#1C1C1E] text-balance">
              {activeTab === 'sk' && 'Kiraan Bilangan Waktu Seminggu & Kredit Jam (SK)'}
              {activeTab === 'timetable' && 'Simulasi Grid Jadual Waktu Mingguan'}
              {activeTab === 'weeks' && 'Kiraan Penyingkiran Minggu Persekolahan'}
              {activeTab === 'maintenance' && 'Selenggara Blok Masa Jadual Waktu'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {activeTab === 'sk' &&
                '3 bahagian: Tahun 1 (Waktu C manual) · Tahap 1 (Tahun 2–3) · Tahap 2 (Tahun 4–6).'}
              {activeTab === 'timetable' &&
                'Susun dan uji taburan waktu mengajar merentas hari persekolahan dengan semakan kuota langsung.'}
              {activeTab === 'weeks' &&
                'Tentukan minggu PdP sebenar selepas menolak peperiksaan, sukan tahunan, dan cuti perayaan.'}
              {activeTab === 'maintenance' &&
                'Tetapkan masa mula dan tamat bagi setiap blok waktu PdP serta rehat untuk jadual Tahun 1, Tahap 1, dan Tahap 2.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleSetCurrentAsDemo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#007AFF] hover:text-[#0066D6] bg-white/85 hover:bg-white backdrop-blur-md border border-black/[0.08] rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.04),inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              <span>Set Data Semasa sebagai Demo</span>
            </button>

            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:text-[#1C1C1E] bg-white/85 hover:bg-white backdrop-blur-md border border-black/[0.08] rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.04),inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{demoReference ? 'Muat Data Demo' : 'Set Semula Semua Data'}</span>
            </button>

            {demoReference && (
              <button
                type="button"
                onClick={handleClearDemoReference}
                title="Padam rujukan demo tersimpan dan guna tetapan asal sistem"
                className="inline-flex items-center px-3 py-2 text-xs font-medium text-slate-600 hover:text-red-600 bg-white/80 hover:bg-red-50 backdrop-blur-md border border-black/[0.08] rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Padam Demo</span>
              </button>
            )}
          </div>
        </div>

        {demoNotice && (
          <div className="no-print ios-animate-in bg-emerald-50/90 backdrop-blur-xl border border-emerald-200/80 text-emerald-900 rounded-2xl px-4 py-3 flex items-center gap-2.5 text-xs font-medium shadow-[0_4px_16px_rgba(16,185,129,0.12)]">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{demoNotice}</span>
          </div>
        )}

        {activeTab === 'sk' && (
          <SkCalculatorView
            subjects={skSubjects}
            weeks={skWeeks}
            periodMinutes={periodMinutes}
            onChangeWeeks={handleWeeksChange}
            onChangePeriodMinutes={setPeriodMinutes}
            onChangeSubjects={setSkSubjects}
            onOpenTimetable={handleOpenTimetable}
          />
        )}

        {activeTab === 'timetable' && (
          <TimetableSimulatorView
            grids={timetables}
            activeGridId={activeGridId}
            skSubjects={skSubjects}
            onSelectGrid={setActiveGridId}
            onUpdateGrid={handleUpdateGrid}
            onResetGrid={handleResetGrid}
          />
        )}

        {activeTab === 'weeks' && (
          <WeekDeductionView
            state={weekDeduction}
            onChangeState={setWeekDeduction}
            onApplyWeeksToCalculators={handleApplyWeeksToCalculators}
          />
        )}

        {activeTab === 'maintenance' && (
          <MaintenanceView
            grids={timetables}
            activeGridId={activeGridId}
            onSelectGrid={setActiveGridId}
            onUpdateGrid={handleUpdateGrid}
            onResetGridSlots={handleResetGridSlots}
            onOpenTimetable={handleOpenTimetable}
          />
        )}
      </main>

      <footer className="no-print relative z-10 border-t border-black/[0.06] bg-white/70 backdrop-blur-xl mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>Simulasi Jadual Waktu Sekolah · KSSR &amp; KSSM By - KingNothing</span>
          <span>Data disimpan secara automatik dalam pelayar anda</span>
        </div>
      </footer>
    </div>
  );
}
