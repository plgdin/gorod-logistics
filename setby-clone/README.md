# Setby. - Enhanced Logistics (clone)

A faithful recreation of https://www.ayzzthedesigner.com built with
React 19 + TypeScript + Vite, GSAP (ScrollTrigger, Flip, SplitText,
CustomEase) and Lenis smooth scrolling. Re-themed to the Gorod Logistics
palette - Light Red, Shadow Black, Snow White and Les Grey (see DESIGN.md).

## Run

```bash
npm install
npm run dev      # http://localhost:5199
npm run build    # type-check + production build
npm run typecheck
```

## Structure

```
setby-clone/
├── public/
│   ├── assets/        # images and SVG marks from the reference
│   └── fonts/         # Neue Montreal, Aeonik, Chivo Mono
├── src/
│   ├── components/    # Loader, Nav, Menu, Stage, RollText
│   ├── sections/      # Hero, About, Journey, Projects, Footer
│   ├── lib/
│   │   └── setby.ts   # all GSAP orchestration (loader, intro, scroll scenes)
│   ├── styles/        # exact reference CSS, split by section
│   ├── App.tsx
│   └── main.tsx
├── DESIGN.md          # measured design system (tokens, type, layout, motion)
└── index.html
```

## How it is built

- The CSS is a mechanical split of the reference stylesheet (values
  untouched) so spacing, type and breakpoints are pixel-exact.
- All animation logic was reverse-engineered from the reference bundle and
  re-implemented as readable TypeScript in `src/lib/setby.ts`:
  loader timeline, hero intro, cargo scroll transform, pinned journey scene
  (features -> worker silhouette -> service cards), project list hover
  preview, footer parallax, menu clip-path animation and magnetic buttons.
- Geometry constants (container silhouette polygon, artboard anchors) are
  measured values kept next to their usage.

## Verification

Compared against the live reference with Playwright screenshots:

- `document.scrollHeight` identical at 320, 375, 390, 414, 768, 1024, 1280,
  1440 and 1920 px wide; no horizontal overflow; identical nav modes.
- Pixel diffs of 0.00% across the journey, projects and footer scroll
  ranges (1440px and 390px viewports).
- Remaining diffs at the hero/about are within the reference's own ambient
  animation noise (the container sway makes the reference differ from
  itself by ~6.4% two seconds apart).
- Menu open/close, compact nav, project hover preview verified
  programmatically.
