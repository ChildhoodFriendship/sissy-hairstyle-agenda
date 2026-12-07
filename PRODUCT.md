# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The confirmed authorized users are the salon owner and the user who maintains the application. They use it as operators to manage salon work. Customer records are managed by these operators. No client-facing account role is evidenced in the current routes or workflows; treating customers as non-login users is an inference from the current product and access statement, not a promise about future scope.

## Product Purpose

Sissy Hairstyle Agenda is an Italian-language web application for managing a salon's appointments, client directory, employee roster, daily work schedules, services, salon preferences, and reminder templates. The user has explicitly clarified that this is a real operational tool, not a demo. A successful redesign should make frequent operator tasks easier to scan and complete without changing their business behavior.

## Positioning

The application is a private salon-operations workspace for the salon owner and the user. It is not a public customer booking site. This positioning is based on the user's explicit access-scope statement and the current operator-facing interface.

## Operating Context

Operators use the authenticated browser application to review a selected day's appointments, assign staff, manage contacts and settings, and prepare WhatsApp reminders. A reminder is a link/message prepared for the operator to review and send manually; the application does not send it automatically. Visible application copy is Italian.

## Capabilities and Constraints

The current application includes Agenda, Clienti, Dipendenti, and Impostazioni screens; appointment creation and editing; recurring appointment materialization; shift editing; client import from vCard; service and reminder-template settings; light/dark theme preference; and authenticated Supabase-backed records when the target project is configured.

Preserve existing appointment, client, employee, schedule, validation, authentication, authorization, repository, API, and localization behavior. Do not modify database schema/migrations, RLS/grants, Auth configuration, Edge Functions, integrations, or deployment as part of this visual redesign. Repository documentation does not prove live provider configuration or delivery state. Keep consent-gated WhatsApp preparation explicitly user-mediated.

## Brand Commitments

Use the existing product name, Sissy Hairstyle Agenda. The user asks for the level of finish associated with Apple's design philosophy as a craft reference, not a request to copy Apple logos, assets, or interfaces. The interface should have its own personality and must not become cold or empty. Preserve the original warm-neutral and burgundy/rose palette documented in `docs/design/ORIGINAL-PALETTE.md`; visual redesigns may refine its application but must not replace it with a new brand palette.

## Evidence on Hand

The repository's `README.md`, `AGENTS.md`, `SCHEMA.md`, and `docs/wiki/` document the application and its verified local workflows. Existing source and local assets are evidence of implemented UI. No verified salon photography, public marketing claims, ratings, addresses, or brand kit were supplied; do not invent them.

## Product Principles

- Prioritize clarity and speed for operators doing repeated daily work.
- Preserve the meaning and history of appointments and salon records.
- Make consequential actions and their results unmistakable.
- Keep customer messaging consent-gated and manually reviewed/sent.
- State only product and provider behavior supported by evidence.

## Accessibility & Inclusion

The user requires responsive and accessible interactions, including reduced-motion support. The existing project documents keyboard-visible focus and 44 px touch targets on supported touch layouts. No formal WCAG conformance target has been specified; retain and improve semantic controls, keyboard access, contrast, readable sizing, and reduced-motion behavior without claiming certification.
