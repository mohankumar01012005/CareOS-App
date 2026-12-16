---
name: "Warm Trust — CareOS"
description: "Calm, human, dignified mobile design system for family caregivers in small towns and villages in India, built for one-handed use, low-literacy clarity, and Devanagari support."
---

## Overview

**Warm Trust** is the design language for **CareOS**, a family caregiving Android app built for patients' families in small towns and villages in India. Designed specifically for the **Family Member / Family Caretaker** role on entry-level Android phones (360x800dp, 2GB RAM, 2G/3G networks), the interface feels calm, human, and dignified — never corporate, never clinical, and never cold.

Every screen prioritizes one-handed reachability, generous 48dp+ touch targets, plain English with helpful Hindi secondary labels (Devanagari), and redundant visual cues (**Icon + Text + Color** together on every status) so low-literacy and color-blind users can act with confidence.

### Strict Rules & Constraints
- **Light Mode Only:** Warm Cream canvas (`#FBF7F0`) with Pure White (`#FFFFFF`) cards. No dark mode.
- **No Gradients or Blur:** Flat design only. No blue gradients, no purple, and no glassmorphism (`backdrop-blur`).
- **Tactile Flatness:** Soft 12dp (`12px`) rounded corners and crisp 1dp (`1px`) Soft Sand (`#E6DED2`) borders. Shadows are reserved exclusively for Floating Action Buttons (FABs).
- **Icon + Text + Color:** Statuses never rely on color alone; every status badge, chip, and alert pairs a Material Symbol icon, plain text label, and semantic color.
- **Role-Based Clarity:** Designed strictly for the Family Member / Family Caretaker role. Controls they cannot use (editing medicines, inviting/removing members, changing document visibility) are hidden rather than disabled.

## Colors

The palette pairs **Deep Teal** (`#0F6B5C`) for primary actions and trust with **Warm Saffron** (`#E08A1E`) for completion highlights ("Given ✓") and important chips, resting on a **Warm Cream** (`#FBF7F0`) background and **Pure White** (`#FFFFFF`) surfaces. All foreground/background pairs meet or exceed WCAG AA contrast (4.5:1 for text, 3:1 for UI shapes).

```yaml
colors:
  primary: "#0F6B5C"
  on-primary: "#FFFFFF"
  primary-dark: "#0A4F44"
  on-primary-dark: "#FFFFFF"
  primary-container: "#E4F2EF"
  on-primary-container: "#0A4F44"
  accent: "#E08A1E"
  on-accent: "#1F2A2E"
  accent-container: "#FDF2E3"
  on-accent-container: "#7A4706"
  success: "#2E7D4F"
  on-success: "#FFFFFF"
  success-container: "#E7F4EC"
  on-success-container: "#1B5433"
  warning: "#D98A00"
  on-warning: "#1F2A2E"
  warning-container: "#FDF3DF"
  on-warning-container: "#7A4B00"
  critical: "#C0392B"
  on-critical: "#FFFFFF"
  critical-container: "#FBEAE8"
  on-critical-container: "#8F251B"
  background: "#FBF7F0"
  on-background: "#1F2A2E"
  surface: "#FFFFFF"
  on-surface: "#1F2A2E"
  surface-muted: "#F4EFE6"
  on-surface-muted: "#1F2A2E"
  text-secondary: "#5B6B70"
  border-sand: "#E6DED2"
```

## Typography

**Noto Sans** is used across all headline, body, and label roles for its crisp Latin legibility and native Devanagari script support (Hindi secondary labels). Base body text is `16px` (`16sp`), headings range `20px–24px`, and button labels are `16px` semibold. Containers grow vertically so the largest system font sizes never clip or overlap.

```yaml
typography:
  display-sm:
    fontFamily: "Noto Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.2px
  headline-lg:
    fontFamily: "Noto Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Noto Sans"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Noto Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Noto Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Noto Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Noto Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Noto Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  label-md:
    fontFamily: "Noto Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Noto Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

Designed for a `360x800dp` Android mobile viewport using a single-column fluid grid with `16px` page margins and a strict `4px`/`8px` spacing scale. Every interactive control maintains a minimum `48px` (`48dp`) height for comfortable one-handed thumb operation.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  touch: 48px
```

## Elevation & Depth

CareOS uses **low-contrast outlines** rather than drop shadows. Cards sit flat on the `#FBF7F0` Warm Cream background with `#FFFFFF` fill and a `1px` `#E6DED2` Soft Sand border. Only Floating Action Buttons (FABs) and bottom sheets use a subtle elevation shadow to separate from scrolling content.

## Shapes

Cards, inputs, and primary buttons use a friendly `12px` (`12dp`) corner radius (`rounded-md`). Chips, badges, and progress bars use `9999px` (`rounded-full`) pill geometry.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are immediate and lightweight to perform smoothly on 2GB RAM Android devices. Only `opacity`, `transform`, and `background-color` animate, respecting `prefers-reduced-motion`.

```yaml
motion:
  tap-feedback:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  sheet-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

- **Tone:** Warm, plain, respectful, and direct. Write for real families, not medical charts (e.g., "BP too high — rest & check again" instead of "Hypertensive reading detected").
- **Bilingual Support:** Pair primary English labels with concise Hindi Devanagari secondary labels where helpful (e.g., `Medicines / दवाइयाँ`, `Tasks / काम`, `Notes / नोट्स`).
- **Action Labels:** Use clear verbs (`Give ✓`, `Mark done`, `Save task`, `Record reading`).
- **Errors & Empty States:** Never show error codes. Use plain guidance with a single next action (`Something went wrong. Please try again.`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Avatar** → `@components/avatar.html` — `avatar-image`, `avatar-editable`
- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **List** → `@components/list.html` — `list-single`, `list-two-line`, `list-leading-icon`, `list-trailing-action`, `list-interactive`, `list-interactive-2`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Toast** → `@components/toast.html` — `toast-success`
