import React, { useMemo, useState } from 'react';
import { CalendarCheck, Plus, Trash2, Check } from 'lucide-react';
import { DeductionItem, WeekDeductionState } from '../types/schedule';
import { calculateWeekDeduction } from '../utils/calculations';

interface WeekDeductionViewProps {
  state: WeekDeductionState;
  onChangeState: (next: WeekDeductionState) => void;
  onApplyWeeksToCalculators: (weeks: number) => void;
}

export const WeekDeductionView: React.FC<WeekDeductionViewProps> = ({
  state,
  onChangeState,
  onApplyWeeksToCalculators,
}) => {
  const [newName, setNewName] = useState('');
  const [newDays, setNewDays] = useState(1);
  const [appliedBanner, setAppliedBanner] = useState<number | null>(null);

  const summary = useMemo(() => calculateWeekDeduction(state), [state]);

  const handleUpdateItem = (id: string, patch: Partial<DeductionItem>) => {
    onChangeState({
      ...state,
      items: state.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  };

  const handleDeleteItem = (id: string) => {
    onChangeState({
      ...state,
      items: state.items.filter((item) => item.id !== id),
    });
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const item: DeductionItem = {
      id: `ded-${Date.now()}`,
      name: trimmed,
      dateRange: '',
      days: Math.max(0, newDays),
      notes: '',
    };
    onChangeState({
      ...state,
      items: [...state.items, item],
    });
    setNewName('');
    setNewDays(1);
  };

  const handleApply = () => {
    const weeksToApply = Math.max(1, summary.effectiveWeeksRounded);
    onApplyWeeksToCalculators(weeksToApply);
    setAppliedBanner(weeksToApply);
    window.setTimeout(() => setAppliedBanner(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white/80 backdrop-blur-xl border border-black/[0.06] rounded-[22px] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_24px_-8px_rgba(15,23,42,0.06)]">
        <div className="flex flex-wrap items-center gap-5">
          <div>
            <label htmlFor="base-weeks" className="block text-xs font-medium text-[#6E6E73] mb-1.5">
              Minggu Persekolahan Kasar
            </label>
            <input
              id="base-weeks"
              type="number"
              min={20}
              max={52}
              value={state.baseSchoolWeeks}
              onChange={(e) =>
                onChangeState({
                  ...state,
                  baseSchoolWeeks: Math.max(1, Math.min(52, Number(e.target.value) || 42)),
                })
              }
              className="w-24 px-3 py-1.5 text-sm font-mono tabular-nums border border-black/[0.1] bg-white/95 text-[#1C1C1E] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF]"
            />
          </div>

          <div>
            <label htmlFor="days-per-week" className="block text-xs font-medium text-[#6E6E73] mb-1.5">
              Hari Belajar Seminggu
            </label>
            <select
              id="days-per-week"
              value={state.daysPerWeek}
              onChange={(e) =>
                onChangeState({
                  ...state,
                  daysPerWeek: Number(e.target.value) || 5,
                })
              }
              className="px-3 py-1.5 text-sm font-mono tabular-nums border border-black/[0.1] rounded-xl bg-white/95 text-[#1C1C1E] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF] cursor-pointer"
            >
              <option value={5}>5 hari / minggu</option>
              <option value={6}>6 hari / minggu</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {appliedBanner !== null && (
            <span className="ios-animate-in inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#34C759]/15 border border-[#34C759]/30 text-xs font-medium text-[#1F7A36]">
              <Check className="w-3.5 h-3.5" />
              <span>{appliedBanner} minggu diterapkan ke Kalkulator SK</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#007AFF] hover:bg-[#0066D6] rounded-full shadow-[0_2px_10px_rgba(0,122,255,0.32),inset_0_1px_0_rgba(255,255,255,0.3)] transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Gunakan {summary.effectiveWeeksRounded} Minggu di Kalkulator</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Summary */}
      <div className="bg-white/80 backdrop-blur-xl border border-black/[0.06] rounded-[22px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-black/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_24px_-8px_rgba(15,23,42,0.06)]">
        <div className="p-5">
          <div className="text-xs font-medium text-[#6E6E73]">Minggu Persekolahan Asal</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-[#1C1C1E] font-mono tabular-nums">
            {state.baseSchoolWeeks} minggu
          </div>
          <div className="mt-2 text-xs text-[#6E6E73] font-mono tabular-nums">
            Bersamaan {summary.baseDays} hari persekolahan
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#6E6E73]">Jumlah Hari Ditolak</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-[#C96B00] font-mono tabular-nums">
            {summary.totalDeductedDays} hari
          </div>
          <div className="mt-2 text-xs text-[#6E6E73] font-mono tabular-nums">
            Peperiksaan, aktiviti &amp; cuti umum
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#6E6E73]">Minggu Ditolak</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-[#1C1C1E] font-mono tabular-nums">
            {summary.deductedWeeksExact.toFixed(1)} minggu
          </div>
          <div className="mt-2 text-xs text-[#6E6E73] font-mono tabular-nums">
            Dibundarkan: {summary.deductedWeeksRounded} minggu
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#6E6E73]">Minggu PdP Berkesan</div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-[#1F7A36] font-mono tabular-nums">
            {summary.effectiveWeeksRounded} minggu
          </div>
          <div className="mt-2 text-xs text-[#6E6E73] font-mono tabular-nums">
            {summary.effectiveDays} hari PdP ({summary.effectiveWeeksExact.toFixed(1)}m tepat)
          </div>
        </div>
      </div>

      {/* Deduction Items Table */}
      <div className="bg-white/85 backdrop-blur-xl border border-black/[0.06] rounded-[22px] shadow-[0_10px_30px_-10px_rgba(15,23,42,0.08)] overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-b from-[#F5F5FA]/95 to-[#EBEBF0]/80 border-b border-black/[0.06]">
          <h2 className="text-base font-semibold tracking-tight text-[#1C1C1E]">
            Penyingkiran Minggu Persekolahan &amp; Cuti Umum
          </h2>
          <p className="text-xs text-[#6E6E73] mt-0.5">
            Rekodkan hari peperiksaan, sukan tahunan, perkhemahan, dan cuti perayaan untuk mengira minggu PdP sebenar.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-[#F9F9FB]/90 border-b border-black/[0.06] text-xs font-semibold text-[#6E6E73]">
                <th className="py-2.5 px-3 text-left w-12">Bil</th>
                <th className="py-2.5 px-3 text-left min-w-56">Perkara / Cuti / Aktiviti</th>
                <th className="py-2.5 px-3 text-left w-40">Tarikh</th>
                <th className="py-2.5 px-3 text-right w-24">Bil. Hari</th>
                <th className="py-2.5 px-3 text-left min-w-44">Catatan</th>
                <th className="py-2.5 px-3 text-center w-12">
                  <span className="sr-only">Padam</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06]">
              {state.items.map((item, idx) => (
                <tr key={item.id} className="hover:bg-[#F2F2F7]/50 transition-colors">
                  <td className="py-2 px-3 text-xs text-[#8E8E93] font-mono tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => handleUpdateItem(item.id, { name: e.target.value })}
                      aria-label={`Perkara ${item.name}`}
                      className="w-full bg-transparent text-[#1C1C1E] font-medium text-sm px-2 py-1 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#007AFF]/40"
                    />
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="text"
                      value={item.dateRange}
                      placeholder="cth. 12–13 Mei"
                      onChange={(e) => handleUpdateItem(item.id, { dateRange: e.target.value })}
                      aria-label={`Tarikh ${item.name}`}
                      className="w-full bg-white/95 border border-black/[0.1] text-xs text-[#1C1C1E] px-2.5 py-1 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF]"
                    />
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={item.days}
                      onChange={(e) =>
                        handleUpdateItem(item.id, {
                          days: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      aria-label={`Bilangan hari ${item.name}`}
                      className="w-16 text-right font-mono tabular-nums text-xs font-semibold px-2 py-1 border border-black/[0.1] rounded-xl bg-white/95 text-[#1C1C1E] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF]"
                    />
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="text"
                      value={item.notes}
                      placeholder="Catatan..."
                      onChange={(e) => handleUpdateItem(item.id, { notes: e.target.value })}
                      aria-label={`Catatan ${item.name}`}
                      className="w-full bg-transparent text-xs text-[#6E6E73] px-2 py-1 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#007AFF]/40"
                    />
                  </td>
                  <td className="py-2 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item.id)}
                      title={`Padam ${item.name}`}
                      className="p-1.5 text-[#8E8E93] hover:text-[#FF3B30] hover:bg-[#FF3B30]/10 rounded-full transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#1C1C1E] text-white font-semibold text-xs">
                <td className="py-3.5 px-3" colSpan={3}>
                  JUMLAH HARI PENYINGKIRAN
                </td>
                <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[#FFD60A]">
                  {summary.totalDeductedDays} hari
                </td>
                <td className="py-3.5 px-3 font-mono tabular-nums" colSpan={2}>
                  Baki Hari Persekolahan: {summary.effectiveDays} hari ({summary.effectiveWeeksRounded} minggu penuh)
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Add Deduction Item */}
        <form
          onSubmit={handleAddItem}
          className="px-5 py-3.5 bg-[#F9F9FB] border-t border-black/[0.06] flex flex-wrap items-center gap-3"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Tambah cuti / aktiviti sekolah..."
            className="px-3.5 py-1.5 text-xs bg-white border border-black/[0.1] rounded-xl w-64 text-[#1C1C1E] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF]"
          />
          <input
            type="number"
            min={0}
            max={30}
            value={newDays}
            onChange={(e) => setNewDays(Math.max(0, Number(e.target.value) || 0))}
            aria-label="Bilangan hari item baharu"
            className="w-20 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-black/[0.1] rounded-xl text-[#1C1C1E] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40 focus:border-[#007AFF]"
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-white border border-black/[0.1] text-[#1C1C1E] hover:bg-[#F2F2F7] disabled:opacity-45 rounded-full shadow-xs transition-all duration-150 active:scale-[0.97] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#007AFF]" />
            <span>Tambah Rekod</span>
          </button>
        </form>
      </div>
    </div>
  );
};
