# PlanF Design System (`DESIGN.md`)

Adapted from Wise's Scandinavian fintech design language (`wise/DESIGN.md`), extended for seamless Light & Dark mode via CSS `color-scheme: light dark` and `light-dark()`.

## Color Palette

| Token | Light Mode | Dark Mode | Role |
|---|---|---|---|
| `--color-primary` | `#9fe870` | `#9fe870` | Signature lime-green primary action & Safe-to-Spend highlight |
| `--color-primary-hover` | `#8be055` | `#b5f08e` | Primary button hover |
| `--color-on-primary` | `#0e0f0c` | `#0e0f0c` | High-contrast ink on lime-green primary surfaces |
| `--color-primary-subtle` | `#e2f6d5` | `#1c2d14` | Soft green callout / active pill tint |
| `--color-canvas` | `#f6f8f5` | `#0d100c` | Page background canvas |
| `--color-surface` | `#ffffff` | `#151a14` | Elevated cards, modals, sidebar |
| `--color-surface-subtle` | `#eef1ec` | `#1e251c` | Secondary buttons, table headers, input backgrounds |
| `--color-border` | `#dde2da` | `#283126` | Hairline 1px borders |
| `--color-ink` | `#0e0f0c` | `#f0f4ee` | Primary text & numerical values |
| `--color-ink-secondary` | `#454745` | `#a4afa0` | Secondary body copy & labels |
| `--color-ink-muted` | `#747872` | `#758072` | Captions, metadata, placeholders |
| `--color-positive` | `#1b8a3b` | `#4ade80` | Income, paid status, healthy cashflow |
| `--color-positive-bg` | `#e6f7ec` | `#122b1b` | Positive badge surface |
| `--color-warning` | `#b86700` | `#fbbf24` | Tight budget, due soon (< 7 days) |
| `--color-warning-bg` | `#fef5dc` | `#2e240e` | Warning badge surface |
| `--color-negative` | `#c8282f` | `#f87171` | Expense, overdue liability, deficit alert |
| `--color-negative-bg` | `#fdeaea` | `#311415` | Negative badge surface |

## Typography
- **Font Family**: `Plus Jakarta Sans` (display/headings) & `Inter` (UI/body), with `font-variant-numeric: tabular-nums` enforced on all currency figures, percentages, and dates.
- **No Violet / Purple**: Zero purple gradients, zero glassmorphism blobs, zero AI-slop glows.
- **Hierarchy**: Crisp weight contrast (`600`/`700` headings, `400`/`500` body, `700` tabular currency figures).

## Radius & Elevation
- Cards: `16px` (`rounded-2xl`), 1px solid `--color-border`, flat clean elevation.
- Primary Buttons: `9999px` (`rounded-full`) pill or `12px` (`rounded-xl`) compact action buttons.
- Inputs & Selects: `12px` (`rounded-xl`), clear focus ring using `--color-ink-deep` / `--color-primary`.
- Spacing: Consistent 24px (`p-6`) card padding, 20–24px grid gaps, equal left & right content edges.
