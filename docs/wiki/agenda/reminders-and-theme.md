---
title: "WhatsApp Reminders and Themes"
status: active
role: frontend
navigation:
  - type: module
    id: agenda
    name: "Agenda"
  - type: section
    id: reminders-and-theme
    name: "WhatsApp reminders and themes"
source:
  technology: angular
  references:
    - part: component
      path: src/app/components/dashboard/dashboard.ts
    - part: stylesheet
      path: src/app/components/dashboard/dashboard.css
    - part: stylesheet
      path: src/app/components/dashboard/dashboard-agenda.css
    - part: stylesheet
      path: src/app/components/dashboard/dashboard-directory.css
    - part: stylesheet
      path: src/app/components/dashboard/dashboard-overlays.css
    - part: component
      path: src/app/components/login/login.ts
    - part: component
      path: src/app/components/login/forgot-password.ts
    - part: stylesheet
      path: src/app/components/login/forgot-password.css
    - part: stylesheet
      path: src/styles.css
    - part: other
      path: src/app/library/theme.ts
    - part: model
      path: src/app/library/models.ts
    - part: other
      path: src/app/library/domain-utils.ts
    - part: resource
      path: public/assets/whatsapp.svg
---

## Short Description

This section documents consent-gated WhatsApp reminder link preparation and the application's browser-persisted, dark-first light and dark appearance choice.

## Description

This section describes two dashboard behaviors: preparing a WhatsApp URL containing a rendered message, and toggling the visual theme. The application does not send WhatsApp messages itself. The operator reviews and sends the prepared message in WhatsApp. The selected theme is stored in the browser under `sissy-agenda-theme`; a first visit defaults to dark unless a saved light choice exists. Shared palette, typography, and motion tokens are defined in `src/styles.css` without external font or animation dependencies. The dashboard's active, encapsulated component stylesheets are `dashboard.css`, `dashboard-agenda.css`, `dashboard-directory.css`, and `dashboard-overlays.css`, loaded in that order. The shared palette has been restored to the original warm neutrals and restrained burgundy/rose accents, with layout and interaction styling retained. Login and recovery use the same palette and editorial type through dedicated component stylesheets; confirmation and work-hours controls also consume shared theme tokens through separately authored styles. Runtime visual consistency has not been browser-verified.

## Functional Characteristics

- Does not show a reminder counter or a pending-reminder card: the previous calculation counted consented appointments for the next day but could not track whether a message was prepared or sent. The appointment's WhatsApp action is icon-only in its expanded card and retains an accessible name.
- Opens a `wa.me` link only when consent is recorded on the appointment and the saved phone number is valid for the Italian destination. If consent is absent, the action is disabled; if the saved prefix is invalid, a notice appears without opening WhatsApp.
- Uses the local `public/assets/whatsapp.svg` icon for the action. The icon glyph is from Simple Icons (CC0 1.0); WhatsApp remains a third-party trademark.
- Generates message text from the configured template using `nome`, `data`, `ora`, `servizio`, and `salone` placeholders. The link opens in a new tab with the text URL-encoded.
- Does not send the message, verify WhatsApp delivery, or schedule automatic delivery.
- Configures light or dark mode with the login or dashboard theme control and stores the explicit choice in browser local storage. On initialization, the application reads `sissy-agenda-theme`; when no valid light choice is stored, it opens in dark mode. Storage failures do not prevent an in-session theme change, but can affect retention.
- Synchronizes the browser `theme-color` metadata with the selected light or dark theme; the PWA manifest retains its original neutral startup colors. The dashboard retains its native date and form controls in the selected color scheme.
- Shows operation feedback in dismissible toasts that auto-close after about three seconds; the browser-storage warning remains a separate persistent alert.

## Interfaces And Protocols

The operator opens a reminder from an appointment card. The browser opens `https://wa.me/<number>?text=<encoded message>` in a new tab with `noopener,noreferrer`. WhatsApp interaction and final sending occur outside the application. Theme selection is a local browser-storage interaction; no external service is involved.

## Dependencies And Relationships

Reminder preparation depends on the appointment's consent and saved phone number; it does not track delivery. Message rendering depends on the template in [Salon Settings](salon-settings.md). Appointment consent and client fields are described in [Appointment Management](appointments.md) and [Client Management](clients.md).

<!-- user-manual-it:start:reminders -->
### 5.5 Promemoria WhatsApp e tema

#### Preparare un promemoria

1. Verifica che il consenso WhatsApp sia registrato per l’appuntamento.
2. Nella scheda aperta dell’appuntamento scegli l’icona di WhatsApp. Se manca il consenso o il numero non è valido per la destinazione italiana, l’azione non apre il collegamento.
3. WhatsApp si apre con il testo precompilato. Rileggi il messaggio e invialo manualmente solo se corretto e autorizzato.

L’applicazione non invia messaggi, non verifica la consegna e non programma invii automatici. L’anteprima del testo nelle impostazioni è un esempio, non un invio.

#### Cambiare tema

Usa il controllo del tema per passare tra chiaro e scuro. La preferenza è conservata nel browser e non viene sincronizzata tra dispositivi; cancellando i dati locali del browser può andare persa.
<!-- user-manual-it:end:reminders -->
