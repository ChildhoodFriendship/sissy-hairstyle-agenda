---
title: "Client Management"
status: active
role: functional_module
navigation:
  - type: module
    id: agenda
    name: "Agenda"
  - type: page
    id: clients
    name: "Clienti"
source:
  technology: angular
  references:
    - part: component
      path: src/app/components/dashboard/dashboard.ts
    - part: model
      path: src/app/library/models.ts
    - part: other
      path: src/app/library/domain-utils.ts
    - part: other
      path: src/app/library/database-constraints.ts
    - part: other
      path: src/app/library/vcard-import.ts
    - part: repository
      path: src/app/api/supabase-agenda-repository.ts
    - part: other
      path: supabase/migrations/20261107000000_create_agenda_core.sql
    - part: other
      path: supabase/migrations/20261129170000_client_booking_recurrence.sql
    - part: other
      path: supabase/migrations/20261205130725_clients_optional_surname.sql
    - part: test
      path: src/app/api/supabase-agenda-repository-constraints.spec.ts
    - part: test
      path: src/app/library/vcard-import.spec.ts
    - part: test
      path: src/app/api/supabase-agenda-repository.spec.ts
    - part: test
      path: src/app/library/database-constraints.spec.ts
    - part: test
      path: src/app/components/dashboard/dashboard.spec.ts

---

## Short Description

This section documents the salon client directory, client details, WhatsApp-consent flag, and linking clients to appointments.

## Description

This section describes saved client contact records used by the dashboard. A client has a first name, optional surname, phone number, WhatsApp-consent flag, notes, and creation time. The application keeps first and last name fields and presents the available name parts in the directory. Records are loaded and saved through the configured repository; live persistence depends on the Supabase project and its policies being configured.

## Functional Characteristics

- Shows the clients screen under the **Clienti** heading with a name-or-phone search beside the add-client button; the controls use a bounded grid and stack full-width below 420 px to stay within page padding.
- Shows the directory card heading as **I tuoi clienti**.
- Shows the WhatsApp reminder consent checkbox with masculine wording: **Il cliente ha acconsentito a ricevere promemoria WhatsApp**.
- Shows saved clients in name order and filters the list by name or phone. The directory and add/edit phone field hide the Italian `+39` prefix; saved numbers retain their normalized form for matching and WhatsApp. Numbers with a different country code remain visible as stored rather than being mistaken for Italian numbers.
- Manages client records through a form requiring first name and a valid phone number; surname is optional. When present, each name part is trimmed and limited to 100 characters. Notes and WhatsApp consent are optional form values; adding a client from this screen always includes it in the directory. During a save, the form is made inert, its submit and close controls are disabled, and the submit label changes to **Salvataggio…**; concurrent submissions are ignored. Before writing, the repository checks the exact phone against Supabase; an existing number is reported inline with instructions to open the existing contact. A successful write updates the local directory immediately without relying on a full dashboard reload.
- Marks a client with an optional booking-recurrence preference: weekly with an ISO weekday (Monday = 1 through Sunday = 7), or monthly with a calendar day from 1 through 31. The chosen cadence and day appear in the directory; changing cadence requires choosing a day again, and clearing the checkbox removes the preference. This is a client note only and does not create appointments automatically. Ordinary client saves omit these optional columns, while saving a recurrence requires the client-recurrence migration; a missing migration is reported explicitly.
- Imports multiple contacts from a vCard (`.vcf`) export, including one created from an iPhone Contacts list. The browser reads the selected file locally and shows a review list; invalid records and duplicate phone numbers are marked and cannot be selected. A first name and phone are required, while a missing surname is stored as an empty string. Only the selected valid name parts and phone are sent to the repository insert. The client-table defaults in the repository's core migration provide the client ID, creation time, empty notes, and default `false` WhatsApp consent; none of these values is imported from the vCard. The VCF file itself, email addresses, postal addresses, photos, and WhatsApp consent are not imported. Owner-scoped phone uniqueness remains authoritative if a duplicate is created concurrently. The surname check change is defined in `20261205130725_clients_optional_surname.sql`; it must be applied to a target database before it can store an empty surname.
- Trims first name and enforces 1–100 characters; a non-empty surname is also limited to 100 characters, while an empty surname is accepted. The phone input is capped at 24 characters and passed through the existing phone normalizer; the database also checks that the trimmed stored value has 7–24 characters. An existing phone number is checked before writing. The database enforces `unique (owner_id, phone)` and remains authoritative if another request creates the same number concurrently; the resulting conflict is explained as an existing client, not as an appointment-time problem.
- Normalizes telephone numbers using `+39` as the country prefix. Explicit non-Italian prefixes (including `+30` and `0030`) are rejected when saving instead of being mistaken for Italian numbers; invalid numbers prevent saving. Pasted Italian prefixes are removed from the form field but restored on save. Existing records are not rewritten automatically.
- Shows whether WhatsApp consent is recorded and counts appointments linked to each client.
- Opens a new appointment form from a client row through an agenda-icon-only button with a client-specific accessible label, and pre-fills the selected client details.
- When a saved client is selected during appointment creation, pre-fills their contact data and consent state. The appointment consent checkbox is persisted on the appointment and controls whether its WhatsApp reminder action is enabled.
- Deletes a client only after confirmation in the top-aligned in-app dialog; the confirmation states that appointments remain in the agenda. Appointment records retain their own name and phone snapshot.

## Interfaces And Protocols

The operator searches, adds, edits, removes, or imports client records in the dashboard. A new client created here is included in the directory. For imports, the browser reads one or more selected vCard files locally, previews name/phone records, and sends only selected valid client fields through the configured repository; the source file and unrelated contact fields are not uploaded. The repository maps client fields and the optional recurrence preference to the Supabase `clients` table. Successful saves appear in a dismissible toast; duplicate-number and unconfirmed-save errors remain inline so the operator can check the directory before retrying. Appointment creation looks up a matching phone in Supabase before creating a new directory client, links a matching record when found, and inserts a related client only when the directory checkbox is selected and no match exists. With the checkbox cleared and no existing client selected or matched, the appointment is saved without a new client and with an empty `client_id`. Client, appointment, employee, schedule and service-list reads are paginated with an exact count, but the owner-scoped unique constraint remains authoritative for concurrent writes.

## Dependencies And Relationships

Clients are associated with appointments by client ID where available. Phone normalization is implemented in `normalizePhoneNumber`. The optional recurrence fields are stored on the owner-scoped client row and validated by the [client-recurrence migration](../../../supabase/migrations/20261129170000_client_booking_recurrence.sql); the migration does not modify RLS policies. The consent flag gates reminder preparation described in [WhatsApp Reminders and Themes](reminders-and-theme.md); appointment form behavior is described in [Appointment Management](appointments.md).

<!-- user-manual-it:start:clients -->
### 5.2 Clienti

La schermata **Clienti** contiene i contatti visibili nella rubrica. Puoi cercare per nome o telefono, vedere il consenso WhatsApp registrato e il numero di appuntamenti collegati.

#### Gestire la rubrica

1. Apri **Clienti** e scegli **Aggiungi cliente**.
2. Inserisci nome e telefono; il cognome è facoltativo. Aggiungi eventuali note e, se la cliente prenota con regolarità, seleziona **Cliente con prenotazione ricorrente**, scegli la frequenza e indica il giorno.
3. Usa **Modifica** per aggiornare un contatto. Per rimuoverlo, scegli **Elimina** e conferma nella finestra che appare in alto.
4. Per iniziare un appuntamento con i dati di una cliente, usa l’icona dell’agenda nella sua riga.

#### Importare contatti da iPhone

1. Nell’app **Contatti**, tieni premuta la lista da esportare e scegli **Esporta**. Includi nome e telefono; il cognome è facoltativo. Salva la vCard (`.vcf`) in **File**.
2. In Sissy Hairstyle Agenda apri **Clienti**, scegli **Importa contatti** e poi **Scegli file .vcf**.
3. Controlla l’anteprima, deseleziona le persone che non vuoi aggiungere e scegli **Importa selezionati**. I numeri già in rubrica, duplicati nel file e i record non validi sono segnalati e non vengono selezionati automaticamente.
4. Verifica i contatti aggiunti nella rubrica. L’importazione non trasferisce email, indirizzi o foto e non registra il consenso WhatsApp.

Il file vCard viene letto nel browser sul dispositivo. Nel database vengono inviati solo nome, eventuale cognome e telefono dei contatti selezionati; se un salvataggio fallisce, puoi correggere il problema e riprovare dalla stessa anteprima.

Inserisci il numero italiano senza prefisso `+39`: il prefisso non appare nel campo o nell’elenco, ma viene conservato nei dati. Numeri non validi o con un prefisso internazionale diverso non possono essere salvati. La cancellazione del contatto non elimina gli appuntamenti, che conservano i dati registrati al momento della prenotazione.

La ricorrenza è una preferenza informativa della cliente e non crea appuntamenti automaticamente. Per la frequenza settimanale scegli un giorno da lunedì a domenica; per quella mensile scegli un giorno da 1 a 31. Nei mesi che non contengono il giorno indicato, l’app non calcola né crea una data alternativa.
<!-- user-manual-it:end:clients -->
