---
name: Gorod Logistics Design System
description: Dark industrial shell and paper-white operational desk for customs-bonded logistics, built on Snow White, Shadow Black, Light Red, and Les Grey.
colors:
  light-red: "#852929"
  red-deep: "#6E2020"
  red-wash: "#F4E9E9"
  shadow-black: "#191919"
  ink-muted: "#5A5A5A"
  snow-white: "#FFFFFF"
  les-grey: "#C1C1C1"
  grey-wash: "#F2F2F2"
  hairline: "#D8D8D8"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "clamp(3rem, 7vw, 5.875rem)"
    fontWeight: 800
    lineHeight: 0.94
    letterSpacing: "-0.055em"
  headline:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 4vw, 3.75rem)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.045em"
  title:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "0.625rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.18em"
  data:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0em"
rounded:
  none: "0px"
  xs: "2px"
  sm: "4px"
  md: "6px"
  full: "999px"
spacing:
  "2xs": "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  "2xl": "48px"
  "3xl": "64px"
  "4xl": "80px"
components:
  button-primary:
    backgroundColor: "{colors.light-red}"
    textColor: "{colors.snow-white}"
    rounded: "{rounded.sm}"
    padding: "12px 20px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.red-deep}"
    textColor: "{colors.snow-white}"
  button-secondary:
    backgroundColor: "{colors.snow-white}"
    textColor: "{colors.shadow-black}"
    rounded: "{rounded.sm}"
    padding: "11px 19px"
    height: "40px"
  input-field:
    backgroundColor: "{colors.snow-white}"
    textColor: "{colors.shadow-black}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
    height: "40px"
  card-work:
    backgroundColor: "{colors.snow-white}"
    textColor: "{colors.shadow-black}"
    rounded: "{rounded.md}"
    padding: "24px"
  chip-hold:
    backgroundColor: "{colors.red-wash}"
    textColor: "{colors.light-red}"
    rounded: "{rounded.xs}"
    padding: "3px 8px"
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

**Creative North Star: "The Stamped Manifest"**

Gorod Logistics should feel like a document that has crossed a real customs desk: black steel, white paper, a single red stamp, and every figure traceable. The system is not a generic logistics SaaS dashboard. It is an operational instrument for people who are personally accountable for bonded cargo, statutory weights, and gate clearance.

The world is split into two materials. The **dark shell** — navigation, hero, footer, station header — uses Shadow Black and white type to establish authority and hold photography without decoration. The **paper desk** — tables, forms, drawers, certificates — uses Snow White, Les Grey hairlines, and black ink for long, dense inspection work. Light Red is the only accent, and it appears where a human must act or where the law has flagged an exception.

Density is a feature. Rows stay compact, labels stay small and uppercase, identifiers stay monospaced, and no component grows just to fill space. The interface should read like a well-kept register, not a marketing deck.

**Key Characteristics:**
- Black steel shell, white paper work surface.
- One red accent, used sparingly and semantically.
- Hairline borders instead of floating cards.
- Tabular, monospaced evidence for every customs and weight figure.
- Flat by default; shadows belong to overlays only.
- Sharp, industrial corners with no decorative glass or glow.

## Colors

The palette is deliberately narrow: one working red, one structural black, one paper white, one container grey. Restraint is what makes the red read as authority rather than decoration.

### Primary
- **Customs Red** (`colors.light-red`): The single accent. Used for primary actions, active navigation, official seals, statutory hold states, and destructive or exception moments. It never becomes a background wash across a whole page.
- **Deep Stamp Red** (`colors.red-deep`): The pressed-ink hover and active state for red actions. Used only as a state change, never as a separate brand color.
- **Red Wash** (`colors.red-wash`): The tinted field behind hold banners and exception chips. It must always carry red text plus an icon and an explicit label.

### Secondary
- **Dock Black** (`colors.shadow-black`): The structural dark. Used for the public header, hero overlays, footer, admin station header, primary text, and compliant or released stamps.

### Neutral
- **Manifest White** (`colors.snow-white`): The working surface. Tables, forms, dialogs, certificates, and paper-like documents.
- **Container Grey** (`colors.les-grey`): Borders, dividers, disabled controls, secondary metadata, and photographic neutrality.
- **Grey Wash** (`colors.grey-wash`): Table header fills, hovered rows, read-only fields, and quiet sections.
- **Hairline** (`colors.hairline`): The standard 1px border on white surfaces.
- **Muted Ink** (`colors.ink-muted`): Secondary body copy and helper text on white. Never use pure grey for primary reading text.

### Named Rules
**The 10% Red Rule.** No more than roughly one tenth of any screen may be Light Red. Its scarcity is what makes a hold, a seal, or a primary action feel urgent.

**The Red Means Exception Rule.** Red is never decorative. If a red element does not represent an action, an active state, an official mark, or a statutory exception, remove the red.

**The No Second Accent Rule.** Teal, navy, purple, amber, and emerald are not brand colors. Operational states are communicated with red, black, grey, iconography, and explicit text labels — not with a second rainbow of status colors.

## Typography

**Display Font:** Plus Jakarta Sans (with system-ui fallback)
**Body Font:** Plus Jakarta Sans (with system-ui fallback)
**Label/Mono Font:** system monospace for identifiers, weights, and reference numbers

**Character:** One family carries the whole system through weight and spacing rather than a second typeface. Extra-bold, tightly tracked display type gives public pages conviction; small uppercase labels and monospaced figures give the operational desk the precision of a customs register.

### Hierarchy
- **Display** (800, `clamp(3rem, 7vw, 5.875rem)`, 0.94): Public hero headlines only. Tight tracking, short lines, no more than three lines.
- **Headline** (800, `clamp(2.25rem, 4vw, 3.75rem)`, 1.02): Section openers on public pages.
- **Title** (700, 1.5rem, 1.2): Page titles, drawer headings, and dialog titles.
- **Body** (400, 0.875rem, 1.6): Operational copy and descriptions. Keep long reading lines to roughly 68 characters.
- **Label** (700, 0.625rem, 0.18em, uppercase): Navigation, table headers, field labels, and metadata keys.
- **Data** (500, 0.75rem, monospace): Job references, BOE numbers, gatepass numbers, bond numbers, weights, and timestamps.

### Named Rules
**The Evidence Type Rule.** Any number a customs officer could challenge — weight, variance, bond value, duty, date, reference — is set in tabular monospace. Prose numbers may stay in the body face.

**The No Display In Tables Rule.** Display and headline sizes never enter a table, drawer, or form. Operational surfaces use title size and below.

## Layout

Public pages use a centered 1440px canvas with generous outer gutters and full-bleed photographic bands. The operational desk uses a wider, table-first canvas up to 1600px, with a fixed station header and almost no decorative whitespace. Both share an 8px base rhythm.

- **Public header:** 78px tall, transparent over the hero, switching to white with a hairline border after scroll.
- **Station header:** 56px tall, sticky, Dock Black, with license, bond, officer, and sync status always visible.
- **Metrics:** one horizontal ribbon with 1px dividers, not a field of floating stat cards.
- **Tables:** 44–48px rows, sticky header, compact cell padding (12–16px), and a 3px red left edge on the selected row.
- **Drawers:** right-side inspection drawers that preserve table context; never navigate away from the ledger to inspect a row.
- **Breakpoints:** 640px, 1024px, and 1280px. Below 1024px, secondary table columns collapse into the inspection drawer rather than shrinking into unreadable columns.

Spacing follows 4, 8, 12, 16, 24, 32, 48, 64, and 80px. Section rhythm on public pages is 80–112px; operational panels use 16–24px.

### Named Rules
**The Ledger Before Cards Rule.** If information can live in a row, it lives in a row. Cards are for genuinely separate objects, not for repeating the same metric five times.

**The No Row Jump Rule.** A row must not change height when selected, expanded, or acted on. Expansion happens in a drawer or a dedicated detail region.

## Elevation & Depth

The system is flat by default and creates depth through material contrast, not shadow. Dark sections sit against white sections; white panels sit on grey wash with a 1px hairline. Shadows are reserved for things that genuinely float above the page: dialogs, dropdowns, command palettes, and inspection drawers.

### Shadow Vocabulary
- **Overlay** (`0 18px 50px rgba(25, 25, 25, 0.18)`): Dialogs, drawers, and floating menus.
- **Header** (`0 10px 30px rgba(25, 25, 25, 0.08)`): The public header only after it leaves the hero and becomes a white bar.

### Named Rules
**The Hairline Rule.** A white surface is separated from another white surface by a 1px Hairline border, not by a shadow.

**The Overlay Only Rule.** If an element is in the document flow, it does not cast a shadow. If it floats above the document, it may.

## Shapes

The form language is industrial and documentary: rectangular, tightly radiused, and built from visible edges. Standard controls use a 4px radius; cards and drawers use 6px; chips and stamp marks use 2px. Nothing in the operational desk exceeds 8px.

The one circular form is the single large call-to-action on a public hero, where a round button reads as a seal or a port mark. That circle is a signature moment, not a general-purpose button shape. Avatars may also be circular; everything else stays rectangular.

Borders are 1px and always visible on white surfaces. The system does not use thick decorative outlines, offset brutalist shadows, or pill-shaped containers for large blocks of content.

## Components

### Buttons
- **Shape:** 4px radius, 40px default height, rectangular and compact.
- **Primary:** Customs Red background, Snow White text, uppercase 10px label with 0.16em tracking, 12px × 20px padding. One primary action per view.
- **Hover / Focus:** Hover moves to Deep Stamp Red. Focus uses a 2px black ring with a 2px white offset on light surfaces, and a 2px white ring on dark surfaces.
- **Secondary:** White background, black text, 1px Hairline border. Hover fills Grey Wash.
- **Ghost:** Transparent background, black or white text, underline or subtle wash on hover. Used for tertiary table actions.

### Chips
- **Style:** 2px radius, 10px uppercase label, 3px × 8px padding. Always include an icon or a short text state, never color alone.
- **Hold / Exception:** Red Wash background, Customs Red text and 1px red border. Example: `HOLD · +8.2 kg · SOP 4.1.8`.
- **Compliant / Released:** White or Grey Wash background, Dock Black text, Hairline border, black check icon.
- **Pending / Neutral:** Grey Wash background, Muted Ink text, Les Grey border.
- **Selected filter:** Dock Black background, Snow White text. Red is reserved for the exception state, not for a selected tab.

### Cards / Containers
- **Corner Style:** 6px radius.
- **Background:** Snow White on a Grey Wash floor.
- **Shadow Strategy:** None in flow. See Elevation & Depth.
- **Border:** 1px Hairline.
- **Internal Padding:** 20–24px for panels; 16px for dense sub-panels.

### Inputs / Fields
- **Style:** Snow White field, 1px Les Grey border, 4px radius, 40px height, 12px horizontal padding. Labels sit above the field in 10px uppercase.
- **Focus:** Border shifts to Dock Black plus a 2px black focus ring. Red is not used for ordinary focus.
- **Error:** 1px Customs Red border, Red Wash helper area, red error text, and an icon. The error must name the field and the fix.
- **Disabled:** Grey Wash background, Muted Ink text, no hover response.

### Navigation
- **Public:** Transparent over the hero with white uppercase 10px links and a white hairline divider. After scroll, the bar becomes white with black links, a Hairline bottom border, and a single red or black enquiry action.
- **Station:** Dock Black, 56px tall, white product name, monospaced license and bond metadata, and a muted sync indicator. Active section marked with a 2px red underline.
- **Mobile:** A full-width white sheet below the header, black links, 12px vertical padding, no floating hamburger card.

### Tables
The primary operational component. Header row in Grey Wash with 10px uppercase labels. Body rows in Snow White with 1px Hairline separators and tabular figures. Hover is Grey Wash; selection adds a 3px Customs Red left edge and a subtle red wash. Actions align right and collapse to an overflow menu below 1024px.

### Signature Components
- **Statutory Hold Banner:** A full-width Red Wash strip with a red icon, a short legal reason, the measured variance, the SOP reference, and one clear escalation action. It appears above the ledger, never inside a card.
- **Weighbridge Delta:** A compact declared-versus-actual comparison with the variance called out in monospace. Within tolerance reads black; outside tolerance reads red and links to the hold protocol.
- **Customs Stamp Badge:** A small rectangular mark with 2px radius and 1px red border, used for official states such as `IN BOND`, `NDC ISSUED`, or `GATE CLEARED`. It is a stamp, not a decorative pill.
- **Reference Identifier:** Every job, BOE, gatepass, and bond number is monospaced, tabular, and copyable. Identifiers never wrap mid-token.

## Do's and Don'ts

### Do:
- **Do** anchor every screen in either the dark shell or the paper desk, and make the transition deliberate.
- **Do** keep Light Red under roughly 10% of the viewport and reserve it for action, active state, seal, or statutory exception.
- **Do** use 1px Hairline borders and Grey Wash fills to separate content before reaching for a shadow.
- **Do** set all customs references, weights, variances, and timestamps in tabular monospace.
- **Do** pair every status color with an icon and an explicit text label.
- **Do** keep table rows at 44–48px and preserve row height across every state.
- **Do** use the oval Gorod mark in white on dark and in black or red on light; never introduce a new logo treatment.

### Don't:
- **Don't** introduce teal, navy, purple, amber, emerald, or gradient accents as brand colors.
- **Don't** use red as a large page background or as decoration behind neutral content.
- **Don't** build pages from grids of oversized stat cards with tiny labels.
- **Don't** use glassmorphism, neon glows, colored blur, or zero-blur brutalist offset shadows.
- **Don't** exceed an 8px radius on operational surfaces, or turn large content blocks into pills.
- **Don't** rely on color alone to distinguish hold, compliant, pending, or released states.
- **Don't** use display-size type inside tables, drawers, forms, or dialogs.
- **Don't** let a selected row change height or push the ledger out of alignment.
