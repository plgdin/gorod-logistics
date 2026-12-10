import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Copy, Heart, Loader2, Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/* ============================================================
   1 · SPINNER CHECK BUTTON (Doherty threshold + icon swap)
   ============================================================ */
interface SpinnerCheckButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  status: 'idle' | 'loading' | 'success';
  idleLabel: string;
  loadingLabel?: string;
  successLabel?: string;
  disabledReason?: string;
}

export const SpinnerCheckButton: React.FC<SpinnerCheckButtonProps> = ({
  status,
  idleLabel,
  loadingLabel = 'Processing…',
  successLabel = 'Confirmed',
  disabledReason,
  disabled,
  className,
  ...props
}) => {
  const isDisabled = disabled || status === 'loading';
  return (
    <div className="space-y-1.5">
      <button
        type="submit"
        disabled={isDisabled}
        className={cn(
          'squircle tactile-press relative inline-flex h-[52px] w-full items-center justify-center gap-2.5 rounded-[12px] px-6 text-[11px] font-bold uppercase tracking-[0.16em] transition-colors',
          isDisabled
            ? 'cursor-not-allowed bg-[#D8D8D8] text-[#5A5A5A]'
            : status === 'success'
              ? 'bg-[#191919] text-white'
              : 'bg-[#852929] text-white hover:bg-[#6E2020]',
          className,
        )}
        {...props}
      >
        <span className="relative inline-flex h-4 w-4 items-center justify-center">
          <Loader2
            className={cn(
              'absolute h-4 w-4 transition-all duration-200',
              status === 'loading' ? 'scale-100 opacity-100 animate-spin' : 'scale-50 opacity-0',
            )}
          />
          <Check
            className={cn(
              'absolute h-4 w-4 transition-all duration-200',
              status === 'success' ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
            )}
          />
        </span>
        <span>
          {status === 'loading'
            ? loadingLabel
            : status === 'success'
              ? successLabel
              : idleLabel}
        </span>
      </button>
      {disabled && disabledReason && (
        <p className="text-[11px] font-medium text-[#5A5A5A]" role="status">
          {disabledReason}
        </p>
      )}
    </div>
  );
};

/* ============================================================
   2 · HOLD TO FILL BUTTON (Interruptible linear hold-to-confirm)
   ============================================================ */
interface HoldToFillButtonProps {
  label: string;
  confirmedLabel?: string;
  holdDurationMs?: number;
  onConfirm: () => void;
  className?: string;
}

export const HoldToFillButton: React.FC<HoldToFillButtonProps> = ({
  label,
  confirmedLabel = 'Confirmed',
  holdDurationMs = 900,
  onConfirm,
  className,
}) => {
  const [progress, setProgress] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);

  const cancelHold = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    startRef.current = null;
    if (!confirmed) setProgress(0);
  };

  const startHold = () => {
    if (confirmed) return;
    startRef.current = performance.now();
    const tick = (now: number) => {
      if (startRef.current === null) return;
      const pct = Math.min(100, ((now - startRef.current) / holdDurationMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        setConfirmed(true);
        onConfirm();
        rafRef.current = null;
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => cancelHold, []);

  return (
    <button
      type="button"
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) startHold();
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') cancelHold();
      }}
      className={cn(
        'squircle tactile-press relative h-11 overflow-hidden rounded-[12px] border border-[#191919]/25 bg-white px-5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#191919] select-none',
        confirmed && 'border-[#852929] bg-[#852929] text-white',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 bg-[#852929]/15 transition-none"
        style={{ width: `${progress}%` }}
      />
      <span className="relative z-10 inline-flex items-center gap-2 tabular-nums">
        {confirmed ? (
          <>
            <Check className="h-3.5 w-3.5" />
            <span>{confirmedLabel}</span>
          </>
        ) : progress > 0 ? (
          <span>Hold… {Math.round(progress)}%</span>
        ) : (
          <span>{label}</span>
        )}
      </span>
    </button>
  );
};

/* ============================================================
   3 · SLIDE TO CONFIRM (Transform-only, rubber banding, velocity spring)
   ============================================================ */
function rubberBand(distance: number, limit: number): number {
  const abs = Math.abs(distance);
  const damped = (abs * limit) / (abs + limit);
  return distance < 0 ? -damped : damped;
}

interface SlideToConfirmProps {
  label?: string;
  confirmedLabel?: string;
  onConfirm: () => void;
  className?: string;
}

export const SlideToConfirm: React.FC<SlideToConfirmProps> = ({
  label = 'Slide to confirm enquiry',
  confirmedLabel = 'Enquiry locked',
  onConfirm,
  className,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const lastMoveRef = useRef<{ x: number; t: number }>({ x: 0, t: 0 });
  const velocityRef = useRef(0);
  const [translatePx, setTranslatePx] = useState(0);
  const [maxTravel, setMaxTravel] = useState(240);
  const [dragging, setDragging] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const measureTravel = () => {
    const w = trackRef.current?.clientWidth ?? 288;
    const travel = Math.max(40, w - 48);
    setMaxTravel(travel);
    return travel;
  };

  useEffect(() => {
    measureTravel();
    window.addEventListener('resize', measureTravel);
    return () => window.removeEventListener('resize', measureTravel);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || confirmed || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const travel = measureTravel();
    const raw = e.clientX - rect.left - 24;
    const now = performance.now();
    const dt = Math.max(1, now - lastMoveRef.current.t);
    velocityRef.current = (e.clientX - lastMoveRef.current.x) / dt;
    lastMoveRef.current = { x: e.clientX, t: now };

    let next = raw;
    if (raw < 0) {
      next = rubberBand(raw, 24);
    } else if (raw > travel) {
      next = travel + rubberBand(raw - travel, 24);
    }
    setTranslatePx(next);

    if (raw >= travel * 0.94) {
      setTranslatePx(travel);
      setConfirmed(true);
      setDragging(false);
      onConfirm();
    }
  };

  const handlePointerEnd = () => {
    if (!dragging) return;
    setDragging(false);
    if (confirmed) return;

    const travel = measureTravel();
    // Velocity spring: fast flick right completes the confirm
    if (velocityRef.current > 0.65 && translatePx > travel * 0.45) {
      setTranslatePx(travel);
      setConfirmed(true);
      onConfirm();
    } else {
      setTranslatePx(0);
    }
  };

  const ratio = Math.max(0, Math.min(1, translatePx / Math.max(1, maxTravel)));

  return (
    <div
      ref={trackRef}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className={cn(
        'squircle relative flex h-12 w-full items-center overflow-hidden rounded-[12px] border border-[#D8D8D8] bg-[#F8F8F8] p-1 select-none touch-none',
        confirmed && 'border-[#852929] bg-[#852929] text-white',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-full origin-left bg-[#852929]/15"
        style={{
          transform: `scaleX(${ratio})`,
          transition: dragging ? 'none' : 'transform 260ms var(--ease-out-strong)',
        }}
      />
      <span
        className={cn(
          'pointer-events-none mx-auto text-[11px] font-bold uppercase tracking-[0.14em]',
          confirmed ? 'text-white' : 'text-[#5A5A5A]',
        )}
      >
        {confirmed ? confirmedLabel : label}
      </span>

      <button
        type="button"
        aria-label={label}
        onPointerDown={(e) => {
          if (confirmed) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          lastMoveRef.current = { x: e.clientX, t: performance.now() };
          velocityRef.current = 0;
          setDragging(true);
        }}
        style={{
          transform: `translateX(${translatePx}px)`,
          transition: dragging ? 'none' : 'transform 320ms var(--ease-spring-bouncy)',
        }}
        className={cn(
          'absolute top-1 bottom-1 left-1 flex w-10 items-center justify-center bg-[#191919] text-white shadow-sm cursor-grab active:cursor-grabbing will-change-transform',
          confirmed && 'bg-white text-[#852929]',
        )}
      >
        {confirmed ? <Check className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </button>
    </div>
  );
};

/* ============================================================
   4 · COPY CHIP BUTTON ("copied says when gray" + "says why it's gray")
   ============================================================ */
interface CopyChipButtonProps {
  value: string;
  label: string;
  disabled?: boolean;
  disabledReason?: string;
  className?: string;
}

export const CopyChipButton: React.FC<CopyChipButtonProps> = ({
  value,
  label,
  disabled = false,
  disabledReason = 'Unavailable to copy right now',
  className,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (disabled) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted contexts; ignore silently
    }
  };

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={disabled}
        onClick={handleCopy}
        title={disabled ? disabledReason : `Copy ${value}`}
        className={cn(
          'squircle tactile-press extend-touch-target inline-flex items-center gap-2 rounded-[10px] border px-3 py-1.5 font-mono text-[12px] transition-colors',
          disabled
            ? 'cursor-not-allowed border-[#D8D8D8] bg-[#F2F2F2] text-[#5A5A5A]'
            : copied
              ? 'border-[#C1C1C1] bg-[#F2F2F2] text-[#191919]'
              : 'border-[#D8D8D8] bg-white text-[#191919] hover:border-[#852929]',
          className,
        )}
      >
        <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center">
          <Copy
            className={cn(
              'absolute h-3.5 w-3.5 transition-all duration-150',
              copied ? 'scale-50 opacity-0' : 'scale-100 opacity-100',
            )}
          />
          <Check
            className={cn(
              'absolute h-3.5 w-3.5 text-[#852929] transition-all duration-150',
              copied ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
            )}
          />
        </span>
        <span>{copied ? `Copied ${value}` : label}</span>
      </button>
      {disabled && (
        <span className="text-[11px] text-[#5A5A5A]">{disabledReason}</span>
      )}
    </span>
  );
};

/* ============================================================
   5 · HEART POP BUTTON (Optimistic bookmark with squash & stretch)
   ============================================================ */
interface HeartPopButtonProps {
  label?: string;
  initialSaved?: boolean;
  onToggle?: (saved: boolean) => void;
  className?: string;
}

export const HeartPopButton: React.FC<HeartPopButtonProps> = ({
  label = 'Save rate',
  initialSaved = false,
  onToggle,
  className,
}) => {
  const [saved, setSaved] = useState(initialSaved);
  const [popKey, setPopKey] = useState(0);

  const toggle = () => {
    const next = !saved;
    setSaved(next); // Optimistic immediate state
    setPopKey((k) => k + 1);
    onToggle?.(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={saved}
      aria-label={label}
      className={cn(
        'squircle tactile-press extend-touch-target inline-flex items-center gap-1.5 rounded-[10px] border border-[#D8D8D8] bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[#5A5A5A] hover:border-[#852929] hover:text-[#852929]',
        saved && 'border-[#852929] bg-[#F4E9E9] text-[#852929]',
        className,
      )}
    >
      <Heart
        key={popKey}
        className={cn(
          'h-3.5 w-3.5 transition-colors',
          saved && 'fill-[#852929] text-[#852929] animate-heart-pop',
        )}
      />
      <span>{saved ? 'Saved' : 'Save'}</span>
    </button>
  );
};

/* ============================================================
   6 · BOUNCY SWITCH (Spring-driven accessible switch)
   ============================================================ */
interface BouncySwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
  description?: string;
  className?: string;
}

export const BouncySwitch: React.FC<BouncySwitchProps> = ({
  checked,
  onCheckedChange,
  label,
  description,
  className,
}) => (
  <label
    className={cn(
      'flex cursor-pointer items-center justify-between gap-4 border border-[#D8D8D8] bg-[#F8F8F8] px-4 py-3 select-none',
      className,
    )}
  >
    <div className="min-w-0">
      <div className="text-[13px] font-bold text-[#191919]">{label}</div>
      {description && <div className="text-[12px] text-[#5A5A5A]">{description}</div>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200',
        checked ? 'bg-[#852929]' : 'bg-[#C1C1C1]',
      )}
    >
      <span
        style={{
          transition: 'transform 320ms var(--ease-spring-bouncy)',
        }}
        className={cn(
          'block h-5 w-5 rounded-full bg-white shadow-sm',
          checked ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </button>
  </label>
);

/* ============================================================
   7 · PLUS MENU (Origin-aware staggered quick-action menu)
   ============================================================ */
export interface PlusMenuItem {
  label: string;
  href: string;
  external?: boolean;
}

export const PlusMenu: React.FC<{ items: PlusMenuItem[]; label?: string }> = ({
  items,
  label = 'Quick Actions',
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-flex flex-col items-end">
      {open && (
        <div
          role="menu"
          className="mb-2 flex w-56 flex-col border border-white/15 bg-[#191919] p-1.5 text-white shadow-layered-dark origin-bottom-right"
        >
          <span className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#C1C1C1]">
            {label}
          </span>
          {items.map((item, idx) => (
            <a
              key={item.label}
              href={item.href}
              target={item.external ? '_blank' : undefined}
              rel={item.external ? 'noopener noreferrer' : undefined}
              onClick={() => setOpen(false)}
              style={{ animationDelay: `${idx * 35}ms` }}
              className="animate-stagger-item px-3 py-2.5 text-[12px] font-semibold text-white transition-colors hover:bg-[#852929]"
            >
              {item.label}
            </a>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={label}
        className="squircle tactile-press inline-flex h-12 w-12 items-center justify-center rounded-[14px] bg-[#852929] text-white shadow-layered-dark hover:bg-[#6E2020]"
      >
        <Plus
          className={cn(
            'h-5 w-5 transition-transform duration-200',
            open ? 'rotate-45' : 'rotate-0',
          )}
          style={{ transitionTimingFunction: 'var(--ease-spring-bouncy)' }}
        />
      </button>
    </div>
  );
};

/* ============================================================
   8 · EXPAND TO SCREEN MODAL (Grows-to-screen shared transition)
   ============================================================ */
interface ExpandToScreenModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const ExpandToScreenModal: React.FC<ExpandToScreenModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#191919]/75 p-4 sm:p-8 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-grow-to-screen concentric-outer max-h-[88vh] w-full max-w-3xl overflow-hidden border border-[#D8D8D8] bg-white text-[#191919] shadow-layered-dark"
      >
        <div className="concentric-inner flex max-h-[calc(88vh-12px)] flex-col bg-white">
          <div className="flex items-start justify-between border-b border-[#D8D8D8] px-6 py-4">
            <div>
              <h3 className="font-headline text-xl font-bold text-[#191919]">{title}</h3>
              {subtitle && <p className="mt-1 text-xs text-[#5A5A5A]">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="tactile-press extend-touch-target inline-flex h-9 w-9 items-center justify-center border border-[#D8D8D8] text-[#191919] hover:border-[#852929] hover:bg-[#852929] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="scroll-mask-y overflow-y-auto px-6 py-5">{children}</div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================
   9 · SMOOTH HEIGHT DISCLOSURE (CSS Grid 0fr -> 1fr, no max-height)
   ============================================================ */
interface SmoothHeightDisclosureProps {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
}

export const SmoothHeightDisclosure: React.FC<SmoothHeightDisclosureProps> = ({
  title,
  children,
  defaultOpen = false,
  className,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={cn('border border-[#D8D8D8] bg-white', className)}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="tactile-press flex w-full items-center justify-between px-5 py-4 text-left text-[13px] font-bold uppercase tracking-[0.12em] text-[#191919] hover:bg-[#F8F8F8]"
      >
        <span>{title}</span>
        <ChevronRight
          className={cn(
            'h-4 w-4 transition-transform duration-200',
            open ? 'rotate-90 text-[#852929]' : 'rotate-0 text-[#5A5A5A]',
          )}
        />
      </button>
      <div className="smooth-height-grid" data-open={open}>
        <div className="smooth-height-inner">
          <div className="border-t border-[#D8D8D8] px-5 py-4 text-[14px] leading-[1.6] text-[#5A5A5A]">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================
   10 · TOOLTIP SKIP DELAY (300ms first hover, 0ms sibling warm window)
   ============================================================ */
const TooltipGroupContext = React.createContext<{
  isWarm: () => boolean;
  markOpen: () => void;
}>({
  isWarm: () => false,
  markOpen: () => {},
});

export const TooltipGroup: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const lastClosedAtRef = useRef<number>(0);

  return (
    <TooltipGroupContext.Provider
      value={{
        isWarm: () => performance.now() - lastClosedAtRef.current < 400,
        markOpen: () => {
          lastClosedAtRef.current = performance.now();
        },
      }}
    >
      {children}
    </TooltipGroupContext.Provider>
  );
};

export const SkipDelayTooltip: React.FC<{
  content: string;
  children: React.ReactNode;
}> = ({ content, children }) => {
  const { isWarm, markOpen } = React.useContext(TooltipGroupContext);
  const [visible, setVisible] = useState(false);
  const timerRef = useRef<number | null>(null);

  const show = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const delay = isWarm() ? 0 : 280;
    timerRef.current = window.setTimeout(() => {
      markOpen();
      setVisible(true);
    }, delay);
  };

  const hide = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (visible) markOpen();
    setVisible(false);
  };

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {visible && (
        <span
          role="tooltip"
          className="animate-grow-to-screen pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 whitespace-nowrap bg-[#191919] px-2.5 py-1 text-[11px] font-medium text-white shadow-layered-dark"
        >
          {content}
        </span>
      )}
    </span>
  );
};

/* ============================================================
   11 · DIRECTIONAL SLIDE PANEL & INSTANT THEME SWITCH
   ============================================================ */
export const DirectionalSlidePanel: React.FC<{
  direction: 'next' | 'prev';
  panelKey: string | number;
  children: React.ReactNode;
}> = ({ direction, panelKey, children }) => (
  <div
    key={panelKey}
    className={direction === 'next' ? 'animate-slide-next' : 'animate-slide-prev'}
  >
    {children}
  </div>
);

export function triggerInstantThemeSwitch(applyChange: () => void): void {
  if (typeof document === 'undefined') {
    applyChange();
    return;
  }
  const root = document.documentElement;
  root.classList.add('theme-switching');
  applyChange();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      root.classList.remove('theme-switching');
    });
  });
}
