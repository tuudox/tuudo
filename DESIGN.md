---
version: 1
name: TUUDO
description: Personal organization app with a muted blue-green interface and a soft brass focus accent.
colors:
  primary: "#3F7180"
  deep: "#193238"
  ink: "#203237"
  muted: "#52666B"
  line: "#DCE4E1"
  signal: "#D4B965"
  canvas: "#F6F8F6"
  surface: "#FFFFFF"
  surfaceSoft: "#EDF2EF"
  darkCanvas: "#121E1F"
  darkSurface: "#192728"
  darkSurfaceSoft: "#223332"
  darkInk: "#E8EFEB"
  darkMuted: "#B0BFBA"
  darkLine: "#334543"
  darkPrimary: "#91BDC5"
spacing:
  values: [4, 8, 12, 16, 24, 32]
rounded:
  values: [8, 12, 16, 24, 999]
typography:
  sans:
    fontFamily: "Manrope, sans-serif"
  display:
    fontFamily: "Sora, sans-serif"
  mono:
    fontFamily: "ui-monospace, monospace"
components:
  button: {}
  card: {}
  dialog: {}
---

# TUUDO Design System

## Overview

### Creative North Star

The personal notebook on a clear desk: muted blue-green provides a steady frame, daylight surfaces keep financial figures easy to scan, and a soft brass accent marks the active choice.

### Product context and register

- **Audience and primary job:** One person organizing personal finances, movement, agenda, and tasks.
- **Target market(s) and evidence:** Personal-use product; the project brief and Portuguese application content establish the scope and locale.
- **Locale(s) and language policy:** Brazilian Portuguese, with BRL and USD values formatted for pt-BR.
- **Usage scene:** Used at home and while moving around, on desktop browsers and phone/PWA; quick actions should work with touch and little typing.
- **Register:** Product-led, with a restrained brand signature in navigation and active states.
- **Memorable signature:** Two U shapes with a small yellow dot; active navigation also uses solar yellow.
- **Restraint:** Keep data screens calm and legible; let numbers and labels lead over decorative art.
- **Anti-references:** Generic gradient-heavy dashboards and dense trading terminals; they obscure the personal organizer's cross-domain purpose.
- **Token ownership/runtime mapping:** Runtime tokens in `src/index.css` are canonical. This file mirrors its light/dark palette, spacing, radius, and type roles; `premium-ui.json` records UI ownership and `UX-CONTRACT.md` records interaction rules.
- **CSS implementation:** hand-written component CSS and the shared tokens are the canonical styling system. Tailwind is not installed or used; utility-class migration was not chosen because all current interface styles are authored in CSS. Do not add Tailwind without a deliberate migration plan.

## Colors

Light mode uses daylight canvas and white or pale-blue surfaces, with mineral blue for actions and deep blue for the navigation frame. Dark mode maps the same roles to deep blue-green backgrounds and layered surfaces; the yellow selection stays unchanged and primary actions use a lighter mineral blue. Error, success, and warning states retain distinct semantic colors. Focus uses a visible high-contrast outline.

## Typography

Manrope carries body copy and controls; Sora carries display headings. Both families are bundled locally with the weights used by the interface. The workout experience keeps its separate visual language. Use tabular numerals for amounts. Keep titles compact and supporting copy readable on narrow screens.

## Layout

The desktop layout uses a fixed blue navigation rail beside a naturally scrolling content area. On phone widths the navigation moves to a fixed bottom bar that respects the device safe area. Content becomes a single column; the quick-entry action sits above the bar so it stays reachable.

## Elevation & Depth

Use borders and background layers to distinguish panels. Reserve larger shadows and blurred backdrops for dialogs and floating actions. Avoid heavy shadows on ordinary data cards.

## Shapes

Cards and controls use soft corners; dialogs use a larger radius. Prefer clear dividers and thin strokes over ornamental outlines.

## Components

### Foundational visual states

Actions have hover, focus-visible, pressed, and disabled states. Dialogs keep validation errors beside the form and announce them to assistive technology. Reduced-motion preferences disable transitions.

### Buttons and actions

Use one solid primary action for the main safe action, outlined or quiet controls for secondary actions, and keep destructive actions visually distinct. Icon-only actions need accessible names.

### Navigation and data display

Desktop uses the deep-blue side rail; mobile uses the five-item bottom navigation. Financial records remain readable as stacked rows on phone widths. Charts keep text labels and accessible summaries.

### Forms and overlays

Native selects are accepted for compact localized forms. The quick-entry dialog is an app-owned modal with amount-first layout, inline validation, and a sticky action row within a bounded visual viewport.

### Iconography

Lucide React, mostly outline icons at 18–22 px in navigation and compact actions. Keep text beside primary navigation icons.

### Motion

Motion is brief and communicates selection or confirmation. Honor reduced-motion settings.

### Content and data visualization

Use direct Brazilian Portuguese labels and specific action verbs. Currency uses pt-BR formatting. Hide monetary amounts when the user enables privacy mode; preserve all underlying values and calculations.

## Do's and Don'ts

- **Do:** Keep the yellow accent focused on selection and high-value actions.
- **Do:** Preserve readable contrast on both light and dark surfaces.
- **Don't:** Hide critical navigation behind a mobile drawer.
- **Don't:** Make routine data cards look like promotional banners.
