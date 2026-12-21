import type Lenis from 'lenis';

declare global {
  interface Window {
    __lenis?: Lenis;
  }
}

const DEFAULT_OFFSET = -70;
const DEFAULT_DURATION = 1.15;

const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const fallbackSmoothScroll = (targetY: number, durationSec: number): void => {
  const startY = window.scrollY || document.documentElement.scrollTop || 0;
  const distance = targetY - startY;
  const durationMs = Math.max(200, durationSec * 1000);
  let startTime: number | null = null;

  const step = (now: number) => {
    if (startTime === null) startTime = now;
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / durationMs);
    const eased = easeInOutCubic(progress);
    window.scrollTo({ top: startY + distance * eased, behavior: 'instant' as ScrollBehavior });
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  };

  requestAnimationFrame(step);
};

export const smoothScrollTo = (
  target: 'top' | string | HTMLElement,
  options?: { offset?: number; duration?: number }
): void => {
  const offset = options?.offset ?? DEFAULT_OFFSET;
  const duration = options?.duration ?? DEFAULT_DURATION;
  const lenis = window.__lenis;

  const isTop =
    target === 'top' ||
    target === '#top' ||
    target === '#main-screen' ||
    target === 'main-screen';

  const targetEl = isTop
    ? null
    : typeof target === 'string'
      ? document.getElementById(target.replace(/^#/, ''))
      : target;

  if (!isTop && !targetEl) return;

  if (lenis && typeof lenis.scrollTo === 'function') {
    lenis.scrollTo(isTop ? 0 : (targetEl as HTMLElement), {
      offset: isTop ? 0 : offset,
      duration,
      easing: easeInOutCubic,
      immediate: false,
      force: true,
    });
    return;
  }

  const targetY = isTop
    ? 0
    : Math.max(0, (targetEl as HTMLElement).getBoundingClientRect().top + window.scrollY + offset);
  fallbackSmoothScroll(targetY, duration);
};
