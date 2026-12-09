---
name: Gorod Logistics
description: Official brand identity and website redesign specification derived from the Gorod Logistics Rebrand Deck — built around Snow White (#FFFFFF), Light Red (#852929), Shadow Black (#191919), and Les Grey (#C1C1C1).
colors:
  snow-white: "#FFFFFF"
  light-red: "#852929"
  shadow-black: "#191919"
  les-grey: "#C1C1C1"
  red-deep: "#6E2020"
  red-soft: "#C96A6A"
  red-active-dark: "#4F1515"
  red-wash: "#F4E9E9"
  charcoal-card: "#222222"
  charcoal-surface: "#262626"
  paper-offwhite: "#F7F7F5"
  grey-wash: "#F2F2F2"
  hairline: "#D8D8D8"
  ink-muted: "#5A5A5A"
  form-surface: "#F8F8F8"
  glass-tint: "rgba(255, 255, 255, 0.08)"
  glass-border: "rgba(255, 255, 255, 0.25)"
typography:
  display: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif"
  headline: "'Plus Jakarta Sans', 'Outfit', system-ui, sans-serif"
  body: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif"
  mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
---

# Gorod Logistics — Brand & Website Redesign System

## 1. Brand Identity & Creative Direction

> *"Logistics is represented with a warm red tone that reflects earth, movement of goods, and material flow. The color signifies reliability, grounded operations, and the practical backbone of supply chain management."*

Gorod Logistics is grounded, industrial, and architectural. Rather than generic tech gradients or bright novelty accents, the visual language draws directly from physical freight operations: **corrugated steel shipping containers in warm earth red (`#852929`)**, **crisp stenciled white typography (`#FFFFFF`)**, **heavy shadow black steel (`#191919`)**, and **neutral concrete/overcast grey (`#C1C1C1`)**.

### Brand Mark & Lockups
- **Primary Emblem:** The signature wide-oval **GOROD** monogram paired with wide-tracked uppercase **`LOGISTICS`** (or **`SHIPPING`** on container/fleet assets).
- **On Red (`#852929`) & Dark (`#191919`) Surfaces:** Render the mark in crisp **Snow White (`#FFFFFF`)** or **Les Grey (`#C1C1C1`)** as shown on corporate uniforms and shipping containers.
- **On Light (`#FFFFFF`) Surfaces:** Render in **Shadow Black (`#191919`)** or **Light Red (`#852929`)**.

### Photography & Imagery Direction
- **Hero & Fleet:** Corrugated `#852929` shipping containers branded with the white `GOROD LOGISTICS` / `GOROD SHIPPING` oval mark, photographed against clean overcast skies, blue skies, or architectural grey concrete yards.
- **People & Operations:** Grounded operational photography featuring `#852929` uniformed staff with subtle chest-embroidered `GOROD` emblem, weighbridge consoles, and covered customs-bonded warehouse bays.

---

## 2. Official Color Palette (From Brand Reference Sheet)

### Core Brand Swatches
| Swatch Name | HEX | RGB | CMYK | Role |
| :--- | :--- | :--- | :--- | :--- |
| **SNOW WHITE** | `#FFFFFF` | `255, 255, 255` | `0, 0, 0, 0` | Primary light background, high-contrast text on red/black, container stencil markings |
| **LIGHT RED** | `#852929` | `133, 41, 41` *(deck ref: `97, 19, 19`)* | `56, 15, 88, 95` | Signature brand color — hero accents, primary CTAs, featured service card, active states |
| **SHADOW BLACK** | `#191919` | `25, 25, 25` | `73, 67, 65, 79` | Structural dark sections, header/footer canvas, primary body ink on white |
| **LES GREY** | `#C1C1C1` | `193, 193, 193` | `24, 19, 20, 0` | Secondary muted text on dark surfaces, architectural dividers, subtle metallic neutral |

### Extended UI & Functional Tokens
- **Red Deep (`#6E2020`):** Hover/pressed state for `#852929` primary buttons and brand blocks.
- **Red Soft (`#C96A6A`):** Accessible light-red accent for eyebrows, icons, and highlights on `#191919` dark backgrounds.
- **Red Wash (`#F4E9E9`):** Soft tinted wash for alert banners, tariff highlights, and status badges on light surfaces.
- **Charcoal Card (`#222222`) & Surface (`#262626`):** Elevated dark cards on `#191919` sections with `rgba(255, 255, 255, 0.12)` borders.
- **Paper Off-White (`#F7F7F5`) & Form Surface (`#F8F8F8`):** Alternating light content bands and input backgrounds.
- **Hairline (`#D8D8D8`) & Ink Muted (`#5A5A5A`):** 1px structural borders and readable body copy on light surfaces.

### Color Rules
1. **No Foreign Accent Colors:** Never use bright yellow, teal, cyan, or generic Tailwind blue (`blue-*`, `sky-*`, `yellow-*`) on public pages. Every accent traces back to `#852929` Light Red and `#191919` Shadow Black.
2. **Contrast Discipline:**
   - On `#852929` Light Red backgrounds, use `#FFFFFF` Snow White text (contrast ratio ~8.2:1).
   - On `#191919` Shadow Black backgrounds, use `#FFFFFF` for headings, `#C1C1C1` for secondary copy, and `#C96A6A` for red accents.
   - On `#FFFFFF` Snow White backgrounds, use `#191919` for headings, `#5A5A5A` for body copy, and `#852929` for accents.

---

## 3. Typography & Hierarchy

- **Display / Hero Font:** `'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif`
- **Headlines & UI Body:** `'Plus Jakarta Sans', 'Outfit', system-ui, sans-serif`
- **Operational Data (BOE, Weights, Tariffs, ISO Dates):** `ui-monospace, SFMono-Regular, Menlo, Monaco, monospace` with `tabular-nums`

| Role | Size | Weight | Line Height | Tracking | Usage |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Hero Display (`h1`)** | `clamp(42px, 5.8vw, 84px)` | `700` | `1.0` | `-0.03em` | Full-bleed hero headline |
| **Section Heading (`h2`)** | `clamp(32px, 4.2vw, 54px)` | `700` | `1.08` | `-0.025em` | Section openers |
| **Card Title (`h3`)** | `22px` – `26px` | `700` | `1.15` | `-0.02em` | Service cards, pipeline steps |
| **Body Copy** | `15px` | `400` | `1.6` | `0em` | Paragraphs, descriptions |
| **Eyebrow / Nav / Button** | `11px` | `700` | `1.35` | `0.16em` | Uppercase tracked labels & CTAs |
| **Evidence / Data** | `12px` | `500–700` | `1.4` | `0em` | Monospace BOE, kg, ₹ rates |

---

## 4. Layout & Section Architecture

### Page Grid & Spacing
- **Max Container Width:** `1440px` (`1600px` for full-bleed header/container strips and CBW operational desk).
- **Horizontal Gutter:** `clamp(20px, 4.5vw, 64px)`
- **Section Vertical Rhythm:** `clamp(56px, 6.5vw, 96px)`
- **Geometry:** Sharp architectural or minimal radius (`0px`–`4px` for structural blocks and buttons, `11px`–`14px` for operational desk cards/modals).

### Public Website Section Rhythm (Home Page Blueprint)
1. **Two-Tier Architectural Header (`Header.tsx`):**
   - Top-left solid **Light Red (`#852929`)** brand block housing the white `GOROD` logo.
   - Right utility strip (`Public Customs-Bonded Warehouse · Licence TRV1U001` | `Mon–Sat: 09:00–18:00 · Thiruvananthapuram`) above main navigation (`Home`, `Services`, `Facilities`, `Tariffs`, `About Us`, `Contacts`, `CBW Portal`) and a crisp `Get In Touch` CTA.
   - Transitions on scroll to `#191919/95` with `backdrop-blur`.
2. **Full-Bleed Hero Section:**
   - Full-bleed Gorod red container photography (`/hero-container.jpg`) with subtle dark directional scrim (`#191919/75` on left).
   - Bottom-left bold white `h1` headline; bottom-right floating **Light Red (`#852929`)** stat/CTA block (`24/7` Customs-Supervised Bonded Operations + Snow White bordered `Get In Touch` button).
3. **Split 2-Column Sub-Hero Bar:**
   - `#FFFFFF` background with `#D8D8D8` hairline center & bottom dividers: `Global Freight & Customs Bonding` | `Warehousing & Distribution`.
4. **Gateway / Brand Story Section (`#FFFFFF`):**
   - Centered `#852929` square dot + uppercase eyebrow, bold `#191919` headline, outlined `More About Us` CTA, and an architectural container strip in `#852929` and `#191919` leading into the dark services band.
5. **Dark Services Grid (`#191919` Shadow Black):**
   - 4-column grid: 3 dark `#222222` cards (border `#333333`, `#852929` square icon badge with white icon) + 1 featured **Light Red (`#852929`)** card (`End-To-End Solutions` with white text and `#191919` icon badge).
6. **Live Operational Desk & Statutory Pipeline (`#F7F7F5`):**
   - Interactive `LiveDeskCard` console on `#191919` frame paired with the 3-step statutory chain (`SOP 4.1.1`, `SOP 4.1.8`, `SOP 4.2.6`).
7. **Published Rates & Facility Specs (`#FFFFFF`):**
   - Clean `#F8F8F8` tariff summary box with `#852929` primary `Open Rate Calculator` CTA and 4-column facility metrics (`20 m²`, `40 m²`, `3 MT`, `24/7`).
8. **CTA Banner & Footer (`#191919`):**
   - High-contrast `#222222` callout card with `#852929` CTA button, followed by the `#191919` footer featuring the `#852929` brand block and `#C1C1C1` Les Grey links.

---

## 5. Do's and Don'ts

### Do
- **Do** anchor every page in the 4-color core palette: Snow White (`#FFFFFF`), Light Red (`#852929`), Shadow Black (`#191919`), and Les Grey (`#C1C1C1`).
- **Do** use `#852929` for the header brand block, hero stat card, featured service card, and primary action buttons.
- **Do** keep all customs numbers, BOE references, weights, and tariffs in tabular monospace (`12px`).
- **Do** alternate cleanly between dark `#191919` architectural bands and crisp `#FFFFFF` / `#F7F7F5` operational sections.

### Don't
- **Don't** introduce yellow, teal, blue, or neon accents — the brand identity is strictly warm earth red, shadow black, les grey, and snow white.
- **Don't** place `#852929` text on `#191919` dark surfaces (use `#C96A6A` Red Soft or `#FFFFFF` instead for WCAG contrast).
- **Don't** replace custom `SelectDropdown` or `DatePicker` components with raw browser controls.
