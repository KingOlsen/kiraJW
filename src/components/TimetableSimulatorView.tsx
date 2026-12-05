import React, { useMemo, useState } from 'react';
import { Eraser, Printer, Sparkles, RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { SkSubject, TimetableGrid } from '../types/schedule';
import { countGridPeriods } from '../utils/calculations';

interface TimetableSimulatorViewProps {
  grids: TimetableGrid[];
  activeGridId: TimetableGrid['id'];
  skSubjects: SkSubject[];
  onSelectGrid: (id: TimetableGrid['id']) => void;
  onUpdateGrid: (updated: TimetableGrid) => void;
  onResetGrid: (id: TimetableGrid['id']) => void;
}

function getSubjectTone(subject: string): string {
  const s = subject.toUpperCase();
  if (!s) return 'bg-white text-slate-400 border-slate-200';
  if (s.includes('BM')) return 'bg-blue-50 text-blue-900 border-blue-200';
  if (s.includes('BI')) return 'bg-indigo-50 text-indigo-900 border-indigo-200';
  if (s.includes('MT') || s.includes('MAT')) return 'bg-amber-50 text-amber-900 border-amber-200';
  if (s.includes('SN') || s.includes('SAINS')) return 'bg-emerald-50 text-emerald-900 border-emerald-200';
  if (s.includes('PAI') || s.includes('PI') || s.includes('MORAL') || s.includes('TASMIK'))
    return 'bg-teal-50 text-teal-900 border-teal-200';
  if (s === 'PPK') return 'bg-sky-50 text-sky-900 border-sky-200';
  if (s === 'ADM') return 'bg-lime-50 text-lime-900 border-lime-200';
  if (s.includes('ROLL CALL')) return 'bg-slate-800 text-white border-slate-800';
  if (s.includes('PJ') || s.includes('PK')) return 'bg-orange-50 text-orange-900 border-orange-200';
  if (s.includes('SEJ') || s.includes('GEO')) return 'bg-stone-100 text-stone-900 border-stone-300';
  if (s.includes('SENI') || s.includes('MUZIK') || s.includes('PSV') || s.includes('RBT') || s.includes('KH'))
    return 'bg-rose-50 text-rose-900 border-rose-200';
  if (s.includes('PERHIMPUNAN')) return 'bg-slate-900 text-white border-slate-900';
  return 'bg-slate-100 text-slate-900 border-slate-300';
}

export const TimetableSimulatorView: React.FC<TimetableSimulatorViewProps> = ({
  grids,
  activeGridId,
  skSubjects,
  onSelectGrid,
  onUpdateGrid,
  onResetGrid,
}) => {
  const activeGrid = useMemo(
    () => grids.find((g) => g.id === activeGridId) || grids[0],
    [grids, activeGridId]
  );

  const [brushSubject, setBrushSubject] = useState<string | null>(null);

  const isSkGrid = activeGrid.id === 'sk-y1' || activeGrid.id === 'sk-t1' || activeGrid.id === 'sk-t2';

  const subjectPalette = useMemo(() => {
    const getPeriods = (s: SkSubject) => {
      if (activeGrid.id === 'sk-y1') return s.tahun1Periods || 0;
      if (activeGrid.id === 'sk-t1') return s.tahap1Periods;
      return s.tahap2Periods;
    };
    const items: { name: string; target: number | null }[] = skSubjects
      .filter((s) => {
        const upper = s.name.trim().toUpperCase();
        if (activeGrid.id === 'sk-y1' && upper === 'ROLL CALL') return false;
        if (activeGrid.id !== 'sk-y1' && upper === 'PPK') return false;
        return getPeriods(s) > 0;
      })
      .map((s) => ({
        name: s.name,
        target: getPeriods(s),
      }));

    if (activeGrid.id === 'sk-y1') {
      if (!items.some((i) => i.name.trim().toUpperCase() === 'PPK')) {
        items.push({ name: 'PPK', target: null });
      }
    } else {
      if (!items.some((i) => i.name.trim().toUpperCase() === 'ROLL CALL')) {
        items.push({ name: 'Roll Call', target: null });
      }
    }
    return items;
  }, [activeGrid.id, skSubjects]);

  const stats = useMemo(() => countGridPeriods(activeGrid), [activeGrid]);

  const totalTargetPeriods = useMemo(() => {
    if (!isSkGrid) return null;
    return subjectPalette.reduce((sum, s) => sum + (s.target || 0), 0);
  }, [isSkGrid, subjectPalette]);

  const handleCellSelectChange = (dayIdx: number, slotId: string, value: string) => {
    const nextCells = activeGrid.cells.map((row, idx) =>
      idx === dayIdx ? { ...row, [slotId]: value } : row
    );
    onUpdateGrid({ ...activeGrid, cells: nextCells });
  };

  const handleCellClick = (dayIdx: number, slotId: string) => {
    if (brushSubject === null) return;
    const current = activeGrid.cells[dayIdx]?.[slotId] || '';
    const nextVal = brushSubject === '' ? '' : current === brushSubject ? '' : brushSubject;
    handleCellSelectChange(dayIdx, slotId, nextVal);
  };

  const handleAutoFillFromSk = () => {
    if (!isSkGrid) return;
    const fixedSubjects = new Set(
      activeGrid.slots
        .filter((s) => s.fixedSubject)
        .map((s) => s.fixedSubject!.trim().toUpperCase())
    );

    const queue: string[] = [];
    const perhimpunan = subjectPalette.find((s) => s.name === 'PERHIMPUNAN');
    subjectPalette.forEach((s) => {
      if (s.name === 'PERHIMPUNAN') return;
      if (fixedSubjects.has(s.name.trim().toUpperCase())) return;
      const count = s.target || 0;
      for (let i = 0; i < count; i += 1) {
        queue.push(s.name);
      }
    });

    const teachingSlotIds = activeGrid.slots
      .filter((s) => !s.isBreak && !s.fixedSubject)
      .map((s) => s.id);
    const nextCells: Record<string, string>[] = activeGrid.days.map(() => ({}));

    if (perhimpunan && (perhimpunan.target || 0) > 0 && teachingSlotIds.length > 0) {
      nextCells[0][teachingSlotIds[0]] = 'PERHIMPUNAN';
    }

    let qIdx = 0;
    for (const slotId of teachingSlotIds) {
      for (let d = 0; d < activeGrid.days.length; d += 1) {
        const disabled = activeGrid.disabledSlotsByDay?.[d] || [];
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

    onUpdateGrid({ ...activeGrid, cells: nextCells });
  };

  const handleClearGrid = () => {
    const emptyCells = activeGrid.days.map(() => ({}));
    onUpdateGrid({ ...activeGrid, cells: emptyCells });
  };

  return (
    <div className="space-y-6">
      {/* Template Switcher & Actions */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md border border-slate-200">
          {grids.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                onSelectGrid(g.id);
                setBrushSubject(null);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                g.id === activeGrid.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {g.id === 'sk-y1' && 'SK Tahun 1'}
              {g.id === 'sk-t1' && 'SK Tahap 1 (T2–3)'}
              {g.id === 'sk-t2' && 'SK Tahap 2 (T4–6)'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isSkGrid && (
            <button
              type="button"
              onClick={handleAutoFillFromSk}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Isi Automatik dari Kiraan SK</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleClearGrid}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Kosongkan</span>
          </button>
          <button
            type="button"
            onClick={() => onResetGrid(activeGrid.id)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Asal</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-300 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Jadual</span>
          </button>
        </div>
      </div>

      {/* Subject Palette & Live Quota Bar */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-medium text-slate-700">
            Palet Subjek &amp; Kuota Waktu Mingguan{' '}
            <span className="text-slate-500 font-normal">
              (Pilih subjek di bawah untuk mod cap pantas, atau tukar terus menggunakan menu dalam setiap petak)
            </span>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-700">
            Jumlah Diletakkan: <strong className="text-slate-900">{stats.total}</strong>
            {totalTargetPeriods !== null && (
              <span className="text-slate-500"> / {totalTargetPeriods} sasaran</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBrushSubject(null)}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
              brushSubject === null
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
            }`}
          >
            Mod Senarai (Dropdown)
          </button>
          <button
            type="button"
            onClick={() => setBrushSubject('')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
              brushSubject === ''
                ? 'bg-red-700 text-white border-red-700'
                : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Eraser className="w-3 h-3" />
            <span>Pemadam</span>
          </button>

          <div className="h-5 w-px bg-slate-200 mx-1" />

          {subjectPalette.map((item) => {
            const placed = stats.bySubject[item.name] || 0;
            const isSelected = brushSubject === item.name;
            const isMatch = item.target !== null && placed === item.target;
            const isOver = item.target !== null && placed > item.target;

            return (
              <button
                key={item.name}
                type="button"
                onClick={() => setBrushSubject(isSelected ? null : item.name)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'ring-2 ring-blue-600 ring-offset-1 border-blue-700 bg-blue-50 text-blue-950'
                    : getSubjectTone(item.name)
                }`}
              >
                <span>{item.name}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-80">
                  {item.target !== null ? `${placed}/${item.target}` : placed}
                </span>
                {isMatch && <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" />}
                {isOver && <AlertTriangle className="w-3 h-3 text-amber-700 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Timetable Matrix */}
      <div className="print-full bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{activeGrid.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{activeGrid.subtitle}</p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-700">
            Jumlah Waktu Seminggu: <strong className="text-slate-950 text-sm">{stats.total}</strong>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="py-2.5 px-3 text-left font-semibold text-slate-700 w-24 sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                  Hari / Masa
                </th>
                {activeGrid.slots.map((slot) => (
                  <th
                    key={slot.id}
                    className={`py-2 px-1.5 text-center border-r border-slate-200 min-w-[84px] ${
                      slot.isBreak ? 'bg-slate-100 text-slate-600 min-w-[44px] w-12' : 'text-slate-700'
                    }`}
                  >
                    <div className="font-semibold font-mono">{slot.label}</div>
                    <div className="text-[10px] font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {slot.timeRange}
                    </div>
                  </th>
                ))}
                <th className="py-2.5 px-3 text-right font-semibold text-slate-700 w-20 bg-slate-50">
                  Waktu
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {activeGrid.days.map((day, dayIdx) => {
                const disabled = activeGrid.disabledSlotsByDay?.[dayIdx] || [];
                const dayRow = activeGrid.cells[dayIdx] || {};
                return (
                  <tr key={day} className="hover:bg-slate-50/40">
                    <td className="py-3 px-3 font-semibold text-slate-900 sticky left-0 bg-white z-10 border-r border-slate-200">
                      {day}
                    </td>

                    {activeGrid.slots.map((slot) => {
                      if (slot.isBreak) {
                        return (
                          <td
                            key={slot.id}
                            className="bg-slate-100 text-center font-mono font-semibold text-slate-500 border-r border-slate-200 select-none"
                          >
                            {slot.breakLetter || 'R'}
                          </td>
                        );
                      }

                      if (slot.fixedSubject) {
                        return (
                          <td key={slot.id} className="p-1 border-r border-slate-200 align-middle">
                            <div
                              className={`w-full h-10 px-1.5 rounded border flex items-center justify-center text-center font-semibold text-[11px] leading-tight select-none ${getSubjectTone(
                                slot.fixedSubject
                              )}`}
                            >
                              {slot.fixedSubject}
                            </div>
                          </td>
                        );
                      }

                      if (disabled.includes(slot.id)) {
                        return (
                          <td
                            key={slot.id}
                            className="bg-slate-50 border-r border-slate-200 text-center text-slate-300 select-none"
                          >
                            —
                          </td>
                        );
                      }

                      const currentVal = dayRow[slot.id] || '';
                      const tone = getSubjectTone(currentVal);

                      return (
                        <td key={slot.id} className="p-1 border-r border-slate-200 align-middle">
                          {brushSubject !== null ? (
                            <button
                              type="button"
                              onClick={() => handleCellClick(dayIdx, slot.id)}
                              className={`w-full h-10 px-1.5 rounded border text-center font-medium text-[11px] leading-tight transition-colors cursor-pointer truncate ${tone} hover:ring-2 hover:ring-blue-500`}
                              title={currentVal || 'Klik untuk isi slot'}
                            >
                              {currentVal || '—'}
                            </button>
                          ) : (
                            <select
                              value={currentVal}
                              onChange={(e) => handleCellSelectChange(dayIdx, slot.id, e.target.value)}
                              aria-label={`${day} slot ${slot.label}`}
                              className={`w-full h-10 px-1 rounded border text-[11px] font-medium text-center focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer ${tone}`}
                            >
                              <option value="" className="bg-white text-slate-900">—</option>
                              {subjectPalette.map((opt) => (
                                <option key={opt.name} value={opt.name} className="bg-white text-slate-900">
                                  {opt.name}
                                </option>
                              ))}
                              {currentVal && !subjectPalette.some((p) => p.name === currentVal) && (
                                <option value={currentVal} className="bg-white text-slate-900">
                                  {currentVal}
                                </option>
                              )}
                            </select>
                          )}
                        </td>
                      );
                    })}

                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-slate-900 bg-slate-50/50">
                      {stats.perDay[dayIdx]}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
