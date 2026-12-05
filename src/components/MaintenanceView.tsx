import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Plus,
  Trash2,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Wand2,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Check,
} from 'lucide-react';
import { TimeSlot, TimetableGrid } from '../types/schedule';

interface MaintenanceViewProps {
  grids: TimetableGrid[];
  activeGridId: TimetableGrid['id'];
  onSelectGrid: (id: TimetableGrid['id']) => void;
  onUpdateGrid: (updated: TimetableGrid) => void;
  onResetGridSlots: (gridId: TimetableGrid['id']) => void;
  onOpenTimetable: (gridId: TimetableGrid['id']) => void;
}

/**
 * Converts a display time token like "7.40", "07:40", or "1.10" (afternoon school hour)
 * into 24-hour "HH:MM" for <input type="time">.
 */
function parseSlotTimeTo24h(token: string): string {
  const cleaned = token.trim().replace(':', '.');
  const parts = cleaned.split('.');
  if (parts.length !== 2) return '07:40';
  let h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return '07:40';
  if (h >= 1 && h <= 6) {
    h += 12;
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function splitTimeRange(timeRange: string): { start: string; end: string } {
  const [rawStart = '7.40', rawEnd = '8.10'] = timeRange.split('-');
  return {
    start: parseSlotTimeTo24h(rawStart),
    end: parseSlotTimeTo24h(rawEnd),
  };
}

function format24hToDisplay(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h24 = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (Number.isNaN(h24) || Number.isNaN(m)) return hhmm;
  const h12 = h24 > 12 ? h24 - 12 : h24 === 0 ? 12 : h24;
  return `${h12}.${String(m).padStart(2, '0')}`;
}

function toMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function minutesTo24h(totalMins: number): string {
  const clamped = ((totalMins % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const MaintenanceView: React.FC<MaintenanceViewProps> = ({
  grids,
  activeGridId,
  onSelectGrid,
  onUpdateGrid,
  onResetGridSlots,
  onOpenTimetable,
}) => {
  const activeGrid = useMemo(
    () => grids.find((g) => g.id === activeGridId) || grids[0],
    [grids, activeGridId]
  );

  const [cascadeStart, setCascadeStart] = useState('07:40');
  const [cascadeLessonMins, setCascadeLessonMins] = useState(30);
  const [cascadeBreakMins, setCascadeBreakMins] = useState(30);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  useEffect(() => {
    const firstSlot = activeGrid.slots[0];
    if (firstSlot) {
      setCascadeStart(splitTimeRange(firstSlot.timeRange).start);
    }
    const firstLesson = activeGrid.slots.find((s) => !s.isBreak && !s.fixedSubject);
    if (firstLesson) {
      const { start, end } = splitTimeRange(firstLesson.timeRange);
      const diff = toMinutes(end) - toMinutes(start);
      if (diff >= 10 && diff <= 120) setCascadeLessonMins(diff);
    }
    const firstBreak = activeGrid.slots.find((s) => s.isBreak);
    if (firstBreak) {
      const { start, end } = splitTimeRange(firstBreak.timeRange);
      const diff = toMinutes(end) - toMinutes(start);
      if (diff >= 5 && diff <= 90) setCascadeBreakMins(diff);
    }
  }, [activeGrid.id]);

  const showSyncNotice = (msg: string) => {
    setSyncMessage(msg);
    window.setTimeout(() => setSyncMessage(null), 3500);
  };

  const parsedSlots = useMemo(() => {
    return activeGrid.slots.map((slot, index) => {
      const { start, end } = splitTimeRange(slot.timeRange);
      const startMins = toMinutes(start);
      const endMins = toMinutes(end);
      const duration = endMins - startMins;

      const prevSlot = index > 0 ? activeGrid.slots[index - 1] : null;
      const prevEndMins = prevSlot ? toMinutes(splitTimeRange(prevSlot.timeRange).end) : null;
      const overlapsPrev = prevEndMins !== null && startMins < prevEndMins;

      return {
        slot,
        start,
        end,
        duration,
        isInvalidOrder: duration <= 0,
        overlapsPrev,
      };
    });
  }, [activeGrid]);

  const summary = useMemo(() => {
    const teachingCount = activeGrid.slots.filter((s) => !s.isBreak).length;
    const breakCount = activeGrid.slots.filter((s) => s.isBreak).length;
    const first = parsedSlots[0];
    const last = parsedSlots[parsedSlots.length - 1];
    const issueCount = parsedSlots.filter((p) => p.isInvalidOrder || p.overlapsPrev).length;
    return {
      teachingCount,
      breakCount,
      sessionSpan: first && last ? `${first.start} – ${last.end}` : '—',
      issueCount,
    };
  }, [activeGrid.slots, parsedSlots]);

  const buildUpdatedSubtitle = (slots: TimeSlot[]): string => {
    const breakSlot = slots.find((s) => s.isBreak);
    const totalAvailable = activeGrid.days.reduce((sum, _, dayIdx) => {
      const disabled = activeGrid.disabledSlotsByDay?.[dayIdx] || [];
      return sum + slots.filter((sl) => !sl.isBreak && !sl.fixedSubject && !disabled.includes(sl.id)).length;
    }, 0);
    const fixedSlot = slots.find((s) => s.fixedSubject);
    const fixedText = fixedSlot ? `${fixedSlot.fixedSubject} ${fixedSlot.timeRange} · ` : '';
    const breakText = breakSlot ? `Rehat ${breakSlot.timeRange}` : 'Tiada slot rehat';
    return `Isnin–Jumaat · ${fixedText}${breakText} · ${totalAvailable} slot PdP`;
  };

  const commitSlots = (nextSlots: TimeSlot[]) => {
    onUpdateGrid({
      ...activeGrid,
      slots: nextSlots,
      subtitle: buildUpdatedSubtitle(nextSlots),
    });
  };

  const handleUpdateSlot = (slotId: string, patch: Partial<TimeSlot>) => {
    const nextSlots = activeGrid.slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s));
    commitSlots(nextSlots);
  };

  const handleUpdateSlotTime = (slotId: string, which: 'start' | 'end', next24h: string) => {
    if (!next24h) return;
    const target = activeGrid.slots.find((s) => s.id === slotId);
    if (!target) return;
    const { start, end } = splitTimeRange(target.timeRange);
    const nextStart = which === 'start' ? next24h : start;
    const nextEnd = which === 'end' ? next24h : end;
    const formatted = `${format24hToDisplay(nextStart)}-${format24hToDisplay(nextEnd)}`;
    handleUpdateSlot(slotId, { timeRange: formatted });
  };

  const handleCascadeAll = () => {
    let cursor = toMinutes(cascadeStart);
    const nextSlots = activeGrid.slots.map((slot) => {
      let span: number;
      if (slot.fixedSubject) {
        const { start, end } = splitTimeRange(slot.timeRange);
        const existingDiff = toMinutes(end) - toMinutes(start);
        span = existingDiff > 0 ? existingDiff : 10;
      } else if (slot.isBreak) {
        span = Math.max(5, cascadeBreakMins);
      } else {
        span = Math.max(10, cascadeLessonMins);
      }
      const start24 = minutesTo24h(cursor);
      const end24 = minutesTo24h(cursor + span);
      cursor += span;
      return {
        ...slot,
        timeRange: `${format24hToDisplay(start24)}-${format24hToDisplay(end24)}`,
      };
    });
    commitSlots(nextSlots);
    const gridLabel =
      activeGrid.id === 'sk-y1'
        ? 'SK Tahun 1'
        : activeGrid.id === 'sk-t1'
          ? 'SK Tahap 1 (T2–3)'
          : 'SK Tahap 2 (T4–6)';
    showSyncNotice(`Blok masa ${gridLabel} dikemas kini dalam Jadual Waktu`);
  };

  const handleAddSlot = () => {
    const last = parsedSlots[parsedSlots.length - 1];
    const startMins = last ? toMinutes(last.end) : toMinutes('07:40');
    const endMins = startMins + Math.max(10, cascadeLessonMins);
    const numericLabels = activeGrid.slots
      .filter((s) => !s.isBreak)
      .map((s) => parseInt(s.label, 10))
      .filter((n) => !Number.isNaN(n));
    const nextNum = numericLabels.length > 0 ? Math.max(...numericLabels) + 1 : activeGrid.slots.length + 1;

    const newSlot: TimeSlot = {
      id: `w-custom-${Date.now()}`,
      label: String(nextNum),
      timeRange: `${format24hToDisplay(minutesTo24h(startMins))}-${format24hToDisplay(minutesTo24h(endMins))}`,
      isBreak: false,
    };
    commitSlots([...activeGrid.slots, newSlot]);
    showSyncNotice('Blok masa baharu ditambah ke Jadual Waktu');
  };

  const handleDeleteSlot = (slotId: string) => {
    if (activeGrid.slots.length <= 1) return;
    const nextSlots = activeGrid.slots.filter((s) => s.id !== slotId);
    const nextCells = activeGrid.cells.map((row) => {
      const copy = { ...row };
      delete copy[slotId];
      return copy;
    });
    onUpdateGrid({
      ...activeGrid,
      slots: nextSlots,
      cells: nextCells,
      subtitle: buildUpdatedSubtitle(nextSlots),
    });
  };

  const handleMoveSlot = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= activeGrid.slots.length) return;
    const nextSlots = [...activeGrid.slots];
    const temp = nextSlots[idx];
    nextSlots[idx] = nextSlots[targetIdx];
    nextSlots[targetIdx] = temp;
    commitSlots(nextSlots);
    showSyncNotice('Susunan blok masa dikemas kini dalam Jadual Waktu');
  };

  type SlotKind = 'lesson' | 'break' | 'ppk' | 'rollcall';

  const getSlotKind = (slot: TimeSlot): SlotKind => {
    if (slot.isBreak) return 'break';
    if (slot.fixedSubject?.trim().toUpperCase() === 'PPK') return 'ppk';
    if (slot.fixedSubject?.trim().toUpperCase() === 'ROLL CALL') return 'rollcall';
    return 'lesson';
  };

  const handleChangeSlotKind = (slot: TimeSlot, idx: number, kind: SlotKind) => {
    if (kind === 'break') {
      handleUpdateSlot(slot.id, {
        isBreak: true,
        breakLetter: slot.breakLetter || 'REHAT',
        fixedSubject: undefined,
        countInQuota: undefined,
        label: 'Rehat',
      });
      return;
    }
    if (kind === 'ppk') {
      handleUpdateSlot(slot.id, {
        isBreak: false,
        breakLetter: undefined,
        fixedSubject: 'PPK',
        countInQuota: true,
        label: 'PPK',
      });
      return;
    }
    if (kind === 'rollcall') {
      handleUpdateSlot(slot.id, {
        isBreak: false,
        breakLetter: undefined,
        fixedSubject: 'Roll Call',
        countInQuota: false,
        label: 'Roll Call',
      });
      return;
    }
    const isSpecialLabel =
      slot.label === 'Rehat' || slot.label === 'PPK' || slot.label === 'Roll Call';
    handleUpdateSlot(slot.id, {
      isBreak: false,
      breakLetter: undefined,
      fixedSubject: undefined,
      countInQuota: undefined,
      label: isSpecialLabel ? String(idx + 1) : slot.label,
    });
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: Grid selector + Cascade Time Generator */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <span className="block text-xs font-medium text-slate-500 mb-1.5">Pilih Jadual</span>
              <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200">
                {grids.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectGrid(g.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      g.id === activeGrid.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {g.id === 'sk-y1'
                      ? 'SK Tahun 1'
                      : g.id === 'sk-t1'
                        ? 'SK Tahap 1 (T2–3)'
                        : 'SK Tahap 2 (T4–6)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-9 w-px bg-slate-200 hidden sm:block" />

            <div>
              <label htmlFor="cascade-start" className="block text-xs font-medium text-slate-500 mb-1">
                Mula Sesi
              </label>
              <input
                id="cascade-start"
                type="time"
                value={cascadeStart}
                onChange={(e) => setCascadeStart(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="cascade-lesson" className="block text-xs font-medium text-slate-500 mb-1">
                Tempoh PdP (min)
              </label>
              <input
                id="cascade-lesson"
                type="number"
                min={10}
                max={120}
                step={5}
                value={cascadeLessonMins}
                onChange={(e) => setCascadeLessonMins(Math.max(10, Number(e.target.value) || 30))}
                className="w-20 px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="cascade-break" className="block text-xs font-medium text-slate-500 mb-1">
                Tempoh Rehat (min)
              </label>
              <input
                id="cascade-break"
                type="number"
                min={5}
                max={90}
                step={5}
                value={cascadeBreakMins}
                onChange={(e) => setCascadeBreakMins(Math.max(5, Number(e.target.value) || 30))}
                className="w-20 px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <button
              type="button"
              onClick={handleCascadeAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Jana Masa Berurutan</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onResetGridSlots(activeGrid.id);
                showSyncNotice('Masa asal dipulihkan dalam Jadual Waktu');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Pulihkan Masa Asal</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenTimetable(activeGrid.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <span>Lihat Jadual Waktu</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {syncMessage && (
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-emerald-700 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-4 h-4 shrink-0" />
              <span>{syncMessage}</span>
            </span>
            <button
              type="button"
              onClick={() => onOpenTimetable(activeGrid.id)}
              className="text-blue-700 hover:underline font-semibold whitespace-nowrap"
            >
              Buka tab Jadual Waktu →
            </button>
          </div>
        )}
      </div>

      {/* 4-Column Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Bilangan Blok PdP</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {summary.teachingCount} blok
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Ditambah {summary.breakCount} blok rehat dalam jadual
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Julat Masa Persekolahan</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {summary.sessionSpan}
          </div>
          <div className="mt-2 text-xs text-slate-500">Dari blok pertama hingga blok terakhir</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Status Susunan Masa</div>
          <div className="mt-1.5 flex items-center gap-1.5">
            {summary.issueCount === 0 ? (
              <span className="inline-flex items-center gap-1.5 text-lg font-bold text-emerald-700">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>Teratur</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-lg font-bold text-amber-700">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>{summary.issueCount} pertindihan / ralat</span>
              </span>
            )}
          </div>
          <div className="mt-2 text-xs text-slate-500">Semakan urutan mula dan tamat automatik</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Kemas Kini Langsung</div>
          <div className="mt-1.5 text-lg font-bold text-slate-900 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-blue-700 shrink-0" />
            <span>Disegerakkan</span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Perubahan terus terpapar pada tab Jadual Waktu
          </div>
        </div>
      </div>

      {/* Block Time Maintenance Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Selenggara Masa Mula &amp; Tamat Setiap Blok —{' '}
              {activeGrid.id === 'sk-y1'
                ? 'SK Tahun 1'
                : activeGrid.id === 'sk-t1'
                  ? 'SK Tahap 1 (Tahun 2–3)'
                  : 'SK Tahap 2 (Tahun 4–6)'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ubah masa mula, masa tamat, label blok, atau jenis blok (PdP / Rehat) bagi setiap lajur masa jadual.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddSlot}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Blok Masa</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-3 text-left w-14">Susunan</th>
                <th className="py-2.5 px-3 text-left w-28">Label Blok</th>
                <th className="py-2.5 px-3 text-left w-32">Jenis</th>
                <th className="py-2.5 px-3 text-left w-36">Masa Mula</th>
                <th className="py-2.5 px-3 text-left w-36">Masa Tamat</th>
                <th className="py-2.5 px-3 text-right w-24">Tempoh</th>
                <th className="py-2.5 px-3 text-left min-w-36">Paparan Header</th>
                <th className="py-2.5 px-3 text-left min-w-40">Semakan</th>
                <th className="py-2.5 px-3 text-center w-12">
                  <span className="sr-only">Padam</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {parsedSlots.map(({ slot, start, end, duration, isInvalidOrder, overlapsPrev }, idx) => (
                <tr
                  key={slot.id}
                  className={`transition-colors ${
                    slot.isBreak || slot.fixedSubject ? 'bg-slate-50/80' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <td className="py-1.5 px-3">
                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-xs font-mono tabular-nums text-slate-500 w-5">
                        {idx + 1}
                      </span>
                      <div className="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleMoveSlot(idx, -1)}
                          disabled={idx === 0}
                          title="Naikkan susunan"
                          aria-label={`Naikkan susunan blok ${slot.label}`}
                          className="p-0.5 text-slate-400 hover:text-slate-900 disabled:opacity-25 rounded transition-colors"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveSlot(idx, 1)}
                          disabled={idx === parsedSlots.length - 1}
                          title="Turunkan susunan"
                          aria-label={`Turunkan susunan blok ${slot.label}`}
                          className="p-0.5 text-slate-400 hover:text-slate-900 disabled:opacity-25 rounded transition-colors"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="text"
                      value={slot.label}
                      onChange={(e) => handleUpdateSlot(slot.id, { label: e.target.value })}
                      aria-label={`Label blok ${idx + 1}`}
                      className="w-24 px-2 py-1 text-xs font-mono font-semibold border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </td>
                  <td className="py-1.5 px-3">
                    <select
                      value={getSlotKind(slot)}
                      onChange={(e) => handleChangeSlotKind(slot, idx, e.target.value as SlotKind)}
                      aria-label={`Jenis blok ${slot.label}`}
                      className="px-2.5 py-1 text-xs border border-slate-300 rounded bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="lesson">PdP (Mengajar)</option>
                      <option value="break">Rehat</option>
                      <option value="ppk">PPK</option>
                      <option value="rollcall">Roll Call</option>
                    </select>
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="time"
                      value={start}
                      onChange={(e) => handleUpdateSlotTime(slot.id, 'start', e.target.value)}
                      aria-label={`Masa mula blok ${slot.label}`}
                      className="px-2.5 py-1 text-xs font-mono tabular-nums border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </td>
                  <td className="py-1.5 px-3">
                    <input
                      type="time"
                      value={end}
                      onChange={(e) => handleUpdateSlotTime(slot.id, 'end', e.target.value)}
                      aria-label={`Masa tamat blok ${slot.label}`}
                      className="px-2.5 py-1 text-xs font-mono tabular-nums border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-xs font-medium text-slate-700">
                    {duration > 0 ? `${duration} min` : '—'}
                  </td>
                  <td className="py-2 px-3 font-mono tabular-nums text-xs text-slate-700">
                    {slot.label} · {slot.timeRange}
                  </td>
                  <td className="py-2 px-3 text-xs whitespace-nowrap">
                    {isInvalidOrder ? (
                      <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>Tamat awal drpd mula</span>
                      </span>
                    ) : overlapsPrev ? (
                      <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>Bertindih blok sebelum</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Sah</span>
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleDeleteSlot(slot.id)}
                      disabled={activeGrid.slots.length <= 1}
                      title={`Padam blok ${slot.label}`}
                      className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
