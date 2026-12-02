# IntelliResume — Design System

Extracted verbatim from the Stitch project **`projects/9828261100886760503`** (“IntelliResume AI Job Copilot”) on 2026-11-30, from the generated screen HTML/CSS of:

| Screen | Stitch title | Route |
| --- | --- | --- |
| Landing | IntelliResume — AI Career Copilot (Interactive Scroll & Motion) | `/` |
| Sign In | IntelliResume — Sign In | `/login` |
| Create Account | IntelliResume — Create Account | `/register` |
| All Jobs | IntelliResume — All Jobs Listed (/jobs) | `/jobs` |
| Matched Jobs + Copilot | IntelliResume — Matched Jobs & Career Copilot | `/matched-jobs` |
| Profile | IntelliResume — User Profile & Resume Management | `/profile` |

Every token below is copied from the `tailwind.config` blocks embedded in those screens and from the project `designMd`. Tokens are implemented in [`src/index.css`](src/index.css) via Tailwind v4 `@theme`.

---

## 1. Colour

### 1.1 Surface hierarchy (dark canvas)

Elevation rises by **luminance step + hairline**, never by heavy shadow.

| Token | Hex | Utility | Role |
| --- | --- | --- | --- |
| `ink` | `#000000` | `bg-ink` | Landing page base canvas |
| `surface-pure` | `#050505` | `bg-surface-pure` | Landing marquee / footer wells |
| `surface-card` | `#0c0d10` | `bg-surface-card` | Landing bento cards |
| `surface-card-hover` | `#131419` | `bg-surface-card-hover` | Landing card hover |
| `surface-elevated` | `#181920` | `bg-surface-elevated` | Landing elevated chips |
| `surface-container-lowest` | `#0e0e13` | `bg-surface-container-lowest` | App page canvas, input wells, header tint |
| `surface` / `surface-dim` | `#131318` | `bg-surface` | Base app background |
| `surface-container-low` | `#1b1b20` | `bg-surface-container-low` | Default card surface |
| `surface-container` | `#1f1f25` | `bg-surface-container` | Inset panels, chips, hover of cards |
| `surface-container-high` | `#2a292f` | `bg-surface-container-high` | Controls, secondary buttons, borders |
| `surface-container-highest` | `#35343a` | `bg-surface-container-highest` | Active control, strongest chip |
| `surface-bright` | `#39383e` | `bg-surface-bright` | Hover of strongest controls |

### 1.2 Foreground

| Token | Hex | Utility | Role |
| --- | --- | --- | --- |
| `on-surface` | `#e4e1e9` | `text-on-surface` | Primary text |
| `on-surface-variant` | `#cac3d8` | `text-on-surface-variant` | Secondary text |
| `outline` | `#938ea2` | `text-outline` | Tertiary text, placeholders, labels |
| `outline-variant` | `#484456` | `text-outline-variant` | Disabled / structural glyphs |
| `text-muted` | `#8e8e9f` | `text-text-muted` | Landing body copy |
| `text-subtle` | `#b0afc0` | `text-text-subtle` | Landing supporting copy |

### 1.3 Brand

| Token | Hex | Utility | Role |
| --- | --- | --- | --- |
| `brand` | `#cbbeff` | `text-brand` / `bg-brand` | Lavender accent text, avatar, active rail |
| `brand-fixed` | `#e7deff` | `text-brand-fixed` | Emphasised inline values on violet fills |
| `brand-strong` | `#774dff` | `bg-brand-strong` | **Primary action fill** (“primary-container”) |
| `brand-bright` | `#906aff` | `bg-brand-bright` | Landing secondary glow stop |
| `brand-deep` | `#6435eb` | `bg-brand-deep` | Gradient mid-stop / inverse primary |
| `on-brand` | `#340098` | `text-on-brand` | Text on lavender fill |
| `on-brand-container` | `#faf4ff` | `text-on-brand-container` | Text on `#774dff` fill |
| `secondary` | `#cfbdff` | `text-secondary` | Mid-tier match, signal accent |
| `secondary-container` | `#5127ad` | `bg-secondary-container` | Deep violet pill (source/ATS active) |
| `on-secondary-container` | `#bfa8ff` | `text-on-secondary-container` | Text on deep violet |
| `tertiary` | `#ccbeff` | `text-tertiary` | Copilot/telemetry accent |

### 1.4 Semantic status

| Token | Hex / value | Role |
| --- | --- | --- |
| `success` | `#34d399` | Live node health, verified state |
| `warning` | `#fbbf24` | “Moderate” password strength, soft warnings |
| `error` | `#ffb4ab` | Error glyph on dark |
| `error-container` | `#93000a` | Error banner fill |
| `on-error-container` | `#ffdad6` | Error banner text |
| `info` | `#7bd0ff` | Telemetry info glyph |

**Match-score scale (from the Matched Jobs screen):**

- `≥ 90 %` → `text-brand` (`#cbbeff`) ring + `shadow-glow`, label “High Confidence”
- `75–89 %` → `text-secondary` (`#cfbdff`)
- `50–74 %` → `text-tertiary` (`#ccbeff`)
- `< 50 %` → `text-outline` (`#938ea2`)

**Skill chips:** matched `bg-brand-strong/20 text-brand-fixed`; missing `bg-surface-container-high text-on-surface-variant` prefixed with `+`.

**Region tags:** India 🇮🇳 `bg-surface-container-high text-on-surface`; Global remote 🌐 `bg-surface-container-high text-tertiary`.

**ATS source pills:** active = `bg-secondary-container text-on-secondary-container shadow-glow-soft`; idle = `bg-surface-container text-on-surface-variant`; in-card = `text-outline-variant uppercase` micro-label (matched feed) or `bg-surface-container-high text-brand` with a 6 px `bg-brand` dot (`/jobs`).

### 1.5 Hairlines & glass

- Structural border: `rgba(255,255,255,0.06)` on app cards, `rgba(255,255,255,0.08)` on landing cards.
- Hover border: `rgba(119,77,255,0.32)` (app) → `rgba(119,77,255,0.40)` (landing).
- Dividers: `bg-outline-variant/30`, `divide-surface-container-high/40`.
- Header: `bg-surface/85` + `backdrop-blur-xl` + `shadow-header`.
- Landing capsule: `rgba(12,13,17,0.85)` + `blur(20px)` + `1px rgba(255,255,255,0.10)`.

---

## 2. Typography

Two families, exactly as loaded by every Stitch screen:

- **Space Grotesk** — display, headlines, titles, labels (geometric, tight).
- **Plus Jakarta Sans** — body copy, inputs (humanist, legible at 12–16 px).
- **JetBrains Mono** — metrics, cosine similarity, dimensions, timestamps, `⌘ Enter`.

| Token | Family | Size / Line / Tracking / Weight | Utility |
| --- | --- | --- | --- |
| `headline-xl` | Space Grotesk | 56 / 64 / −0.03em / 700 | `text-headline-xl` |
| `headline-xl-mobile` | Space Grotesk | 36 / 44 / −0.02em / 700 | `text-headline-xl-mobile` |
| `headline-lg` | Space Grotesk | 40 / 48 / −0.025em / 700 | `text-headline-lg` |
| `headline-lg-mobile` | Space Grotesk | 28 / 36 / −0.02em / 700 | `text-headline-lg-mobile` |
| `headline-md` | Space Grotesk | 28 / 36 / −0.02em / 600 | `text-headline-md` |
| `headline-sm` | Space Grotesk | 22 / 30 / −0.015em / 600 | `text-headline-sm` |
| `title-md` | Space Grotesk | 18 / 26 / −0.01em / 600 | `text-title-md` |
| `title-sm` | Space Grotesk | 15 / 22 / −0.005em / 600 | `text-title-sm` |
| `body-lg` | Plus Jakarta Sans | 16 / 26 / −0.005em / 400 | `text-body-lg` |
| `body-md` | Plus Jakarta Sans | 14 / 22 / 0 / 400 | `text-body-md` |
| `body-sm` | Plus Jakarta Sans | 12 / 18 / 0 / 400 | `text-body-sm` |
| `label-md` | Space Grotesk | 12 / 16 / 0.04em / 600 | `text-label-md` |
| `label-sm` | Space Grotesk | 10 / 14 / 0.06em / 700 | `text-label-sm` |

Landing-only display sizes use the same family at **700–800** with `tracking-tight` and `leading-[1.12]`, ranging `text-4xl → text-7xl`.

Rules:
1. Never letterspace headlines positively; negative tracking is the signature cadence.
2. Eyebrow labels are always `uppercase` + `tracking-widest` + `label-sm`.
3. Numeric telemetry uses `font-mono` (`JetBrains Mono`) and sits right-aligned.

---

## 3. Radii

From the Stitch `borderRadius` override: `DEFAULT 1rem`, `lg 2rem`, `xl 3rem`, `full 9999px`; Tailwind defaults retained for `2xl` (1rem) and `3xl` (1.5rem).

| Value | Utility | Applied to |
| --- | --- | --- |
| 4 px | `rounded-sm` | Micro tags |
| 12 px | `rounded-md` | Tiny inline chips |
| 16 px (`2xl`/`DEFAULT`) | `rounded-2xl` | Job cards, list rows, inputs (“rounded-DEFAULT”) |
| 24 px (`3xl`) | `rounded-3xl` | Copilot panel, workspace showcase |
| 32 px (`lg`) | `rounded-lg` | Page-level bento cards, banner, dropzone |
| 48 px (`xl`) | `rounded-xl` | Auth split cards, hero showcase |
| 9999 px | `rounded-full` | **All** buttons, inputs inside forms, pills, badges, avatars |

Shape language: **rectilinear content blocks** (16–48 px) opposed to **pill-shaped interaction** (9999 px). This contrast is the core of the system — never give a button a 16 px radius.

---

## 4. Elevation & glow

| Token | Value | Use |
| --- | --- | --- |
| `shadow-card` | `0 8px 32px -8px rgba(0,0,0,0.7)` | Default card |
| `shadow-card-hover` | `0 16px 48px -8px rgba(119,77,255,0.25)` | Card hover |
| `shadow-panel` | `0 16px 40px rgba(0,0,0,0.85)` | Copilot panel |
| `shadow-panel-lg` | `0 24px 80px -15px rgba(0,0,0,0.95)` | Hero window |
| `shadow-glow` | `0 0 20px rgba(119,77,255,0.4)` | Primary CTA, active control |
| `shadow-glow-lg` | `0 0 32px rgba(119,77,255,0.6)` | CTA hover |
| `shadow-glow-soft` | `0 0 12px rgba(119,77,255,0.35)` | Nav active pill, filter pill |
| `shadow-selected` | `0 0 28px rgba(119,77,255,0.22)` | Selected job card |
| `shadow-header` | `0 1px 8px rgba(0,0,0,0.4)` | Sticky header |
| `shadow-inset` | `inset 0 1px 2px rgba(0,0,0,0.45)` | Input wells, inset panels |

Ambient auroras: blurred (`blur-[120px]–[160px]`) radial violet blobs at `bg-brand-strong/10–20` and `bg-secondary-container/10–15`, absolutely positioned behind content, `pointer-events-none`.

---

## 5. Component states

### Buttons

| Variant | Rest | Hover | Active |
| --- | --- | --- | --- |
| **Primary** | `bg-brand-strong text-on-brand-container` + `shadow-glow` | `bg-brand-strong/90`, `shadow-glow-lg`, `-translate-y-0.5` | `scale-[0.98]` |
| **Primary (landing)** | `linear-gradient(135deg,#774dff,#6025fa)` + inner top highlight | glow to `0 0 38px`, `translateY(-1px) scale(1.02)` | `scale(0.98)` |
| **Secondary** | `bg-surface-container-high text-on-surface` | `bg-surface-bright` | `scale-[0.98]` |
| **Tertiary / quiet** | `bg-surface-container-low text-on-surface` | `bg-surface-container-high` | — |
| **Ghost** | `text-on-surface-variant` | `text-on-surface` + `bg-surface-container-high` | — |
| **Destructive** | `text-error` | `bg-error/10` | — |
| Disabled | `opacity-60`, no pointer, no transform | — | — |

### Inputs

- Rest: `bg-surface-container-lowest` (auth/profile) or `bg-surface-container-high/60` (sign-in pill inputs), `rounded-full` in forms, `rounded-2xl` in profile, `shadow-inset`, text `on-surface`, placeholder `outline/60`.
- Focus: `bg-surface-container-high` + `ring-2 ring-brand/60` **or** `shadow-[0_0_20px_rgba(119,77,255,0.4)]` for pill inputs. Focus ring is always violet, never neutral.
- Read-only: `bg-surface-container-lowest/60 text-on-surface-variant cursor-not-allowed` + trailing lock glyph.

### Match badges / pills

- Pill height 20–28 px, `rounded-full`, `label-sm`/`label-md`.
- High match: `bg-brand-strong/25 text-brand-fixed shadow-glow-soft`.
- Idle chip: `bg-surface-container-high text-on-surface-variant`.
- Salary chip: `bg-secondary-container/40 text-on-secondary-container`.
- Timestamp chip: `bg-surface-container-lowest text-outline`.

### Cards

- Rest: `bg-surface-container-low` + hairline + `shadow-card`.
- Hover: `bg-surface-container`, border → violet `/32`, `shadow-card-hover`, `translate-y-[-4px]` (marketing cards only; app cards keep position and only glow).
- Selected (matched jobs): `bg-surface-container` + `shadow-selected` + **1.5 px violet left rail** (`bg-gradient-to-b from-brand via-brand-strong to-secondary`).

### Toggles / segmented selectors

- Track: `bg-surface-container-lowest p-1 rounded-full` (auth) or `p-1.5 rounded-2xl` (profile).
- Active thumb: `bg-brand-strong text-on-brand-container shadow-glow-soft`, animated with a shared `layoutId` so the pill slides.
- Checkbox: 20 px square, 4 px radius, `bg-surface-container` → checked `bg-brand-strong` with `on-brand-container` check.

---

## 6. Motion

Easing is always `cubic-bezier(0.16, 1, 0.3, 1)` (the Outcrowd reveal curve). Durations: `0.35s` micro, `0.5–0.6s` entrance, `0.85s` scroll reveal. Springs use `stiffness: 260 / damping: 26`.

| Surface | Behaviour |
| --- | --- |
| Landing hero | staggered mount: badge → headline → subtext → CTAs → trust strip (0.08 s apart) |
| Landing bento | `whileInView` `{ once: true, amount: 0.2 }`, 0.08 s stagger, hover `y: -4` |
| Hero showcase | scroll-linked `useScroll` + `useTransform` scale `1 → 1.04`, `y: 0 → -24`, opacity fade |
| Auth cards | `opacity 0 / y 16` → `opacity 1 / y 0`; errors shake `x: [0,-8,8,-6,6,0]` |
| Job lists | `AnimatePresence` + staggered `y 12 → 0` per item; accordion `height: auto` |
| Copilot | bubbles rise `y 8 → 0`; typing indicator three bouncing dots |
| Profile | dropzone scale `1.02` + border pulse while dragging; skill pills stagger in after parse |
| Global | `<MotionConfig reducedMotion="user">` + CSS `prefers-reduced-motion` overrides |

---

## 7. Layout grid

- 12-column grid, 8 px/4 px baseline unit.
- Desktop ≥ 1200 px: `gutter` 24 px, `margin` 48 px, shell max-width 1280–1360 px.
- Tablet 768–1199 px: 8 columns, 20 px gutters, 32 px margins.
- Mobile < 768 px: 4 columns, 12 px gutters, 16 px margins.
- Split screens use `7 / 5` columns (jobs ↔ copilot) and `5 / 7` (auth telemetry ↔ form, profile form ↔ resume).
- Spacing scale: `space-xs` 4, `space-sm` 8, `space-md` 16, `space-lg` 24, `space-xl` 40 px.

---

## 8. Dark / light

The generated screens are **dark-first** (`html.dark`, `bg-surface #131318`). The project `designMd` documents a light counter-palette (`surface #faf8ff`, hairline `rgba(226,232,240,0.8)`) but no light screen was generated, so this implementation ships the dark theme only and keeps every token in `@theme` so a light variant can be added by remapping the `--color-*` values.
