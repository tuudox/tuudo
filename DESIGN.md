---
version: 1
name: TUUDO
description: Personal organization app with a mineral-blue interface and solar-yellow focus.
colors:
  primary: "#174E69"
  deep: "#103B50"
  ink: "#142F3D"
  muted: "#526776"
  line: "#D9E3E8"
  signal: "#F2CE63"
  canvas: "#F6F9FA"
  surface: "#FFFFFF"
  surfaceSoft: "#E7EFF3"
  darkCanvas: "#102D38"
  darkSurface: "#173844"
  darkSurfaceSoft: "#1C414E"
  darkInk: "#EDF4F5"
  darkMuted: "#AFC2C9"
  darkLine: "#38545E"
  darkPrimary: "#79C3DC"
omitted:
  - section: spacing
    reason: "Spacing remains component-authored; the existing UI has no shared spacing token set."
  - section: rounded
    reason: "Radius values remain component-authored; the existing UI has no shared radius token set."
typography:
  sans:
    fontFamily: "Manrope, sans-serif"
  display:
    fontFamily: "Manrope, sans-serif"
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

The personal notebook on a clear desk: deep mineral blue provides a steady frame, daylight surfaces keep financial figures easy to scan, and a small solar-yellow accent marks the active choice.

### Product context and register

- **Audience and primary job:** One person organizing personal finances, movement, agenda, and tasks.
- **Target market(s) and evidence:** Personal-use product; the project brief and Portuguese application content establish the scope and locale.
- **Locale(s) and language policy:** Brazilian Portuguese, with BRL and USD values formatted for pt-BR.
- **Usage scene:** Used at home and while moving around, on desktop browsers and phone/PWA; quick actions should work with touch and little typing.
- **Register:** Product-led, with a restrained brand signature in navigation and active states.
- **Memorable signature:** Two U shapes with a small yellow dot; active navigation also uses solar yellow.
- **Restraint:** Keep data screens calm and legible; let numbers and labels lead over decorative art.
- **Anti-references:** Generic gradient-heavy dashboards and dense trading terminals; they obscure the personal organizer's cross-domain purpose.
- **Token ownership/runtime mapping:** Runtime CSS in `src/App.css` and `src/index.css` is canonical (Model B). This file mirrors its light/dark values; `premium-ui.json` records UI ownership and `UX-CONTRACT.md` records interaction rules.

## Colors

Light mode uses daylight canvas and white or pale-blue surfaces, with mineral blue for actions and deep blue for the navigation frame. Dark mode maps the same roles to deep blue-green backgrounds and layered surfaces; the yellow selection stays unchanged and primary actions use a lighter mineral blue. Error, success, and warning states retain distinct semantic colors. Focus uses a visible high-contrast outline.

## Typography

Manrope carries headings, controls, and body copy across the app for a lighter, more consistent reading rhythm. The workout experience keeps its separate visual language and typography. Use tabular numerals for amounts where the component supports them. Keep titles compact and supporting copy readable on narrow screens.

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
