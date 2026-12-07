---
name: Gorod Logistics
description: Customs-bonded warehousing and multimodal cargo operations platform matching Gorod Marine typography, sizing, menus, dropdowns, calendars, and box geometry using the Logistics Snow White, Shadow Black, Light Red, and Les Grey palette.
colors:
  shadow-black: "#191919"
  charcoal-card: "#222222"
  charcoal-surface: "#262626"
  light-red: "#852929"
  red-deep: "#6E2020"
  red-soft: "#C96A6A"
  red-active-dark: "#4F1515"
  red-wash: "#F4E9E9"
  paper-offwhite: "#F7F7F5"
  snow-white: "#FFFFFF"
  les-grey: "#C1C1C1"
  grey-wash: "#F2F2F2"
  hairline: "#D8D8D8"
  ink-muted: "#5A5A5A"
  form-surface: "#F8F8F8"
  form-border: "#D8D8D8"
  form-text: "#191919"
  form-heading: "#191919"
  form-muted: "#5A5A5A"
  glass-tint: "rgba(255, 255, 255, 0.08)"
  glass-border: "rgba(255, 255, 255, 0.25)"
typography:
  display:
    fontFamily: "'DrukWideMedium', 'Outfit', 'Plus Jakarta Sans', sans-serif"
    fontSize: "clamp(30px, 4.3vw, 72px)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  section-display:
    fontFamily: "'Articulat CF', 'Outfit', 'Plus Jakarta Sans', sans-serif"
    fontSize: "clamp(48px, 6vw, 96px)"
    fontWeight: 800
    lineHeight: 1.04
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "'Articulat CF', 'Outfit', 'Plus Jakarta Sans', sans-serif"
    fontSize: "clamp(38px, 4.4vw, 62px)"
    fontWeight: 800
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  title:
    fontFamily: "'Articulat CF', 'Outfit', 'Plus Jakarta Sans', sans-serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  body:
    fontFamily: "'Articulat CF', 'Plus Jakarta Sans', 'Outfit', sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.58
    letterSpacing: "0em"
  label:
    fontFamily: "'Articulat CF', 'Plus Jakarta Sans', 'Outfit', sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "0.16em"
  data:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, monospace"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
rounded:
  brochure-outer: "6px"
  control: "9px"
  dropdown-menu: "10px"
  card-sm: "11px"
  card-md: "14px"
  header-bottom: "24px"
  glass-lg: "clamp(20px, 2.5vw, 32px)"
  pill: "9999px"
spacing:
  xs: "6px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "36px"
  container-x: "clamp(20px, 4.5vw, 64px)"
  section-y: "clamp(40px, 5vw, 72px)"
components:
  nav-header:
    backgroundColor: "{colors.glass-tint}"
    textColor: "{colors.snow-white}"
    height: "90px"
    mobileHeight: "64px"
    padding: "0 clamp(24px, 4.5vw, 64px)"
    bottomRadius: "{rounded.header-bottom}"
  nav-item:
    textColor: "{colors.snow-white}"
    typography: "{typography.label}"
    padding: "6px 4px 8px"
  button-enquire:
    backgroundColor: "{colors.glass-tint}"
    textColor: "{colors.snow-white}"
    rounded: "{rounded.pill}"
    padding: "10px 24px"
  button-enquire-hover:
    backgroundColor: "{colors.light-red}"
    textColor: "{colors.snow-white}"
  button-cta-light:
    backgroundColor: "{colors.snow-white}"
    textColor: "{colors.light-red}"
    rounded: "{rounded.control}"
    height: "50px"
  button-form-submit:
    backgroundColor: "{colors.light-red}"
    textColor: "{colors.snow-white}"
    rounded: "{rounded.control}"
    height: "52px"
  button-form-submit-hover:
    backgroundColor: "{colors.red-deep}"
  card-glass:
    backgroundColor: "{colors.glass-tint}"
    textColor: "{colors.snow-white}"
    rounded: "{rounded.glass-lg}"
    padding: "clamp(52px, 6vw, 88px) clamp(24px, 4.5vw, 64px)"
  card-capability:
    backgroundColor: "{colors.glass-tint}"
    textColor: "{colors.snow-white}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  card-work:
    backgroundColor: "{colors.snow-white}"
    textColor: "{colors.shadow-black}"
    rounded: "{rounded.card-md}"
    padding: "24px"
  selector-item:
    backgroundColor: "transparent"
    textColor: "{colors.shadow-black}"
    rounded: "{rounded.control}"
    padding: "12px 14px"
  selector-active:
    backgroundColor: "{colors.red-active-dark}"
    textColor: "{colors.snow-white}"
  input-field:
    backgroundColor: "{colors.form-surface}"
    textColor: "{colors.form-text}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "52px"
  dropdown-trigger:
    backgroundColor: "{colors.form-surface}"
    textColor: "{colors.form-text}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "52px"
  calendar-trigger:
    backgroundColor: "{colors.form-surface}"
    textColor: "{colors.form-text}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "52px"
  nav-dark:
    backgroundColor: "{colors.shadow-black}"
    textColor: "{colors.snow-white}"
    height: "56px"
  table-row:
    backgroundColor: "{colors.snow-white}"
    textColor: "{colors.shadow-black}"
    height: "44px"
---

# Design System: Gorod Logistics

## Overview

**Creative North Star: "The Stamped Manifest — Unified with Gorod Marine"**

Gorod Logistics shares the exact architectural grid, typography scale, header/menu behavior, dropdown menus, calendar popovers, spacing, and box geometry of Gorod Marine (`DESIGN.md`), translated strictly into the Logistics palette (**Shadow Black**, **Snow White**, **Light Red**, and **Les Grey**). Both brands feel like two divisions of the same enterprise — identical in proportions, controls, and tactile clarity, differentiated purely by color polarity.

Content surfaces alternate deliberately between dark architectural Shadow Black / frosted glass (for navigation, hero bands, dark section cards, and shoreline/station headers) and crisp paper-white operational surfaces (forms, tariff cards, custom dropdowns, calendars, and the customs-bonded CBW inspection desk). Light Red (`#852929`) replaces Marine's teal as the sole brand accent for primary CTAs, active tabs, calendar selections, and statutory holds.

**Key Characteristics:**
- Shared typography voice: `DrukWideMedium` / `Articulat CF` / `Outfit` / `Plus Jakarta Sans` scale matching Marine pixel-for-pixel, paired with tabular monospace (`12px`) for customs BOE, gatepass, bond, and weighbridge evidence.
- Shared `90px` desktop (`64px` mobile) header with `24px` bottom radius when scrolled, centered tracked nav items with active bottom hairline, and pill `Enquire` CTA + fullscreen `#191919` mobile menu overlay.
- Shared `52px` (`9px` radius) form controls, custom `SelectDropdown` menus (`10px` radius floating popover), and custom `DatePicker` calendar popovers (`10px` radius floating grid, `Calendar` icon, `Escape` + outside-click dismissal).
- Shared `11px` (`card-sm`), `14px` (`card-md`), and `clamp(20px, 2.5vw, 32px)` (`glass-lg`) container radii across public pages, tariff panels, and operational dialogs.
- Zero teal, cyan, navy, or blue brand accents — only Shadow Black (`#191919`), Snow White (`#FFFFFF`), Light Red (`#852929`), Red Deep (`#6E2020`), Red Soft (`#C96A6A`), Red Wash (`#F4E9E9`), and Les Grey (`#C1C1C1`) / Hairline (`#D8D8D8`).

## Colors

The palette mirrors Marine's contrast roles while preserving Logistics brand identity.

### Primary
- **Light Red** (`#852929`): Brand primary accent (replaces Marine `#006873`). Powers primary submit buttons, active mobile tabs, active calendar date cells, statutory hold marks, icon accents, and hover fills on navigation CTAs.
- **Red Deep** (`#6E2020`): Hover/pressed shift for solid primary action buttons (replaces Marine `#00505a`).
- **Red Soft** (`#C96A6A`): Luminous light-on-dark accent (replaces Marine `#67abaf`). Used for section eyebrows on dark surfaces, italic headline emphasis, capability icons, and horizontal divider rules.
- **Red Active Dark** (`#4F1515`): Deep saturated crimson reserved for selected dark-theme service rows against off-white paper (`#F7F7F5`).
- **Red Wash** (`#F4E9E9`): Tinted field behind hold banners and exception chips.

### Neutral & Surface Polarity
- **Shadow Black** (`#191919`): Structural dark (replaces Marine `#071820`). Base canvas, dark hero/footer surfaces, fullscreen menu overlay, station header, and primary dark ink.
- **Charcoal Card / Surface** (`#222222`, `#262626`): Semantic dark card and sub-surface tokens.
- **Frosted Glass Tint** (`rgba(255, 255, 255, 0.08)`): Translucent surface fill on dark bands and scrolled glass headers.
- **Glass Specular Border** (`rgba(255, 255, 255, 0.25)`): Crisp edge definition on dark frosted-glass cards and scrolled navigation bar.
- **Paper Off-White** (`#F7F7F5`): Warm paper stock for index/selector panels.
- **Snow White & Form Surface** (`#FFFFFF`, `#F8F8F8`, `#F2F2F2`, `#D8D8D8`, `#C1C1C1`, `#5A5A5A`): High-clarity light utility palette for cards, form inputs, `SelectDropdown` menus, `DatePicker` calendars, and the CBW operational desk.

### Named Rules
**The Zero-Teal Logistics Rule.** Never introduce cyan, teal, navy, or generic Tailwind blue (`#006873`, `#071820`, `blue-600`, `slate-950`) in Logistics interfaces. All structural darks use `#191919` / `#222222`; all brand accents use `#852929` / `#6E2020` / `#C96A6A`.

**The Paper-vs-Dark Polarity Rule.** Hero bands, navigation overlays, and showcase cards use `#191919` Shadow Black or frosted glass (`rgba(255, 255, 255, 0.08)`); operational tables, forms, dropdowns, and calendars switch to `#FFFFFF` Snow White / `#F8F8F8` with `#D8D8D8` hairlines for high-legibility scanning.

## Typography

**Display Hero Font:** `'DrukWideMedium', 'Outfit', 'Plus Jakarta Sans', sans-serif`
**Primary UI, Headline & Body Font:** `'Articulat CF', 'Plus Jakarta Sans', 'Outfit', sans-serif`
**Operational Evidence Font:** `ui-monospace, SFMono-Regular, Menlo, Monaco, monospace` (for customs BOE, gatepass, bond, and weighbridge numbers)

### Hierarchy (Matched to Gorod Marine)
- **Display (Hero)** (`DrukWideMedium` / `Outfit`, `700`, `clamp(30px, 4.3vw, 72px)`, `line-height: 1.05`, `letter-spacing: -0.01em`): Public hero statement headlines.
- **Section Display** (`Articulat CF` / `Outfit` / `Plus Jakarta Sans`, `800`, `clamp(48px, 6vw, 96px)`, `line-height: 1.04`, `letter-spacing: -0.02em`): Editorial statement openers.
- **Section Headline** (`Articulat CF` / `Outfit` / `Plus Jakarta Sans`, `800`, `clamp(38px, 4.4vw, 62px)`, `line-height: 1.08`, `letter-spacing: -0.025em`): Primary section headings paired with `700` italic `#852929` (on light) or `#C96A6A` (on dark) emphasis.
- **Title / Subhead** (`26px`, `800`, `line-height: 1.15`, `letter-spacing: -0.02em`): Panel titles, card headings, dialog titles, and service headlines.
- **Body** (`15px`, `400`, `line-height: 1.58`, `letter-spacing: 0em`): Lead paragraphs, descriptions, and form input text (`14px–15px`).
- **Label / Eyebrow** (`11px`, `700`, `line-height: 1.35`, `letter-spacing: 0.16em`, uppercase): Navigation links, section eyebrows, field labels, table headers, and CTA text.
- **Data** (`12px`, `500`, `line-height: 1.4`, monospace, tabular-nums): Job refs, BOE numbers, gatepass numbers, weights, and ISO dates.

### Named Rules
**The Evidence Type Rule.** Every customs-auditable figure — weight, variance, bond value, BOE number, gatepass, ISO timestamp — stays in tabular monospace (`12px`).

**The Shared Scale Rule.** Public pages, cards, and modals use the exact font sizes and line heights defined above so switching between Gorod Marine and Gorod Logistics feels seamless.

## Layout

- **Container Widths & Gutters:**
  - Global container: `max-width: 1440px`, horizontal padding `clamp(20px, 4.5vw, 64px)`.
  - Feature / Glass showcase cards: `max-width: 1420px`, `margin: clamp(40px, 5vw, 72px) auto`.
  - Operational CBW desk: `max-width: 1600px` with `56px` sticky `#191919` `StationHeader`.
- **Responsive Breakpoints:** `1280px`, `1024px`, `992px` (header nav collapses to mobile menu), `768px` (header height `90px -> 64px`; 2-col forms stack to `1fr`), `640px`.

## Elevation & Depth

- **Frosted Glass Container (on dark):** `background: rgba(255, 255, 255, 0.08)`, `backdrop-filter: blur(8px)`, `border: 1px solid rgba(255, 255, 255, 0.25)`, `box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35), inset 0 1px 1px rgba(255, 255, 255, 0.2)`.
- **Scrolled Header Shadow:** `0 10px 30px rgba(25, 25, 25, 0.12)` with `24px` bottom-left / bottom-right radius.
- **Floating Overlays (Dropdowns, Calendars, Modals):** `0 18px 50px rgba(25, 25, 25, 0.18)` with `1px solid #D8D8D8` border.
- **Paper Desk Cards:** `1px solid #D8D8D8` hairline border on `#FFFFFF` over `#F2F2F2` / `#F8F8F8` floor; shadow reserved for interactive popovers and dialogs.

## Shapes (Matched to Gorod Marine)

- **Header Bottom Bar:** `border-bottom-left-radius: 24px; border-bottom-right-radius: 24px` when scrolled.
- **Outer Showcase / Glass Envelopes:** `clamp(20px, 2.5vw, 32px)` (`glass-lg`).
- **Cards & Panels:** `14px` (`card-md`) for main panels/modals/cards; `11px` (`card-sm`) for secondary sub-cards; `6px` (`brochure-outer`) for tight documentary blocks.
- **Controls, Inputs, Dropdown Triggers, Calendar Triggers, Primary Buttons:** `9px` (`control`), `52px` default height (`40px` `sm` compact mode inside dense operational tables).
- **Floating Menus (Dropdowns & Calendars):** `10px` (`dropdown-menu`).
- **Pills & Badges:** `9999px` (`pill`) for header `Enquire` CTA, hero scroll trigger, and navigation tab tracks; `4px` for customs stamp badges (`STATUTORY HOLD`, `IN BOND`, `GATE CLEARED`).

## Components

### Header & Mobile Menu (`src/components/layout/Header.tsx`)
- **Structure:** Fixed `90px` desktop (`64px` mobile `<= 768px`) bar, `padding: 0 clamp(24px, 4.5vw, 64px)`, bottom `24px` rounded bar when scrolled. Left Gorod mark, centered uppercase nav (`11px`, `0.16em` tracking, `padding: 6px 4px 8px`, animated bottom indicator bar), right pill `Enquire` CTA (`padding: 10px 24px`, hover `#852929`).
- **Mobile Menu:** Fullscreen `#191919` Shadow Black overlay with numbered links (`01`–`06`) and primary red CTA.

### SelectDropdown (`src/components/ui/SelectDropdown.tsx`)
- Portal-mounted custom dropdown replacing native `<select>` across public forms, tariff calculators, and admin filters.
- `52px` (`md`, default) or `40px` (`sm`) trigger, `9px` radius, `#F8F8F8`/`#FFFFFF` fill, `#D8D8D8` border, `#191919` focus ring, `10px` radius floating menu (`max-h-64`), live search filter (`>= 6` options), keyboard navigation, `Escape` & outside-click dismissal, selected row in `#852929` or `#191919`.

### DatePicker Calendar (`src/components/ui/DatePicker.tsx`)
- Portal-mounted custom calendar popover replacing raw `<input type="date">` across ETA, bond expiry, and customs dialogs.
- `52px` (`md`, default) or `40px` (`sm`) trigger, `9px` radius, `Calendar` icon, `11px` uppercase label, `10px` radius floating month-grid popover with month/year steppers, `Today` & `Clear` quick actions, selected day in `#852929` Light Red, today ringed in `#191919`, returning standard `YYYY-MM-DD` strings.

### Operational Desk & Tables
- Preserves compact `44px` table rows, `12px` tabular monospace identifiers, `CustomsStampBadge` status stamps (`#852929` hold / `#F4E9E9` hold wash / `#191919` compliant), and inspection drawers.

## Do's and Don'ts

### Do:
- **Do** keep font sizes, line heights, header heights (`90px`/`64px`), input heights (`52px`), and corner radii (`9px`, `10px`, `11px`, `14px`, `24px`, `clamp(20px, 2.5vw, 32px)`) identical to Gorod Marine.
- **Do** use `SelectDropdown` and `DatePicker` instead of raw browser `<select>` or `<input type="date">` controls.
- **Do** use `#852929` Light Red, `#6E2020` Red Deep, `#C96A6A` Red Soft, and `#191919` Shadow Black across all dark and light surfaces.
- **Do** keep customs references, BOE numbers, weights, and dates in tabular monospace (`12px`).

### Don't:
- **Don't** bring Marine's `#006873` cyan, `#67abaf` seafoam, or `#071820` navy colors into Logistics.
- **Don't** leave raw Tailwind `blue-*`, `emerald-*`, `sky-*`, or `slate-*` accents on public or operational pages.
- **Don't** shrink public form controls or dropdown triggers below `52px` (`md`) or `9px` radius except inside dense operational toolbars (`sm`).
