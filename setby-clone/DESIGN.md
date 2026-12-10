# Setby. - Design System

Extracted from the reference implementation. Every value below is measured,
not estimated. The whole design scales from a 2564 x 1661 artboard.

## Tokens

Re-themed to the Gorod Logistics palette (DESIGN.md at the repository root).
The layout, type and motion below are unchanged from the reference; only
color roles were remapped.

```css
:root {
  /* Gorod Logistics palette */
  --light-red: #852929;     /* primary accent: about bg, CTAs, cards, loader */
  --red-deep: #6e2020;       /* hover/pressed accent */
  --red-soft: #c96a6a;
  --red-active-dark: #4f1515;
  --red-wash: #f4e9e9;       /* footer fallback, tinted fields */
  --shadow-black: #191919;   /* primary ink, dark buttons, menu overlay */
  --charcoal-card: #222222;
  --charcoal-surface: #262626; /* dark button hover */
  --snow-white: #ffffff;
  --paper-offwhite: #f7f7f5;
  --les-grey: #c1c1c1;
  --grey-wash: #f2f2f2;      /* hero card fill */
  --glass-tint: rgba(255, 255, 255, 0.08);   /* glass cards */
  --glass-border: rgba(255, 255, 255, 0.25);

  /* legacy token names kept for the ported stylesheet */
  --orange: var(--light-red);
  --orange-deep: var(--red-deep);
  --ink: var(--shadow-black);
  --white: var(--snow-white);

  --u: min(100vw / 2564, 100vh / 1661 * 1.15); /* master unit */
  --f: var(--u);   /* frame scale */
  --c: var(--f);   /* card scale */
  --n: max(var(--u), 0.45px); /* nav/button scale */
  --w: calc(100vw / 2564);
  --frame-top: min(calc(140 * var(--f)), calc(100vh - 1505 * var(--f)));

  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-inout: cubic-bezier(0.76, 0, 0.24, 1);
}
@supports (height: 100svh) {
  :root { --u: min(100vw / 2564, 100svh / 1661 * 1.15); }
}
```

Other recolored values: menu dim `rgba(25,25,25,.55)`, secondary text
`rgba(25,25,25,.55)`, preview card `#191919`, floating shadow
`rgba(25,25,25,.18)`. SVG marks and the baked-in images were recolored too:
`container-red.webp` (was orange), `footer-front.webp` and `footer-sky.webp`
(warm paper grade), plus every orange SVG fill replaced with `#852929`.

## Typography

| Style | Family | Size | Weight | Line-height | Tracking |
| --- | --- | --- | --- | --- | --- |
| Hero display | Neue Montreal | 398u | 500 | 1.2 | -19.9u |
| Section display | Neue Montreal | 108u | 500 | 1.093 | -2.16u to -3.24u |
| Mission paragraph | Neue Montreal | 36u (min 14px) | 400 | 1.2 | -0.72u |
| Feature labels | Neue Montreal | 33f (min 12px) | 400 | 1.09 | -0.66f |
| Card number | Neue Montreal | 59c | 500 | 1.096 | -1.18c |
| Card title | Neue Montreal | 94c | 500 | 1.006 | -1.88c |
| Card body | Neue Montreal | 42c | 500 | 1.096 | -0.84c |
| Project row title | Neue Montreal | 52u (min 20px) | 500 | 1 | -1.04u |
| Labels (uppercase) | Chivo Mono | 32u (min 11px) | 400 | 0.79 | -0.32u |
| Tags (uppercase) | Chivo Mono | 24u (min 10px) | 300 | 0.79 | -0.24u |
| Buttons | Aeonik | 26n | 400 | 1.2 | -0.52n |
| Nav links | Aeonik | 28n | 400 | 1.2 | -0.56n |
| Menu links | Neue Montreal | 1.95em of menu width | 500 | 1.06 | -0.02em |

Fonts self-hosted: `NeueMontreal-{Regular,Medium,MediumItalic}.otf`,
`fonnts.com-Aeonik-{Regular,Bold}.ttf`, `ChivoMono-{Light,Regular,Medium}.ttf`.

## Layout

- Artboard / frame: **2564 x 1661** design units, centered horizontally.
- Nav: top 38u, left 93u, right 79u; compact pill centered after hero.
- Hero: 100svh, min-height 1150u.
  - title word 1: left 74u, top 162u; word 2: right 79u, bottom 27u.
  - stats: right 73u, top 41.8%; card: right 73u, top 299u, 308 x 205cu.
  - CTA: left 93u, bottom 106u.
- About: min-height 1125u, padding 212u 0 140u; content width 1549u.
- Journey: 820vh scroll runway, sticky 100svh pin, 6 x viewport-height
  animation range.
- Projects: margin-top -100vh, padding 186u 0 159u; list inset 92u.
- Footer: height min(1661w, 100vh).

## Breakpoints

| Query | Behaviour |
| --- | --- |
| `(max-width: 767px), (max-width: 1100px) and (orientation: portrait)` | `--u: .0625vw`; hero becomes a 2-column grid; nav collapses to burger; cards stack vertically; simplified feature markers |
| `(min-width: 768px) and (max-width: 1100px) and (orientation: portrait)` | tablet adjustments (larger type, 2-col project grid) |
| `(hover: none)` | project list switches to card grid, preview removed |
| `(prefers-reduced-motion: reduce)` | loader/roll/arrow transitions removed; GSAP timelines short-circuit |

## Motion

- Loader: columns slide up (1.05s, stagger .075), brand lifts and fades,
  hero intro overlaps from t=0.
- Hero intro: cargo drops (1.85s power2.out), sways with an elastic settle,
  then a perpetual 7s sine sway (+-0.55deg, +-4px).
- Cargo stage: scroll-scrubbed from hero placement to frame identity while
  the about section passes; colour flips white -> orange on the same scrub.
- Journey timeline: features at 0.15 + i*0.28, worker cut-out from 2.35,
  cards at 4.4 + i*1.25, rail fill 4.95-8.7, scrub 0.7.
- Projects: rules scaleX, titles and metas stagger in; hover preview card
  follows the pointer with a 2.78deg base rotation and +-14deg tilt.
- Footer: wordmark char reveal + parallax on sky, word and front layers.
