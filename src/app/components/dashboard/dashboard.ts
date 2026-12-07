import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { WorkHoursEditor } from '../work-hours-editor/work-hours-editor';
import { ConfirmationDialog } from '../confirmation-dialog/confirmation-dialog';
import { DEFAULT_WORK_SLOTS, canScheduleAppointment, freeTimesForPerson, type DailyWorkSchedule } from '../../library/work-schedule';
import { appointmentRecurrenceDates, appointmentRecurrenceNextDate } from '../../library/appointment-recurrence';
import { it } from '../../../bundle/it';
import { AuthService } from '../../api/auth.service';
import { SupabaseAgendaRepository } from '../../api/supabase-agenda-repository';
import type { AppointmentBatchWriteEntry, AppointmentOverlapAcknowledgement } from '../../api/repositories';
import type { Appointment, Client, ClientRecurrence, ClientRecurrenceFrequency, Employee, SalonSettings } from '../../library/models';
import { DEFAULT_APPOINTMENT_DURATION_MINUTES, MAX_APPOINTMENT_DURATION_MINUTES, addMinutesToTime, appointmentDurationFromTimes, appointmentDurationMinutes, findAppointmentOverlaps, formatAppointmentTimeRange, isAppointmentSlotAtCapacity, normalizePhoneNumber, phoneForDisplay, renderMessageTemplate } from '../../library/domain-utils';
import { DATABASE_LIMITS, databaseConstraintMessage, isUniqueConstraintViolation, validateAppointmentDuration, validateAppointmentTime, validateName, validateOptionalName, validateServiceName, validateWorkSlots } from '../../library/database-constraints';
import { initialDarkMode, saveThemePreference, syncThemeColor } from '../../library/theme';
import { parseVCardContacts, type VCardContact } from '../../library/vcard-import';

const LEGACY_EMPLOYEE_ASSIGNMENT = '__legacy_employee_assignment__';

 type View = 'agenda' | 'clients' | 'employees' | 'settings';
type AgendaColumn = { id: string; name: string; appointments: Appointment[]; bookable: boolean; freeTimes: string[] };
type ShiftEditor = { name: string; schedule: DailyWorkSchedule };
type PendingConfirmation = { title: string; message: string; confirmLabel: string; dismissLabel?: string; action: () => Promise<void> };
type ContactImportStatus = 'ready' | 'duplicate' | 'invalid' | 'imported' | 'error';
type ContactImportRow = VCardContact & { id: number; rawPhone: string; selected: boolean; status: ContactImportStatus; message: string };
type AppointmentRecurrencePlan = { intervalWeeks: 1 | 2 | 3 | 4; untilDate: string };
type RecurrenceOverlapAcknowledgements = Record<string, AppointmentOverlapAcknowledgement[]>;
type RecurrenceOverlap = { appointment: Appointment; overlaps: Appointment[] };

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [FormsModule, WorkHoursEditor, ConfirmationDialog],
  template: `
    <div class="workspace" [class.dark]="darkMode()">
      <aside class="sidebar">
        <a class="brand" href="/agenda" (click)="$event.preventDefault(); navigateTo('agenda')"><span class="brand-mark">S</span><span class="brand-name"><strong>Sissy</strong><em>Hairstyle Agenda</em></span></a>

        <nav aria-label="Navigazione principale">
          <button [class.active]="view()==='agenda'" (click)="navigateTo('agenda')"><img [class.inverted]="darkMode()" src="/assets/agenda.svg" alt="" />Agenda</button>
          <button [class.active]="view()==='clients'" (click)="navigateTo('clients')"><img [class.inverted]="darkMode()" src="/assets/clients.svg" alt="" />Clienti</button>
          <button [class.active]="view()==='employees'" (click)="navigateTo('employees')"><img [class.inverted]="darkMode()" src="/assets/clients.svg" alt="" />Dipendenti</button>
          <button [class.active]="view()==='settings'" (click)="navigateTo('settings')"><img [class.inverted]="darkMode()" src="/assets/settings.svg" alt="" />Impostazioni</button>
        </nav>
        <div class="sidebar-bottom"><button class="logout" (click)="logout()"><span>Esci</span><img [class.inverted]="darkMode()" src="/assets/logout.svg" alt="" aria-hidden="true" /></button></div>
      </aside>
      <main class="main" tabindex="0">
        <header class="topbar"><div class="desktop-brand">{{ copy.appName }}</div><div class="mobile-brand"><span class="brand-mark">S</span><span>{{ copy.appName }}</span></div><button class="theme-toggle" type="button" [attr.aria-pressed]="darkMode()" (click)="toggleTheme()">{{ darkMode() ? 'Tema chiaro' : 'Tema scuro' }}</button><button class="mobile-logout" (click)="logout()">Esci</button></header>
        @if (storageWarning()) { <div class="notice warning" animate.enter="ui-fade-in" animate.leave="ui-fade-out" role="alert">{{ copy.common.legacyStorageWarning }}</div> }
        @if (notice()) { <div class="toast" animate.enter="ui-fade-in" animate.leave="ui-fade-out" role="status" aria-live="polite"><span>{{ notice() }}</span><button type="button" aria-label="Chiudi notifica" (click)="dismissNotice()"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" /></svg></button></div> }
        @if (pendingConfirmation(); as confirmation) {
          <app-confirmation-dialog animate.leave="confirmation-leave" [title]="confirmation.title" [message]="confirmation.message"
            [confirmLabel]="confirmation.confirmLabel" [dismissLabel]="confirmation.dismissLabel || copy.common.cancel" [dark]="darkMode()"
            (confirmed)="acceptConfirmation()" (dismissed)="dismissConfirmation()" />
        }
        @if (view()==='agenda') {
          <section class="page-heading" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><div><h1>{{ copy.agenda.title }}</h1></div><button class="primary new-button" (click)="openForm()">＋ <span>{{ copy.common.newAppointment }}</span></button></section>
          <section class="datebar" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><button class="icon-button previous-day" (click)="shiftDate(-1)" aria-label="Giorno precedente"><img class="date-arrow" [class.inverted]="darkMode()" src="/assets/arrow_right.svg" alt="" aria-hidden="true" /></button><div class="date-chip"><input type="date" lang="it-IT" aria-label="Data agenda" [ngModel]="selectedDate()" (ngModelChange)="selectDay($event)" /></div><button class="icon-button next-day" (click)="shiftDate(1)" aria-label="Giorno successivo"><img class="date-arrow" [class.inverted]="darkMode()" src="/assets/arrow_left.svg" alt="" aria-hidden="true" /></button><button class="today-button" (click)="selectDay(today)">Oggi</button></section>
          <section class="agenda-card" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><div class="card-title"><div class="date-heading"><div class="date-heading-title"><h2>{{ displayDate(selectedDate()) }}</h2>@if(selectedDate() === today){<span class="date-state">Oggi</span>}</div><p class="agenda-total">{{ todayAppointments().length }} appuntamenti · {{ agendaColumns().length }} agende</p></div></div>
            <div class="agenda-view-controls">
              <button type="button" class="secondary agenda-view-toggle" [attr.aria-pressed]="singleAgendaView()" (click)="toggleSingleAgendaView()">{{ copy.agenda.singleView }}</button>
              @if (singleAgendaView()) {
                <label class="agenda-single-selector"><span>{{ copy.agenda.personFilter }}</span><select [ngModel]="selectedAgendaColumn().id" (ngModelChange)="selectAgendaColumn($event)">@for (column of agendaColumns(); track column.id) { <option [value]="column.id">{{ column.name }}</option> }</select></label>
              }
              <label class="agenda-mobile-view"><span>{{ copy.agenda.mobileView }}</span><select name="mobileAgendaView" [ngModel]="singleAgendaView() ? selectedAgendaColumn().id : 'all'" (ngModelChange)="selectMobileAgendaView($event)"><option value="all">{{ copy.agenda.allPeople }}</option>@for (column of agendaColumns(); track column.id) { <option [value]="column.id">{{ column.name }}</option> }</select></label>
              @if (agendaColumns().length > 1 && !singleAgendaView()) { <span class="agenda-scroll-hint" aria-hidden="true">{{ copy.agenda.scrollHint }}</span> }
            </div>
            @if (shiftState() === 'missing') {
              <p class="muted" role="status">I turni per persona non sono ancora attivi. Puoi continuare a prenotare dall’agenda.</p>
            } @else if (shiftState() === 'error') {
              <p role="alert">Disponibilità non caricata. <button class="text-button" (click)="refreshHours()">Riprova</button></p>
            } @else if (shiftState() === 'loading') { <p class="muted" role="status">Caricamento dei turni…</p> }
            <div class="appointment-list" animate.enter="ui-fade-in" animate.leave="ui-fade-out" role="region" tabindex="0" [attr.aria-label]="singleAgendaView() ? copy.agenda.singleAgendaLabel + ' ' + selectedAgendaColumn().name : copy.agenda.allAgendasLabel" [class.single-employee-view]="singleAgendaView() || visibleAgendaColumns().length === 1" [style.--agenda-column-count]="visibleAgendaColumns().length">
              @for (column of visibleAgendaColumns(); track column.id) {
                <section class="employee-agenda-column" role="group" [attr.aria-label]="'Agenda di '+column.name">
                  <header class="employee-agenda-heading" [class.has-appointments]="column.appointments.length > 0"><h3>{{ column.name }}</h3><span class="employee-agenda-count">{{ column.appointments.length }} {{ column.appointments.length === 1 ? 'appuntamento' : 'appuntamenti' }}</span></header>
                  @if (column.appointments.length) {
                    <div class="employee-appointments">
                      @for (item of column.appointments; track item.id; let index = $index) {
                        <article class="appointment" [class.featured]="item.id === todayAppointments()[0]?.id" animate.enter="ui-fade-in" animate.leave="ui-fade-out" [style.--ui-enter-delay]="(index < 5 ? index * 28 : 112) + 'ms'" [class.cancelled]="item.status==='cancelled'" [class.collapsed]="collapsedAppointments().has(item.id)">
                          <div class="appointment-summary">
                            <div class="appointment-time">{{ appointmentTimeRange(item) }}</div>
                            <div class="appointment-top"><h4>{{ item.clientName }}</h4>@if(item.status!=='confirmed'){<span class="status" [class]="'status '+item.status">{{ statusLabel(item.status) }}</span>}</div>
                            @if(collapsedAppointments().has(item.id)){<p class="appointment-preview">{{ item.service || 'Servizio non indicato' }}</p>}
                            <button type="button" class="appointment-toggle" [attr.aria-expanded]="!collapsedAppointments().has(item.id)" [attr.aria-controls]="'appointment-details-'+item.id" [attr.aria-label]="(collapsedAppointments().has(item.id) ? 'Mostra dettagli' : 'Riduci') + ' appuntamento di ' + item.clientName + ' ' + appointmentTimeRange(item)" (click)="toggleAppointment(item.id)"><svg class="material-icon appointment-chevron" data-icon="arrow-upward" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 12l1.41 1.41L11 7.83V20h2V7.83l5.59 5.58L20 12l-8-8-8 8z"/></svg></button>
                          </div>
                          <div class="appointment-details" [id]="'appointment-details-'+item.id" [class.is-collapsed]="collapsedAppointments().has(item.id)" [attr.aria-hidden]="collapsedAppointments().has(item.id) ? 'true' : null" [attr.inert]="collapsedAppointments().has(item.id) ? '' : null">
                            <div class="appointment-body"><div class="appointment-description"><p class="appointment-service">{{ item.service || 'Servizio non indicato' }}</p><p class="appointment-phone">{{ phoneForDisplay(item.phone) }}</p></div>@if(item.notes){<small>{{ item.notes }}</small>}</div>
                            <div class="appointment-actions"><button class="whatsapp" [disabled]="!item.reminderConsent" (click)="openWhatsApp(item,'reminder')" [attr.aria-label]="item.reminderConsent ? 'Prepara promemoria WhatsApp per '+item.clientName : 'Consenso WhatsApp non registrato'"><img src="/assets/whatsapp.svg" alt="" aria-hidden="true" /></button><button class="edit-appointment" (click)="edit(item)" aria-label="Modifica appuntamento"><img src="/assets/green_edit.svg" alt="" aria-hidden="true" /></button><button class="delete-appointment" (click)="removeAppointment(item)" aria-label="Elimina appuntamento"><img src="/assets/red_delete.svg" alt="" aria-hidden="true" /></button></div>
                          </div>
                        </article>
                      }
                    </div>
                  } @else if (todayAppointments().length) {<p class="employee-agenda-empty">Nessun appuntamento</p>}
                @if (column.bookable && shiftState() === 'ready' && loadedShiftDate() === selectedDate()) {
                  <div class="column-availability" [class.has-appointments]="column.appointments.length > 0" [class.has-free-times]="column.freeTimes.length > 0">
                    <button type="button" class="shift-action text-button" [attr.aria-label]="'Modifica turno di ' + column.name" (click)="editHours(column)">Modifica turno</button>
                    <h4>{{ copy.agenda.bookableTimes }}</h4>
                    @if (column.freeTimes.length) {
                      <div class="free-slot-list">@for (time of column.freeTimes; track time) {
                        <button type="button" class="free-slot" [class.has-overlap]="timeHasOverlap(column, time)" [attr.aria-label]="'Prenota alle ' + time + ' con ' + column.name + (timeHasOverlap(column, time) ? ' — si sovrappone a un appuntamento già in agenda' : '')" (click)="bookSlot(column, time)">{{ time }}@if (timeHasOverlap(column, time)) { <span>{{ copy.agenda.overlapHint }}</span> }</button>
                      }</div>
                    } @else { <p class="muted">{{ copy.agenda.noBookableTimes }}</p> }
                  </div>
                }
              </section> }</div>@if(!todayAppointments().length && shiftState() !== 'ready'){ <div class="empty" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><h3>{{ copy.agenda.emptyTitle }}</h3><p>{{ copy.agenda.emptyText }}</p><button class="secondary" (click)="openForm()">＋ Crea appuntamento</button></div> }
          </section>
        }
        @if (view()==='clients') {
          <section class="page-heading clients-heading" animate.enter="ui-fade-in"><h1>Clienti</h1><div class="client-actions"><label class="search"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.2 4.2" /></svg><input type="search" placeholder="Cerca per nome o telefono" [ngModel]="clientSearch()" (ngModelChange)="clientSearch.set($event)" /></label><button class="secondary" type="button" (click)="openContactImport()">Importa contatti</button><button class="primary" type="button" (click)="addClient()"><img [class.inverted]="!darkMode()" src="/assets/add.svg" alt="" aria-hidden="true" />Aggiungi cliente</button></div></section>
          <section class="stats" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><article><span>CLIENTI</span><strong>{{ clients().length }}</strong><small>contatti in rubrica</small></article><article><span>CONSENSO WHATSAPP</span><strong>{{ consentingClients().length }}</strong><small>consenso registrato</small></article></section>
          <section class="agenda-card" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><div class="card-title"><div><h2>I tuoi clienti</h2></div></div>
            @if(filteredClients().length){<div class="client-list" animate.enter="ui-fade-in" animate.leave="ui-fade-out">@for(client of filteredClients();track client.id;let index=$index){<article class="client-row" animate.enter="ui-fade-in" animate.leave="ui-fade-out" [style.--ui-enter-delay]="(index < 5 ? index * 28 : 112) + 'ms'"><span class="client-avatar">{{ initials(client.name) }}</span><div class="client-info"><b>{{ client.name }}</b><span>{{ phoneForDisplay(client.phone) }}</span>@if(client.recurrence; as recurrence){<small class="client-recurrence">{{ clientRecurrenceLabel(recurrence) }}</small>}</div><span class="consent-pill" [class.yes]="client.whatsappConsent">{{ client.whatsappConsent?'Consenso WhatsApp':'Nessun consenso' }}</span><span class="client-count">{{ clientAppointments(client.id) }} app.</span><div class="client-row-actions"><button class="text-button appointment-action" type="button" [attr.aria-label]="'Crea appuntamento per '+client.name" (click)="startAppointment(client)"><img [class.inverted]="darkMode()" src="/assets/agenda.svg" alt="" aria-hidden="true" /></button><button class="text-button" [attr.aria-label]="'Modifica cliente '+client.name" (click)="editClient(client)">Modifica</button><button class="text-button danger" (click)="removeClient(client)">Elimina</button></div></article>}</div>}
            @else{<div class="empty" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><h3>{{ clients().length ? 'Nessuna cliente trovata' : 'La rubrica è ancora vuota' }}</h3><p>Aggiungi una cliente per ritrovarla rapidamente quando crei un appuntamento.</p><button class="secondary" (click)="addClient()">＋ Aggiungi cliente</button></div>}
          </section>
        }

        @if (view()==='employees') {
          <section class="page-heading" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><div><h1>Dipendenti</h1></div><button class="primary" (click)="addEmployee()">＋ Aggiungi dipendente</button></section>
          <section class="agenda-card" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><div class="card-title"><div><h2>Il team del salone</h2></div><span class="count-pill">{{ activeEmployees().length }} dipendenti</span></div>
            @if(activeEmployees().length){<div class="client-list" animate.enter="ui-fade-in" animate.leave="ui-fade-out">@for(employee of activeEmployees();track employee.id;let index=$index){<article class="employee-row" animate.enter="ui-fade-in" animate.leave="ui-fade-out" [style.--ui-enter-delay]="(index < 5 ? index * 28 : 112) + 'ms'"><span class="client-avatar">{{ initials(employee.firstName+' '+employee.lastName) }}</span><div class="client-info"><b>{{ employee.firstName }} {{ employee.lastName }}</b></div><button class="text-button" (click)="editEmployee(employee)">Modifica</button><button class="text-button danger" (click)="removeEmployee(employee)">Elimina</button></article>}</div>}
            @else{<div class="empty" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><h3>Nessun dipendente ancora</h3><p>Aggiungi nome e cognome per poter assegnare gli appuntamenti.</p><button class="secondary" (click)="addEmployee()">＋ Aggiungi dipendente</button></div>}
          </section>
        }

        @if (view()==='settings') {
          <section class="page-heading" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><div><h1>Impostazioni</h1><p class="subtitle">Preferenze del salone.</p></div></section>
          <section class="settings-grid" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><article class="agenda-card settings-card"><div class="card-title"><div><h2>Impostazioni del salone</h2></div></div><form [attr.aria-busy]="settingsSaving()" [attr.inert]="settingsSaving() ? '' : null" (submit)="$event.preventDefault(); saveSettings()"><div class="salon-name-setting"><label for="salon-name">Nome del salone</label><div class="salon-name-controls"><fieldset class="salon-name-lock" [disabled]="!salonNameUnlocked() || settingsSaving()"><input id="salon-name" name="salonName" aria-describedby="salon-name-lock-note" [(ngModel)]="settingsDraft.salonName" /></fieldset>@if(!salonNameUnlocked()){<button type="button" class="secondary" aria-label="Richiedi sblocco del nome del salone" (click)="requestSalonNameUnlock()">Modifica</button>}</div><small id="salon-name-lock-note" class="muted" role="status">{{ salonNameUnlocked() ? 'Campo sbloccato finché resti nelle Impostazioni.' : 'Campo bloccato. Seleziona Modifica e conferma per cambiarlo.' }}</small></div>@if(settingsUnavailable()){<p class="muted" role="alert">Impostazioni del salone non raggiungibili su Supabase. Verifica la connessione e che la migrazione SQL sia applicata prima di salvare.</p>}<label>Servizi</label>@if(servicesUnavailable()){<p class="muted" role="alert">Non riesco a caricare o salvare i servizi nel database. Applica prima la query SQL di configurazione.</p>}<div class="service-editor">@for(service of settingsDraft.services;track service;let i=$index){<div class="service-row" animate.enter="ui-fade-in" animate.leave="ui-fade-out"><span>{{ service }}</span><button type="button" class="text-button danger" (click)="removeService(i)" aria-label="Rimuovi servizio">Rimuovi</button></div>}</div>@if(settingsFormError()){<p class="form-error" role="alert">{{ settingsFormError() }}</p>}<div class="service-add"><input name="newService" maxlength="100" [(ngModel)]="newService" placeholder="Aggiungi un servizio" /><button type="button" class="secondary" (click)="addService()">Aggiungi</button></div><div class="reminder-template-setting"><label>Testo del promemoria</label><p>Componi il messaggio con parole semplici e aggiungi i dati dell’appuntamento con un tocco.</p><button type="button" class="secondary edit-reminder-template" (click)="reminderEditorOpen.set(true)">Crea o modifica il promemoria</button><small class="muted">{{ settingsDraft.messageTemplates.reminder || 'Non hai ancora scritto un promemoria.' }}</small></div><button class="primary" type="submit" [disabled]="settingsSaving() || settingsUnavailable() || servicesUnavailable()">{{ settingsSaving()?'Salvataggio…':'Salva impostazioni' }}</button></form></article></section>
        }
      </main>
    </div>
    @if (shiftEditor(); as editor) {
      <app-work-hours-editor [class.dark]="darkMode()" [personName]="editor.name" [date]="editor.schedule.date" [slots]="editor.schedule.slots"
        [saving]="shiftSaving()" [error]="shiftError()" (dismiss)="closeShiftEditor()" (saveHours)="saveHours($event)" />
    }
    @if(formOpen()) { <div class="scrim" animate.enter="ui-fade-in" animate.leave="ui-fade-out" [class.dark]="darkMode()" (click)="closeForm()"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="form-title" (click)="$event.stopPropagation()"><button class="close" [disabled]="appointmentSaving()" (click)="closeForm()" aria-label="Chiudi"><svg class="material-icon" data-icon="close" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg></button><h2 id="form-title">{{ editingId()?'Modifica appuntamento':'Aggiungi all’agenda' }}</h2><p class="subtitle">I campi con * sono obbligatori.</p><form [attr.aria-busy]="appointmentSaving()" [attr.inert]="appointmentSaving() ? '' : null" (submit)="$event.preventDefault(); saveAppointment()"><label>Cliente<select name="clientId" [ngModel]="draft.clientId || ''" (ngModelChange)="selectAppointmentClient($event)"><option value="">Nuova cliente</option>@for(client of clients();track client.id){<option [value]="client.id">{{ client.name }}</option>}</select></label><label class="check"><input type="checkbox" name="addToContacts" [(ngModel)]="draft.addToContacts" /><span>Aggiungi anche alla Rubrica Clienti</span></label><label>Nome *<input name="firstName" maxlength="100" required autocomplete="given-name" [(ngModel)]="draft.firstName" /></label><label>Cognome<input name="lastName" maxlength="100" autocomplete="family-name" [(ngModel)]="draft.lastName" /></label><label>Telefono *<input name="phone" type="tel" maxlength="24" required autocomplete="tel" placeholder="333 1234567" [ngModel]="draft.phone" (ngModelChange)="draft.phone = phoneForDisplay($event)" /></label>
      <label>Data *<div class="picker-field"><input #datePicker name="date" type="date" lang="it-IT" required [ngModel]="draft.date" (ngModelChange)="changeDraftDate($event)" /><button type="button" (click)="showPicker(datePicker)" aria-label="Scegli la data"><svg class="material-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v13c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 15H5V9h14v10zM7 11h4v4H7z"/></svg></button></div></label>
      <label>Seguito da<select name="employeeId" [ngModel]="draft.employeeId" (ngModelChange)="changeDraftPerson($event)"><option [ngValue]="null">Sissy</option>@if(legacyEmployeeName(); as legacyName){<option [ngValue]="legacyEmployeeAssignmentValue" disabled>{{ legacyName }} (non attivo)</option>}@if(archivedEmployee(); as archived){<option [ngValue]="archived.id" disabled>{{ archivedEmployeeName() }} (non attivo)</option>}@for(employee of activeEmployees();track employee.id){<option [ngValue]="employee.id">{{ employee.firstName }} {{ employee.lastName }}</option>}</select></label>
      <div class="two-fields">
      @if (formShiftState() === 'missing') {
        <label>{{ copy.agenda.appointmentStart }} *<div class="picker-field"><input #timePicker name="time" type="time" lang="it-IT" step="1800" required [ngModel]="draft.time" (ngModelChange)="changeDraftTime($event)" /><button type="button" (click)="showPicker(timePicker)" aria-label="Scegli l’ora di inizio">◷</button></div></label>
      } @else {
        @let choices = formTimes();
        <label>{{ copy.agenda.appointmentStart }} *<select name="time" required [ngModel]="draft.time" (ngModelChange)="changeDraftTime($event)"><option value="">Scegli un orario</option>@for (time of choices; track time) {<option [value]="time">{{ time }}</option>}</select></label>
        @if (formShiftState() === 'error') {<p role="alert">Disponibilità non caricata. <button class="text-button" type="button" (click)="refreshHours()">Riprova</button></p>}
        @else if (formShiftState() === 'loading') {<small role="status">Caricamento dei turni…</small>}
        @else if (!choices.length) {<small role="status">Nessuna fascia disponibile per questa persona. Scegli un’altra data o persona, oppure imposta il turno nell’agenda.</small>}
      }
      <label>{{ copy.agenda.appointmentEnd }} *<select name="endTime" required [ngModel]="draft.endTime" (ngModelChange)="changeDraftEndTime($event)"><option value="">Scegli l’ora di fine</option>@for (option of formEndTimes(); track option.value) {<option [value]="option.value">{{ option.label }}</option>}</select></label>
      @if (draft.time && !formEndTimes().length) {<small role="status">{{ copy.agenda.noEndTimes }}</small>}
      </div>
      <label>Servizio<select name="service" [(ngModel)]="draft.service"><option value="">Nessun servizio indicato</option>@for(service of settingsDraft.services;track service){<option [value]="service">{{ service }}</option>}</select></label><label>Note<textarea name="notes" rows="3" [(ngModel)]="draft.notes"></textarea></label><label class="check"><input type="checkbox" name="reminderConsent" [(ngModel)]="draft.reminderConsent" /><span>Il cliente ha acconsentito a ricevere promemoria WhatsApp</span></label>@if(!editingId()){<label>Rendere questo appuntamento ricorrente?<select name="appointmentRecurrence" [value]="recurrenceEnabled() ? 'yes' : 'no'" (change)="setAppointmentRecurrence($event)"><option value="no">No</option><option value="yes">Sì, configura la ricorrenza</option></select></label>@if(appointmentRecurrence(); as recurrence){<div class="recurrence-summary"><p>Ogni {{ recurrence.intervalWeeks }} {{ recurrence.intervalWeeks === 1 ? 'settimana' : 'settimane' }} fino al {{ recurrence.untilDate }}</p><button class="text-button" type="button" (click)="openAppointmentRecurrenceDialog()">Modifica ricorrenza</button></div>}}@if(formError()){<p class="form-error" animate.enter="ui-fade-in" animate.leave="ui-fade-out" role="alert">{{ formError() }}</p>}<div class="dialog-actions"><button class="secondary" type="button" [disabled]="appointmentSaving()" (click)="closeForm()">Annulla</button><button class="primary" type="submit" [disabled]="appointmentSaving()">{{ appointmentSaving() ? 'Salvataggio…' : (editingId() ? 'Salva modifiche' : 'Salva appuntamento') }}</button></div></form></section></div> }
    @if(recurrenceDialogOpen()){<div class="scrim recurrence-scrim" animate.enter="ui-fade-in" animate.leave="ui-fade-out" [class.dark]="darkMode()" (click)="cancelAppointmentRecurrence()"><section class="dialog recurrence-dialog" role="dialog" aria-modal="true" aria-labelledby="recurrence-title" (click)="$event.stopPropagation()"><button class="close" type="button" (click)="cancelAppointmentRecurrence()" aria-label="Chiudi"><svg class="material-icon" data-icon="close" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg></button><h2 id="recurrence-title">Imposta la ricorrenza</h2><p class="subtitle">Scegli ogni quanto ripetere l’appuntamento e fino a quale data. Giorno e ora vengono mantenuti.</p><form (submit)="$event.preventDefault(); confirmAppointmentRecurrence()"><label>Giorno dell’appuntamento<input name="recurrenceStartDate" type="date" lang="it-IT" required [ngModel]="recurrenceDraft.date" (ngModelChange)="recurrenceDraft.date = $event" /></label><label>Ora<input name="recurrenceTime" type="time" lang="it-IT" required [ngModel]="recurrenceDraft.time" (ngModelChange)="recurrenceDraft.time = $event" /></label><label>Servizio<select name="recurrenceService" [(ngModel)]="recurrenceDraft.service"><option value="">Nessun servizio indicato</option>@if(recurrenceDraft.service && !settingsDraft.services.includes(recurrenceDraft.service)){<option [value]="recurrenceDraft.service">{{ recurrenceDraft.service }}</option>}@for(service of settingsDraft.services;track service){<option [value]="service">{{ service }}</option>}</select></label><p class="recurrence-weekday">Giorno della settimana: <strong>{{ appointmentWeekdayLabel(recurrenceDraft.date) }}</strong></p><label>Ripeti ogni<select name="recurrenceIntervalWeeks" [ngModel]="recurrenceDraft.intervalWeeks" (ngModelChange)="setRecurrenceIntervalWeeks($event)"><option value="1">1 settimana</option><option value="2">2 settimane</option><option value="3">3 settimane</option><option value="4">4 settimane</option></select></label><label>Ripeti fino al<input name="recurrenceUntilDate" type="date" required [min]="recurrenceMinimumEndDate()" [ngModel]="recurrenceDraft.untilDate" (ngModelChange)="recurrenceDraft.untilDate = $event" /></label><div class="dialog-actions"><button class="secondary" type="button" (click)="cancelAppointmentRecurrence()">Annulla</button><button class="primary" type="submit">Conferma ricorrenza</button></div></form></section></div>}
    @if(reminderEditorOpen()) { <div class="scrim" animate.enter="ui-fade-in" animate.leave="ui-fade-out" [class.dark]="darkMode()" (click)="reminderEditorOpen.set(false)"><section class="dialog reminder-dialog" role="dialog" aria-modal="true" aria-labelledby="reminder-editor-title" (click)="$event.stopPropagation()"><button class="close" type="button" (click)="reminderEditorOpen.set(false)" aria-label="Chiudi"><svg class="material-icon" data-icon="close" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 10.59 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg></button><h2 id="reminder-editor-title">Crea il tuo messaggio</h2><p class="subtitle">Scrivi come parleresti alla cliente. Per aggiungere un dato, premi uno dei pulsanti qui sotto: verrà inserito nel punto in cui si trova il cursore.</p><label>Il tuo messaggio<textarea #reminderEditor name="reminder" rows="5" [(ngModel)]="settingsDraft.messageTemplates.reminder"></textarea></label><div class="placeholder-tools" aria-label="Dati da inserire nel messaggio"><button type="button" class="secondary" (click)="insertReminderToken(reminderEditor, '{nome}')">Nome cliente</button><button type="button" class="secondary" (click)="insertReminderToken(reminderEditor, '{data}')">Data appuntamento</button><button type="button" class="secondary" (click)="insertReminderToken(reminderEditor, '{ora}')">Ora</button><button type="button" class="secondary" (click)="insertReminderToken(reminderEditor, '{servizio}')">Servizio</button><button type="button" class="secondary" (click)="insertReminderToken(reminderEditor, '{salone}')">Nome salone</button></div><section class="reminder-preview" aria-live="polite"><h3>Anteprima di esempio</h3><p>{{ reminderPreview() }}</p></section><div class="dialog-actions"><button class="primary" type="button" (click)="reminderEditorOpen.set(false)">Fatto</button></div></section></div> }
    @if(employeeFormOpen()) { <div class="scrim" animate.enter="ui-fade-in" animate.leave="ui-fade-out" [class.dark]="darkMode()" (click)="closeEmployeeForm()"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="employee-form-title" (click)="$event.stopPropagation()"><button class="close" [disabled]="employeeSaving()" (click)="closeEmployeeForm()" aria-label="Chiudi"><svg class="material-icon" data-icon="close" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg></button><h2 id="employee-form-title">{{ editingEmployee() ? 'Modifica dipendente' : 'Aggiungi dipendente' }}</h2><form [attr.aria-busy]="employeeSaving()" [attr.inert]="employeeSaving() ? '' : null" (submit)="$event.preventDefault(); saveEmployee()"><label>Nome *<input name="employeeFirstName" maxlength="100" required autocomplete="given-name" [(ngModel)]="employeeDraft.firstName" /></label><label>Cognome *<input name="employeeLastName" maxlength="100" required autocomplete="family-name" [(ngModel)]="employeeDraft.lastName" /></label>@if(employeeFormError()){<p class="form-error" animate.enter="ui-fade-in" animate.leave="ui-fade-out" role="alert">{{ employeeFormError() }}</p>}<div class="dialog-actions"><button class="secondary" type="button" [disabled]="employeeSaving()" (click)="closeEmployeeForm()">Annulla</button><button class="primary" type="submit" [disabled]="employeeSaving()">{{ employeeSaving() ? 'Salvataggio…' : 'Salva dipendente' }}</button></div></form></section></div> }\n    <input #contactVCardInput type="file" accept=".vcf,.vcard,text/vcard,text/x-vcard" multiple hidden aria-label="Seleziona file di contatti vCard" (change)="readContactFiles($event)" />@if(contactImportOpen()) { <div class="scrim" animate.enter="ui-fade-in" animate.leave="ui-fade-out" [class.dark]="darkMode()" (click)="closeContactImport()"><section class="dialog contact-import-dialog" role="dialog" aria-modal="true" aria-labelledby="contact-import-title" (click)="$event.stopPropagation()"><button class="close" [disabled]="contactImportSaving()" (click)="closeContactImport()" aria-label="Chiudi"><svg class="material-icon" data-icon="close" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg></button><h2 id="contact-import-title">Importa contatti</h2><p class="subtitle">Da iPhone, in Contatti tieni premuta la lista da esportare e scegli Esporta. Salva la vCard sul dispositivo, poi selezionala qui. Puoi importare più contatti in una volta.</p><p class="contact-import-privacy">Il file viene letto sul dispositivo. Importiamo solo nome, eventuale cognome e telefono dei contatti selezionati; email, indirizzi, foto e consenso WhatsApp non vengono importati.</p><button class="secondary contact-import-select-file" type="button" [disabled]="contactImportSaving()" (click)="contactVCardInput.click()">Scegli file .vcf</button>@if(contactImportError()){<p class="form-error" role="alert">{{ contactImportError() }}</p>}@if(contactImports().length){<p class="contact-import-count" role="status">{{ selectedContactImportCount() }} selezionati · {{ contactImports().length }} nel file</p><div class="contact-import-list">@for(contact of contactImports();track contact.id){<label class="contact-import-row" [class.unavailable]="contact.status !== 'ready' && contact.status !== 'error'"><input type="checkbox" [checked]="contact.selected" [disabled]="contactImportSaving() || (contact.status !== 'ready' && contact.status !== 'error')" (change)="toggleContactImport(contact.id,$event)" /><span class="contact-import-details"><b>{{ (contact.firstName + ' ' + contact.lastName).trim() || 'Nome non disponibile' }}</b><small>{{ phoneForDisplay(contact.rawPhone || contact.phone) || 'Telefono non disponibile' }}</small><small class="contact-import-status">{{ contact.message }}</small></span></label>}</div>}<div class="dialog-actions"><button class="secondary" type="button" [disabled]="contactImportSaving()" (click)="closeContactImport()">Chiudi</button>@if(contactImports().length){<button class="primary" type="button" [disabled]="contactImportSaving() || !selectedContactImportCount()" (click)="saveContactImports()">{{ contactImportSaving() ? 'Importazione…' : 'Importa selezionati' }}</button>}</div></section></div> }
    @if(clientFormOpen()) { <div class="scrim" animate.enter="ui-fade-in" animate.leave="ui-fade-out" [class.dark]="darkMode()" (click)="closeClientForm()"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="client-form-title" (click)="$event.stopPropagation()"><button class="close" [disabled]="clientSaving()" (click)="closeClientForm()" aria-label="Chiudi"><svg class="material-icon" data-icon="close" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg></button><h2 id="client-form-title">{{ editingClient() ? 'Modifica cliente' : 'Aggiungi cliente' }}</h2><p class="subtitle">Inserisci i dati della cliente.</p><form [attr.aria-busy]="clientSaving()" [attr.inert]="clientSaving() ? '' : null" (submit)="$event.preventDefault(); saveClient()"><label>Nome *<input name="firstName" maxlength="100" required autocomplete="given-name" [(ngModel)]="clientDraft.firstName" /></label><label>Cognome<input name="lastName" maxlength="100" autocomplete="family-name" [(ngModel)]="clientDraft.lastName" /></label><label>Telefono *<input name="clientPhone" type="tel" maxlength="24" required autocomplete="tel" placeholder="333 1234567" [ngModel]="clientDraft.phone" (ngModelChange)="clientDraft.phone = phoneForDisplay($event)" /></label><label>Note<textarea name="clientNotes" rows="2" [(ngModel)]="clientDraft.notes"></textarea></label><label class="check"><input type="checkbox" name="clientRecurring" [checked]="clientDraft.recurrenceFrequency !== ''" (change)="setClientRecurrenceEnabled($event)" /><span>Cliente con prenotazione ricorrente</span></label>@if(clientDraft.recurrenceFrequency){<div class="two-fields client-recurrence-fields"><label>Frequenza<select name="clientRecurrenceFrequency" [value]="clientDraft.recurrenceFrequency" (change)="changeClientRecurrenceFrequency($event)"><option value="weekly">Ogni settimana</option><option value="monthly">Ogni mese</option></select></label><label>{{ clientDraft.recurrenceFrequency === 'weekly' ? 'Giorno della settimana' : 'Giorno del mese' }} *<select name="clientRecurrenceDay" required [ngModel]="clientDraft.recurrenceDay" (ngModelChange)="changeClientRecurrenceDay($event)"><option [ngValue]="null">Scegli un giorno</option>@if(clientDraft.recurrenceFrequency === 'weekly'){@for(day of recurrenceWeekdays; track day.value){<option [ngValue]="day.value">{{ day.label }}</option>}}@else{@for(day of recurrenceMonthDays; track day){<option [ngValue]="day">{{ day }}</option>}}</select></label></div>}<label class="check"><input type="checkbox" name="clientConsent" [(ngModel)]="clientDraft.whatsappConsent" /><span>Consenso WhatsApp registrato</span></label>@if(clientFormError()){<p class="form-error" animate.enter="ui-fade-in" animate.leave="ui-fade-out" role="alert">{{ clientFormError() }}</p>}<div class="dialog-actions"><button class="secondary" type="button" [disabled]="clientSaving()" (click)="closeClientForm()">Annulla</button><button class="primary" type="submit" [disabled]="clientSaving()">{{ clientSaving() ? 'Salvataggio…' : 'Salva cliente' }}</button></div></form></section></div> }
  `,
  styleUrls: [
    './dashboard.css',
    './dashboard-agenda.css',
    './dashboard-directory.css',
    './dashboard-overlays.css',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard {
  protected readonly copy = it;
  protected readonly phoneForDisplay = phoneForDisplay;
  protected readonly appointmentTimeRange = formatAppointmentTimeRange;
  private readonly repo = inject(SupabaseAgendaRepository);
  private readonly auth = inject(AuthService);
  protected readonly view = signal<View>('agenda');
  protected readonly singleAgendaView = signal(false);
  protected readonly selectedAgendaColumnId = signal('admin');
  protected readonly darkMode = signal(initialDarkMode());
  protected newService = '';
  protected readonly appointments = signal<Appointment[]>([]);
  protected readonly collapsedAppointments = signal<ReadonlySet<string>>(new Set());
  protected readonly clients = signal<Client[]>([]);
  protected readonly employees = signal<Employee[]>([]);
  protected readonly activeEmployees = computed(() => this.employees().filter((employee) => employee.isActive !== false));
  protected readonly legacyEmployeeAssignmentValue = LEGACY_EMPLOYEE_ASSIGNMENT;
  protected readonly settings = signal<SalonSettings>({ salonName: 'Il tuo salone', defaultCountryCode: '+39', services: [], businessHours: { open: '', close: '', closedDays: [] }, messageTemplates: { confirmation: 'Ciao {nome}, il tuo appuntamento è fissato per {data} alle {ora}. A presto! — {salone}', reminder: 'Buongiorno {nome}, le ricordo il suo appuntamento il {data} alle {ora}. A presto! — {salone}' }, demoDataEnabled: false });
  protected settingsDraft: SalonSettings = structuredClone(this.settings());
  protected readonly formOpen = signal(false);
  protected readonly recurrenceDialogOpen = signal(false);
  protected readonly recurrenceEnabled = signal(false);
  protected readonly appointmentRecurrence = signal<AppointmentRecurrencePlan | null>(null);
  protected recurrenceDraft = { date: '', time: '', service: '', intervalWeeks: 1 as 1 | 2 | 3 | 4, untilDate: '' };
  protected readonly reminderEditorOpen = signal(false);
  protected readonly clientFormOpen = signal(false);
  protected readonly employeeFormOpen = signal(false);
  protected readonly employeeFormError = signal('');
  protected readonly employeeSaving = signal(false);
  protected readonly employeeDraft = { firstName: '', lastName: '' };
  protected readonly editingEmployee = signal<Employee | null>(null);
  protected readonly clientFormError = signal('');
  protected readonly clientDraft = {
    firstName: '', lastName: '', phone: '', notes: '', whatsappConsent: false,
    recurrenceFrequency: '' as ClientRecurrenceFrequency | '', recurrenceDay: null as number | null,
  };
  protected readonly recurrenceWeekdays = [
    { value: 1, label: 'Lunedì' }, { value: 2, label: 'Martedì' }, { value: 3, label: 'Mercoledì' },
    { value: 4, label: 'Giovedì' }, { value: 5, label: 'Venerdì' }, { value: 6, label: 'Sabato' },
    { value: 7, label: 'Domenica' },
  ];
  protected readonly recurrenceMonthDays = Array.from({ length: 31 }, (_value, index) => index + 1);
  private clientRecurrenceTouched = false;
  protected readonly editingClient = signal<Client | null>(null);
  protected readonly contactImportOpen = signal(false);
  protected readonly contactImportSaving = signal(false);
  protected readonly contactImportError = signal('');
  protected readonly contactImports = signal<ContactImportRow[]>([]);
  protected readonly selectedContactImportCount = computed(() => this.contactImports().filter((contact) => contact.selected).length);
  protected readonly formError = signal('');
  protected readonly clientSaving = signal(false);
  protected readonly appointmentSaving = signal(false);
  protected readonly settingsSaving = signal(false);
  protected readonly salonNameUnlocked = signal(false);
  protected readonly settingsFormError = signal('');
  protected readonly notice = signal('');
  protected readonly pendingConfirmation = signal<PendingConfirmation | null>(null);
  protected readonly servicesUnavailable = signal(false);
  protected readonly settingsUnavailable = signal(false);
  private noticeTimeout: ReturnType<typeof setTimeout> | undefined;
  protected readonly storageWarning = signal(false);
  protected readonly editingId = signal('');
  private readonly editingAppointment = signal<Appointment | null>(null);
  protected readonly selectedDate = signal(this.localDate());
  protected readonly today = this.localDate();
  protected readonly clientSearch = signal('');
  protected readonly draft = this.emptyDraft();
  protected readonly todayAppointments = computed(() => this.appointments().filter((item) => item.date === this.selectedDate()).sort((a,b) => a.time.localeCompare(b.time)));
  private readonly schedules = signal<DailyWorkSchedule[]>([]);
  protected readonly loadedShiftDate = signal('');
  protected readonly shiftState = signal<'loading' | 'ready' | 'missing' | 'error'>('loading');
  private readonly formSchedules = signal<DailyWorkSchedule[]>([]);
  protected readonly formLoadedShiftDate = signal('');
  protected readonly formShiftState = signal<'loading' | 'ready' | 'missing' | 'error'>('loading');
  protected readonly shiftEditor = signal<ShiftEditor | null>(null);
  protected readonly shiftSaving = signal(false);
  protected readonly shiftError = signal('');
  private shiftRequest = 0;
  private formShiftRequest = 0;
  protected readonly agendaColumns = computed<AgendaColumn[]>(() => {
    const appointments = this.todayAppointments();
    const employeeColumns = this.employees().map((employee) => {
      const name = `${employee.firstName} ${employee.lastName}`;
      return {
        id: employee.id,
        name,
        bookable: employee.isActive !== false,
        freeTimes: employee.isActive === false ? [] : this.availableTimes(this.selectedDate(), employee.id),
        appointments: appointments.filter((item) => item.employeeId === employee.id || (!item.employeeId && item.employeeName === name)),
      };
    });
    const knownIds = new Set(employeeColumns.map((column) => column.id));
    const knownNames = new Set(employeeColumns.map((column) => column.name));
    const legacyAppointments = appointments.filter((item) => item.employeeId
      ? !knownIds.has(item.employeeId)
      : Boolean(item.employeeName && item.employeeName !== 'Admin' && !knownNames.has(item.employeeName)));
    const legacyKeys = [...new Set(legacyAppointments.map((item) => item.employeeId ?? item.employeeName ?? 'unknown'))];
    const legacyColumns = legacyKeys.map((key) => {
      const assigned = legacyAppointments.filter((item) => (item.employeeId ?? item.employeeName ?? 'unknown') === key);
      return { id: `legacy:${key}`, bookable: false, freeTimes: [], name: `Storico · ${assigned[0]?.employeeName || 'dipendente'}`, appointments: assigned };
    });
    const adminColumn = {
      id: 'admin',
      name: 'Sissy',
      bookable: true,
      freeTimes: this.availableTimes(this.selectedDate(), null),
      appointments: appointments.filter((item) => !item.employeeId && (!item.employeeName || item.employeeName === 'Admin')),
    };
    return [adminColumn, ...employeeColumns, ...legacyColumns];
  });
  protected readonly selectedAgendaColumn = computed(() => this.agendaColumns().find((column) => column.id === this.selectedAgendaColumnId()) ?? this.agendaColumns()[0] ?? null);
  protected readonly visibleAgendaColumns = computed(() => {
    if (!this.singleAgendaView()) return this.agendaColumns();
    const column = this.selectedAgendaColumn();
    return column ? [column] : [];
  });
  protected readonly consentingClients = computed(() => this.clients().filter((item) => item.whatsappConsent));
  protected readonly directoryClients = computed(() => this.clients());
  protected readonly filteredClients = computed(() => { const q = this.clientSearch().trim().toLocaleLowerCase('it'); return this.directoryClients().filter((c) => `${c.name} ${c.phone}`.toLocaleLowerCase('it').includes(q)).sort((a,b)=>a.name.localeCompare(b.name,'it')); });

  constructor() {
    syncThemeColor(this.darkMode());
    void this.load();
    void this.fetchHours(this.selectedDate());
  }

  private async fetchHours(date: string, force = false): Promise<void> {
    if (!force && this.loadedShiftDate() === date && this.shiftState() !== 'error') return;
    const request = ++this.shiftRequest;
    this.loadedShiftDate.set(date);
    this.schedules.set([]);
    this.shiftState.set('loading');
    if (!date) return;
    try {
      const schedules = await this.repo.listWorkSchedules(date);
      if (request !== this.shiftRequest) return;
      this.schedules.set(schedules);
      this.shiftState.set('ready');
    } catch (err) {
      if (request !== this.shiftRequest) return;
      const code = (err as {code?: string} | null)?.code;
      // Only a missing relation enables the pre-migration native picker. Other failures fail closed.
      this.shiftState.set(code === 'PGRST205' || code === '42P01' ? 'missing' : 'error');
    }
  }
  private async fetchFormHours(date: string, force = false): Promise<void> {
    if (!force && this.formLoadedShiftDate() === date && this.formShiftState() !== 'error') return;
    if (!force && this.loadedShiftDate() === date && ['ready', 'missing'].includes(this.shiftState())) {
      ++this.formShiftRequest;
      this.formLoadedShiftDate.set(date);
      this.formSchedules.set(this.schedules());
      this.formShiftState.set(this.shiftState());
      return;
    }
    const request = ++this.formShiftRequest;
    this.formLoadedShiftDate.set(date);
    this.formSchedules.set([]);
    this.formShiftState.set('loading');
    if (!date) return;
    try {
      const schedules = await this.repo.listWorkSchedules(date);
      if (request !== this.formShiftRequest) return;
      this.formSchedules.set(schedules);
      this.formShiftState.set('ready');
    } catch (err) {
      if (request !== this.formShiftRequest) return;
      const code = (err as {code?: string} | null)?.code;
      this.formShiftState.set(code === 'PGRST205' || code === '42P01' ? 'missing' : 'error');
    }
  }
  protected refreshHours(): void {
    if (this.formOpen()) void this.fetchFormHours(this.draft.date, true);
    else void this.fetchHours(this.selectedDate(), true);
  }
  protected selectDay(date: string): void {
    if (!date) return;
    this.selectedDate.set(date);
    void this.fetchHours(date);
  }
  private availableTimes(date: string, employeeId: string | null, excludeId?: string): string[] {
    if (this.shiftState() !== 'ready' || this.loadedShiftDate() !== date) return [];
    return freeTimesForPerson(this.schedules(), this.appointments(), date, employeeId, excludeId);
  }
  private availableFormTimes(date: string, employeeId: string | null, excludeId?: string): string[] {
    if (this.formScheduleState(date) !== 'ready') return [];
    return freeTimesForPerson(this.formScheduleRows(date), this.appointments(), date, employeeId, excludeId);
  }
  private formScheduleState(date: string) {
    if (this.formLoadedShiftDate() === date) return this.formShiftState();
    if (this.loadedShiftDate() === date) return this.shiftState();
    return this.formShiftState();
  }
  private formScheduleRows(date: string): DailyWorkSchedule[] {
    if (this.formLoadedShiftDate() === date) return this.formSchedules();
    if (this.loadedShiftDate() === date) return this.schedules();
    return this.formSchedules();
  }
  private originalFormTime(): string | undefined {
    const prior = this.editingAppointment() ?? this.appointments().find(item => item.id === this.editingId());
    if (!prior || prior.date !== this.draft.date) return undefined;
    const assignee = prior.employeeId ?? (prior.employeeName && prior.employeeName !== 'Admin' ? LEGACY_EMPLOYEE_ASSIGNMENT : null);
    const currentDuration = appointmentDurationFromTimes(this.draft.time, this.draft.endTime);
    return assignee === this.draft.employeeId && currentDuration === appointmentDurationMinutes(prior.durationMinutes)
      ? prior.time
      : undefined;
  }
  protected formTimes(): string[] {
    const id = this.draft.employeeId;
    const times = id === null || this.activeEmployees().some(person => person.id === id)
      ? this.availableFormTimes(this.draft.date, id, this.editingId() || undefined)
      : [];
    const duration = appointmentDurationFromTimes(this.draft.time, this.draft.endTime) ?? DEFAULT_APPOINTMENT_DURATION_MINUTES;
    const withinShift = times.filter(time => canScheduleAppointment(this.formScheduleRows(this.draft.date), this.draft.date, id, time, duration));
    // Unchanged historical bookings remain editable if the shift was later removed or shortened.
    const original = this.originalFormTime();
    if (original && !withinShift.includes(original)) withinShift.push(original);
    return withinShift.sort();
  }
  protected formEndTimes(): { value: string; label: string }[] {
    const start = this.draft.time;
    const options: { value: string; label: string }[] = [];
    if (!start || validateAppointmentTime(start)) return options;
    for (let duration = DEFAULT_APPOINTMENT_DURATION_MINUTES; duration <= MAX_APPOINTMENT_DURATION_MINUTES; duration += DEFAULT_APPOINTMENT_DURATION_MINUTES) {
      const value = addMinutesToTime(start, duration);
      if (!value) break;
      const scheduleLoaded = this.formScheduleState(this.draft.date) === 'ready';
      if (scheduleLoaded && !canScheduleAppointment(this.formScheduleRows(this.draft.date), this.draft.date, this.draft.employeeId, start, duration)) continue;
      options.push({ value, label: value === '00:00' && start !== '00:00' ? '24:00' : value });
    }
    const prior = this.editingAppointment();
    const originalDuration = prior ? appointmentDurationMinutes(prior.durationMinutes) : null;
    const draftDuration = appointmentDurationFromTimes(start, this.draft.endTime);
    if (prior && this.originalFormTime() === start && draftDuration === originalDuration &&
      !options.some(option => option.value === this.draft.endTime)) {
      options.push({
        value: this.draft.endTime,
        label: this.draft.endTime === '00:00' && start !== '00:00' ? '24:00' : this.draft.endTime,
      });
    }
    return options;
  }
  protected changeDraftDate(date: string): void {
    this.draft.date = date;
    this.draft.time = '';
    this.draft.endTime = '';
    void this.fetchFormHours(date);
  }
  protected changeDraftTime(time: string): void {
    this.draft.time = time;
    this.draft.endTime = time ? addMinutesToTime(time, DEFAULT_APPOINTMENT_DURATION_MINUTES) : '';
  }
  protected changeDraftEndTime(time: string): void { this.draft.endTime = time; }
  protected changeDraftPerson(id: string | null): void {
    this.draft.employeeId = id;
    this.draft.time = '';
    this.draft.endTime = '';
  }
  protected timeHasOverlap(column: AgendaColumn, time: string): boolean {
    return findAppointmentOverlaps(this.appointments(), {
      date: this.selectedDate(),
      time,
      durationMinutes: DEFAULT_APPOINTMENT_DURATION_MINUTES,
      employeeId: column.id === 'admin' ? null : column.id,
      employeeName: column.id === 'admin' ? 'Admin' : column.name,
    }).length > 0;
  }
  protected bookSlot(column: AgendaColumn, time: string): void {
    if (!column.bookable || !column.freeTimes.includes(time)) return;
    this.openForm();
    this.draft.employeeId = column.id === 'admin' ? null : column.id;
    this.changeDraftTime(time);
  }
  protected editHours(column: AgendaColumn): void {
    if (!column.bookable || this.shiftState() !== 'ready' || this.loadedShiftDate() !== this.selectedDate()) return;
    const employeeId = column.id === 'admin' ? null : column.id;
    const date = this.selectedDate();
    const savedSchedule = this.schedules().find(row => row.employeeId === employeeId && row.date === date);
    const slots = savedSchedule?.slots ?? [...DEFAULT_WORK_SLOTS];
    this.shiftError.set('');
    this.shiftEditor.set({ name: column.name, schedule: { date, employeeId, slots: [...slots] } });
  }
  protected closeShiftEditor(): void { if (!this.shiftSaving()) this.shiftEditor.set(null); }
  protected async saveHours(slots: number[]): Promise<void> {
    const editor = this.shiftEditor();
    if (!editor || this.shiftSaving()) return;
    const validationError = validateWorkSlots(slots);
    if (validationError) { this.shiftError.set(validationError); return; }
    this.shiftSaving.set(true);
    this.shiftError.set('');
    try {
      await this.repo.saveWorkSchedule({ ...editor.schedule, slots });
      this.shiftEditor.set(null);
      await this.fetchHours(this.selectedDate(), true);
      this.showNotice('Turno salvato.');
    } catch (error) { this.shiftError.set(databaseConstraintMessage(error, 'schedule')); }
    finally { this.shiftSaving.set(false); }
  }

  private async load(): Promise<void> {
    try {
      const [appointments, clients, employees, settingsResult, serviceResult] = await Promise.all([
        this.repo.listAppointments(), this.repo.listClients(), this.repo.listEmployees(),
        this.repo.loadSettings().then((settings) => ({ settings, unavailable: false as const }))
          .catch(() => ({ settings: null, unavailable: true as const })),
        this.repo.listServices().then((services) => ({ services, unavailable: false as const }))
          .catch(() => ({ services: [] as string[], unavailable: true as const })),
      ]);
      this.appointments.set(appointments); this.clients.set(clients); this.employees.set(employees);
      this.servicesUnavailable.set(serviceResult.unavailable);
      this.settingsUnavailable.set(settingsResult.unavailable || this.repo.hasSettingsWarning());
      const persistedSettings = { ...(settingsResult.settings ?? this.settings()), services: serviceResult.services };
      this.settings.set(persistedSettings); this.settingsDraft = structuredClone(persistedSettings);
    } catch { this.showNotice(this.copy.ui.genericError); }
    this.storageWarning.set(this.repo.hasStorageWarning());
  }

  protected showNotice(message: string): void {
    if (this.noticeTimeout) clearTimeout(this.noticeTimeout);
    this.notice.set(message);
    this.noticeTimeout = setTimeout(() => {
      this.notice.set('');
      this.noticeTimeout = undefined;
    }, 3000);
  }
  protected dismissNotice(): void {
    if (this.noticeTimeout) clearTimeout(this.noticeTimeout);
    this.noticeTimeout = undefined;
    this.notice.set('');
  }

  protected openForm(): void { if (this.appointmentSaving()) return; this.editingId.set(''); this.editingAppointment.set(null); this.recurrenceEnabled.set(false); this.appointmentRecurrence.set(null); this.recurrenceDialogOpen.set(false); Object.assign(this.draft, this.emptyDraft()); this.draft.date = this.selectedDate(); void this.fetchFormHours(this.draft.date); this.formError.set(''); this.formOpen.set(true); }
  protected setAppointmentRecurrence(event: Event): void {
    const enabled = (event.target as HTMLSelectElement).value === 'yes';
    if (!enabled) {
      this.recurrenceEnabled.set(false);
      this.appointmentRecurrence.set(null);
      this.recurrenceDialogOpen.set(false);
      return;
    }
    this.recurrenceEnabled.set(true);
    this.openAppointmentRecurrenceDialog();
  }
  protected openAppointmentRecurrenceDialog(): void {
    const current = this.appointmentRecurrence();
    this.recurrenceDraft = {
      date: this.draft.date,
      time: this.draft.time,
      service: this.draft.service,
      intervalWeeks: current?.intervalWeeks ?? 1,
      untilDate: current?.untilDate ?? '',
    };
    this.recurrenceDialogOpen.set(true);
  }
  protected cancelAppointmentRecurrence(): void {
    this.recurrenceDialogOpen.set(false);
    if (!this.appointmentRecurrence()) this.recurrenceEnabled.set(false);
  }
  protected setRecurrenceIntervalWeeks(value: string): void {
    const weeks = Number(value);
    if (Number.isInteger(weeks) && weeks >= 1 && weeks <= 4) this.recurrenceDraft.intervalWeeks = weeks as 1 | 2 | 3 | 4;
  }
  protected recurrenceMinimumEndDate(): string {
    return appointmentRecurrenceNextDate(this.recurrenceDraft.date, this.recurrenceDraft.intervalWeeks) ?? '';
  }
  protected confirmAppointmentRecurrence(): void {
    const { date, time, service, intervalWeeks, untilDate } = this.recurrenceDraft;
    if (!date || !time || !untilDate) {
      this.formError.set('Completa data, ora e scadenza della ricorrenza.');
      return;
    }
    const timeError = validateAppointmentTime(time);
    if (timeError) {
      this.formError.set(timeError);
      return;
    }
    if (appointmentRecurrenceDates(date, intervalWeeks, untilDate).length < 2) {
      this.formError.set('La scadenza deve includere almeno un appuntamento successivo.');
      return;
    }
    const duration = appointmentDurationFromTimes(this.draft.time, this.draft.endTime) ?? DEFAULT_APPOINTMENT_DURATION_MINUTES;
    const endTime = addMinutesToTime(time, duration);
    if (!endTime) {
      this.formError.set('L’ora scelta non consente di mantenere la durata dell’appuntamento.');
      return;
    }
    Object.assign(this.draft, { date, time, endTime, service });
    this.appointmentRecurrence.set({ intervalWeeks, untilDate });
    this.recurrenceEnabled.set(true);
    this.recurrenceDialogOpen.set(false);
    this.formError.set('');
    void this.fetchFormHours(date, true);
  }
  protected appointmentWeekdayLabel(date: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!match) return '';
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const value = new Date(Date.UTC(year, month - 1, day));
    if (value.getUTCFullYear() !== year || value.getUTCMonth() !== month - 1 || value.getUTCDate() !== day) return '';
    const weekday = new Intl.DateTimeFormat('it-IT', { weekday: 'long', timeZone: 'UTC' }).format(value);
    return `${weekday.charAt(0).toLocaleUpperCase('it')}${weekday.slice(1)}`;
  }
  protected addEmployee(): void { if (this.employeeSaving()) return; this.editingEmployee.set(null); this.employeeDraft.firstName = ''; this.employeeDraft.lastName = ''; this.employeeFormError.set(''); this.employeeFormOpen.set(true); }
  protected editEmployee(employee: Employee): void { if (this.employeeSaving()) return; this.editingEmployee.set(employee); this.employeeDraft.firstName = employee.firstName; this.employeeDraft.lastName = employee.lastName; this.employeeFormError.set(''); this.employeeFormOpen.set(true); }
  protected closeEmployeeForm(): void { if (this.employeeSaving()) return; this.employeeFormOpen.set(false); this.employeeFormError.set(''); }
  protected async saveEmployee(): Promise<void> {
    if (this.employeeSaving()) return;
    const firstName = this.employeeDraft.firstName.trim();
    const lastName = this.employeeDraft.lastName.trim();
    this.employeeFormError.set('');
    const nameError = validateName(firstName, 'Nome') ?? validateName(lastName, 'Cognome');
    if (nameError) { this.employeeFormError.set(nameError); return; }
    const original = this.editingEmployee();
    this.employeeSaving.set(true);
    try {
      const employee: Employee = {
        ...(original ?? { id: crypto.randomUUID(), createdAt: new Date().toISOString() }),
        firstName,
        lastName,
        isActive: original?.isActive ?? true,
      };
      await this.repo.saveEmployee(employee);
      this.employees.update((rows) => [...rows.filter((item) => item.id !== employee.id), employee]
        .sort((a, b) => a.lastName.localeCompare(b.lastName, 'it') || a.firstName.localeCompare(b.firstName, 'it')));
      this.showNotice(original ? 'Dati dipendente aggiornati.' : 'Dipendente aggiunto.');
      this.employeeFormOpen.set(false);
      this.employeeFormError.set('');
    } catch (error) { this.employeeFormError.set(databaseConstraintMessage(error, 'employee')); }
    finally { this.employeeSaving.set(false); }
  }
  protected dismissConfirmation(): void { this.pendingConfirmation.set(null); }
  protected async acceptConfirmation(): Promise<void> {
    const confirmation = this.pendingConfirmation();
    this.pendingConfirmation.set(null);
    if (confirmation) await confirmation.action();
  }
  protected removeEmployee(employee: Employee): void {
    this.pendingConfirmation.set({
      title: 'Conferma eliminazione',
      message: `Eliminare ${employee.firstName} ${employee.lastName}? Gli appuntamenti storici resteranno.`,
      confirmLabel: 'Elimina dipendente',
      action: async () => {
        try { await this.repo.deleteEmployee(employee.id); }
        catch (error) { this.showNotice(databaseConstraintMessage(error, 'employee')); return; }
        await this.load();
        this.showNotice('Dipendente eliminato.');
      },
    });
  }
  protected archivedEmployee(): Employee | null {
    const employeeId = this.draft.employeeId;
    if (!employeeId) return null;
    const employee = this.employees().find((item) => item.id === employeeId);
    return employee?.isActive === false ? employee : null;
  }
  protected archivedEmployeeName(): string {
    const employee = this.archivedEmployee();
    if (!employee) return '';
    const prior = this.editingAppointment();
    return prior?.employeeId === employee.id && prior.employeeName
      ? prior.employeeName
      : `${employee.firstName} ${employee.lastName}`;
  }
  protected legacyEmployeeName(): string | null {
    if (this.draft.employeeId !== LEGACY_EMPLOYEE_ASSIGNMENT) return null;
    const prior = this.editingAppointment();
    if (!prior || prior.employeeId != null || !prior.employeeName || prior.employeeName === 'Admin') return null;
    return prior.employeeName;
  }

  protected addClient(): void {
    if (this.clientSaving()) return;
    this.editingClient.set(null);
    Object.assign(this.clientDraft, {
      firstName: '', lastName: '', phone: '', notes: '', whatsappConsent: false,
      recurrenceFrequency: '', recurrenceDay: null,
    });
    this.clientRecurrenceTouched = false;
    this.clientFormError.set('');
    this.clientFormOpen.set(true);
  }

  protected setClientRecurrenceEnabled(event: Event): void {
    const enabled = (event.currentTarget as HTMLInputElement).checked;
    this.clientRecurrenceTouched = true;
    if (!enabled) {
      this.clientDraft.recurrenceFrequency = '';
      this.clientDraft.recurrenceDay = null;
      return;
    }
    if (!this.clientDraft.recurrenceFrequency) this.clientDraft.recurrenceFrequency = 'weekly';
  }

  protected changeClientRecurrenceFrequency(event: Event): void {
    const frequency = (event.currentTarget as HTMLSelectElement).value as ClientRecurrenceFrequency;
    if (frequency !== this.clientDraft.recurrenceFrequency) this.clientDraft.recurrenceDay = null;
    this.clientRecurrenceTouched = true;
    this.clientDraft.recurrenceFrequency = frequency;
  }

  protected changeClientRecurrenceDay(day: number | null): void {
    this.clientRecurrenceTouched = true;
    this.clientDraft.recurrenceDay = day;
  }

  protected clientRecurrenceLabel(recurrence: ClientRecurrence): string {
    if (recurrence.frequency === 'weekly') {
      const weekday = this.recurrenceWeekdays.find((item) => item.value === recurrence.day)?.label.toLocaleLowerCase('it');
      return `Ricorrente · ogni ${weekday ?? `giorno ${recurrence.day}`}`;
    }
    return `Ricorrente · ogni mese, il giorno ${recurrence.day}`;
  }

  protected openContactImport(): void {
    if (this.contactImportSaving()) return;
    this.contactImports.set([]);
    this.contactImportError.set('');
    this.contactImportOpen.set(true);
  }

  protected async readContactFiles(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;

    this.contactImports.set([]);
    this.contactImportError.set('');
    this.contactImportOpen.set(true);
    try {
      const contacts = (await Promise.all(files.map((file) => file.text()))).flatMap(parseVCardContacts);
      if (!contacts.length) {
        this.contactImportError.set('Il file selezionato non contiene contatti vCard leggibili. Scegli un file .vcf esportato da Contatti.');
        return;
      }
      this.contactImports.set(this.prepareContactImports(contacts));
    } catch {
      this.contactImportError.set('Non riesco a leggere il file dei contatti. Riprova scegliendo un file .vcf.');
    }
  }

  private prepareContactImports(contacts: readonly VCardContact[]): ContactImportRow[] {
    const knownPhones = new Set(this.clients().map((client) =>
      normalizePhoneNumber(client.phone, '+39').e164 ?? client.phone,
    ));

    return contacts.map((contact, id) => {
      const firstName = contact.firstName.trim();
      const lastName = contact.lastName.trim();
      const normalizedPhone = normalizePhoneNumber(contact.phone, '+39');
      const nameError = validateName(firstName, 'Nome') ?? validateOptionalName(lastName, 'Cognome');
      let status: ContactImportStatus = 'ready';
      let message = '';

      if (nameError) {
        status = 'invalid';
        message = nameError;
      } else if (!normalizedPhone.e164) {
        status = 'invalid';
        message = normalizedPhone.error ?? 'Numero di telefono non valido.';
      } else if (knownPhones.has(normalizedPhone.e164)) {
        status = 'duplicate';
        message = 'Numero già presente in rubrica o duplicato nel file.';
      } else {
        knownPhones.add(normalizedPhone.e164);
        message = 'Pronto per l’importazione.';
      }

      return {
        id,
        firstName,
        lastName,
        phone: normalizedPhone.e164 ?? '',
        rawPhone: contact.phone,
        selected: status === 'ready',
        status,
        message,
      };
    });
  }

  protected toggleContactImport(id: number, event: Event): void {
    const selected = (event.currentTarget as HTMLInputElement).checked;
    this.contactImports.update((contacts) => contacts.map((contact) =>
      contact.id === id && (contact.status === 'ready' || contact.status === 'error')
        ? { ...contact, selected }
        : contact,
    ));
  }

  protected closeContactImport(): void {
    if (this.contactImportSaving()) return;
    this.contactImportOpen.set(false);
    this.contactImports.set([]);
    this.contactImportError.set('');
  }

  protected async saveContactImports(): Promise<void> {
    if (this.contactImportSaving()) return;
    const selected = this.contactImports().filter((contact) =>
      contact.selected && (contact.status === 'ready' || contact.status === 'error'),
    );
    if (!selected.length) return;

    this.contactImportSaving.set(true);
    this.contactImportError.set('');
    let imported = 0;
    let duplicates = 0;
    let failed = 0;
    try {
      for (const contact of selected) {
        try {
          const existing = await this.repo.findClientByPhone(contact.phone);
          if (existing) {
            this.updateContactImport(contact.id, 'duplicate', false, 'Numero già presente in rubrica.');
            duplicates += 1;
            continue;
          }
          const client = await this.repo.createImportedClient({
            firstName: contact.firstName,
            lastName: contact.lastName,
            phone: contact.phone,
          });
          this.upsertClientState(client);
          this.updateContactImport(contact.id, 'imported', false, 'Importato.');
          imported += 1;
        } catch (error) {
          if (isUniqueConstraintViolation(error, 'clients_owner_id_phone_key')) {
            this.updateContactImport(contact.id, 'duplicate', false, 'Numero già presente in rubrica.');
            duplicates += 1;
          } else {
            this.updateContactImport(contact.id, 'error', true, databaseConstraintMessage(error, 'client'));
            failed += 1;
          }
        }
      }

      const summary = [
        imported ? `Importate ${imported} ${imported === 1 ? 'cliente' : 'clienti'}.` : '',
        duplicates ? `Saltati ${duplicates} ${duplicates === 1 ? 'duplicato' : 'duplicati'}.` : '',
      ].filter(Boolean).join(' ');
      if (summary) this.showNotice(summary);
      if (failed) this.contactImportError.set(`${failed} contatti non sono stati importati. Restano selezionati: controlla gli errori e riprova.`);
    } finally {
      this.contactImportSaving.set(false);
    }
  }

  private updateContactImport(id: number, status: ContactImportStatus, selected: boolean, message: string): void {
    this.contactImports.update((contacts) => contacts.map((contact) =>
      contact.id === id ? { ...contact, status, selected, message } : contact,
    ));
  }

  protected selectAppointmentClient(id: string): void {
    const client = this.clients().find((item) => item.id === id);
    this.draft.clientId = client?.id ?? '';
    this.draft.addToContacts = Boolean(client);
    if (client) {
      const parts = client.name.trim().split(/\s+/);
      const firstName = client.firstName || parts.shift() || '';
      const fallbackLastName = parts[0] === firstName ? parts.slice(1).join(' ') : parts.join(' ');
      this.draft.firstName = firstName;
      this.draft.lastName = client.lastName ?? fallbackLastName;
      this.draft.clientName = client.name;
      this.draft.phone = phoneForDisplay(client.phone);
      this.draft.reminderConsent = client.whatsappConsent;
    } else {
      this.draft.firstName = '';
      this.draft.lastName = '';
      this.draft.clientName = '';
      this.draft.phone = '';
      this.draft.reminderConsent = false;
    }
  }
  protected showPicker(input: HTMLInputElement): void { try { input.showPicker(); } catch { input.click(); } }
  protected toggleTheme(): void { this.darkMode.update((dark) => !dark); saveThemePreference(this.darkMode()); }
  protected toggleSingleAgendaView(): void { this.singleAgendaView.update((single) => !single); }
  protected selectMobileAgendaView(value: string): void { if (value === 'all') { this.singleAgendaView.set(false); return; } this.selectedAgendaColumnId.set(value); this.singleAgendaView.set(true); }
  protected toggleAppointment(id: string): void { this.collapsedAppointments.update((collapsed) => { const next = new Set(collapsed); if (next.has(id)) next.delete(id); else next.add(id); return next; }); }
  protected selectAgendaColumn(id: string): void { this.selectedAgendaColumnId.set(id); }
  protected closeForm(): void { if (this.appointmentSaving()) return; this.formOpen.set(false); this.editingAppointment.set(null); this.recurrenceEnabled.set(false); this.appointmentRecurrence.set(null); this.recurrenceDialogOpen.set(false); this.formError.set(''); void this.fetchHours(this.selectedDate()); }
  protected edit(item: Appointment): void { this.recurrenceEnabled.set(false); this.appointmentRecurrence.set(null); this.recurrenceDialogOpen.set(false); this.editingId.set(item.id); this.editingAppointment.set(item); const parts = item.clientName.trim().split(/\s+/); const linkedClient = this.clients().find((client) => client.id === item.clientId); Object.assign(this.draft, this.emptyDraft(), {clientId:item.clientId,clientName:item.clientName,firstName:parts.shift()||'',lastName:parts.join(' ')||parts[0]||'',phone:phoneForDisplay(item.phone),date:item.date,time:item.time,endTime:addMinutesToTime(item.time, appointmentDurationMinutes(item.durationMinutes)),service:item.service,notes:item.notes,reminderConsent:item.reminderConsent,addToContacts:Boolean(linkedClient),employeeId:item.employeeId??(item.employeeName&&item.employeeName!=='Admin'?LEGACY_EMPLOYEE_ASSIGNMENT:null)}); void this.fetchFormHours(this.draft.date); this.formError.set(''); this.formOpen.set(true); }
  protected startAppointment(client: Client): void { this.openForm(); this.selectAppointmentClient(client.id); this.navigateTo('agenda'); }
  protected editClient(client: Client): void {
    if (this.clientSaving()) return;
    const parts = client.name.trim().split(/\s+/);
    this.editingClient.set(client);
    this.clientDraft.firstName = client.firstName || parts.shift() || '';
    const fallbackLastName = parts[0] === this.clientDraft.firstName ? parts.slice(1).join(' ') : parts.join(' ');
    this.clientDraft.lastName = client.lastName ?? fallbackLastName;
    this.clientDraft.phone = phoneForDisplay(client.phone);
    this.clientDraft.notes = client.notes;
    this.clientDraft.whatsappConsent = client.whatsappConsent;
    this.clientDraft.recurrenceFrequency = client.recurrence?.frequency ?? '';
    this.clientDraft.recurrenceDay = client.recurrence?.day ?? null;
    this.clientRecurrenceTouched = false;
    this.clientFormError.set('');
    this.clientFormOpen.set(true);
  }
  protected closeClientForm(): void { if (this.clientSaving()) return; this.clientFormOpen.set(false); this.clientFormError.set(''); }
  protected async saveClient(): Promise<void> {
    if (this.clientSaving()) return;
    const original = this.editingClient();
    const firstName = this.clientDraft.firstName.trim();
    const lastName = this.clientDraft.lastName.trim();
    const phone = normalizePhoneNumber(this.clientDraft.phone, '+39');
    this.clientFormError.set('');
    const nameError = validateName(firstName, 'Nome') ?? validateOptionalName(lastName, 'Cognome');
    if (nameError) {
      this.clientFormError.set(nameError);
      return;
    }
    if (!phone.e164) {
      this.clientFormError.set(phone.error ?? this.copy.form.invalidPhone);
      return;
    }
    const recurrenceFrequency = this.clientDraft.recurrenceFrequency;
    const recurrenceDay = this.clientDraft.recurrenceDay;
    const recurrenceMaxDay = recurrenceFrequency === 'weekly' ? 7 : 31;
    if (recurrenceFrequency && (recurrenceDay === null || !Number.isInteger(recurrenceDay) ||
      recurrenceDay < 1 || recurrenceDay > recurrenceMaxDay)) {
      this.clientFormError.set(recurrenceFrequency === 'weekly'
        ? 'Seleziona un giorno della settimana per la prenotazione ricorrente.'
        : 'Seleziona un giorno del mese per la prenotazione ricorrente.');
      return;
    }
    if (this.clients().some((client) => client.id !== original?.id &&
      (client.phone === phone.e164 || normalizePhoneNumber(client.phone, '+39').e164 === phone.e164))) {
      this.clientFormError.set('Esiste già una cliente con questo numero. Apri il contatto esistente per modificarlo.');
      return;
    }
    this.clientSaving.set(true);
    try {
      const clientWithPhone = await this.repo.findClientByPhone(phone.e164);
      if (clientWithPhone && clientWithPhone.id !== original?.id) {
        this.clientFormError.set('Esiste già una cliente con questo numero. Apri il contatto esistente per modificarlo.');
        return;
      }
      const recurrence: ClientRecurrence | null | undefined = this.clientRecurrenceTouched
        ? recurrenceFrequency
          ? { frequency: recurrenceFrequency, day: recurrenceDay! }
          : original?.recurrence ? null : undefined
        : undefined;
      const client: Client = {
        ...(original ?? { id: crypto.randomUUID(), createdAt: new Date().toISOString() }),
        firstName, lastName, name: [firstName, lastName].filter(Boolean).join(' '), phone: phone.e164,
        notes: this.clientDraft.notes.trim(), whatsappConsent: this.clientDraft.whatsappConsent,
        ...(recurrence !== undefined ? { recurrence } : {}),
      };
      if (recurrence === undefined) delete client.recurrence;
      await this.repo.saveClient(client);
      this.upsertClientState(client);
      this.showNotice(original ? 'Dati cliente aggiornati.' : 'Cliente aggiunta alla rubrica.');
      this.clientFormOpen.set(false);
      this.clientFormError.set('');
    } catch (err) {
      if (isUniqueConstraintViolation(err, 'clients_owner_id_phone_key')) {
        try { this.clients.set(await this.repo.listClients()); } catch { /* Keep the current list when refresh is unavailable. */ }
      }
      this.clientFormError.set(databaseConstraintMessage(err, 'client'));
    } finally {
      this.clientSaving.set(false);
    }
  }
  private upsertClientState(client: Client): void {
    this.clients.update((current) => {
      const existing = current.find((item) => item.id === client.id);
      const saved = client.recurrence === undefined && existing?.recurrence
        ? { ...client, recurrence: existing.recurrence }
        : client;
      return [...current.filter((item) => item.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name, 'it'));
    });
  }
  protected async saveAppointment(
    overlapAcknowledgement: AppointmentOverlapAcknowledgement[] = [],
    recurrenceAcknowledgements: RecurrenceOverlapAcknowledgements = {},
  ): Promise<void> {
    if (this.appointmentSaving()) return;
    this.formError.set('');
    const phone = normalizePhoneNumber(this.draft.phone, '+39');
    if (!phone.e164) { this.formError.set(phone.error ?? this.copy.form.invalidPhone); return; }
    const firstName = this.draft.firstName.trim();
    const lastName = this.draft.lastName.trim();
    const nameError = validateName(firstName, 'Nome') ?? validateOptionalName(lastName, 'Cognome');
    if (nameError) { this.formError.set(nameError); return; }
    const clientName = [firstName, lastName].filter(Boolean).join(' ');
    if (Array.from(clientName).length > DATABASE_LIMITS.appointmentName) {
      this.formError.set(`Il nome completo della cliente non può superare ${DATABASE_LIMITS.appointmentName} caratteri.`);
      return;
    }
    if (!this.draft.date || !this.draft.time || !this.draft.endTime) { this.formError.set(this.copy.form.required); return; }
    const timeError = validateAppointmentTime(this.draft.time);
    if (timeError) { this.formError.set(timeError); return; }
    const durationMinutes = appointmentDurationFromTimes(this.draft.time, this.draft.endTime);
    if (durationMinutes === null) {
      this.formError.set('L’ora di fine deve essere successiva all’inizio e a intervalli di mezz’ora.');
      return;
    }
    const durationError = validateAppointmentDuration(durationMinutes);
    if (durationError) { this.formError.set(durationError); return; }

    const existing = this.appointments();
    const prior = this.editingId()
      ? existing.find((item) => item.id === this.editingId()) ?? this.editingAppointment() ?? undefined
      : undefined;
    const employee = this.employees().find((item) => item.id === this.draft.employeeId);
    const legacyEmployeeName = this.legacyEmployeeName();
    const requestedEmployeeId = this.draft.employeeId === LEGACY_EMPLOYEE_ASSIGNMENT ? null : this.draft.employeeId ?? null;
    const requestedEmployeeName = legacyEmployeeName ?? (employee ? `${employee.firstName} ${employee.lastName}` : 'Admin');
    const sameAssignee = !!prior && prior.employeeId === requestedEmployeeId &&
      (requestedEmployeeId !== null || prior.employeeName === requestedEmployeeName);
    const sameBooking = !!prior && sameAssignee && prior.date === this.draft.date && prior.time === this.draft.time &&
      appointmentDurationMinutes(prior.durationMinutes) === durationMinutes;
    let overlapAcknowledgementForWrite: AppointmentOverlapAcknowledgement[] = [];
    const status = prior?.status ?? 'confirmed';

    if (status === 'confirmed') {
      if (!sameBooking && this.formScheduleState(this.draft.date) !== 'missing' && !this.formTimes().includes(this.draft.time)) {
        this.formError.set('Questa fascia non è disponibile per la persona selezionata o non copre l’intera durata. Scegli un altro orario.');
        return;
      }
      if (isAppointmentSlotAtCapacity(existing, {
        date: this.draft.date,
        time: this.draft.time,
        excludeId: this.editingId() || undefined,
      })) {
        this.formError.set('La fascia ha già raggiunto il limite di 3 appuntamenti confermati. Scegli un altro orario.');
        return;
      }
      const overlaps = findAppointmentOverlaps(existing, {
        date: this.draft.date,
        time: this.draft.time,
        durationMinutes,
        employeeId: requestedEmployeeId,
        employeeName: requestedEmployeeName,
        excludeId: this.editingId() || undefined,
      });
      if (overlaps.length && !this.appointmentRecurrence() && !overlapAcknowledgementsMatch(overlaps, overlapAcknowledgement)) {
        this.requestOverlapConfirmation(overlaps, requestedEmployeeName, this.draft.date, clientName, this.draft.time, durationMinutes);
        return;
      }
      overlapAcknowledgementForWrite = !this.appointmentRecurrence() && overlaps.length ? overlapAcknowledgement : [];
    }

    let matchedClient = this.clients().find((item) => item.id === this.draft.clientId) || this.clients().find((item) =>
      item.phone === phone.e164 || normalizePhoneNumber(item.phone, '+39').e164 === phone.e164);
    if (!matchedClient && !this.draft.clientId && this.draft.addToContacts) {
      this.appointmentSaving.set(true);
      try {
        matchedClient = await this.repo.findClientByPhone(phone.e164) ?? undefined;
      } catch (error) {
        this.formError.set(databaseConstraintMessage(error, 'client'));
        return;
      } finally {
        this.appointmentSaving.set(false);
      }
    }
    const existingClientId = this.draft.clientId || prior?.clientId || matchedClient?.id || '';
    const isNewClient = !existingClientId && !matchedClient;
    const clientId = existingClientId || (this.draft.addToContacts && isNewClient ? crypto.randomUUID() : '');
    const client: Client = {
      id: clientId,
      firstName,
      lastName,
      name: clientName,
      phone: phone.e164,
      whatsappConsent: this.draft.reminderConsent,
      notes: matchedClient?.notes || '',
      createdAt: matchedClient?.createdAt || prior?.createdAt || new Date().toISOString(),
    };
    const employeeName = legacyEmployeeName ?? (employee
      ? employee.isActive === false && prior?.employeeId === employee.id
        ? prior.employeeName || `${employee.firstName} ${employee.lastName}`
        : `${employee.firstName} ${employee.lastName}`
      : 'Admin');
    const appointment: Appointment = {
      id: this.editingId() || crypto.randomUUID(),
      clientId: client.id,
      clientName,
      phone: client.phone,
      date: this.draft.date,
      time: this.draft.time,
      durationMinutes,
      service: this.draft.service.trim(),
      notes: this.draft.notes.trim(),
      status,
      reminderConsent: this.draft.reminderConsent,
      createdAt: prior?.createdAt || new Date().toISOString(),
      employeeId: employee?.id ?? null,
      employeeName,
    };
    let clientSaveAttempted = false;
    let clientSaved = false;
    let saveStage: 'appointment' | 'client' | 'schedule' = 'appointment';
    let seriesEntries: AppointmentBatchWriteEntry[] | null = null;
    let seriesSchedules: DailyWorkSchedule[] = [];
    this.appointmentSaving.set(true);
    try {
      await this.repo.ensureAppointmentFeatureSchema();
      const recurrence = this.appointmentRecurrence();
      if (recurrence) {
        const preparedSeries = await this.prepareAppointmentSeries(appointment, recurrence, recurrenceAcknowledgements);
        if (!preparedSeries) return;
        seriesEntries = preparedSeries.entries;
        seriesSchedules = preparedSeries.schedulesToSave;
      }
      if (!seriesEntries && !sameBooking && status === 'confirmed' && !legacyEmployeeName && this.formScheduleState(appointment.date) === 'ready' &&
        !this.formScheduleRows(appointment.date).some(row => row.date === appointment.date && row.employeeId === appointment.employeeId)) {
        saveStage = 'schedule';
        const defaultSchedule: DailyWorkSchedule = {
          date: appointment.date,
          employeeId: appointment.employeeId ?? null,
          slots: [...DEFAULT_WORK_SLOTS],
        };
        await this.repo.saveWorkSchedule(defaultSchedule);
        this.formSchedules.update(rows => [...rows, defaultSchedule]);
      }
      if (isNewClient && this.draft.addToContacts) {
        saveStage = 'client';
        clientSaveAttempted = true;
        await this.repo.saveClient(client);
        clientSaved = true;
        this.upsertClientState(client);
        this.draft.clientId = client.id;
      }
      saveStage = 'appointment';
      if (seriesEntries) {
        if (seriesSchedules.length) {
          saveStage = 'schedule';
          for (const schedule of seriesSchedules) await this.repo.saveWorkSchedule(schedule);
          this.formSchedules.update(rows => [...rows.filter(row => !seriesSchedules.some(saved =>
            saved.date === row.date && saved.employeeId === row.employeeId)), ...seriesSchedules]);
          saveStage = 'appointment';
        }
        await this.repo.saveAppointments(seriesEntries);
        const savedSeries = seriesEntries.map(({ appointment: item }) => item);
        const savedIds = new Set(savedSeries.map(item => item.id));
        this.appointments.update(rows => [...rows.filter(item => !savedIds.has(item.id)), ...savedSeries]
          .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)));
      } else {
        await this.repo.saveAppointment(appointment, { overlapAcknowledgement: overlapAcknowledgementForWrite });
        this.appointments.update((rows) => [...rows.filter((item) => item.id !== appointment.id), appointment]
          .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)));
      }
      this.selectedDate.set(appointment.date);
      this.showNotice(seriesEntries
        ? `Creati ${seriesEntries.length} appuntamenti ricorrenti.`
        : this.copy.form.saveSuccess);
      this.formOpen.set(false);
      this.editingAppointment.set(null);
      this.recurrenceEnabled.set(false);
      this.appointmentRecurrence.set(null);
      this.recurrenceDialogOpen.set(false);
      this.formError.set('');
      void this.fetchHours(this.selectedDate());
    } catch (err) {
      if (saveStage === 'appointment' && isOverlapConfirmationRequired(err)) {
        let refreshedOverlaps: Appointment[] | null = null;
        try {
          const refreshed = await this.repo.listAppointments();
          this.appointments.set(refreshed);
          await this.fetchFormHours(this.draft.date, true);
          refreshedOverlaps = findAppointmentOverlaps(refreshed, {
            date: this.draft.date,
            time: this.draft.time,
            durationMinutes,
            employeeId: requestedEmployeeId,
            employeeName: requestedEmployeeName,
            excludeId: this.editingId() || undefined,
          });
        } catch {
          // Preserve the database rejection when the latest appointment list cannot be read.
        }
        if (refreshedOverlaps?.length && !overlapAcknowledgementsMatch(refreshedOverlaps, overlapAcknowledgementForWrite)) {
          this.requestOverlapConfirmation(refreshedOverlaps, requestedEmployeeName, this.draft.date, clientName, this.draft.time, durationMinutes);
          if (clientSaved) this.formError.set('La cliente è già in rubrica e non verrà duplicata. Rivedi la sovrapposizione aggiornata e conferma o modifica l’appuntamento.');
          return;
        }
        if (refreshedOverlaps && !refreshedOverlaps.length) {
          this.formError.set(`${clientSaved ? 'La cliente è già in rubrica e non verrà duplicata. ' : ''}L’agenda è cambiata durante il salvataggio e non risultano più sovrapposizioni. Controlla i dati e salva di nuovo.`);
          return;
        }
        this.formError.set(databaseConstraintMessage(err, 'appointment'));
      } else if (clientSaveAttempted && !clientSaved) {
        if (isUniqueConstraintViolation(err, 'clients_owner_id_phone_key')) {
          try { this.clients.set(await this.repo.listClients()); } catch { /* Keep the current list when refresh is unavailable. */ }
        }
        this.formError.set(databaseConstraintMessage(err, 'client'));
      } else if (clientSaved) {
        if (saveStage === 'appointment') await this.fetchFormHours(this.draft.date, true);
        this.formError.set(`La cliente è già in rubrica e non verrà duplicata. ${databaseConstraintMessage(err, saveStage)}`);
      } else {
        if (saveStage === 'appointment' && ['23505', '23514', '23P01'].includes((err as { code?: string } | null)?.code ?? '')) {
          await this.fetchFormHours(this.draft.date, true);
        }
        this.formError.set(databaseConstraintMessage(err, saveStage));
      }
    } finally {
      this.appointmentSaving.set(false);
    }
  }
  private async prepareAppointmentSeries(
    initial: Appointment,
    recurrence: AppointmentRecurrencePlan,
    acknowledgementsByDate: RecurrenceOverlapAcknowledgements,
  ): Promise<{ entries: AppointmentBatchWriteEntry[]; schedulesToSave: DailyWorkSchedule[] } | null> {
    const dates = appointmentRecurrenceDates(initial.date, recurrence.intervalWeeks, recurrence.untilDate);
    if (dates.length < 2) {
      this.formError.set('La scadenza deve includere almeno un appuntamento successivo.');
      return null;
    }

    const appointments = dates.map((date, index) => ({
      ...initial,
      id: index === 0 ? initial.id : crypto.randomUUID(),
      date,
    }));
    const existing = await this.repo.listAppointments();
    this.appointments.set(existing);
    const schedulesToSave: DailyWorkSchedule[] = [];

    let scheduleFeatureAvailable = this.formScheduleState(initial.date) !== 'missing';
    let scheduleRowsRead = 0;
    if (initial.status === 'confirmed') {
      for (const appointment of appointments) {
        let schedules: DailyWorkSchedule[] = [];
        if (scheduleFeatureAvailable) {
          try {
            schedules = await this.repo.listWorkSchedules(appointment.date);
            scheduleRowsRead += 1;
          } catch (error) {
            const code = (error as { code?: string } | null)?.code;
            if ((code === 'PGRST205' || code === '42P01') && scheduleRowsRead === 0) {
              scheduleFeatureAvailable = false;
              this.formShiftState.set('missing');
            } else {
              throw error;
            }
          }
        }
        if (!canScheduleAppointment(
          schedules,
          appointment.date,
          appointment.employeeId ?? null,
          appointment.time,
          appointmentDurationMinutes(appointment.durationMinutes),
        )) {
          this.formError.set(`La fascia ${appointment.time} del ${this.displayDate(appointment.date)} non è disponibile per la persona selezionata o non copre l’intera durata.`);
          return null;
        }
        if (scheduleFeatureAvailable && !schedules.some(row => row.date === appointment.date && row.employeeId === appointment.employeeId)) {
          schedulesToSave.push({
            date: appointment.date,
            employeeId: appointment.employeeId ?? null,
            slots: [...DEFAULT_WORK_SLOTS],
          });
        }
      }
    }

    const conflicts: RecurrenceOverlap[] = [];
    const entries: AppointmentBatchWriteEntry[] = [];
    for (const appointment of appointments) {
      if (appointment.status === 'confirmed' && isAppointmentSlotAtCapacity(existing, {
        date: appointment.date,
        time: appointment.time,
      })) {
        this.formError.set(`La fascia ${appointment.time} del ${this.displayDate(appointment.date)} ha già raggiunto il limite di 3 appuntamenti confermati. La serie non è stata salvata.`);
        return null;
      }
      const overlaps = appointment.status === 'confirmed'
        ? findAppointmentOverlaps(existing, {
          date: appointment.date,
          time: appointment.time,
          durationMinutes: appointmentDurationMinutes(appointment.durationMinutes),
          employeeId: appointment.employeeId ?? null,
          employeeName: appointment.employeeName,
        })
        : [];
      const acknowledgement = acknowledgementsByDate[appointment.date] ?? [];
      if (overlaps.length && !overlapAcknowledgementsMatch(overlaps, acknowledgement)) {
        conflicts.push({ appointment, overlaps });
      } else {
        entries.push({
          appointment,
          options: { overlapAcknowledgement: overlaps.length ? acknowledgement : [] },
        });
      }
    }

    if (conflicts.length) {
      this.requestRecurrenceOverlapConfirmation(conflicts);
      return null;
    }
    return { entries, schedulesToSave };
  }

  private requestRecurrenceOverlapConfirmation(conflicts: RecurrenceOverlap[]): void {
    const acknowledgementsByDate = Object.fromEntries(conflicts.map(({ appointment, overlaps }) =>
      [appointment.date, toOverlapAcknowledgements(overlaps)],
    ));
    const details = conflicts.map(({ appointment, overlaps }) =>
      `${this.displayDate(appointment.date)} alle ${appointment.time}: ${overlaps.map(item =>
        `${item.clientName} (${formatAppointmentTimeRange(item)})`,
      ).join('; ')}`,
    ).join(' · ');
    this.pendingConfirmation.set({
      title: 'Conferma sovrapposizioni della serie',
      message: `La serie include ${conflicts.length} appuntamenti che si sovrappongono ad altri già presenti: ${details}. Se confermi, verrà salvata l’intera serie.`,
      confirmLabel: 'Salva la serie comunque',
      dismissLabel: 'Modifica appuntamento',
      action: async () => this.saveAppointment([], acknowledgementsByDate),
    });
  }

  private requestOverlapConfirmation(
    overlaps: Appointment[],
    person: string,
    date: string,
    client: string,
    time: string,
    durationMinutes: number,
  ): void {
    const acknowledgedOverlaps = toOverlapAcknowledgements(overlaps);
    const existing = overlaps.map(item => `${item.clientName} (${formatAppointmentTimeRange(item)})`).join('; ');
    const range = formatAppointmentTimeRange({ time, durationMinutes });
    this.pendingConfirmation.set({
      title: this.copy.agenda.overlapTitle,
      message: this.copy.agenda.overlapMessage(person === 'Admin' ? 'Sissy' : person, this.displayDate(date), existing, client, range),
      confirmLabel: this.copy.agenda.overlapConfirm,
      dismissLabel: this.copy.agenda.overlapCancel,
      action: async () => this.saveAppointment(acknowledgedOverlaps),
    });
  }
  protected removeAppointment(item: Appointment): void {
    this.pendingConfirmation.set({
      title: 'Conferma eliminazione', message: this.copy.common.confirmDelete,
      confirmLabel: 'Elimina appuntamento',
      action: async () => {
        try { await this.repo.deleteAppointment(item.id); }
        catch (error) { this.showNotice(databaseConstraintMessage(error, 'appointment')); return; }
        await this.load();
      },
    });
  }
  protected removeClient(client: Client): void {
    this.pendingConfirmation.set({
      title: 'Conferma eliminazione',
      message: `Eliminare ${client.name} dalla rubrica? Gli appuntamenti restano nell’agenda.`,
      confirmLabel: 'Elimina cliente',
      action: async () => {
        try { await this.repo.deleteClient(client.id); }
        catch (error) { this.showNotice(databaseConstraintMessage(error, 'client')); return; }
        await this.load();
      },
    });
  }
  protected navigateTo(view: View): void {
    if (this.view() === view) return;
    this.salonNameUnlocked.set(false);
    this.view.set(view);
  }
  protected requestSalonNameUnlock(): void {
    if (this.view() !== 'settings' || this.salonNameUnlocked()) return;
    this.pendingConfirmation.set({
      title: 'Sbloccare il nome del salone?',
      message: 'Confermi di voler abilitare temporaneamente la modifica? Il campo si riblocca quando cambi schermata o ricarichi la pagina.',
      confirmLabel: 'Sì, sblocca',
      dismissLabel: 'Annulla',
      action: async () => {
        if (this.view() === 'settings') this.salonNameUnlocked.set(true);
      },
    });
  }
  protected setServices(value: string): void { this.settingsDraft.services = value.split('\\n').map((item) => item.trim()).filter(Boolean); }
  protected addService(): void {
    const value = this.newService.trim();
    this.settingsFormError.set('');
    const validationError = validateServiceName(value);
    if (validationError) { this.settingsFormError.set(validationError); return; }
    if (this.settingsDraft.services.some((item) => item.toLocaleLowerCase('it') === value.toLocaleLowerCase('it'))) {
      this.settingsFormError.set('Esiste già un servizio con questo nome. Modifica quello presente oppure scegli un nome diverso.');
      return;
    }
    this.settingsDraft.services = [...this.settingsDraft.services, value];
    this.newService = '';
  }
  protected removeService(index: number): void { this.settingsDraft.services = this.settingsDraft.services.filter((_item, itemIndex) => itemIndex !== index); this.settingsFormError.set(''); }
  protected insertReminderToken(input: HTMLTextAreaElement, token: string): void {
    const text = this.settingsDraft.messageTemplates.reminder;
    const start = input.selectionStart ?? text.length;
    const end = input.selectionEnd ?? start;
    const next = `${text.slice(0, start)}${token}${text.slice(end)}`;
    this.settingsDraft.messageTemplates.reminder = next;
    input.value = next;
    input.focus();
    input.setSelectionRange(start + token.length, start + token.length);
  }
  protected reminderPreview(): string {
    return renderMessageTemplate(this.settingsDraft.messageTemplates.reminder, {
      nome: 'Giulia', data: 'sabato 24 maggio', ora: '10:30', servizio: 'Taglio e piega', salone: this.settingsDraft.salonName || 'Il tuo salone',
    });
  }

  protected async saveSettings(): Promise<void> {
    if (this.settingsSaving()) return;
    this.settingsFormError.set('');
    if (this.settingsUnavailable() || this.servicesUnavailable()) {
      this.settingsFormError.set('Non posso salvare mentre le impostazioni o i servizi non sono disponibili su Supabase. Verifica la connessione e le migrazioni SQL, poi ricarica la pagina.');
      return;
    }
    const normalizedServices = this.settingsDraft.services.map((service) => service.trim());
    for (const service of normalizedServices) {
      const validationError = validateServiceName(service);
      if (validationError) { this.settingsFormError.set(validationError); return; }
    }
    if (new Set(normalizedServices.map((service) => service.toLocaleLowerCase('it'))).size !== normalizedServices.length) {
      this.settingsFormError.set('Esiste più di un servizio con lo stesso nome. Rimuovi o rinomina i duplicati prima di salvare.');
      return;
    }
    this.settingsSaving.set(true);
    let settingsSaved = false;
    try {
      this.settingsDraft.defaultCountryCode = '+39';
      await this.repo.saveSettings(this.settingsDraft);
      settingsSaved = true;
      await this.repo.saveServices(normalizedServices);
      this.settingsUnavailable.set(false);
      this.servicesUnavailable.set(false);
      this.settings.set(structuredClone({ ...this.settingsDraft, services: normalizedServices }));
      this.settingsDraft.services = normalizedServices;
      this.showNotice(this.copy.settings.saveSuccess);
    } catch (error) {
      const message = databaseConstraintMessage(error, settingsSaved ? 'service' : 'settings');
      if (settingsSaved) {
        this.servicesUnavailable.set(true);
        this.settingsFormError.set(`Le preferenze sono state salvate, ma i servizi no. ${message}`);
      } else {
        this.settingsUnavailable.set(this.repo.hasSettingsWarning());
        this.settingsFormError.set(message);
      }
    } finally { this.settingsSaving.set(false); }
  }
  protected async seedDemo(): Promise<void> { const ok=await this.repo.seedDemoData(); if(!ok){this.showNotice('Per caricare i dati demo, prima esporta o rimuovi gli appuntamenti e clienti già presenti.');return;} this.settingsDraft.demoDataEnabled=true; await this.repo.saveSettings(this.settingsDraft); await this.load(); this.showNotice(this.copy.ui.demoLoaded); }
  protected async removeDemo(): Promise<void> { await this.repo.removeDemoData(); await this.load(); this.showNotice(this.copy.ui.demoRemoved); }

  protected async importBackup(event: Event): Promise<void> { const file=(event.target as HTMLInputElement).files?.[0]; if(!file)return; try { const text=await file.text(); const ok=await this.repo.importBackup(text); if(!ok){this.showNotice(this.copy.settings.importError);return;} await this.load();this.showNotice(this.copy.settings.importSuccess); } catch { this.showNotice(this.copy.settings.importError); } finally {(event.target as HTMLInputElement).value='';} }
  protected async seedDemoNoop(): Promise<void> { await this.repo.seedDemoData(); }
  protected preview(item: Appointment, kind:'confirmation'|'reminder'): string { return renderMessageTemplate(this.settings().messageTemplates[kind],{nome:item.clientName.trim().split(/\s+/)[0]||item.clientName,data:this.displayDate(item.date),ora:formatAppointmentTimeRange(item),servizio:item.service||'il tuo appuntamento',salone:this.settings().salonName}); }
  protected openWhatsApp(item:Appointment,kind:'confirmation'|'reminder'): void { if(!item.reminderConsent){this.showNotice(this.copy.messages.consentRequired);return;} if (!item.phone.startsWith('+39') || !normalizePhoneNumber(item.phone, '+39').e164) { this.showNotice('Numero non italiano: controlla il telefono prima di aprire WhatsApp.'); return; } const number=item.phone.replace(/\D/g,'');const href=`https://wa.me/${number}?text=${encodeURIComponent(this.preview(item,kind))}`;window.open(href,'_blank','noopener,noreferrer'); }
  protected shiftDate(delta:number):void { const [y,m,d]=this.selectedDate().split('-').map(Number);const date=new Date(y,m-1,d);date.setDate(date.getDate()+delta);this.selectDay(this.localDate(date)); }
  protected displayDate(value:string):string { const [y,m,d]=value.split('-').map(Number);return new Intl.DateTimeFormat('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date(y,m-1,d)); }
  protected statusLabel(status:Appointment['status']):string { return status === 'cancelled' ? 'Annullato' : status === 'completed' ? 'Completato' : ''; }
  protected clientAppointments(id:string):number { return this.appointments().filter((item)=>item.clientId===id).length; }
  protected initials(value:string):string { return value.trim().split(/\s+/).slice(0,2).map((p)=>p[0]?.toLocaleUpperCase('it')).join(''); }
  protected async logout():Promise<void> { await this.auth.logout(); window.location.assign('/login'); }
  private emptyDraft(): {clientId:string;clientName:string;firstName:string;lastName:string;phone:string;date:string;time:string;endTime:string;service:string;notes:string;reminderConsent:boolean;addToContacts:boolean;employeeId:string|null} { return {clientId:'',clientName:'',firstName:'',lastName:'',phone:'',date:this.localDate(),time:'',endTime:'',service:'',notes:'',reminderConsent:false,addToContacts:false,employeeId:null}; }
  private localDate(date=new Date()):string { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; }
}

function toOverlapAcknowledgements(appointments: Appointment[]): AppointmentOverlapAcknowledgement[] {
  return appointments.map(item => ({
    id: item.id,
    date: item.date,
    time: item.time.slice(0, 5),
    durationMinutes: appointmentDurationMinutes(item.durationMinutes),
    employeeId: item.employeeId ?? null,
    employeeName: item.employeeName ?? 'Admin',
    clientName: item.clientName,
  })).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

function overlapAcknowledgementsMatch(
  overlaps: Appointment[],
  acknowledged: AppointmentOverlapAcknowledgement[],
): boolean {
  const current = toOverlapAcknowledgements(overlaps);
  const provided = [...acknowledged].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return current.length === provided.length && current.every((item, index) => {
    const ack = provided[index];
    return item.id === ack.id && item.date === ack.date && item.time === ack.time &&
      item.durationMinutes === ack.durationMinutes && item.employeeId === ack.employeeId &&
      item.employeeName === ack.employeeName && item.clientName === ack.clientName;
  });
}

function isOverlapConfirmationRequired(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const value = error as { code?: unknown; message?: unknown };
  return value.code === '23514' && typeof value.message === 'string' &&
    value.message.includes('appointment_overlap_confirmation_required');
}
