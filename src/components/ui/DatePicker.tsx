import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface DatePickerProps {
  id?: string;
  label?: string;
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: string;
  min?: string;
  max?: string;
  size?: 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function parseIsoDate(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(iso: string): string {
  const dt = parseIsoDate(iso);
  if (!dt) return iso;
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Portal-rendered calendar date picker matching Gorod Marine control sizing
 * (`52px` default / `40px` compact, `9px` radius) with Logistics colors.
 */
export const DatePicker: React.FC<DatePickerProps> = ({
  id,
  label,
  required,
  value,
  onChange,
  placeholder = 'Select date…',
  disabled = false,
  error,
  min,
  max,
  size = 'md',
  className = '',
  ariaLabel,
}) => {
  const generatedId = useId();
  const triggerId = id ?? generatedId;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const selectedDate = useMemo(() => parseIsoDate(value), [value]);
  const todayIso = useMemo(() => toIsoDate(new Date()), []);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState<number>(() => (selectedDate ?? new Date()).getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => (selectedDate ?? new Date()).getMonth());
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    openUpward: boolean;
  }>({ top: 0, left: 0, openUpward: false });

  useEffect(() => {
    if (selectedDate) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
    }
  }, [selectedDate]);

  const computePosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const estimatedHeight = 336;
    const width = 304;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < estimatedHeight && rect.top > spaceBelow;
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    const left = Math.min(rect.left, maxLeft);

    setMenuPosition({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left,
      openUpward,
    });
  };

  useEffect(() => {
    if (!open) return;
    computePosition();

    const handleReposition = () => computePosition();
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];

    for (let i = startWeekday - 1; i >= 0; i -= 1) {
      const day = daysInPrevMonth - i;
      const dt = new Date(viewYear, viewMonth - 1, day);
      cells.push({ iso: toIsoDate(dt), day, inMonth: false });
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dt = new Date(viewYear, viewMonth, day);
      cells.push({ iso: toIsoDate(dt), day, inMonth: true });
    }

    const trailing = (7 - (cells.length % 7)) % 7;
    for (let day = 1; day <= trailing; day += 1) {
      const dt = new Date(viewYear, viewMonth + 1, day);
      cells.push({ iso: toIsoDate(dt), day, inMonth: false });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const stepMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const isDisabledDay = (iso: string) => {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  };

  const heightClass = size === 'sm' ? 'h-10 px-3.5 text-[14px]' : 'h-[52px] px-4 text-[15px]';

  return (
    <div className={`relative ${className}`}>
      {label && (
        <label
          htmlFor={triggerId}
          className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.16em] text-[#5A5A5A]"
        >
          {label} {required && <span className="text-[#852929]">*</span>}
        </label>
      )}

      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel || label || placeholder}
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2.5 rounded-[9px] border text-left transition-colors focus:outline-none ${heightClass} ${
          disabled
            ? 'cursor-not-allowed border-[#D8D8D8] bg-[#F2F2F2] text-[#5A5A5A]'
            : error
              ? 'border-[#852929] bg-[#F4E9E9]/30 text-[#191919] focus-visible:ring-2 focus-visible:ring-[#852929]'
              : open
                ? 'border-[#852929] bg-white text-[#191919] ring-2 ring-[#852929]/25'
                : 'border-[#D8D8D8] bg-[#F8F8F8] text-[#191919] hover:border-[#191919] focus-visible:border-[#852929] focus-visible:ring-2 focus-visible:ring-[#852929]/25'
        }`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2.5">
          <Calendar className="h-4 w-4 shrink-0 text-[#852929]" />
          {value ? (
            <span className="truncate font-mono text-[13px] font-medium tabular-nums text-[#191919]">
              {formatDisplayDate(value)}
            </span>
          ) : (
            <span className="truncate text-[#5A5A5A]">{placeholder}</span>
          )}
        </span>

        {value && !disabled && (
          <span
            role="button"
            tabIndex={-1}
            aria-label="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="rounded-[6px] p-1 text-[#5A5A5A] hover:bg-[#F2F2F2] hover:text-[#191919]"
          >
            <X className="h-3.5 w-3.5" />
          </span>
        )}
      </button>

      {error && <p className="mt-1 text-xs font-medium text-[#852929]">{error}</p>}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Calendar date picker"
            style={{
              position: 'fixed',
              top: menuPosition.top,
              left: menuPosition.left,
              width: 304,
              transform: menuPosition.openUpward ? 'translateY(-100%)' : 'none',
            }}
            className="z-[110] overflow-hidden rounded-[10px] border border-[#D8D8D8] bg-white p-3.5 text-[#191919] shadow-[0_18px_50px_rgba(25,25,25,0.18)]"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                aria-label="Previous month"
                className="flex h-8 w-8 items-center justify-center rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] text-[#191919] transition-colors hover:border-[#191919] hover:bg-[#F2F2F2]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="text-[13px] font-bold tracking-tight text-[#191919]">
                {MONTHS[viewMonth]} {viewYear}
              </div>

              <button
                type="button"
                onClick={() => stepMonth(1)}
                aria-label="Next month"
                className="flex h-8 w-8 items-center justify-center rounded-[9px] border border-[#D8D8D8] bg-[#F8F8F8] text-[#191919] transition-colors hover:border-[#191919] hover:bg-[#F2F2F2]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-1.5 grid grid-cols-7 gap-1 text-center">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#5A5A5A]"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell) => {
                const isSelected = cell.iso === value;
                const isToday = cell.iso === todayIso;
                const cellDisabled = isDisabledDay(cell.iso);

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={cellDisabled}
                    onClick={() => {
                      onChange(cell.iso);
                      setOpen(false);
                      triggerRef.current?.focus();
                    }}
                    className={`flex h-9 w-full items-center justify-center rounded-[9px] text-[13px] font-semibold tabular-nums transition-colors ${
                      cellDisabled
                        ? 'cursor-not-allowed text-[#C1C1C1]'
                        : isSelected
                          ? 'bg-[#852929] text-white'
                          : isToday
                            ? 'border border-[#191919] bg-[#F8F8F8] text-[#191919] hover:bg-[#F2F2F2]'
                            : cell.inMonth
                              ? 'text-[#191919] hover:bg-[#F2F2F2]'
                              : 'text-[#C1C1C1] hover:bg-[#F2F2F2] hover:text-[#5A5A5A]'
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between border-t border-[#D8D8D8] pt-2.5">
              <button
                type="button"
                disabled={isDisabledDay(todayIso)}
                onClick={() => {
                  onChange(todayIso);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className="rounded-[9px] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#852929] transition-colors hover:bg-[#F4E9E9] disabled:opacity-40"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className="rounded-[9px] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#5A5A5A] transition-colors hover:bg-[#F2F2F2] hover:text-[#191919]"
              >
                Clear
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
