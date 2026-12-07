---
version: 1
slug: "src-app-components-dashboard-dashboard-ts"
primary_target: "src/app/components/dashboard/dashboard.ts"
related_targets: ["src/app/components/login/login.ts","src/app/components/login/forgot-password.ts","src/app/components/confirmation-dialog/confirmation-dialog.ts","src/app/components/work-hours-editor/work-hours-editor.ts"]
---

# Sissy Hairstyle Agenda — Surface Brief

## Scope and mode

Mode: Operate. This private browser workspace serves the salon owner and the application maintainer. Daily work centers on appointments, clients, employees, work schedules, settings, and consent-gated preparation of WhatsApp reminders. Cover login and recovery plus the authenticated agenda, directory, team, settings, forms, popovers, dialogs, loading/error/empty states, and mobile navigation. Preserve existing behavior and persistence boundaries; no database, Auth, API, or deployment changes.

## Audience and task

Operators need to scan a selected day, move between dates, identify staff and appointment state, make or edit bookings, and manage the directory and schedules with keyboard, pointer, or touch. The visible content remains Italian and comes from the application's real state. Do not invent salon details, customer records, delivery claims, or imagery. The product is operational, not a demo; optional synthetic-data tools remain available only as existing functionality.

## Direction contract

THESIS: Treat the agenda as a precise daily index for a working salon: the editorial language makes people, times, and actions easier to scan, without turning an operational tool into a fashion-magazine page or a KPI-card dashboard.

OWN-WORLD: Editoriale lookbook, grounded in the selected folio-and-schedule sketch. Use deep indigo for the navigation rail and key structure, a cool paper ground for long work sessions, vivid lime only for primary action/focus/selection, and coral only for meaningful alert states. Use a restrained system sans for controls and a measured editorial display face already present on the platform; tabular numerals for time. Flat ruled surfaces, compact status labels, clear native controls, and a distinct composed dark theme; no gradients, stock imagery, or ornament-only cards.

STORY: On entry, the operator understands the current work area, selected day, next available action, and appointment state. Date navigation, staff filtering, appointment expansion/editing, client lookup, schedule editing, preferences, and account recovery remain discoverable and behaviorally unchanged. WhatsApp is prepared only with recorded consent and is reviewed/sent manually by the operator.

FIRST VIEWPORT: Keep the familiar desktop side navigation and persistent theme control. In Agenda, place the title and primary booking action first, the native date controls directly below, then a folio-like date/count band and the staff-organized appointment surface with its existing filters, availability, and states. At tablet/mobile widths, retain a clear top bar, bottom navigation, one employee lane per horizontal snap, readable names, and 44px touch targets; never introduce page-level horizontal overflow. The signature move is the time-index rhythm: tabular time paired with a ruled appointment row, with the existing expand control revealing details in place.

FORM: Editoriale lookbook, chosen as option 2 of the 4 directions shown and confirmed by the user; seed:34e10e53a4d3762b. Build path: code-led; the selected HTML sketch is the first-viewport composition reference, adapted only where actual product state and controls require it.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Cross-surface reach and honest risk

Carry the same indigo/paper/lime roles, typography, focus treatment, and motion grammar through login/recovery, agenda, client and employee lists, settings, appointment forms, confirmation dialogs, and work-hours editing. Risk: a lookbook can become a decorative artifact; counter it with ordinary web navigation and controls, real state, compact scanning, explicit status text, and no fabricated showcase data. Decisions still open: final measured contrast, exact responsive breakpoints after browser review, and any material issues exposed by testing.
