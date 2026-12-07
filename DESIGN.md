---
version: 1
name: TUUDO
description: Personal organization app with a deep blue-green frame, mineral-blue actions, and distinct life-area accents.
colors:
  primary: "#91C8DF"
  deep: "#0D171F"
  ink: "#142F3D"
  muted: "#526776"
  line: "#D9E3E8"
  signal: "#75D0B7"
  mint: "#55D6A8"
  coral: "#FF827B"
  aqua: "#5BCCE1"
  violet: "#B6A0FF"
  amber: "#FFB45F"
  canvas: "#F2F6F7"
  surface: "#FFFFFF"
  surfaceSoft: "#E8F0F2"
  darkCanvas: "#0D171F"
  darkSurface: "#142630"
  darkSurfaceSoft: "#192F3B"
  darkInk: "#EDF3F5"
  darkMuted: "#A1B5BD"
  darkLine: "#29414D"
  darkPrimary: "#91C8DF"
  darkMint: "#65DDB2"
  darkCoral: "#FF9289"
  darkAqua: "#69D5E9"
  darkViolet: "#C0AFFF"
  darkAmber: "#FFC174"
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

The personal notebook on a clear desk: a deep blue-green frame keeps the app steady, daylight surfaces keep financial figures easy to scan, and mineral blue marks primary actions. Mint, coral, aqua, violet, and amber distinguish life areas and progress.

### Product context and register

- **Audience and primary job:** One person organizing personal finances, movement, agenda, and tasks.
- **Target market(s) and evidence:** Personal-use product; the project brief and Portuguese application content establish the scope and locale.
- **Locale(s) and language policy:** Brazilian Portuguese, with BRL and USD values formatted for pt-BR.
- **Usage scene:** Used at home and while moving around, on desktop browsers and phone/PWA; quick actions should work with touch and little typing.
- **Register:** Product-led, with a restrained brand signature in navigation and active states.
- **Memorable signature:** Two U shapes with a small yellow dot; amber marks selected progress and high-value choices.
- **Restraint:** Keep data screens calm and legible; let numbers and labels lead over decorative art.
- **Anti-references:** Generic gradient-heavy dashboards and dense trading terminals; they obscure the personal organizer's cross-domain purpose.
- **Token ownership/runtime mapping:** Runtime tokens in `src/index.css` are canonical. This file mirrors its light/dark palette, spacing, radius, and type roles; `premium-ui.json` records UI ownership and `UX-CONTRACT.md` records interaction rules.
- **CSS implementation:** hand-written component CSS and the shared tokens are the canonical styling system. Tailwind is not installed or used; utility-class migration was not chosen because all current interface styles are authored in CSS. Do not add Tailwind without a deliberate migration plan.

## Colors

Light mode uses a daylight canvas and white surfaces, with mineral blue for actions and deep blue-green for the frame. Dark mode uses layered blue-green surfaces and the same mineral action color. Mint, coral, aqua, violet, and amber identify areas and progress; error, success, and warning states retain distinct semantic colors. Focus uses a visible high-contrast outline.

## Typography

Manrope carries body copy and controls; Sora carries display headings. Both families are bundled locally with the weights used by the interface. The workout experience keeps its separate visual language. Use tabular numerals for amounts. Keep titles compact and supporting copy readable on narrow screens.

## Layout

The desktop layout uses a fixed blue navigation rail beside a naturally scrolling content area. On phone widths the navigation moves to a fixed bottom bar that respects the device safe area. Content becomes a single column; the quick-entry action sits above the bar so it stays reachable.

## Elevation & Depth

Use borders and background layers to distinguish panels. Reserve larger shadows and blurred backdrops for dialogs and floating actions. Avoid heavy shadows on ordinary data cards.

## Shapes

Cards and controls use soft corners; dialogs use a larger radius. Prefer clear dividers and thin strokes over ornamental outlines.

Runtime shape tokens are `--radius-sm` (8 px), `--radius-md` (12 px), `--radius-lg` (16 px), and `--radius-xl` (24 px), with `--radius-pill` (999 px) for pills and `--radius-dialog` (22 px) for dialogs. Shared spacing uses `--space-1` (4 px), `--space-2` (8 px), `--space-3` (12 px), `--space-4` (16 px), `--space-6` (24 px), and `--space-8` (32 px). Component CSS should use these tokens for padding and gaps; values above 36 px may remain explicit when they define a layout dimension rather than routine spacing.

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

## Audit follow-up — 7 December 2026

The primary action is defined once in `src/App.css` and uses the active app accent. The workout area keeps its deliberate orange variant. The `DESIGN.md` palette and typography choices above match the canonical tokens in `src/index.css`.

The CSS scan below uses the same regular-expression method against commit `9819cce` and the current source. It counts unique literal hex colors, all `border-radius` declarations and distinct values, distinct `padding` and `gap` declarations, and `linear-gradient()` calls across tracked CSS files.

| Measure | Audit base | Current | Change |
|---|---:|---:|---:|
| Unique hex colors | 643 | 614 | −29 |
| `border-radius` declarations | 709 | 714 | +5 |
| Distinct radius values | 41 | 19 | −22 |
| Distinct padding values | 290 | 119 | −171 |
| Distinct gap values | 68 | 26 | −42 |
| Linear gradients | 72 | 55 | −17 |

The remaining literal colors belong to module status, chart series, exercise illustrations, image treatments, and translucent overlays. The remaining gradients are limited to branded or illustrative surfaces and chart fills; ordinary panels use solid token surfaces. They remain component-specific because replacing them all with shared tokens would erase meaningful status/chart distinctions and requires per-component visual review. Consolidate these as those components are next changed, rather than applying a bulk color rewrite.

The shared `:disabled` state now prevents pointer affordance and hover movement across disabled buttons; reduced motion remains covered globally. Hover colors stay with each component so destructive, selected, and module-specific actions retain their intent.
