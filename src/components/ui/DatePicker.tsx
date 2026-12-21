import React, { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseIsoDate(iso: string): Date | null {
  if (!iso) return null;
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(iso: string): string {
  const d = parseIsoDate(iso);
  if (!d) return '';
  return `${String(d.getDate()).padStart(2, '0')} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  id,
  value,
  onChange,
  placeholder = 'dd-mm-yyyy',
}) => {
  const today = new Date();
  const selected = parseIsoDate(value);

  const [isOpen, setIsOpen] = useState(false);
  const [viewYear, setViewYear] = useState<number>(selected?.getFullYear() ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(selected?.getMonth() ?? today.getMonth());
  const [showYearList, setShowYearList] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setShowYearList(false);
      }
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setShowYearList(false);
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  const handleToggle = () => {
    if (!isOpen) {
      const target = parseIsoDate(value) ?? new Date();
      setViewYear(target.getFullYear());
      setViewMonth(target.getMonth());
      setShowYearList(false);
    }
    setIsOpen((prev) => !prev);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const cells: { date: Date; inCurrentMonth: boolean }[] = [];
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    cells.push({
      date: new Date(viewYear, viewMonth - 1, daysInPrevMonth - i),
      inCurrentMonth: false,
    });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      date: new Date(viewYear, viewMonth, d),
      inCurrentMonth: true,
    });
  }
  while (cells.length % 7 !== 0) {
    const nextDay = cells.length - (firstDayOfWeek + daysInMonth) + 1;
    cells.push({
      date: new Date(viewYear, viewMonth + 1, nextDay),
      inCurrentMonth: false,
    });
  }

  const years: number[] = [];
  const baseYear = today.getFullYear();
  for (let y = baseYear - 1; y <= baseYear + 5; y++) {
    years.push(y);
  }

  const todayIso = toIsoDate(today);

  return (
    <div ref={rootRef} className={`custom-datepicker ${isOpen ? '--open' : ''}`}>
      <button
        id={id}
        type="button"
        className="custom-datepicker__trigger"
        onClick={handleToggle}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <span className={`truncate ${!value ? 'text-[#64748b]' : 'font-medium text-[#191919]'}`}>
          {value ? formatDisplayDate(value) : placeholder}
        </span>
        <Calendar size={17} className="shrink-0 text-[#5a5a5a]" aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          className="custom-datepicker__popover"
          role="dialog"
          aria-label="Choose Estimated Date of Arrival"
          data-lenis-prevent
        >
          <div className="custom-datepicker__header">
            <button
              type="button"
              className="custom-datepicker__month-year-btn"
              onClick={() => setShowYearList((prev) => !prev)}
              aria-expanded={showYearList}
            >
              <span>
                {MONTHS[viewMonth]} {viewYear}
              </span>
            </button>
            <div className="custom-datepicker__nav">
              <button
                type="button"
                className="custom-datepicker__nav-btn"
                onClick={prevMonth}
                aria-label="Previous month"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="custom-datepicker__nav-btn"
                onClick={nextMonth}
                aria-label="Next month"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {showYearList ? (
            <div className="custom-datepicker__year-grid">
              {years.map((y) => (
                <button
                  key={y}
                  type="button"
                  className={`custom-datepicker__year-btn ${y === viewYear ? '--active' : ''}`}
                  onClick={() => {
                    setViewYear(y);
                    setShowYearList(false);
                  }}
                >
                  {y}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="custom-datepicker__weekdays">
                {WEEKDAYS.map((day) => (
                  <span key={day} className="custom-datepicker__weekday">
                    {day}
                  </span>
                ))}
              </div>
              <div className="custom-datepicker__days">
                {cells.map(({ date, inCurrentMonth }) => {
                  const iso = toIsoDate(date);
                  const isSelected = iso === value;
                  const isToday = iso === todayIso;
                  return (
                    <button
                      key={iso}
                      type="button"
                      className={[
                        'custom-datepicker__day',
                        !inCurrentMonth ? '--outside' : '',
                        isToday ? '--today' : '',
                        isSelected ? '--selected' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => {
                        onChange(iso);
                        setIsOpen(false);
                      }}
                    >
                      {date.getDate()}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="custom-datepicker__footer">
            <button
              type="button"
              className="custom-datepicker__footer-btn --clear"
              onClick={() => {
                onChange('');
                setIsOpen(false);
              }}
            >
              Clear
            </button>
            <button
              type="button"
              className="custom-datepicker__footer-btn --today"
              onClick={() => {
                onChange(todayIso);
                setIsOpen(false);
              }}
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DatePicker;
