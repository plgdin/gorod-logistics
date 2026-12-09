---
name: Gorod Logistics — Live Desk Landing Page
description: Page-level design specification for the "Live Desk" homepage: a dark hero whose centrepiece is an animated, paper-white customs-bonded console demonstrating the statutory consignment pipeline. Inherits every token from DESIGN.md.
inherits: DESIGN.md
status: Active
---

# Design Spec — "The Live Desk" Homepage

## 1. Concept & North Star

**"The live desk *is* the product demo."**

Instead of opening on stock cargo photography, the homepage opens on a real-looking operational console: a bonded consignment moving through its statutory pipeline — BOE intake, weighbridge capture, ±5 kg variance check, bonded custody, No-Dues Certificate, gatepass, gate-out.

Compliance stops being fine print and becomes the hero image. Nobody else in Indian logistics does this, and the content is already proprietary (the SOP chain in `src/components/ui/OperationalPrimitives.tsx`).

**North star sentence:** *Every kilo, BOE and gatepass accounted for.*

## 2. Relationship to `DESIGN.md`

This is a **page-level spec**, not a system spec.

- All colour, type, radius, spacing and elevation tokens are inherited from `DESIGN.md` unchanged.
- Nothing here introduces a new palette value, font family, or radius token.
- The only new token-level addition is a **mono readout tier** for the hero weight display (§4).
- The Zero-Teal Rule and the Paper-vs-Dark Polarity Rule apply in full.

**Files owned by this spec**

| File | Role |
|---|---|
| `src/features/livedesk/LiveDeskCard.tsx` | The hero console |
| `src/features/livedesk/useDeskSimulation.ts` | Deterministic state timeline |
| `src/features/livedesk/livedesk.css` | Animation layer |
| `src/pages/HomePage.tsx` | The page |
| `src/features/livedesk/useDeskSimulation.test.ts` | Determinism + timeline tests |
| `src/pages/HomePage.render.test.tsx` | SSR smoke tests (hero purity, copy, heading order) |

## 3. Palette

No new values. Roles as used on this page:

| Token | Hex | Used for |
|---|---|---|
| Shadow Black | `#191919` | Hero canvas, enquiry band, done-stage fills, primary ink |
| Snow White | `#FFFFFF` | Live Desk card surface, explainer section |
| Light Red | `#852929` | Eyebrows, active SOP stage, primary CTA, accent emphasis |
| Red Deep | `#6E2020` | Primary CTA hover |
| Red Soft | `#C96A6A` | Dark-surface eyebrows and italic emphasis |
| Red Wash | `#F4E9E9` | Variance / hold tint only if a breach is shown |
| Paper Off-White | `#F7F7F5` | Services + Facility section floors |
| Les Grey | `#C1C1C1` | Future (locked) stage labels, dark-surface secondary text |
| Hairline | `#D8D8D8` | Card border, section rules |
| Ink Muted | `#5A5A5A` | Body copy on light surfaces |
| Form Surface | `#F8F8F8` | Inner wells inside the card (manifest readout, gate row) |
| Glass Tint | `rgba(255,255,255,0.08)` | Enquiry band |

**Polarity order down the page:** dark hero → white → `#F7F7F5` → white → `#F7F7F5` → dark.

## 4. Typography

Inherits the `DESIGN.md` scale exactly. Used roles:

| Role | Where |
|---|---|
| Display (`DrukWideMedium`, `clamp(30px,4.3vw,72px)`) | Hero H1 |
| Headline (`Articulat CF`, `clamp(38px,4.4vw,62px)`) | Section H2s |
| Title (`26px`) | Card-level and step titles |
| Body (`15px` / `1.58`) | All paragraphs |
| Label (`11px`, `700`, `0.16em`, uppercase) | Eyebrows, nav, CTA text, field labels |
| Data (`12px`, `ui-monospace`, `tabular-nums`) | BOE, job ref, gatepass, bay, variance, timecode |

### New tier — `readout` (hero card only)

```css
font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, monospace;
font-size: clamp(28px, 3.4vw, 44px);
font-weight: 600;
line-height: 1;
letter-spacing: -0.02em;
font-variant-numeric: tabular-nums;
```

**Rule:** the readout tier is permitted **only** for the hero weighbridge value. Never for headings, prices, or table figures — those stay at the `Data` tier so the readout keeps its singular impact.

## 5. Layout

- Global container: `max-width: 1440px`, padding `clamp(20px, 4.5vw, 64px)`.
- Section vertical padding: `clamp(40px, 5vw, 72px)`.
- Header clearance: hero content starts below the fixed `90px` (`64px` ≤768px) header — `pt-32` desktop, `pt-28` mobile.
- Hero: `min-height: 760px` desktop; stacks to single column ≤1024px with the card **below** the copy.
- Hero split: `grid lg:grid-cols-[1fr_1.02fr] gap-10 lg:gap-14 items-end`.

**Breakpoints (inherited):** `1280`, `1024`, `992` (header collapse), `768` (header 90→64, stacks), `640`.

**Card responsiveness:** stage strip is `grid-cols-3 sm:grid-cols-6`; readout clamps down; long identifiers wrap, never truncate.

## 6. `LiveDeskCard` Specification

### Anatomy

```
┌──────────────────────────────────────────────────┐
│ ● CBW DESK · LIVE VIEW            T+00:04.2      │  top bar (mono, 11px label)
├──────────────────────────────────────────────────┤
│ GL-JOB-2026-0047                     [ IN BOND ] │  job ref (Data) + stamp
│ BOE 4100 4478 2261 · BAY B-14 · TRV1U001        │  identity row (Data)
├──────────────────────────────────────────────────┤
│ WEIGHBRIDGE · CAPTURE 03                         │  label
│ 1,247.600 KG                                     │  readout tier
│ MANIFEST 1,246.200 KG                            │  Data tier
│ VARIANCE +1.4 kg · LIMIT ±5.0 kg  [WITHIN THRESHOLD]
├──────────────────────────────────────────────────┤
│ 01 BOE  02 Weigh  03 Custody  04 Removal         │  stage strip
│ 05 NDC  06 Gate                                  │
├──────────────────────────────────────────────────┤
│ GL-GP-2026-0183  [NDC] [OUTPASS] [GATE]          │  clearance chain
├──────────────────────────────────────────────────┤
│ demonstration record · not a live consignment    │  footnote (11px)
└──────────────────────────────────────────────────┘
```

### Surface

- Fill `#FFFFFF`, radius `14px`, border `1px #D8D8D8`.
- Elevation: `0 18px 50px rgba(25,25,25,0.18), 0 2px 6px rgba(0,0,0,0.25)` — the `Floating Overlays` value from `DESIGN.md`.
- Internal dividers: `1px #D8D8D8`.
- Inner wells (manifest readout, clearance chain): `#F8F8F8`, radius `9px`.

### Field table

| Field | Value | Tier | Notes |
|---|---|---|---|
| Timecode | `T+00:04.2` | Data | Derived from cycle elapsed; deterministic |
| Job ref | `GL-JOB-2026-0047` | Data | Format per `PRODUCT.md` |
| BOE | `4100 4478 2261` | Data | Synthetic |
| Bay | `BAY B-14` | Data | Synthetic |
| Licence | `TRV1U001` | Data | **Real** — from `PRODUCT.md` |
| Weighbridge | `1,247.600 KG` | **Readout** | Counts up, settles at t=1.5 s |
| Manifest | `1,246.200 KG` | Data | Static reference |
| Variance | `+1.4 kg` | Data | `null` (renders `—`) until settle |
| Limit | `±5.0 kg` | Data | SOP 4.1.8 |
| Stages | `SOP_STAGES` | Data + label | Reuses real stage vocabulary |
| Gatepass | `GL-GP-2026-0183` | Data | Locked until clearance |

### Status vocabulary — reused, never invented

Rendered through `CustomsStampBadge` from `OperationalPrimitives.tsx`:

| Condition | Badge | Variant |
|---|---|---|
| Default | `IN BOND` | `compliant` |
| `ndcIssued` | `NDC ISSUED` | `stamp` |
| `outpassIssued` | `OUTPASS ISSUED` | `stamp` |
| `gateCleared` | `GATE CLEARED` | `compliant` |
| Variance pending | `AWAITING WEIGHMENT` | `pending` |
| Variance resolved | `WITHIN THRESHOLD` | `compliant` |

**Do not** add new stamp labels to this page. If a new state is needed, add it to `CustomsStampBadge` first so the marketing page and the operational desk stay in one vocabulary.

### Stage strip states

| State | Fill | Text |
|---|---|---|
| Future | `#F8F8F8` + `1px #D8D8D8` | `#C1C1C1` |
| Active | `#852929` | `#FFFFFF` |
| Done | `#191919` | `#FFFFFF` |

Stage data comes from `SOP_STAGES` — the same array the operational desk renders.

## 7. Animation Specification

### Engine

- **Custom `requestAnimationFrame` loop + `IntersectionObserver`.** No animation library.
- **Source of truth:** `deskStateAt(t): DeskSnapshot` — a pure function of cycle time that wraps `t` into `[0, 12000)` so the cycle is periodic.
- The loop only mutates React state when `t` changes, and only while the card is **in view and the tab is visible**.
- On pause, elapsed time is banked so the cycle resumes where it stopped (no jump).

### Cycle — 12,000 ms, deterministic

| t (ms) | Event |
|---|---|
| 0 – 1,500 | Weight counts up with ease-out cubic, plus a decaying ±4.5 kg wobble; settles exactly on `1,247.600` |
| 1,500 | `settled = true`; variance resolves to `+1.4 kg` / `WITHIN THRESHOLD` |
| 2,500 – 7,000 | SOP stages 01→05 activate in sequence (1,125 ms apart) |
| 7,000 | `NDC ISSUED` stamp drops in |
| 8,500 | Gatepass unlocks → `OUTPASS ISSUED` |
| 9,500 | `GATE CLEARED`; header badge flips |
| 9,500 – 11,000 | Hold on the cleared frame |
| 11,000 – 12,000 | Reset to cycle start |

- **Determinism:** no `Math.random`, no wall-clock reads in state. Same `t` ⇒ same frame. Screenshots and tests are stable.
- **Easing:** `cubic-bezier(0.2, 0.9, 0.3, 1.3)` for stamp entrances (slight overshoot), `cubic-bezier(0.2, 0.8, 0.3, 1.1)` for chips, `linear` for the capture bar.

### Reduced motion

`prefers-reduced-motion: reduce` ⇒
- hook returns the **final** frame (`GATE CLEARED`, weight settled, all six stages done) and starts **no** rAF loop;
- `livedesk.css` disables all `animation` and `transition` declarations.

The page must be fully understandable in a single static frame.

### Performance budget

| Metric | Budget |
|---|---|
| Hero LCP | H1 text — **no** image or video in the hero |
| JS added | ≤ 4 KB gzipped (hook + pure state fn) |
| Animation cost | transform/opacity/color only; no layout-triggering properties |
| Idle cost | 0 — loop halted off-screen and on `visibilitychange` |
| Network | zero new requests |

## 8. Section Specifications

| # | Section | Floor | Content | CTA |
|---|---|---|---|---|
| 1 | Hero | `#191919` | Eyebrow, H1, sub, primary pill, scroll hint · Live Desk card | `Start an enquiry` → `/contact` |
| 2 | What you're looking at | `#FFFFFF` | 3 numbered steps citing SOP refs | `Read the SOP manual` → `/sop/GL-BWH-SOP-01.pdf` (public, opens in a new tab) |
| 3 | Services | `#F7F7F5` | 3 existing capabilities (bonded / sea / cargo movement) | `Explore services` → `/services` |
| 4 | Tariff | `#FFFFFF` | Two published rate rows + validity note | `Open the rate calculator` → `/tariffs/sea-cargo` |
| 5 | Facility | `#F7F7F5` | Trust proof: bay minimums, storage rate, forklift | `Inspect the facility` → `/facilities` |
| 6 | Enquiry | `#191919` | Glass band | `Send an enquiry` → `/contact` |

**Tariff section decision:** link out. `SeaCargoCalculator` / `AirCargoCalculator` remain mounted only at `/tariffs/*` — no inline duplication.

**Facility imagery:** ⚠️ `public/` currently contains **no warehouse photography**. Section 5 ships on the existing Unsplash placeholders and must be replaced with real facility photos before launch. Placeholder URLs are marked with `// TODO: replace with facility photography` in `HomePage.tsx`.

## 9. Copy Deck

| Element | Copy |
|---|---|
| Eyebrow | `CUSTOMS-BONDED WAREHOUSE · LICENCE TRV1U001` |
| H1 | `Cargo you can` / `audit.` (accent word `audit.` in Red Soft) |
| Sub | `Customs-bonded warehousing and freight from Thiruvananthapuram — every kilo, BOE and gatepass accounted for.` |
| Primary CTA | `Start an enquiry` |
| Secondary | `See how it works ↓` |
| Section 2 eyebrow | `01 / WHAT YOU'RE LOOKING AT` |
| Section 2 H2 | `This is not a mock-up.` / *`It's the workflow.`* |
| Step 1 | **One job per BOE** — Every into-bond Bill of Entry maps to exactly one job reference. Nothing is double-counted. *(SOP 4.1.1)* |
| Step 2 | **Weighed to ±5 kg** — Manifest weight is checked against the live weighbridge. Any variance beyond ±5 kg triggers a statutory hold. *(SOP 4.1.8)* |
| Step 3 | **Nothing leaves without dues** — Accounts issue the No-Dues Certificate, Customs clears the removal, and only then does the gatepass open. *(SOP 4.2.6)* |
| Section 4 H2 | `Rates published.` / *`No surprises.`* |
| Section 5 H2 | `A real warehouse.` / *`Not a desk.`* |
| Section 6 H2 | `Talk to our` / *`logistics team.`* |

**Voice rules:** short declaratives, present tense, no adjectives of degree ("world-class", "seamless", "cutting-edge"). Every claim carries a number, a licence, or an SOP reference.

## 10. Accessibility

- **Heading order:** one `h1` (hero), `h2` per section, `h3` for cards/steps. No skips.
- **Ticking values:** the weight readout and timecode are marked `aria-hidden="true"` with a static, screen-reader-only summary alongside — never `aria-live`, which would announce every frame.
- **Card landmark:** the console carries `role="img"` with `aria-label` describing the whole demonstration in one sentence.
- **Contrast:** all pairs verified ≥ 4.5:1 — `#C96A6A`/`#191919` (5.6:1), `#852929`/`#FFFFFF` (7.4:1), `#5A5A5A`/`#FFFFFF` (7.0:1), `#C1C1C1`/`#191919` (9.4:1).
- **Focus:** every link/button keeps a visible `#852929` focus ring; no `outline: none`.
- **Semantics:** the stage strip is a `<ol>`; locked/unlocked states carry text, not colour alone.

## 11. SEO & Meta

| Field | Value |
|---|---|
| Title | `Gorod Logistics \| Freight, bonded warehousing and cargo care` |
| Description | `Customs-bonded warehousing and freight from Thiruvananthapuram — every kilo, BOE and gatepass accounted for. Licensed public CBW TRV1U001.` |
| OG image | `/logo.png` (unchanged) |

Rendered through the existing `SEO` component. No new routes ⇒ `sitemap.xml` unchanged.

## 12. Do's and Don'ts

**Do**
- Reuse `CustomsStampBadge` and `SOP_STAGES` — one vocabulary across marketing and operations.
- Keep every figure in tabular mono; keep the readout tier exclusive to the weighbridge value.
- Label the console `demonstration record · not a live consignment`.
- Pause the loop off-screen and on hidden tabs.
- Ship the reduced-motion final frame as a complete, understandable state.

**Don't**
- Don't invent a customer name, real BOE, or real consignment.
- Don't add a video, 3D scene, or large image to the hero — the console *is* the hero.
- Don't introduce a new accent colour, radius, or font family.
- Don't animate layout properties (`width`, `height`, `top`, `left`) on the ticking values.
- Don't use `Math.random()` or `Date.now()` inside `deskStateAt`.

## 13. Acceptance Checklist

**Automated (covered by `useDeskSimulation.test.ts` + `HomePage.render.test.tsx`)**

- [x] Hero carries no image/video request — LCP stays the H1 text
- [x] `prefers-reduced-motion` renders the final `GATE CLEARED` frame as a complete state
- [x] Same `t` always produces the same frame (no `Math.random`, no clock reads)
- [x] Cycle wraps cleanly at the 12 s boundary
- [x] Zero fake data: `demonstration record · not a live consignment` is present, only `TRV1U001` is real
- [x] `CustomsStampBadge` / `SOP_STAGES` reused — no new status labels
- [x] Exactly one `h1`; sections numbered `01` → `05` in order

**Manual (needs a browser before launch)**

- [ ] Loop fully halts when the card leaves the viewport or the tab is hidden
- [ ] Contrast ≥ 4.5:1 for every text pair (§10 values are calculated, verify on screen)
- [ ] No horizontal overflow at 360px, 768px, 1024px, 1440px
- [ ] Lighthouse: Performance ≥ 95, Accessibility = 100, Best Practices ≥ 95, SEO ≥ 95
- [ ] Facility section flagged `// TODO` until real photography lands
