import React, { useMemo, useState } from 'react';
import { Eraser, Printer, Sparkles, RotateCcw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { SkSubject, TimetableGrid } from '../types/schedule';
import { autoFillSkGrid, countGridPeriods, getSkSubjectPalette } from '../utils/calculations';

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
  if (!s) return 'bg-white/95 text-slate-400 border-[#BFCAD6]';
  if (s.includes('BM')) return 'bg-[#80BDFF] text-[#0A2540] border-[#4CA2FF] shadow-xs';
  if (s.includes('BI')) return 'bg-[#ABAAEB] text-[#1A1852] border-[#8482E0] shadow-xs';
  if (s.includes('MT') || s.includes('MAT')) return 'bg-[#FFE680] text-[#3B2E00] border-[#F0C830] shadow-xs';
  if (s.includes('SN') || s.includes('SAINS')) return 'bg-[#96E3AA] text-[#0B3B1A] border-[#5ED17D] shadow-xs';
  if (s.includes('PAI') || s.includes('PI') || s.includes('MORAL') || s.includes('TASMIK'))
    return 'bg-[#80DCD4] text-[#083834] border-[#4AC7BC] shadow-xs';
  if (s === 'PPK') return 'bg-[#E5E5EA] text-[#1C1C1E] border-[#C7C7CC]';
  if (s === 'ADM') return 'bg-[#C6EC8D] text-[#233B06] border-[#9FD94C] shadow-xs';
  if (s.includes('ROLL CALL')) return 'bg-[#E5E5EA] text-[#1C1C1E] border-[#C7C7CC]';
  if (s.includes('PJ') || s.includes('PK')) return 'bg-[#FFB580] text-[#4A1D00] border-[#FF9447] shadow-xs';
  if (s.includes('SEJ') || s.includes('GEO')) return 'bg-[#D1C2AE] text-[#36291A] border-[#B8A084] shadow-xs';
  if (s.includes('SENI') || s.includes('MUZIK') || s.includes('PSV') || s.includes('RBT') || s.includes('KH'))
    return 'bg-[#FF96AA] text-[#4F0718] border-[#FA6682] shadow-xs';
  if (s.includes('PERHIMPUNAN')) return 'bg-[#E5E5EA] text-[#1C1C1E] border-[#C7C7CC]';
  return 'bg-[#D7A8EF] text-[#380D4F] border-[#BF7CE3] shadow-xs';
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

  const subjectPalette = useMemo(
    () => getSkSubjectPalette(activeGrid.id, skSubjects),
    [activeGrid.id, skSubjects]
  );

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
    onUpdateGrid(autoFillSkGrid(activeGrid, skSubjects));
  };

  const handleClearGrid = () => {
    const emptyCells = activeGrid.days.map(() => ({}));
    onUpdateGrid({ ...activeGrid, cells: emptyCells });
  };

  return (
    <div className="space-y-6">
      {/* Template Switcher & Actions */}
      <div className="no-print bg-gradient-to-b from-[#FFA31F] to-[#FF9500] border border-[#E08300]/80 rounded-[22px] p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_28px_-8px_rgba(255,149,0,0.35)]">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-black/[0.1] backdrop-blur-sm rounded-[14px] border border-black/[0.06]">
          {grids.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                onSelectGrid(g.id);
                setBrushSubject(null);
              }}
              className={`px-3.5 py-1.5 text-xs rounded-[10px] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                g.id === activeGrid.id
                  ? 'bg-white text-[#1C1C1E] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.14)]'
                  : 'text-white/95 font-medium hover:text-white hover:bg-white/10'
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
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] rounded-full shadow-[0_2px_10px_rgba(0,122,255,0.35),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Isi Automatik dari Kiraan SK</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleClearGrid}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1C1C1E] bg-white/90 hover:bg-white border border-black/[0.08] rounded-full shadow-xs transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Kosongkan</span>
          </button>
          <button
            type="button"
            onClick={() => onResetGrid(activeGrid.id)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1C1C1E] bg-white/90 hover:bg-white border border-black/[0.08] rounded-full shadow-xs transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Asal</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1C1C1E] bg-white/80 hover:bg-white border border-black/[0.08] rounded-full shadow-xs transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Jadual</span>
          </button>
        </div>
      </div>

      {/* Subject Palette & Live Quota Bar */}
      <div className="no-print bg-[#F5E2E7]/90 backdrop-blur-xl border border-[#E4C2CB]/90 rounded-[22px] p-4 sm:p-5 space-y-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_8px_24px_-8px_rgba(107,29,47,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-[#4A1220]">
            Palet Subjek &amp; Kuota Waktu Mingguan{' '}
            <span className="text-[#7A283B] font-normal">
              (Pilih subjek di bawah untuk mod cap pantas, atau tukar terus menggunakan menu dalam setiap petak)
            </span>
          </div>
          <div className="text-xs font-mono tabular-nums text-[#4A1220]">
            Jumlah Diletakkan: <strong className="text-[#4A1220]">{stats.total}</strong>
            {totalTargetPeriods !== null && (
              <span className="text-[#7A283B]"> / {totalTargetPeriods} sasaran</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBrushSubject(null)}
            className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-all duration-150 active:scale-[0.97] whitespace-nowrap cursor-pointer ${
              brushSubject === null
                ? 'bg-[#1C1C1E] text-white border-[#1C1C1E] shadow-xs'
                : 'bg-white/90 text-[#1C1C1E] border-black/[0.08] hover:bg-white'
            }`}
          >
            Mod Senarai (Dropdown)
          </button>
          <button
            type="button"
            onClick={() => setBrushSubject('')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-full border transition-all duration-150 active:scale-[0.97] whitespace-nowrap cursor-pointer ${
              brushSubject === ''
                ? 'bg-[#FF3B30] text-white border-[#FF3B30] shadow-xs'
                : 'bg-white/90 text-[#1C1C1E] border-black/[0.08] hover:bg-white'
            }`}
          >
            <Eraser className="w-3 h-3" />
            <span>Pemadam</span>
          </button>

          <div className="h-5 w-px bg-[#D9AAB6] mx-1" />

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
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-all duration-150 active:scale-[0.97] whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'ring-2 ring-[#007AFF] ring-offset-1 border-[#007AFF] bg-[#007AFF]/15 text-[#0040DD] shadow-xs'
                    : getSubjectTone(item.name)
                }`}
              >
                <span>{item.name}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-90">
                  {item.target !== null ? `${placed}/${item.target}` : placed}
                </span>
                {isMatch && <CheckCircle2 className="w-3.5 h-3.5 text-[#34C759] bg-white rounded-full shrink-0" />}
                {isOver && <AlertTriangle className="w-3.5 h-3.5 text-[#FF9500] bg-white rounded-full p-[1px] shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Timetable Matrix */}
      <div className="print-full bg-white/85 backdrop-blur-xl border border-black/[0.06] rounded-[22px] shadow-[0_10px_30px_-10px_rgba(15,23,42,0.08)] overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-b from-[#526071] to-[#475569] border-b border-slate-500/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-white">{activeGrid.title}</h2>
            <p className="text-xs text-slate-200 mt-0.5">{activeGrid.subtitle}</p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-200">
            Jumlah Waktu Seminggu: <strong className="text-white text-sm">{stats.total}</strong>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#D6DFE8] border-b border-[#BFCAD6]">
                <th className="py-2.5 px-3 text-left font-semibold text-[#1C1C1E] w-24 sticky left-0 bg-[#D6DFE8] z-10 border-r border-[#BFCAD6]">
                  Hari / Masa
                </th>
                {activeGrid.slots.map((slot) => (
                  <th
                    key={slot.id}
                    className={`py-2 px-1.5 text-center border-r border-[#BFCAD6] min-w-[84px] ${
                      slot.isBreak ? 'bg-[#C6D2DF] text-[#334155] min-w-[44px] w-12' : 'bg-[#D6DFE8] text-[#1C1C1E]'
                    }`}
                  >
                    <div className="font-semibold font-mono">{slot.label}</div>
                    <div className="text-[10px] font-bold font-mono tabular-nums text-[#475569] whitespace-nowrap">
                      {slot.timeRange}
                    </div>
                  </th>
                ))}
                <th className="py-2.5 px-3 text-right font-semibold text-[#1C1C1E] w-20 bg-[#D6DFE8]">
                  Waktu
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#BFCAD6]">
              {activeGrid.days.map((day, dayIdx) => {
                const disabled = activeGrid.disabledSlotsByDay?.[dayIdx] || [];
                const dayRow = activeGrid.cells[dayIdx] || {};
                return (
                  <tr key={day} className="transition-colors">
                    <td className="py-3 px-3 font-semibold text-[#1C1C1E] sticky left-0 bg-[#D6DFE8] z-10 border-r border-[#BFCAD6]">
                      {day}
                    </td>

                    {activeGrid.slots.map((slot) => {
                      if (slot.isBreak) {
                        return (
                          <td
                            key={slot.id}
                            className="bg-[#C6D2DF] text-center font-mono font-semibold text-[#475569] border-r border-[#BFCAD6] select-none"
                          >
                            {slot.breakLetter || 'R'}
                          </td>
                        );
                      }

                      if (slot.fixedSubject) {
                        return (
                          <td key={slot.id} className="p-1 bg-[#D6DFE8] border-r border-[#BFCAD6] align-middle">
                            <div
                              className={`w-full h-10 px-1.5 rounded-xl border flex items-center justify-center text-center font-semibold text-[11px] leading-tight select-none ${getSubjectTone(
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
                            className="bg-[#C6D2DF] border-r border-[#BFCAD6] text-center text-[#64748B] select-none"
                          >
                            —
                          </td>
                        );
                      }

                      const currentVal = dayRow[slot.id] || '';
                      const tone = getSubjectTone(currentVal);

                      return (
                        <td key={slot.id} className="p-1 bg-[#D6DFE8] border-r border-[#BFCAD6] align-middle">
                          {brushSubject !== null ? (
                            <button
                              type="button"
                              onClick={() => handleCellClick(dayIdx, slot.id)}
                              className={`w-full h-10 px-1.5 rounded-xl border text-center font-semibold text-[11px] leading-tight transition-all duration-150 active:scale-[0.97] cursor-pointer truncate ${tone} hover:ring-2 hover:ring-[#007AFF]/60`}
                              title={currentVal || 'Klik untuk isi slot'}
                            >
                              {currentVal || '—'}
                            </button>
                          ) : (
                            <select
                              value={currentVal}
                              onChange={(e) => handleCellSelectChange(dayIdx, slot.id, e.target.value)}
                              aria-label={`${day} slot ${slot.label}`}
                              className={`w-full h-10 px-1 rounded-xl border text-[11px] font-semibold text-center focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF] cursor-pointer transition-colors ${tone}`}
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

                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#1C1C1E] bg-[#D6DFE8]">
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
