---
version: alpha
name: SubRail Architectural Instrument White
description: Pure Gallery Standard White and Obsidian Hardware design system for the SubRail self-hosted AI subscription top-up and merchant-locked reusable virtual card gateway, fusing Attio 1px cool-slate architectural grids, Clerk 45-degree chamfered dark hardware stages, and ElevenLabs 0.5px micro-ring precision optics.
---

# SubRail Architectural Instrument White

## Overview

The gateway pairs two cohesive, product-first interfaces anchored in the same architectural grammar (zero empty room wallpapers, zero heavy legacy bezels, zero nested box-in-box clutter):

1. **Developer & Merchant Interactive Gateway (`/`)**: Native-scroll architectural grid uniting a full-width live hardware hero stage (webhook -> 3D anodized virtual card -> buyer receipt), an interactive offline `POST /api/preflight` studio, a Clerk-style 45-degree chamfered `#131316` obsidian hardware stage housing a 3D mouse-tilting flippable virtual card + live 5-6 account amortization calculator, and a clean 4-repo open-source ledger.
2. **Zero-Watermark Buyer Redemption Workbench (`/r/:token`, `/redeem`)**: Immediate full-bleed `52:48` architectural diptych with zero marketing banner, uncluttered topbar + dedicated demo-only sub-ribbon (hidden in production), cursor-tracked 3D card flip & Swiss observatory verification dial, and full `zh-CN / en / ru / es` localization across `Pure Gallery`, `Swiss Ticket`, and `Obsidian Vault` skins.

Three-source cross-pollination:
- **Source A (Spatial Grid — Attio)**: Full-bleed `1px` cool-slate `#E4E7EC` hairlines, `#FFFFFF` vs `#FAFAFB` (`1.7%` cool luminance contrast), `10x10px` subtle dot-matrix accents, and `8px` optical hero louvers with `Nested Box Depth <= 1`.
- **Source B (Surface Optics — Clerk x ElevenLabs)**: `0.5px` optical micro-rings (`0 0 0 0.5px rgba(15,23,42,0.14)`), 4-layer cool steel-blue ambient shadows (`rgba(34,42,53,0.05)`), satin obsidian primary buttons with top-center dome sheen (`#23252B -> #111216`, no jarring blue hover blobs), and `#131316 / #212126` dark hardware panels with `2.5%` dual inner specular lips.
- **Source C (Kinetic Physics)**: Asymmetric `55ms` mechanical press bottom-out paired with `260ms` elastic spring release, dual-arrow seamless relay on primary CTAs, continuous Hooke-spring sliding pills (`translate3d`), and `tabular-nums` live figures.

## Colors

Cool CIE-Lab-inspired gallery white neutrals (zero yellow/beige cast), deep obsidian ink (`#0A0B0E`), dark hardware chassis (`#131316` / `#212126`), WCAG AA status tones, and restrained electric cobalt (`#1D4ED8`) strictly for focus beams and micro-indicators.

```yaml
colors:
  primary: "#0A0B0E"
  secondary: "#525866"
  tertiary: "#1D4ED8"
  on-primary: "#FFFFFF"
  on-secondary: "#FFFFFF"
  error: "#BE123C"
  light:
    surface: "#FFFFFF"
    stage: "#FAFAFB"
    well: "#F4F5F7"
    hairline: "#E4E7EC"
    on-surface: "#0A0B0E"
    on-surface-secondary: "#525866"
    on-surface-muted: "#606A78"
    accent-soft: "#EFF6FF"
    ok: "#0B665F"
    ok-soft: "#EEFBF8"
    warn: "#9A4209"
    warn-soft: "#FDF4E7"
    err: "#BE123C"
    err-soft: "#FFF1F2"
  dark:
    chassis: "#131316"
    card: "#212126"
    well: "#0B0C10"
    hairline: "#2E3038"
    on-surface: "#F4F5F7"
    on-surface-secondary: "#A1A6B4"
```

## Typography

Strictly locked to **2 font families** across all 4 languages (`zh-CN`, `en`, `ru`, `es`) — zero condensed decorative serifs: `Inter, Noto Sans SC` for architectural display and 3-step body scale (`20px / 15px / 13px`), paired with `JetBrains Mono, Noto Sans SC` (`tabular-nums`) for PANs, voucher tokens, JSON payloads, and live cost metrics.

```yaml
typography:
  display-hero:
    fontFamily: "Inter, Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
    fontSize: 56px
    fontWeight: 650
    lineHeight: 1.06
    letterSpacing: -0.035em
  display-section:
    fontFamily: "Inter, Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
    fontSize: 36px
    fontWeight: 620
    lineHeight: 1.14
    letterSpacing: -0.028em
  heading:
    fontFamily: "Inter, Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.02em
  body:
    fontFamily: "Inter, Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
    fontSize: 15px
    fontWeight: 420
    lineHeight: 1.62
    letterSpacing: 0em
  caption:
    fontFamily: "Inter, Noto Sans SC, PingFang SC, Microsoft YaHei, sans-serif"
    fontSize: 13px
    fontWeight: 460
    lineHeight: 1.48
    letterSpacing: 0em
  mono:
    fontFamily: "JetBrains Mono, Noto Sans SC, PingFang SC, Microsoft YaHei, monospace"
    fontSize: 13px
    fontWeight: 480
    lineHeight: 1.5
    letterSpacing: 0.01em
    fontFeature: "'tnum' 1"
```

## Spacing & Layout

Consistent spacing grid across `1240px` architectural landing sections and full-bleed `52:48` redemption diptychs, collapsing cleanly with `>= 44px` mobile tap targets and `0px` horizontal overflow across `1920x1080`, `1440x900`, `1366x768`, and `390x844`.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  grid-max: 1240px
  touch-min: 44px
```

## Shapes

Precision hardware radii: `6px` for segmented pills and inline chips, `9px` for primary/secondary tactile controls and inputs, `14px-16px` for 3D virtual cards and hardware panels, `16px` for top-layer `<dialog>` sheets.

```yaml
rounded:
  xs: 4px
  sm: 6px
  md: 9px
  lg: 14px
  xl: 16px
  full: 9999px
```

## Motion

Asymmetric press/release physics and discrete top-layer entry/exit rules (`prefers-reduced-motion: reduce` honored automatically).

```yaml
motion:
  press:
    duration: 55ms
    delay: 0ms
    timingFunction: "cubic-bezier(0.2, 0, 0, 1)"
  rebound:
    duration: 260ms
    delay: 0ms
    timingFunction: "cubic-bezier(0.22, 1, 0.36, 1)"
  dome-in:
    duration: 50ms
    delay: 0ms
    timingFunction: "ease-out"
  dome-out:
    duration: 280ms
    delay: 0ms
    timingFunction: "cubic-bezier(0.2, 0, 0, 1)"
  arrow-relay:
    duration: 300ms
    delay: 0ms
    timingFunction: "cubic-bezier(0.4, 0.36, 0, 1)"
```

## Components

Core interactive primitives shared across the developer gateway and white-label buyer redemption portal.

```yaml
components:
  gallery-canvas:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.on-surface}"
  hardware-chassis:
    backgroundColor: "{colors.dark.chassis}"
    textColor: "{colors.dark.on-surface}"
  hardware-panel:
    backgroundColor: "{colors.dark.card}"
    textColor: "{colors.dark.on-surface}"
    rounded: "{rounded.xl}"
    padding: "{spacing.lg}"
  hairline-divider:
    backgroundColor: "{colors.light.hairline}"
    height: 1px
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    height: "{spacing.touch-min}"
    padding: "{spacing.md}"
  button-secondary:
    backgroundColor: "{colors.light.surface}"
    textColor: "{colors.light.on-surface}"
    rounded: "{rounded.md}"
    height: "{spacing.touch-min}"
    padding: "{spacing.md}"
  input-well:
    backgroundColor: "{colors.light.stage}"
    textColor: "{colors.light.on-surface}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
  segmented-track:
    backgroundColor: "{colors.light.well}"
    textColor: "{colors.light.on-surface-secondary}"
    rounded: "{rounded.md}"
    padding: "{spacing.xs}"
  status-ok:
    backgroundColor: "{colors.light.ok-soft}"
    textColor: "{colors.light.ok}"
    rounded: "{rounded.sm}"
  status-warn:
    backgroundColor: "{colors.light.warn-soft}"
    textColor: "{colors.light.warn}"
    rounded: "{rounded.sm}"
  hardware-well:
    backgroundColor: "{colors.dark.well}"
    textColor: "{colors.dark.on-surface-secondary}"
    rounded: "{rounded.md}"
  hardware-divider:
    backgroundColor: "{colors.dark.hairline}"
    height: 1px
  muted-note:
    backgroundColor: "{colors.light.accent-soft}"
    textColor: "{colors.light.on-surface-muted}"
    rounded: "{rounded.sm}"
  status-err:
    backgroundColor: "{colors.light.err-soft}"
    textColor: "{colors.light.err}"
    rounded: "{rounded.sm}"
```

## Do's and Don'ts

- **Do** anchor light sections in `#FFFFFF` / `#FAFAFB` with `1px` `#E4E7EC` hairlines and transition cleanly into full-bleed `#131316` obsidian hardware stages via 45-degree `R=8px` SVG chamfers.
- **Do** keep primary obsidian buttons strictly monochrome with subtle top-dome luminance shift and dual-arrow relay; keep secondary white buttons crisp with `0.5px` optical micro-rings and subtle cool steel-blue contact shadows.
- **Do** keep top navigation uncluttered across all 4 languages by placing demo-only voucher switchers in a dedicated sub-ribbon hidden when `SEED_DEMO=false`.
- **Don't** place generic AI room photographs behind floating white form cards, or mix condensed decorative serif fonts into technical interfaces.
- **Don't** leak any upstream/internal brand string in production white-label views or error messages, and never ship `transition: all`.
