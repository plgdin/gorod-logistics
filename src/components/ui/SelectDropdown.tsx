import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  badge?: string;
  mono?: boolean;
  disabled?: boolean;
}

interface SelectDropdownProps<T extends string = string> {
  id?: string;
  label?: string;
  required?: boolean;
  value: T;
  options: Array<SelectOption<T>>;
  onChange: (value: T) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  size?: 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
}

export function SelectDropdown<T extends string = string>({
  id,
  label,
  required,
  value,
  options,
  onChange,
  placeholder = 'Select option…',
  disabled = false,
  error,
  searchable,
  searchPlaceholder = 'Filter options…',
  size = 'md',
  className = '',
  ariaLabel,
}: SelectDropdownProps<T>) {
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  const listboxId = `${generatedId}-listbox`;

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
  }>({ top: 0, left: 0, width: 240, openUpward: false });

  const enableSearch = searchable ?? options.length >= 6;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(trimmed) ||
        (opt.description && opt.description.toLowerCase().includes(trimmed)) ||
        (opt.badge && opt.badge.toLowerCase().includes(trimmed))
    );
  }, [options, query]);

  const computePosition = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const estimatedMenuHeight = Math.min(320, filteredOptions.length * 46 + (enableSearch ? 56 : 16));
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < estimatedMenuHeight && rect.top > spaceBelow;
    const width = Math.max(rect.width, 220);
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    const left = Math.min(rect.left, maxLeft);

    setMenuPosition({
      top: openUpward ? rect.top - 4 : rect.bottom + 4,
      left,
      width,
      openUpward,
    });
  };

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }

    computePosition();
    const currentIdx = filteredOptions.findIndex((o) => o.value === value && !o.disabled);
    setActiveIndex(currentIdx >= 0 ? currentIdx : filteredOptions.findIndex((o) => !o.disabled));

    const handleReposition = () => computePosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    if (enableSearch) {
      window.setTimeout(() => searchInputRef.current?.focus(), 0);
    }

    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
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

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const moveFocus = (delta: number) => {
    if (filteredOptions.length === 0) return;
    let next = activeIndex;
    for (let i = 0; i < filteredOptions.length; i += 1) {
      next = (next + delta + filteredOptions.length) % filteredOptions.length;
      if (!filteredOptions[next]?.disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const handleSelect = (option: SelectOption<T>) => {
    if (option.disabled) return;
    onChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (disabled) return;

    if (!open) {
      if (
        event.key === 'Enter' ||
        event.key === ' ' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp'
      ) {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      const first = filteredOptions.findIndex((o) => !o.disabled);
      if (first >= 0) setActiveIndex(first);
    } else if (event.key === 'End') {
      event.preventDefault();
      for (let i = filteredOptions.length - 1; i >= 0; i -= 1) {
        if (!filteredOptions[i].disabled) {
          setActiveIndex(i);
          break;
        }
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const candidate = filteredOptions[activeIndex];
      if (candidate && !candidate.disabled) {
        handleSelect(candidate);
      }
    }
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
        role="combobox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-haspopup="listbox"
        aria-label={ariaLabel || label}
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`flex w-full items-center justify-between gap-2 rounded-[9px] border text-left transition-colors focus:outline-none ${heightClass} ${
          disabled
            ? 'cursor-not-allowed border-[#D8D8D8] bg-[#F2F2F2] text-[#5A5A5A]'
            : error
              ? 'border-[#852929] bg-[#F4E9E9]/30 text-[#191919] focus-visible:ring-2 focus-visible:ring-[#852929]'
              : open
                ? 'border-[#852929] bg-white text-[#191919] ring-2 ring-[#852929]/25'
                : 'border-[#D8D8D8] bg-[#F8F8F8] text-[#191919] hover:border-[#191919] focus-visible:border-[#852929] focus-visible:ring-2 focus-visible:ring-[#852929]/25'
        }`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {selectedOption ? (
            <>
              <span
                className={`truncate font-medium ${
                  selectedOption.mono ? 'font-mono tabular-nums' : ''
                }`}
              >
                {selectedOption.label}
              </span>
              {selectedOption.badge && (
                <span className="shrink-0 rounded-[2px] border border-[#D8D8D8] bg-[#F2F2F2] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#5A5A5A]">
                  {selectedOption.badge}
                </span>
              )}
            </>
          ) : (
            <span className="truncate text-[#5A5A5A]">{placeholder}</span>
          )}
        </span>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#5A5A5A] transition-transform duration-150 ${
            open ? 'rotate-180 text-[#191919]' : ''
          }`}
        />
      </button>

      {error && (
        <p className="mt-1 text-xs font-medium text-[#852929]">{error}</p>
      )}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              top: menuPosition.top,
              left: menuPosition.left,
              width: menuPosition.width,
              transform: menuPosition.openUpward ? 'translateY(-100%)' : 'none',
              transformOrigin: menuPosition.openUpward ? 'bottom center' : 'top center',
            }}
            onKeyDown={handleKeyDown}
            className="animate-grow-to-screen z-[100] overflow-hidden rounded-[10px] border border-[#D8D8D8] bg-white text-[#191919] shadow-layered"
          >
            {enableSearch && (
              <div className="flex items-center gap-2 border-b border-[#D8D8D8] bg-[#F2F2F2]/60 px-2.5 py-2">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#5A5A5A]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full bg-transparent text-xs text-[#191919] placeholder:text-[#5A5A5A] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear filter"
                    className="rounded-[2px] p-0.5 text-[#5A5A5A] hover:bg-[#D8D8D8]/60 hover:text-[#191919]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            <ul
              id={listboxId}
              role="listbox"
              className="scroll-mask-y max-h-64 divide-y divide-[#F2F2F2] overflow-y-auto p-1"
            >
              {filteredOptions.length === 0 ? (
                <li className="px-3 py-4 text-center text-xs text-[#5A5A5A]">
                  No matching options
                </li>
              ) : (
                filteredOptions.map((option, index) => {
                  const isSelected = option.value === value;
                  const isHighlighted = index === activeIndex;

                  return (
                    <li
                      key={option.value}
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={option.disabled}
                      onMouseEnter={() => !option.disabled && setActiveIndex(index)}
                      onClick={() => handleSelect(option)}
                      className={`flex cursor-pointer items-start justify-between gap-2.5 rounded-[9px] px-3 py-2.5 text-[14px] transition-colors ${
                        option.disabled
                          ? 'cursor-not-allowed text-[#C1C1C1]'
                          : isSelected
                            ? 'bg-[#852929] text-white'
                            : isHighlighted
                              ? 'bg-[#F2F2F2] text-[#191919]'
                              : 'text-[#191919] hover:bg-[#F2F2F2]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`truncate font-semibold ${
                              option.mono ? 'font-mono tabular-nums' : ''
                            }`}
                          >
                            {option.label}
                          </span>
                          {option.badge && (
                            <span
                              className={`shrink-0 rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide ${
                                isSelected
                                  ? 'border-white/25 bg-white/15 text-white'
                                  : 'border-[#D8D8D8] bg-[#F2F2F2] text-[#5A5A5A]'
                              }`}
                            >
                              {option.badge}
                            </span>
                          )}
                        </div>
                        {option.description && (
                          <div
                            className={`mt-0.5 text-xs leading-snug ${
                              isSelected ? 'text-white/80' : 'text-[#5A5A5A]'
                            }`}
                          >
                            {option.description}
                          </div>
                        )}
                      </div>

                      {isSelected && (
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white" />
                      )}
                    </li>
                  );
                })
              )}
            </ul>
          </div>,
          document.body
        )}
    </div>
  );
}
