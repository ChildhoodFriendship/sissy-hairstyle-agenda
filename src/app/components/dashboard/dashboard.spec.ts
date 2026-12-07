import { TestBed } from '@angular/core/testing';
import { Dashboard } from './dashboard';
import { SupabaseAgendaRepository } from '../../api/supabase-agenda-repository';
import { SUPABASE_CLIENT } from '../../api/supabase-client';
import type { AppointmentBatchItem, AppointmentBatchWriteEntry, AppointmentWriteOptions } from '../../api/repositories';
import type { Appointment, Client, Employee } from '../../library/models';

describe('Dashboard', () => {
  let savedClient: Client | undefined;
  let saveClientCalls = 0;
  let importedClientPayload: { firstName: string; lastName: string; phone: string } | undefined;
  let createImportedClientCalls = 0;
  let savedAppointment: Appointment | undefined;
  let savedAppointmentOptions: AppointmentWriteOptions | undefined;
  let savedAppointmentBatch: AppointmentBatchItem[] | undefined;
  let appointmentBatchCalls = 0;
  let appointmentRows: Appointment[] = [];
  let clientRows: Client[] | undefined;
  let appointmentWriteAttempts: { appointment: Appointment; options?: AppointmentWriteOptions }[] = [];
  let appointmentBatchWriteEntries: { appointment: Appointment; options?: AppointmentWriteOptions }[] = [];
  let appointmentBatchWriteCalls = 0;
  let failClientList = false;
  let failNextAppointmentSave = false;
  let nextAppointmentSaveError: unknown = null;
  let nextAppointmentFeatureError: unknown = null;
  let nextClientSaveError: { code?: string; constraint?: string } | null = null;
  let clientSaveGate: Promise<void> | null = null;
  let employeeSaveCalls = 0;
  let workScheduleSaveCalls = 0;
  let workScheduleBatchCalls = 0;
  let matchingClientByPhone: Client | null = null;
  let nextClientDeleteError: unknown = null;
  let failSettingsLoad = false;
  let settingsWarning = false;
  let settingsSaveCalls = 0;
  let servicesSaveCalls = 0;

  const sampleClient: Client = {
    id: 'client-1', name: 'Ada Lovelace', firstName: 'Ada', lastName: 'Lovelace',
    phone: '+393331234567', whatsappConsent: false, notes: '', createdAt: '2026-01-01T00:00:00.000Z',
  };

  let readShifts: (date: string) => Promise<{ date: string; employeeId: string | null; slots: number[] }[]>;

  beforeEach(async () => {
    // Exercise the pre-migration fallback in the existing native-picker scenarios.
    readShifts = async () => { throw { code: 'PGRST205', message: 'public.daily_work_schedules not found' }; };
    localStorage.clear();
    sessionStorage.clear();
    savedClient = undefined;
    saveClientCalls = 0;
    importedClientPayload = undefined;
    createImportedClientCalls = 0;
    savedAppointment = undefined;
    savedAppointmentOptions = undefined;
    savedAppointmentBatch = undefined;
    appointmentBatchCalls = 0;
    appointmentRows = [];
    clientRows = undefined;
    appointmentWriteAttempts = [];
    appointmentBatchWriteEntries = [];
    appointmentBatchWriteCalls = 0;
    failClientList = false;
    failNextAppointmentSave = false;
    nextAppointmentSaveError = null;
    nextAppointmentFeatureError = null;
    nextClientSaveError = null;
    clientSaveGate = null;
    employeeSaveCalls = 0;
    workScheduleSaveCalls = 0;
    workScheduleBatchCalls = 0;
    matchingClientByPhone = null;
    nextClientDeleteError = null;
    failSettingsLoad = false;
    settingsWarning = false;
    settingsSaveCalls = 0;
    servicesSaveCalls = 0;
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [{
        provide: SupabaseAgendaRepository,
        useValue: {
          listWorkSchedules: (date: string) => readShifts(date),
          listAppointments: async () => appointmentRows, listClients: async () => {
            if (failClientList) throw new Error('Clients unavailable');
            return clientRows ?? [sampleClient];
          }, listEmployees: async () => [],
          findClientByPhone: async () => matchingClientByPhone,
          ensureAppointmentFeatureSchema: async () => {
            if (nextAppointmentFeatureError) {
              const error = nextAppointmentFeatureError;
              nextAppointmentFeatureError = null;
              throw error;
            }
          },
          deleteClient: async () => {
            if (nextClientDeleteError) {
              const error = nextClientDeleteError;
              nextClientDeleteError = null;
              throw error;
            }
          },
          saveClient: async (client: Client) => {
            saveClientCalls += 1;
            if (nextClientSaveError) {
              const error = nextClientSaveError;
              nextClientSaveError = null;
              throw error;
            }
            savedClient = client;
            if (clientSaveGate) await clientSaveGate;
          },
          createImportedClient: async (contact: { firstName: string; lastName: string; phone: string }): Promise<Client> => {
            createImportedClientCalls += 1;
            importedClientPayload = contact;
            return {
              id: `imported-client-${createImportedClientCalls}`,
              name: `${contact.firstName} ${contact.lastName}`,
              ...contact,
              whatsappConsent: false,
              notes: '',
              createdAt: '2026-11-29T10:00:00.000Z',
            };
          },
          saveAppointment: async (appointment: Appointment, options?: AppointmentWriteOptions) => {
            appointmentWriteAttempts.push({ appointment, options });
            if (nextAppointmentSaveError) {
              const error = nextAppointmentSaveError;
              nextAppointmentSaveError = null;
              throw error;
            }
            if (failNextAppointmentSave) {
              failNextAppointmentSave = false;
              throw { code: '23505' };
            }
            savedAppointment = appointment;
            savedAppointmentOptions = options;
          },
          saveAppointments: async (entries: AppointmentBatchWriteEntry[]) => {
            appointmentBatchWriteCalls += 1;
            appointmentBatchWriteEntries = entries;
            appointmentBatchCalls += 1;
            if (nextAppointmentSaveError) {
              const error = nextAppointmentSaveError;
              nextAppointmentSaveError = null;
              throw error;
            }
            if (failNextAppointmentSave) {
              failNextAppointmentSave = false;
              throw { code: '23505' };
            }
            savedAppointmentBatch = entries;
            appointmentRows = [...appointmentRows, ...entries.map((entry) => entry.appointment)];
          },
          saveEmployee: async () => { employeeSaveCalls += 1; }, deleteEmployee: async () => undefined,
          saveWorkSchedule: async () => { workScheduleSaveCalls += 1; },
          ensureDefaultWorkSchedules: async (schedules: { date: string; employeeId: string | null; slots: number[] }[]) => {
            workScheduleBatchCalls += schedules.length;
          },
          loadSettings: async () => {
            if (failSettingsLoad) throw new Error('Settings table unavailable');
            return { salonName: 'Salone', defaultCountryCode: '+39', services: [], businessHours: { open: '', close: '', closedDays: [] }, messageTemplates: { confirmation: '', reminder: '' }, demoDataEnabled: false };
          },
          listServices: async () => [],
          saveSettings: async () => { settingsSaveCalls += 1; },
          saveServices: async () => { servicesSaveCalls += 1; },
          hasStorageWarning: () => false,
          hasSettingsWarning: () => settingsWarning,
        },
      }, {
        provide: SUPABASE_CLIENT,
        useValue: { auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }) } },
      }],
    }).compileComponents();
  });

  it('shows the daily agenda by default', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent?.trim()).toBe('Agenda');
    expect(fixture.nativeElement.textContent).not.toContain('IL TUO SALONE, IN ORDINE');
    expect(fixture.nativeElement.textContent).not.toContain('Appuntamenti del giorno, senza perdere il filo.');
    expect(fixture.nativeElement.querySelector('.previous-day img')?.getAttribute('src')).toBe('/assets/arrow_right.svg');
    expect(fixture.nativeElement.querySelector('.next-day img')?.getAttribute('src')).toBe('/assets/arrow_left.svg');
    expect(fixture.nativeElement.querySelector('[aria-label="Navigazione principale"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.demo-label')).toBeNull();
    expect(fixture.nativeElement.querySelector('.sidebar .profile')).toBeNull();
    expect(fixture.nativeElement.querySelector('.sidebar .logout img')?.getAttribute('src')).toBe('/assets/logout.svg');
  });

  it('makes the main content scroll region keyboard focusable', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const main = fixture.nativeElement.querySelector('main.main') as HTMLElement;
    expect(main.getAttribute('tabindex')).toBe('0');
  });

  it('renders agenda dates and times in Italian format and marks native pickers for Italy', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const state = fixture.componentInstance as unknown as {
      selectedDate: { set(value: string): void };
      appointments: { set(values: Appointment[]): void };
      load(): Promise<void>;
      openForm(): void;
    };
    await state.load();
    const date = '2026-12-05';
    state.selectedDate.set(date);
    state.appointments.set([{
      id: 'italian-format', clientId: '', clientName: 'Cliente', phone: '', date, time: '09:00',
      durationMinutes: 30, service: '', notes: '', status: 'confirmed', reminderConsent: false,
      createdAt: date, employeeId: null, employeeName: 'Admin',
    }]);
    fixture.detectChanges();

    expect((fixture.nativeElement.querySelector('.agenda-card h2') as HTMLElement).textContent?.trim())
      .toBe('sabato 5 dicembre 2026');
    expect((fixture.nativeElement.querySelector('.appointment-time') as HTMLElement).textContent?.trim())
      .toBe('09:00–09:30');

    state.openForm();
    await fixture.whenStable();
    fixture.detectChanges();
    const recurrence = fixture.nativeElement.querySelector('select[name="appointmentRecurrence"]') as HTMLSelectElement;
    recurrence.value = 'yes';
    recurrence.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();

    const dateAndTimeInputs = [...fixture.nativeElement.querySelectorAll('input[type="date"], input[type="time"]')] as HTMLInputElement[];
    const explicitlyLocalizedInputs = dateAndTimeInputs.filter(input => input.hasAttribute('lang'));
    expect(dateAndTimeInputs.length).toBeGreaterThanOrEqual(6);
    expect(explicitlyLocalizedInputs.length).toBeGreaterThanOrEqual(5);
    expect(explicitlyLocalizedInputs.every(input => input.getAttribute('lang') === 'it-IT')).toBe(true);
  });

  it('requires confirmation before temporarily unlocking the salon name', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const settingsButton = [...fixture.nativeElement.querySelectorAll('nav button')]
      .find((button: HTMLButtonElement) => button.textContent?.includes('Impostazioni')) as HTMLButtonElement;
    settingsButton.click();
    fixture.detectChanges();

    const salonName = fixture.nativeElement.querySelector('input[name="salonName"]') as HTMLInputElement;
    const component = fixture.componentInstance as unknown as { salonNameUnlocked(): boolean; view(): string };
    expect(component.view()).toBe('settings');
    expect(component.salonNameUnlocked()).toBe(false);
    expect(salonName.matches(':disabled'), `${salonName.outerHTML}; fieldset disabled=${salonName.closest('fieldset')?.disabled}`).toBe(true);
    const requestButton = fixture.nativeElement.querySelector('button[aria-label="Richiedi sblocco del nome del salone"]') as HTMLButtonElement;
    requestButton.click();
    fixture.detectChanges();
    expect(salonName.matches(':disabled')).toBe(true);
    expect(fixture.nativeElement.querySelector('app-confirmation-dialog dialog')?.open).toBe(true);

    (fixture.nativeElement.querySelector('app-confirmation-dialog button[autofocus]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(salonName.matches(':disabled')).toBe(true);

    (fixture.nativeElement.querySelector('button[aria-label="Richiedi sblocco del nome del salone"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('app-confirmation-dialog button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('input[name="salonName"]') as HTMLInputElement).matches(':disabled')).toBe(false);
    salonName.value = 'Nuovo nome';
    salonName.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect((fixture.componentInstance as unknown as { settingsDraft: { salonName: string } }).settingsDraft.salonName).toBe('Nuovo nome');
  });

  it('relocks the salon name after leaving settings and when the dashboard is recreated', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const navButton = (name: string): HTMLButtonElement => [...fixture.nativeElement.querySelectorAll('nav button')]
      .find((button: HTMLButtonElement) => button.textContent?.includes(name)) as HTMLButtonElement;
    navButton('Impostazioni').click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button[aria-label="Richiedi sblocco del nome del salone"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('app-confirmation-dialog button.primary') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('input[name="salonName"]') as HTMLInputElement).matches(':disabled')).toBe(false);

    navButton('Clienti').click();
    fixture.detectChanges();
    navButton('Impostazioni').click();
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('input[name="salonName"]') as HTMLInputElement).matches(':disabled')).toBe(true);

    fixture.destroy();
    const refreshedFixture = TestBed.createComponent(Dashboard);
    refreshedFixture.detectChanges();
    await refreshedFixture.whenStable();
    [...refreshedFixture.nativeElement.querySelectorAll('nav button')]
      .find((button: HTMLButtonElement) => button.textContent?.includes('Impostazioni'))?.click();
    refreshedFixture.detectChanges();
    expect((refreshedFixture.nativeElement.querySelector('input[name="salonName"]') as HTMLInputElement).matches(':disabled')).toBe(true);
  });

  it('checks the appointment migration before writing a shift, contact or appointment', async () => {
    readShifts = async () => [];
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; endTime: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      formError(): string;
      saveAppointment(): Promise<void>;
    };
    Object.assign(instance.draft, {
      clientId: '', firstName: 'Nuova', lastName: 'Cliente', phone: '3331234567', date: instance.selectedDate(),
      time: '09:00', endTime: '09:30', service: '', notes: '', reminderConsent: false,
      addToContacts: true, employeeId: null,
    });
    nextAppointmentFeatureError = { code: 'APPOINTMENT_FEATURE_MIGRATION_REQUIRED', message: 'migration missing' };

    await instance.saveAppointment();

    expect(workScheduleSaveCalls).toBe(0);
    expect(saveClientCalls).toBe(0);
    expect(savedAppointment).toBeUndefined();
    expect(instance.formError()).toContain('migrazione');
  });

  it('asks before saving a booking that overlaps the same person and saves only after confirmation', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      appointments: { set(value: Appointment[]): void };
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; endTime: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      pendingConfirmation(): { message: string } | null;
      saveAppointment(): Promise<void>;
      acceptConfirmation(): Promise<void>;
    };
    const date = instance.selectedDate();
    instance.appointments.set([{
      id: 'existing-booking', clientId: '', clientName: 'Cliente già prenotata', phone: '', date,
      time: '08:30', durationMinutes: 90, service: 'Colore, taglio e piega', notes: '', status: 'confirmed',
      reminderConsent: false, createdAt: date, employeeId: null, employeeName: 'Admin',
    }]);
    Object.assign(instance.draft, {
      clientId: '', firstName: 'Nuova', lastName: 'Cliente', phone: '3331234567', date,
      time: '09:00', endTime: '09:30', service: 'Piega', notes: '', reminderConsent: false,
      addToContacts: false, employeeId: null,
    });

    await instance.saveAppointment();

    expect(savedAppointment).toBeUndefined();
    expect(instance.pendingConfirmation()?.message).toContain('08:30–10:00');
    expect(instance.pendingConfirmation()?.message).toContain('09:00–09:30');
    expect(instance.pendingConfirmation()?.message).toContain('Nuova Cliente');

    await instance.acceptConfirmation();

    expect(savedAppointment?.durationMinutes).toBe(30);
    expect(savedAppointmentOptions?.overlapAcknowledgement).toEqual([{
      id: 'existing-booking', date, time: '08:30', durationMinutes: 90,
      employeeId: null, employeeName: 'Admin', clientName: 'Cliente già prenotata',
    }]);
  });

  it('requires confirmation when editing details of a confirmed appointment that already overlaps', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      appointments: { set(value: Appointment[]): void };
      editingAppointment: { set(value: Appointment | null): void };
      editingId: { set(value: string): void };
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; endTime: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      pendingConfirmation(): { message: string } | null;
      saveAppointment(): Promise<void>;
    };
    const date = instance.selectedDate();
    const booking: Appointment = {
      id: 'editing-booking', clientId: '', clientName: 'Cliente A', phone: '', date,
      time: '08:30', durationMinutes: 90, service: 'Colore', notes: '', status: 'confirmed',
      reminderConsent: false, createdAt: date, employeeId: null, employeeName: 'Admin',
    };
    const overlappingBooking: Appointment = {
      id: 'overlapping-booking', clientId: '', clientName: 'Cliente B', phone: '', date,
      time: '09:00', durationMinutes: 30, service: 'Piega', notes: '', status: 'confirmed',
      reminderConsent: false, createdAt: date, employeeId: null, employeeName: 'Admin',
    };
    instance.appointments.set([booking, overlappingBooking]);
    instance.editingAppointment.set(booking);
    instance.editingId.set(booking.id);
    Object.assign(instance.draft, {
      clientId: '', firstName: 'Cliente', lastName: 'A', phone: '3331234567', date,
      time: booking.time, endTime: '10:00', service: 'Taglio', notes: '', reminderConsent: false,
      addToContacts: false, employeeId: null,
    });

    await instance.saveAppointment();

    expect(savedAppointment).toBeUndefined();
    expect(instance.pendingConfirmation()?.message).toContain('Cliente B (09:00–09:30)');
    expect(appointmentWriteAttempts).toHaveLength(0);
  });

  it('re-prompts when a concurrent booking changes the overlap set after confirmation', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      appointments: { set(value: Appointment[]): void };
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; endTime: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      pendingConfirmation(): { message: string } | null;
      saveAppointment(): Promise<void>;
      acceptConfirmation(): Promise<void>;
    };
    const date = instance.selectedDate();
    const firstOverlap: Appointment = {
      id: 'a-existing', clientId: '', clientName: 'Cliente A', phone: '', date,
      time: '08:30', durationMinutes: 90, service: '', notes: '', status: 'confirmed',
      reminderConsent: false, createdAt: date, employeeId: null, employeeName: 'Admin',
    };
    const concurrentOverlap: Appointment = {
      id: 'b-existing', clientId: '', clientName: 'Cliente B', phone: '', date,
      time: '09:00', durationMinutes: 30, service: '', notes: '', status: 'confirmed',
      reminderConsent: false, createdAt: date, employeeId: null, employeeName: 'Admin',
    };
    instance.appointments.set([firstOverlap]);
    Object.assign(instance.draft, {
      clientId: '', firstName: 'Nuova', lastName: 'Cliente', phone: '3331234567', date,
      time: '09:00', endTime: '09:30', service: '', notes: '', reminderConsent: false,
      addToContacts: false, employeeId: null,
    });

    await instance.saveAppointment();
    expect(instance.pendingConfirmation()?.message).toContain('Cliente A');
    appointmentRows = [firstOverlap, concurrentOverlap];
    nextAppointmentSaveError = { code: '23514', message: 'appointment_overlap_confirmation_required' };

    await instance.acceptConfirmation();

    expect(appointmentWriteAttempts[0].options?.overlapAcknowledgement?.map(item => item.id)).toEqual(['a-existing']);
    expect(savedAppointment).toBeUndefined();
    expect(instance.pendingConfirmation()?.message).toContain('Cliente B (09:00–09:30)');

    await instance.acceptConfirmation();

    expect(savedAppointment?.clientName).toBe('Nuova Cliente');
    expect(savedAppointmentOptions?.overlapAcknowledgement?.map(item => item.id)).toEqual(['a-existing', 'b-existing']);
  });

  it('keeps the dashboard available and warns when remote salon settings cannot load', async () => {
    failSettingsLoad = true;
    settingsWarning = true;
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    const instance = fixture.componentInstance as unknown as { load(): Promise<void> };
    await instance.load();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('h1')?.textContent?.trim()).toBe('Agenda');
    expect((fixture.componentInstance as unknown as { settingsUnavailable: () => boolean }).settingsUnavailable()).toBe(true);
    (fixture.componentInstance as unknown as { view: { set(value: string): void } }).view.set('settings');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Impostazioni del salone non raggiungibili su Supabase');
  });

  it('blocks settings writes when settings could not load from Supabase', async () => {
    failSettingsLoad = true;
    settingsWarning = true;
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    const instance = fixture.componentInstance as unknown as {
      load(): Promise<void>;
      view: { set(value: string): void };
      saveSettings(): Promise<void>;
      settingsFormError(): string;
    };
    await instance.load();
    instance.view.set('settings');
    fixture.detectChanges();

    expect((fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(true);
    await instance.saveSettings();

    expect(settingsSaveCalls).toBe(0);
    expect(servicesSaveCalls).toBe(0);
    expect(instance.settingsFormError()).toContain('non sono disponibili');
  });

  it('uses edit and delete icons for appointment actions', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      appointments: { set(value: Appointment[]): void };
    };
    const appointment: Appointment = {
      id: 'appointment-1', clientId: sampleClient.id, clientName: sampleClient.name, phone: sampleClient.phone,
      date: instance.selectedDate(), time: '09:00', service: 'Taglio', notes: '', status: 'confirmed',
      reminderConsent: false, createdAt: '2026-01-01T00:00:00.000Z', employeeId: null, employeeName: 'Admin',
    };
    instance.appointments.set([appointment]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.agenda-stats')).toBeNull();
    expect(fixture.nativeElement.querySelector('.reminder-card')).toBeNull();
    expect(fixture.nativeElement.querySelector('.appointment .status')).toBeNull();
    expect(fixture.nativeElement.querySelector('.appointment-body p')?.textContent).not.toContain('+39');
    expect(fixture.nativeElement.textContent).not.toMatch(/confermat/i);
    expect(fixture.nativeElement.querySelector('.whatsapp img')?.getAttribute('src')).toBe('/assets/whatsapp.svg');
    expect(fixture.nativeElement.querySelector('.whatsapp')?.textContent.trim()).toBe('');
    expect(fixture.nativeElement.querySelector('.whatsapp')?.getAttribute('aria-label')).toContain('WhatsApp');
    expect(fixture.nativeElement.querySelector('.appointment-status-action')).toBeNull();
    const editAction = fixture.nativeElement.querySelector('.edit-appointment') as HTMLButtonElement;
    expect(editAction.previousElementSibling).toBe(fixture.nativeElement.querySelector('.whatsapp'));
    expect(editAction.querySelector('img')?.getAttribute('src')).toBe('/assets/green_edit.svg');
    expect(fixture.nativeElement.querySelector('.delete-appointment img')?.getAttribute('src')).toBe('/assets/red_delete.svg');
    expect(editAction.getAttribute('aria-label')).toBe('Modifica appuntamento');
    expect(fixture.nativeElement.querySelector('.delete-appointment')?.getAttribute('aria-label')).toBe('Elimina appuntamento');
    instance.appointments.set([{ ...appointment, status: 'cancelled' }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.appointment .status')?.textContent?.trim()).toBe('Annullato');
    expect(fixture.nativeElement.querySelector('.appointment-status-action')).toBeNull();
  });

  it('collapses only the chosen appointment, preserving its time and name', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      appointments: { set(value: Appointment[]): void };
    };
    const appointment: Appointment = {
      id: 'first', clientId: '', clientName: 'Ada Lovelace', phone: sampleClient.phone,
      date: instance.selectedDate(), time: '09:00', service: 'Taglio', notes: 'Nota riservata',
      status: 'confirmed', reminderConsent: true, createdAt: '2026-01-01T00:00:00.000Z',
      employeeId: null, employeeName: 'Admin',
    };
    instance.appointments.set([appointment, { ...appointment, id: 'second', clientName: 'Grace Hopper', time: '10:00' }]);
    fixture.detectChanges();
    const agendaTotal = fixture.nativeElement.querySelector('.agenda-total') as HTMLElement;
    expect(agendaTotal.textContent).toContain('Appuntamenti totali: 2');
    expect(fixture.nativeElement.querySelector('.mobile-date-summary')).toBeNull();
    expect(fixture.nativeElement.querySelector('.date-chip span')).toBeNull();
    const cards = fixture.nativeElement.querySelectorAll('.appointment') as NodeListOf<HTMLElement>;
    const toggle = cards[0].querySelector('.appointment-toggle') as HTMLButtonElement;
    expect(cards[0].style.getPropertyValue('--ui-enter-delay')).toBe('0ms');
    expect(cards[1].style.getPropertyValue('--ui-enter-delay')).toBe('28ms');
    expect(toggle.querySelector('svg[data-icon="arrow-upward"]')).not.toBeNull();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-controls')).toBe('appointment-details-first');
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(cards[0].textContent).toContain('09:00');
    expect(cards[0].textContent).toContain('Ada Lovelace');
    expect(cards[0].querySelector('.appointment-preview')?.textContent).toContain('Taglio');
    const collapsedDetails = cards[0].querySelector('.appointment-details') as HTMLElement;
    const expandedDetails = cards[1].querySelector('.appointment-details') as HTMLElement;
    expect(collapsedDetails.classList.contains('is-collapsed')).toBe(true);
    expect(collapsedDetails.getAttribute('aria-hidden')).toBe('true');
    expect(collapsedDetails.hasAttribute('inert')).toBe(true);
    expect(expandedDetails.classList.contains('is-collapsed')).toBe(false);
    expect(expandedDetails.hasAttribute('inert')).toBe(false);
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(collapsedDetails.classList.contains('is-collapsed')).toBe(false);
    expect(collapsedDetails.getAttribute('aria-hidden')).toBeNull();
    expect(collapsedDetails.hasAttribute('inert')).toBe(false);
    expect(cards[0].querySelector('.appointment-details')?.textContent).toContain('Nota riservata');
    expect(cards[0].querySelector('.edit-appointment')).not.toBeNull();
  });

  it('does not open WhatsApp for a saved contact with a wrong country prefix', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    try {
      const instance = fixture.componentInstance as unknown as {
        openWhatsApp(item: Appointment, kind: 'reminder'): void;
        notice(): string;
      };
      instance.openWhatsApp({
        id: 'legacy-appointment', clientId: '', clientName: 'Cliente Demo', phone: '+303331234567',
        date: '2026-11-23', time: '10:00', service: '', notes: '', status: 'confirmed',
        reminderConsent: true, createdAt: '2026-11-22T10:00:00.000Z',
      }, 'reminder');
      expect(open).not.toHaveBeenCalled();
      expect(instance.notice()).toContain('Numero non italiano');
    } finally {
      open.mockRestore();
    }
  });

  it('shows a separate agenda column for Sissy and each registered employee', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      appointments: { set(value: Appointment[]): void };
      employees: { set(value: Employee[]): void };
    };
    const employees: Employee[] = [
      { id: 'employee-1', firstName: 'Lara', lastName: 'Rossi', createdAt: '2026-01-01T00:00:00.000Z' },
      { id: 'employee-2', firstName: 'Mia', lastName: 'Bianchi', createdAt: '2026-01-01T00:00:00.000Z' },
    ];
    const appointments: Appointment[] = [
      { id: 'admin-appointment', clientId: '', clientName: 'Ada Lovelace', phone: '+393331234567', date: instance.selectedDate(), time: '09:00', service: 'Taglio', notes: '', status: 'confirmed', reminderConsent: false, createdAt: '2026-01-01T00:00:00.000Z', employeeId: null, employeeName: 'Admin' },
      { id: 'employee-appointment', clientId: '', clientName: 'Grace Hopper', phone: '+393331234568', date: instance.selectedDate(), time: '10:00', service: 'Piega', notes: '', status: 'confirmed', reminderConsent: false, createdAt: '2026-01-01T00:00:00.000Z', employeeId: 'employee-1', employeeName: 'Lara Rossi' },
    ];
    instance.employees.set(employees);
    instance.appointments.set(appointments);
    fixture.detectChanges();

    const columns = Array.from(fixture.nativeElement.querySelectorAll('.employee-agenda-column')) as HTMLElement[];
    expect(columns).toHaveLength(3);
    expect(columns.map((column) => column.querySelector('.employee-agenda-heading h3')?.textContent?.trim())).toEqual(['Sissy', 'Lara Rossi', 'Mia Bianchi']);
    expect(columns.map((column) => column.querySelectorAll('.appointment').length)).toEqual([1, 1, 0]);
    expect(window.getComputedStyle(columns[1].querySelector('h3') as HTMLElement).whiteSpace).toBe('nowrap');

    const toggle = fixture.nativeElement.querySelector('.agenda-view-toggle') as HTMLButtonElement;
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    const selector = fixture.nativeElement.querySelector('.agenda-single-selector select') as HTMLSelectElement;
    selector.value = 'employee-2';
    selector.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const singleColumn = fixture.nativeElement.querySelectorAll('.employee-agenda-column');
    expect(singleColumn).toHaveLength(1);
    expect(singleColumn[0].querySelector('.employee-agenda-heading h3')?.textContent?.trim()).toBe('Mia Bianchi');
    expect(fixture.nativeElement.querySelector('.appointment-list')?.classList.contains('single-employee-view')).toBe(true);
    expect(fixture.nativeElement.querySelector('.appointment-list')?.style.getPropertyValue('--agenda-column-count')).toBe('1');

    toggle.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.employee-agenda-column')).toHaveLength(3);

    const mobileView = fixture.nativeElement.querySelector('.agenda-mobile-view select') as HTMLSelectElement;
    expect(mobileView.value).toBe('all');
    mobileView.value = 'employee-1';
    mobileView.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.employee-agenda-column')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.employee-agenda-heading h3')?.textContent?.trim()).toBe('Lara Rossi');
    mobileView.value = 'all';
    mobileView.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.employee-agenda-column')).toHaveLength(3);
  });

  it('shows the horizontal-scroll hint when two agenda columns are available', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as { employees: { set(value: Employee[]): void } };
    instance.employees.set([{ id: 'employee-1', firstName: 'Lara', lastName: 'Rossi', createdAt: '2026-01-01T00:00:00.000Z' }]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.employee-agenda-column')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('.agenda-scroll-hint')?.textContent?.trim()).toBe('Scorri per le altre persone →');
  });

  it('books a free employee half hour without offering the same occupied time for Sissy', async () => {
    readShifts = async date => [null, 'employee-1'].map(employeeId => ({ date, employeeId, slots: [20] }));
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const state = fixture.componentInstance as unknown as {
      selectedDate(): string; appointments: { set(values: Appointment[]): void }; employees: { set(values: Employee[]): void };
      draft: { employeeId: string | null; date: string; time: string };
    };
    const date = state.selectedDate();
    state.employees.set([{ id: 'employee-1', firstName: 'Mia', lastName: 'Rossi', createdAt: date }]);
    state.appointments.set([{ id: 'a', clientId: '', clientName: 'Cliente A', date, time: '10:00', status: 'confirmed', employeeId: null, employeeName: 'Admin', phone: '', service: '', notes: '', reminderConsent: false, createdAt: date }]);
    fixture.detectChanges();
    const [sissy, mia] = Array.from(fixture.nativeElement.querySelectorAll('.employee-agenda-column')) as HTMLElement[];
    expect(sissy.textContent).toContain('Cliente A');
    expect(sissy.querySelector('.free-slot')).toBeNull();
    const slot = mia.querySelector<HTMLButtonElement>('.free-slot')!;
    expect(slot.textContent?.trim()).toBe('10:00');
    slot.click(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeTruthy();
    expect(state.draft).toMatchObject({ date, employeeId: 'employee-1', time: '10:00' });
  });

  it('keeps the selected agenda and its availability unchanged while changing the appointment date', async () => {
    let agendaDate = '';
    readShifts = async date => {
      agendaDate ||= date;
      return [{ date, employeeId: null, slots: [date === agendaDate ? 20 : 22] }];
    };
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const state = fixture.componentInstance as unknown as {
      selectedDate(): string;
      appointments: { set(values: Appointment[]): void };
      load(): Promise<void>;
      openForm(): void;
      changeDraftDate(date: string): void;
      formTimes(): string[];
      draft: { firstName: string; lastName: string; phone: string; date: string; time: string; endTime: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
    };
    await state.load();
    const date = state.selectedDate();
    state.appointments.set([
      { id: 'agenda-1', clientId: '', clientName: 'Cliente uno', phone: '', date, time: '09:00', service: '', notes: '', status: 'confirmed', reminderConsent: false, createdAt: date, employeeId: null, employeeName: 'Admin' },
      { id: 'agenda-2', clientId: '', clientName: 'Cliente due', phone: '', date, time: '09:30', service: '', notes: '', status: 'confirmed', reminderConsent: false, createdAt: date, employeeId: null, employeeName: 'Admin' },
    ]);
    fixture.detectChanges();
    const heading = (fixture.nativeElement.querySelector('.agenda-card h2') as HTMLElement).textContent?.trim();
    const total = (fixture.nativeElement.querySelector('.agenda-total') as HTMLElement).textContent?.trim();
    const agendaSlots = [...fixture.nativeElement.querySelectorAll('.free-slot')]
      .map((button: HTMLButtonElement) => button.textContent?.trim());
    expect(agendaSlots).toContain('10:00');

    state.openForm();
    await fixture.whenStable();
    Object.assign(state.draft, {
      firstName: 'Ada', lastName: 'Lovelace', phone: '3331234567', time: '10:00', endTime: '10:30',
      service: 'Taglio', notes: 'Nota test', reminderConsent: true, addToContacts: true, employeeId: null,
    });
    fixture.detectChanges();
    const firstNameInput = fixture.nativeElement.querySelector('input[name="firstName"]');
    state.changeDraftDate('2030-12-06');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(state.selectedDate()).toBe(date);
    expect((fixture.nativeElement.querySelector('input[aria-label="Data agenda"]') as HTMLInputElement).value).toBe(date);
    expect((fixture.nativeElement.querySelector('.agenda-card h2') as HTMLElement).textContent?.trim()).toBe(heading);
    expect((fixture.nativeElement.querySelector('.agenda-total') as HTMLElement).textContent?.trim()).toBe(total);
    expect([...fixture.nativeElement.querySelectorAll('.appointment h4')]
      .map((name: HTMLElement) => name.textContent?.trim())).toEqual(['Cliente uno', 'Cliente due']);
    expect([...fixture.nativeElement.querySelectorAll('.free-slot')]
      .map((button: HTMLButtonElement) => button.textContent?.trim())).toEqual(agendaSlots);
    expect(state.formTimes()).toContain('11:00');
    expect(fixture.nativeElement.querySelector('input[name="firstName"]')).toBe(firstNameInput);
    expect(state.draft).toMatchObject({
      firstName: 'Ada', lastName: 'Lovelace', phone: '3331234567', date: '2030-12-06',
      time: '', endTime: '', service: 'Taglio', notes: 'Nota test', reminderConsent: true,
      addToContacts: true, employeeId: null,
    });
  });

  it('places the appointment date and assignee on separate form rows', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    (fixture.componentInstance as unknown as { openForm(): void }).openForm();
    fixture.detectChanges();

    const date = fixture.nativeElement.querySelector('input[name="date"]') as HTMLInputElement;
    const assignee = fixture.nativeElement.querySelector('select[name="employeeId"]') as HTMLSelectElement;
    const start = fixture.nativeElement.querySelector('[name="time"]') as HTMLInputElement | HTMLSelectElement;
    const end = fixture.nativeElement.querySelector('select[name="endTime"]') as HTMLSelectElement;

    expect(date.closest('.two-fields')).toBeNull();
    expect(assignee.closest('.two-fields')).toBeNull();
    expect(start.closest('.two-fields')).toBe(end.closest('.two-fields'));
  });

  it('opens in the dark theme and persists a light-theme choice', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.theme-toggle') as HTMLButtonElement;
    const sidebarIcon = fixture.nativeElement.querySelector('.sidebar nav button img') as HTMLImageElement;
    expect(fixture.nativeElement.querySelector('.workspace')?.classList.contains('dark')).toBe(true);
    expect(sidebarIcon.classList.contains('inverted')).toBe(true);
    expect(button.textContent).toContain('Modalità chiara');
    (fixture.componentInstance as unknown as { view: { set(value: string): void } }).view.set('clients');
    fixture.detectChanges();
    const clientAddIcon = fixture.nativeElement.querySelector('.client-actions .primary img') as HTMLImageElement;
    expect(clientAddIcon.classList.contains('inverted')).toBe(false);
    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.workspace')?.classList.contains('dark')).toBe(false);
    expect(sidebarIcon.classList.contains('inverted')).toBe(false);
    expect(clientAddIcon.classList.contains('inverted')).toBe(true);
    expect(fixture.nativeElement.querySelector('.sidebar .logout img')?.classList.contains('inverted')).toBe(false);
    expect(button.textContent).toContain('Modalità scura');
    expect(localStorage.getItem('sissy-agenda-theme')).toBe('light');
  });

  it('opens the appointment form from the main action', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    await (fixture.componentInstance as unknown as { load(): Promise<void> }).load();
    fixture.detectChanges();
    const button = [...fixture.nativeElement.querySelectorAll('button')].find((item: HTMLButtonElement) => item.textContent?.includes('Nuovo appuntamento')) as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.querySelector('h2')?.textContent).toContain('Aggiungi all’agenda');
    expect(dialog.querySelector('input[name="phone"]')?.getAttribute('placeholder')).toBe('333 1234567');
    expect(dialog.querySelector('.close svg[data-icon="close"]')).toBeTruthy();
    expect(dialog.querySelector('select[name="employeeId"] option')?.textContent).toContain('Sissy');
    expect(dialog.textContent).toContain('Il cliente ha acconsentito a ricevere promemoria WhatsApp');
    const clientOption = [...dialog.querySelectorAll('select[name="clientId"] option')].find((option) => (option as HTMLOptionElement).value === sampleClient.id) as HTMLOptionElement;
    expect(clientOption).toBeTruthy();
    expect(clientOption?.textContent?.trim()).toBe(sampleClient.name);
    expect(clientOption?.textContent).not.toContain(sampleClient.phone);
    expect(dialog.querySelector('input[name="time"]')?.getAttribute('step')).toBe('1800');
    expect(dialog.querySelector('input[name="addToContacts"]')?.getAttribute('type')).toBe('checkbox');
    expect((dialog.querySelector('input[name="addToContacts"]') as HTMLInputElement).checked).toBe(false);
    (fixture.nativeElement.querySelector('.theme-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.scrim')?.classList.contains('dark'))
      .toBe(fixture.nativeElement.querySelector('.workspace')?.classList.contains('dark'));
  });

  it('opens recurrence setup with the appointment date, time, and service prefilled', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      openForm(): void;
      draft: { date: string; time: string; endTime: string; service: string };
      settingsDraft: { services: string[] };
    };
    instance.openForm();
    await fixture.whenStable();
    Object.assign(instance.draft, {
      date: '2026-11-06', time: '10:00', endTime: '11:00', service: 'Piega',
    });
    instance.settingsDraft.services = ['Piega'];
    fixture.detectChanges();

    const recurrenceSelect = fixture.nativeElement.querySelector('select[name="appointmentRecurrence"]') as HTMLSelectElement;
    expect(recurrenceSelect).toBeTruthy();
    recurrenceSelect.value = 'yes';
    recurrenceSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();

    const recurrenceDialog = fixture.nativeElement.querySelector('[aria-labelledby="recurrence-title"]') as HTMLElement;
    expect(recurrenceDialog).toBeTruthy();
    expect((recurrenceDialog.querySelector('input[name="recurrenceStartDate"]') as HTMLInputElement).value).toBe('2026-11-06');
    expect((recurrenceDialog.querySelector('input[name="recurrenceTime"]') as HTMLInputElement).value).toBe('10:00');
    const recurrenceService = recurrenceDialog.querySelector('select[name="recurrenceService"]') as HTMLSelectElement;
    expect([...recurrenceService.options].map((option) => option.value)).toContain('Piega');
    expect(recurrenceService.value).toBe('Piega');
    expect(recurrenceDialog.textContent).toContain('Venerdì');
  });

  it('applies the chosen recurrence date, time, service, interval, and end date', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      openForm(): void;
      draft: { date: string; time: string; endTime: string; service: string };
      settingsDraft: { services: string[] };
      appointmentRecurrence(): { intervalWeeks: number; untilDate: string } | null;
      formError(): string;
    };
    instance.openForm();
    await fixture.whenStable();
    Object.assign(instance.draft, { date: '2026-11-06', time: '10:00', endTime: '11:00', service: 'Piega' });
    instance.settingsDraft.services = ['Piega', 'Colore'];
    fixture.detectChanges();
    const recurrenceSelect = fixture.nativeElement.querySelector('select[name="appointmentRecurrence"]') as HTMLSelectElement;
    recurrenceSelect.value = 'yes';
    recurrenceSelect.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();
    const recurrenceDialog = fixture.nativeElement.querySelector('[aria-labelledby="recurrence-title"]') as HTMLElement;
    const setInput = (name: string, value: string, type: string): void => {
      const input = recurrenceDialog.querySelector(`[name="${name}"]`) as HTMLInputElement | HTMLSelectElement;
      input.value = value;
      input.dispatchEvent(new Event(type, { bubbles: true }));
    };
    setInput('recurrenceStartDate', '2026-11-13', 'input');
    setInput('recurrenceTime', '11:00', 'input');
    setInput('recurrenceService', 'Colore', 'change');
    setInput('recurrenceIntervalWeeks', '2', 'change');
    setInput('recurrenceUntilDate', '2026-12-11', 'input');
    const form = recurrenceDialog.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(instance.draft).toMatchObject({ date: '2026-11-13', time: '11:00', endTime: '12:00', service: 'Colore' });
    expect(instance.appointmentRecurrence()).toEqual({ intervalWeeks: 2, untilDate: '2026-12-11' });
    expect(fixture.nativeElement.querySelector('[aria-labelledby="recurrence-title"]')).toBeFalsy();
  });

  it('saves the initial and repeated appointments together through the batch repository path', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      openForm(): void;
      draft: {
        clientId: string; firstName: string; lastName: string; phone: string; date: string;
        time: string; endTime: string; service: string; notes: string; reminderConsent: boolean;
        addToContacts: boolean; employeeId: string | null;
      };
      recurrenceDraft: { date: string; time: string; service: string; intervalWeeks: 1 | 2 | 3 | 4; untilDate: string };
      confirmAppointmentRecurrence(): void;
      saveAppointment(): Promise<void>;
    };
    instance.openForm();
    await fixture.whenStable();
    Object.assign(instance.draft, {
      clientId: '', firstName: 'Grace', lastName: 'Hopper', phone: '+393331234567',
      date: '2026-11-06', time: '10:00', endTime: '11:00', service: 'Piega',
      notes: '', reminderConsent: false, addToContacts: false, employeeId: null,
    });
    Object.assign(instance.recurrenceDraft, {
      date: '2026-11-06', time: '10:00', service: 'Piega', intervalWeeks: 2, untilDate: '2026-11-20',
    });
    instance.confirmAppointmentRecurrence();
    await fixture.whenStable();

    await instance.saveAppointment();

    expect(appointmentBatchWriteCalls).toBe(1);
    expect(appointmentBatchWriteEntries.map(({ appointment }) => appointment.date)).toEqual(['2026-11-06', '2026-11-20']);
    expect(appointmentBatchWriteEntries.map(({ appointment }) => appointment.time)).toEqual(['10:00', '10:00']);
    expect(appointmentBatchWriteEntries.map(({ appointment }) => appointment.service)).toEqual(['Piega', 'Piega']);
    expect(appointmentWriteAttempts).toHaveLength(0);
  });

  it('keeps checked WhatsApp consent enabled for an existing client when saving an appointment', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      saveAppointment(): Promise<void>;
    };
    Object.assign(instance.draft, { clientId: sampleClient.id, firstName: 'Ada', lastName: 'Lovelace', phone: '+393331234567', date: instance.selectedDate(), time: '10:00', endTime: '10:30', service: '', notes: '', reminderConsent: true, addToContacts: true, employeeId: null });
    await instance.saveAppointment();
    expect(saveClientCalls).toBe(0);
    expect(savedAppointment?.clientId).toBe(sampleClient.id);
    expect(savedAppointment?.reminderConsent).toBe(true);
  });

  it('saves a new appointment without a client when the directory opt-in is unchecked', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      draft: { clientId?: string; firstName: string; lastName: string; phone: string; date: string; time: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      saveAppointment(): Promise<void>;
    };
    Object.assign(instance.draft, { clientId: '', firstName: 'Grace', lastName: 'Hopper', phone: '+393331234568', date: instance.selectedDate(), time: '10:00', endTime: '10:30', service: '', notes: '', reminderConsent: false, addToContacts: false, employeeId: null });
    await instance.saveAppointment();
    expect(saveClientCalls).toBe(0);
    expect(savedAppointment?.clientId).toBe('');
    expect(savedAppointment?.status).toBe('confirmed');
  });

  it('saves an appointment with only the client first name', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      draft: { clientId?: string; firstName: string; lastName: string; phone: string; date: string; time: string; endTime: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      saveAppointment(): Promise<void>;
    };
    Object.assign(instance.draft, { clientId: '', firstName: 'Katia', lastName: '', phone: '+393331234570', date: instance.selectedDate(), time: '10:00', endTime: '10:30', service: '', notes: '', reminderConsent: false, addToContacts: false, employeeId: null });

    await instance.saveAppointment();

    expect(savedAppointment?.clientName).toBe('Katia');
  });

  it('saves a client with only the first name', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      addClient(): void;
      clientDraft: { firstName: string; lastName: string; phone: string; notes: string; whatsappConsent: boolean };
      saveClient(): Promise<void>;
    };
    instance.addClient();
    Object.assign(instance.clientDraft, { firstName: 'Katia', lastName: '', phone: '3331234570', notes: '', whatsappConsent: false });

    await instance.saveClient();

    expect(savedClient?.firstName).toBe('Katia');
    expect(savedClient?.lastName).toBe('');
    expect(savedClient?.name).toBe('Katia');
  });

  it('preserves an empty surname when selecting or editing a one-name client', async () => {
    const oneNameClient: Client = {
      ...sampleClient,
      id: 'one-name-client',
      name: 'Katia',
      firstName: 'Katia',
      lastName: '',
    };
    clientRows = [oneNameClient];
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      clients: { set(value: Client[]): void };
      draft: { firstName: string; lastName: string };
      clientDraft: { firstName: string; lastName: string };
      selectAppointmentClient(id: string): void;
      editClient(client: Client): void;
    };
    instance.clients.set([oneNameClient]);

    instance.selectAppointmentClient(oneNameClient.id);
    instance.editClient(oneNameClient);

    expect(instance.draft.firstName).toBe('Katia');
    expect(instance.draft.lastName).toBe('');
    expect(instance.clientDraft.firstName).toBe('Katia');
    expect(instance.clientDraft.lastName).toBe('');
  });

  it('saves a new client before its appointment when the directory opt-in is checked', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      draft: { clientId?: string; firstName: string; lastName: string; phone: string; date: string; time: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      saveAppointment(): Promise<void>;
    };
    Object.assign(instance.draft, { clientId: '', firstName: 'Katherine', lastName: 'Johnson', phone: '+393331234569', date: instance.selectedDate(), time: '10:30', endTime: '11:00', service: '', notes: '', reminderConsent: false, addToContacts: true, employeeId: null });
    await instance.saveAppointment();
    expect(saveClientCalls).toBe(1);
    expect(savedClient?.name).toBe('Katherine Johnson');
    expect(savedAppointment?.clientId).toBe(savedClient?.id);
  });

  it('prevents concurrent direct client submissions', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      addClient(): void;
      clientDraft: { firstName: string; lastName: string; phone: string; notes: string; whatsappConsent: boolean };
      saveClient(): Promise<void>;
    };
    instance.addClient();
    Object.assign(instance.clientDraft, { firstName: 'Grace', lastName: 'Hopper', phone: '3331234567', notes: '', whatsappConsent: false });
    let releaseSave!: () => void;
    clientSaveGate = new Promise<void>((resolve) => { releaseSave = resolve; });

    const firstSave = instance.saveClient();
    const duplicateSave = instance.saveClient();
    fixture.detectChanges();
    const submit = fixture.nativeElement.querySelector('form button[type="submit"]') as HTMLButtonElement;
    const submitWasDisabled = submit.disabled;
    const submitLabel = submit.textContent?.trim() ?? '';
    releaseSave();
    await Promise.all([firstSave, duplicateSave]);

    expect(saveClientCalls).toBe(1);
    expect(submitWasDisabled).toBe(true);
    expect(submitLabel).toContain('Salvataggio');
  });

  it('keeps a saved client visible when the dashboard list cannot be reloaded', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      load(): Promise<void>;
      addClient(): void;
      clientDraft: { firstName: string; lastName: string; phone: string; notes: string; whatsappConsent: boolean };
      saveClient(): Promise<void>;
      clients(): Client[];
      clientFormError(): string;
    };
    await instance.load();
    instance.addClient();
    Object.assign(instance.clientDraft, { firstName: 'Grace', lastName: 'Hopper', phone: '3338675309', notes: '', whatsappConsent: false });
    failClientList = true;

    await instance.saveClient();

    expect(saveClientCalls).toBe(1);
    expect(instance.clientFormError()).toBe('');
    expect(instance.clients().some((client) => client.id === savedClient?.id)).toBe(true);
  });

  it('does not save an appointment opt-in client twice after an appointment conflict', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      load(): Promise<void>;
      selectedDate(): string;
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      formError(): string;
      clients(): Client[];
      saveAppointment(): Promise<void>;
    };
    Object.assign(instance.draft, { clientId: '', firstName: 'Katherine', lastName: 'Johnson', phone: '3337654321', date: instance.selectedDate(), time: '10:30', endTime: '11:00', service: '', notes: '', reminderConsent: false, addToContacts: true, employeeId: null });
    await instance.load();
    failClientList = true;
    failNextAppointmentSave = true;

    await instance.saveAppointment();

    expect(instance.clients().map((client) => client.id)).toEqual(expect.arrayContaining([savedClient?.id]));
    expect(instance.formError().toLocaleLowerCase('it')).toContain('cliente');
    await instance.saveAppointment();
    expect(saveClientCalls).toBe(1);
    expect(savedAppointment?.clientId).toBe(savedClient?.id);
  });

  it('reports a duplicate opt-in client as a client error, not a time conflict', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      formError(): string;
      saveAppointment(): Promise<void>;
    };
    Object.assign(instance.draft, { clientId: '', firstName: 'Katherine', lastName: 'Johnson', phone: '3337654321', date: instance.selectedDate(), time: '10:30', endTime: '11:00', service: '', notes: '', reminderConsent: false, addToContacts: true, employeeId: null });
    nextClientSaveError = { code: '23505', constraint: 'clients_owner_id_phone_key' };

    await instance.saveAppointment();

    expect(instance.formError().toLocaleLowerCase('it')).toContain('cliente');
    expect(instance.formError().toLocaleLowerCase('it')).not.toContain('orario');
    expect(savedAppointment).toBeUndefined();
  });

  it('prevents concurrent appointment submissions from saving the opt-in client twice', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      saveAppointment(): Promise<void>;
    };
    Object.assign(instance.draft, { clientId: '', firstName: 'Katherine', lastName: 'Johnson', phone: '3337654321', date: instance.selectedDate(), time: '10:30', endTime: '11:00', service: '', notes: '', reminderConsent: false, addToContacts: true, employeeId: null });
    let releaseSave!: () => void;
    clientSaveGate = new Promise<void>((resolve) => { releaseSave = resolve; });

    const firstSave = instance.saveAppointment();
    const duplicateSave = instance.saveAppointment();
    await Promise.resolve();
    expect(saveClientCalls).toBe(1);
    releaseSave();
    await Promise.all([firstSave, duplicateSave]);

    expect(savedAppointment?.clientId).toBe(savedClient?.id);
  });

  it('prefills appointment details when a saved client is selected', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      load(): Promise<void>;
      openForm(): void;
      selectAppointmentClient(id: string): void;
      draft: { clientId?: string; clientName: string; firstName: string; lastName: string; phone: string };
    };
    await instance.load();
    instance.openForm();
    instance.selectAppointmentClient(sampleClient.id);
    expect(instance.draft.clientName).toBe('Ada Lovelace');
    expect(instance.draft.firstName).toBe('Ada');
    expect(instance.draft.lastName).toBe('Lovelace');
    expect(instance.draft.phone).toBe('3331234567');

    instance.openForm();
    fixture.detectChanges();
    expect(instance.draft.clientId).toBe('');
    expect(instance.draft.clientName).toBe('');
    expect(instance.draft.firstName).toBe('');
    expect(instance.draft.lastName).toBe('');
    expect(instance.draft.phone).toBe('');
    expect((fixture.nativeElement.querySelector('select[name="clientId"]') as HTMLSelectElement).value).toBe('');
  });

  it('offers adding a client directly from the clients screen', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      load(): Promise<void>;
      view: { set(value: string): void };
    };
    await instance.load();
    instance.view.set('clients');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.client-info span')?.textContent).toBe('3331234567');
    expect(fixture.nativeElement.textContent).toContain('Aggiungi cliente');
    expect(fixture.nativeElement.querySelector('.page-heading h1')?.textContent?.trim()).toBe('Clienti');
    expect(fixture.nativeElement.textContent).not.toContain('APPUNTAMENTI TOTALI');
    expect(fixture.nativeElement.querySelector('.agenda-card h2')?.textContent?.trim()).toBe('I tuoi clienti');
    expect(fixture.nativeElement.querySelector('.page-heading')?.textContent).not.toContain('Rubrica del salone sincronizzata');
    expect(fixture.nativeElement.querySelector('.page-heading')?.textContent).not.toContain('Contatti salvati in modo protetto');
    const clientActions = fixture.nativeElement.querySelector('.client-actions') as HTMLElement;
    expect(clientActions.querySelector('.search')).toBeTruthy();
    expect(clientActions.querySelector('.primary img')?.getAttribute('src')).toBe('/assets/add.svg');
    expect(clientActions.querySelector('.search')?.parentElement).toBe(clientActions.querySelector('.primary')?.parentElement);
    const appointmentButton = fixture.nativeElement.querySelector('.client-row-actions .appointment-action') as HTMLButtonElement;
    expect(appointmentButton.textContent?.trim()).toBe('');
    expect(appointmentButton.getAttribute('aria-label')).toBe('Crea appuntamento per Ada Lovelace');
    expect(appointmentButton.querySelector('img')?.getAttribute('src')).toBe('/assets/agenda.svg');
    const appointmentButtonStyles = window.getComputedStyle(appointmentButton);
    expect(appointmentButtonStyles.display).toBe('grid');
    expect(appointmentButtonStyles.placeItems).toBe('center');
    (fixture.componentInstance as unknown as { addClient(): void }).addClient();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"] h2')?.textContent).toContain('Aggiungi cliente');
  });

  it('rejects a recurring series when any occurrence is at capacity', async () => {
    appointmentRows = Array.from({ length: 3 }, (_value, index) => ({
      id: `capacity-${index}`, clientId: '', clientName: `Existing ${index}`, phone: '',
      date: '2026-12-15', time: '10:30', durationMinutes: 30, service: '', notes: '', status: 'confirmed' as const,
      reminderConsent: false, createdAt: '2026-12-01T00:00:00Z', employeeId: null, employeeName: 'Admin',
    }));
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      openForm(): void;
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; endTime: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      recurrenceDraft: { date: string; time: string; service: string; intervalWeeks: 1 | 2 | 3 | 4; untilDate: string };
      confirmAppointmentRecurrence(): void;
      formError(): string;
      saveAppointment(): Promise<void>;
    };
    instance.openForm();
    Object.assign(instance.draft, {
      clientId: '', firstName: 'Nuova', lastName: 'Cliente', phone: '3331234567', date: '2026-12-01',
      time: '10:30', endTime: '11:00', service: '', notes: '', reminderConsent: false,
      addToContacts: false, employeeId: null,
    });
    Object.assign(instance.recurrenceDraft, {
      date: '2026-12-01', time: '10:30', service: '', intervalWeeks: 2, untilDate: '2026-12-15',
    });
    instance.confirmAppointmentRecurrence();
    await fixture.whenStable();
    await instance.saveAppointment();

    expect(appointmentBatchWriteCalls).toBe(0);
    expect(instance.formError()).toContain('limite di 3 appuntamenti');
  });

  it('uses the default work schedule to reject recurring slots when the schedule table is unavailable', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      openForm(): void;
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; endTime: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      recurrenceDraft: { date: string; time: string; service: string; intervalWeeks: 1 | 2 | 3 | 4; untilDate: string };
      confirmAppointmentRecurrence(): void;
      formError(): string;
      saveAppointment(): Promise<void>;
    };
    instance.openForm();
    Object.assign(instance.draft, {
      clientId: '', firstName: 'Nuova', lastName: 'Cliente', phone: '3331234567', date: '2026-12-01',
      time: '07:30', endTime: '08:00', service: '', notes: '', reminderConsent: false,
      addToContacts: false, employeeId: null,
    });
    Object.assign(instance.recurrenceDraft, {
      date: '2026-12-01', time: '07:30', service: '', intervalWeeks: 1, untilDate: '2026-12-08',
    });
    instance.confirmAppointmentRecurrence();
    await fixture.whenStable();
    await instance.saveAppointment();

    expect(appointmentBatchWriteCalls).toBe(0);
    expect(workScheduleSaveCalls).toBe(0);
    expect(instance.formError()).toContain('non è disponibile');
  });

  it('requests one explicit confirmation covering overlaps across the recurring series', async () => {
    appointmentRows = ['2026-12-01', '2026-12-15'].map((date, index) => ({
      id: `overlap-${index}`, clientId: '', clientName: `Existing ${index}`, phone: '', date,
      time: '10:00', durationMinutes: 60, service: '', notes: '', status: 'confirmed' as const,
      reminderConsent: false, createdAt: '2026-12-01T00:00:00Z', employeeId: null, employeeName: 'Admin',
    }));
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      openForm(): void;
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; endTime: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      recurrenceDraft: { date: string; time: string; service: string; intervalWeeks: 1 | 2 | 3 | 4; untilDate: string };
      confirmAppointmentRecurrence(): void;
      pendingConfirmation(): { message: string } | null;
      saveAppointment(): Promise<void>;
      acceptConfirmation(): Promise<void>;
    };
    instance.openForm();
    Object.assign(instance.draft, {
      clientId: '', firstName: 'Nuova', lastName: 'Cliente', phone: '3331234567', date: '2026-12-01',
      time: '10:30', endTime: '11:30', service: '', notes: '', reminderConsent: false,
      addToContacts: false, employeeId: null,
    });
    Object.assign(instance.recurrenceDraft, {
      date: '2026-12-01', time: '10:30', service: '', intervalWeeks: 2, untilDate: '2026-12-15',
    });
    instance.confirmAppointmentRecurrence();
    await fixture.whenStable();
    await instance.saveAppointment();

    expect(appointmentBatchWriteCalls).toBe(0);
    expect(instance.pendingConfirmation()?.message).toContain('Existing 0');
    expect(instance.pendingConfirmation()?.message).toContain('Existing 1');
    await instance.acceptConfirmation();
    expect(appointmentBatchWriteCalls).toBe(1);
    expect(appointmentBatchWriteEntries.map(({ appointment }) => appointment.date)).toEqual(['2026-12-01', '2026-12-15']);
    expect(appointmentBatchWriteEntries.map(({ options }) => options?.overlapAcknowledgement?.map((ack) => ack.id))).toEqual([
      ['overlap-0'], ['overlap-1'],
    ]);
  });

  it('opens a guided reminder editor with live preview and insertable fields', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    (fixture.componentInstance as unknown as { view: { set(value: string): void } }).view.set('settings');
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.edit-reminder-template') as HTMLButtonElement).click();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.textContent).toContain('Anteprima di esempio');
    const editor = dialog.querySelector('textarea[name="reminder"]') as HTMLTextAreaElement;
    expect(editor).toBeTruthy();
    const nameButton = [...dialog.querySelectorAll('button')].find((button) => button.textContent?.includes('Nome cliente')) as HTMLButtonElement;
    expect(nameButton).toBeTruthy();
    editor.focus();
    editor.setSelectionRange(editor.value.length, editor.value.length);
    nameButton.click();
    fixture.detectChanges();
    expect(editor.value).toContain('{nome}');
  });

  it('imports a vCard contact into the directory without importing WhatsApp consent', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      view: { set(value: string): void };
      openContactImport(): void;
      readContactFiles(event: Event): Promise<void>;
      saveContactImports(): Promise<void>;
    };
    component.view.set('clients');
    fixture.detectChanges();

    const importButton = [...fixture.nativeElement.querySelectorAll('button')]
      .find((button: HTMLButtonElement) => button.textContent?.includes('Importa contatti')) as HTMLButtonElement;
    expect(importButton).toBeTruthy();
    const input = fixture.nativeElement.querySelector('input[type="file"][accept*=".vcf"]') as HTMLInputElement;
    expect(input).toBeTruthy();
    component.openContactImport();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')?.textContent).toContain('Esporta');
    const file = {
      name: 'contatti.vcf',
      text: async () => [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:Bianchi;Grace;;;',
        'FN:Grace Bianchi',
        'TEL;TYPE=CELL:+39 333 7654321',
        'END:VCARD',
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:Bianchi;Grace;;;',
        'FN:Grace Bianchi duplicate',
        'TEL;TYPE=CELL:+39 333 7654321',
        'END:VCARD',
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:Rossi;Paola;;;',
        'FN:Paola Rossi',
        'END:VCARD',
      ].join(String.fromCharCode(13, 10)),
    } as File;
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });

    await component.readContactFiles({ currentTarget: input } as unknown as Event);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')?.textContent).toContain('Grace Bianchi');
    expect(fixture.nativeElement.querySelectorAll('.contact-import-row')).toHaveLength(3);
    expect(fixture.nativeElement.textContent).toContain('Numero già presente in rubrica o duplicato nel file.');
    expect(fixture.nativeElement.textContent).toContain('Telefono non disponibile');
    const firstCheckbox = fixture.nativeElement.querySelector('.contact-import-row input[type="checkbox"]') as HTMLInputElement;
    expect(firstCheckbox.checked).toBe(true);
    firstCheckbox.checked = false;
    firstCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('0 selezionati · 3 nel file');
    firstCheckbox.checked = true;
    firstCheckbox.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('1 selezionati · 3 nel file');

    await component.saveContactImports();
    expect(createImportedClientCalls).toBe(1);
    expect(saveClientCalls).toBe(0);
    expect(importedClientPayload).toEqual({
      firstName: 'Grace',
      lastName: 'Bianchi',
      phone: '+393337654321',
    });
  });

  it('imports a vCard contact without a surname', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      view: { set(value: string): void };
      openContactImport(): void;
      readContactFiles(event: Event): Promise<void>;
      saveContactImports(): Promise<void>;
    };
    component.view.set('clients');
    component.openContactImport();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input[type="file"][accept*=".vcf"]') as HTMLInputElement;
    const file = {
      name: 'contatto-senza-cognome.vcf',
      text: async () => [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:;Katia;;;',
        'FN:Katia',
        'TEL;TYPE=CELL:+39 333 7654322',
        'END:VCARD',
      ].join(String.fromCharCode(13, 10)),
    } as File;
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });

    await component.readContactFiles({ currentTarget: input } as unknown as Event);
    fixture.detectChanges();
    const checkbox = fixture.nativeElement.querySelector('.contact-import-row input[type="checkbox"]') as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    expect(checkbox.disabled).toBe(false);

    await component.saveContactImports();

    expect(createImportedClientCalls).toBe(1);
    expect(importedClientPayload).toEqual({ firstName: 'Katia', lastName: '', phone: '+393337654322' });
  });

  it('shows the employee screen and only asks for first and last name', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    (fixture.componentInstance as unknown as { view: { set(value: string): void } }).view.set('employees');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Dipendenti');
    expect(fixture.nativeElement.querySelector('.page-heading .subtitle')).toBeNull();
    (fixture.componentInstance as unknown as { addEmployee(): void }).addEmployee();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.querySelector('.subtitle')).toBeNull();
    expect(dialog.querySelector('[name="employeeFirstName"]')).toBeTruthy();
    expect(dialog.querySelector('[name="employeeLastName"]')).toBeTruthy();
    expect(dialog.querySelectorAll('input')).toHaveLength(2);
  });

  it('shows save feedback as a dismissible toast instead of inline page text', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    (fixture.componentInstance as unknown as { showNotice(message: string): void }).showNotice('Appuntamento salvato.');
    fixture.detectChanges();
    const toast = fixture.nativeElement.querySelector('.toast[role="status"]') as HTMLElement;
    expect(toast.textContent).toContain('Appuntamento salvato.');
    const toastStyles = window.getComputedStyle(toast);
    expect(toastStyles.position).toBe('fixed');
    expect(toastStyles.top).not.toBe('50%');
    expect(toastStyles.left).toBe('50%');
    expect(toastStyles.transform).not.toBe('none');
    const close = toast.querySelector('button[aria-label="Chiudi notifica"]') as HTMLButtonElement;
    expect(close).toBeTruthy();
    const closeStyles = window.getComputedStyle(close);
    expect(closeStyles.width).toBe('44px');
    expect(closeStyles.height).toBe('44px');
    expect(closeStyles.alignItems).toBe('center');
    expect(closeStyles.justifyItems).toBe('center');
    expect(closeStyles.paddingLeft).toBe('0px');
    expect(closeStyles.paddingRight).toBe('0px');
    close.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.toast[role="status"]')).toBeNull();
  });

  it('centers icon-bearing client actions and popup close controls', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      view: { set(value: 'clients'): void };
      addClient(): void;
    };
    component.view.set('clients');
    fixture.detectChanges();

    const addButton = fixture.nativeElement.querySelector('.client-actions .primary') as HTMLButtonElement;
    expect(addButton.querySelector('img')).toBeTruthy();
    const addButtonStyles = window.getComputedStyle(addButton);
    expect(addButtonStyles.alignItems).toBe('center');
    expect(addButtonStyles.justifyContent).toBe('center');

    component.addClient();
    fixture.detectChanges();
    const close = fixture.nativeElement.querySelector('.dialog .close') as HTMLButtonElement;
    expect(close.querySelector('svg[data-icon="close"]')).toBeTruthy();
    const scrim = close.closest('.scrim') as HTMLElement;
    expect(window.getComputedStyle(scrim).alignContent).toBe('start');
    const closeStyles = window.getComputedStyle(close);
    expect(closeStyles.width).toBe('44px');
    expect(closeStyles.height).toBe('44px');
    expect(closeStyles.alignItems).toBe('center');
    expect(closeStyles.justifyItems).toBe('center');
    expect(closeStyles.paddingLeft).toBe('0px');
    expect(closeStyles.paddingRight).toBe('0px');
  });

  it('opens the client editor with the selected client details', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    (fixture.componentInstance as unknown as { editClient(client: Client): void }).editClient(sampleClient);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"] h2')?.textContent).toContain('Modifica cliente');
    expect((fixture.componentInstance as unknown as { clientDraft: { firstName: string } }).clientDraft.firstName).toBe('Ada');
    expect((fixture.nativeElement.querySelector('input[name="clientPhone"]') as HTMLInputElement).value).toBe('3331234567');
    expect(fixture.nativeElement.querySelector('input[name="clientPhone"]')?.getAttribute('placeholder')).toBe('333 1234567');
  });

  it('saves a weekly recurrence preference selected in the client form', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      view: { set(value: 'clients'): void };
      addClient(): void;
      saveClient(): Promise<void>;
      clientDraft: { firstName: string; lastName: string; phone: string; notes: string; whatsappConsent: boolean; recurrenceFrequency: string };
    };
    component.view.set('clients');
    component.addClient();
    fixture.detectChanges();

    const recurring = fixture.nativeElement.querySelector('input[name="clientRecurring"]') as HTMLInputElement | null;
    expect(recurring).not.toBeNull();
    recurring!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(recurring!.checked).toBe(true);
    expect(component.clientDraft.recurrenceFrequency).toBe('weekly');

    const frequency = fixture.nativeElement.querySelector('select[name="clientRecurrenceFrequency"]') as HTMLSelectElement | null;
    const day = fixture.nativeElement.querySelector('select[name="clientRecurrenceDay"]') as HTMLSelectElement | null;
    expect(frequency).not.toBeNull();
    expect(day).not.toBeNull();
    frequency!.value = 'weekly';
    frequency!.dispatchEvent(new Event('change', { bubbles: true }));
    day!.options[1].selected = true;
    day!.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    Object.assign(component.clientDraft, {
      firstName: 'Ada', lastName: 'Lovelace', phone: '333 7654321', notes: '', whatsappConsent: false,
    });
    await fixture.whenStable();
    fixture.detectChanges();

    await component.saveClient();
    fixture.detectChanges();

    expect((savedClient as unknown as { recurrence?: unknown } | undefined)?.recurrence)
      .toEqual({ frequency: 'weekly', day: 1 });
    expect(fixture.nativeElement.querySelector('.client-recurrence')?.textContent).toContain('lunedì');
  });

  it('switches a recurring client to a monthly day and shows the preference in the directory', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      view: { set(value: 'clients'): void };
      editClient(client: Client): void;
      saveClient(): Promise<void>;
      clientDraft: { firstName: string; lastName: string; phone: string; notes: string; whatsappConsent: boolean; recurrenceDay: number | null };
    };
    component.view.set('clients');
    component.editClient({ ...sampleClient, phone: '+393331234567', recurrence: { frequency: 'weekly', day: 2 } });
    fixture.detectChanges();

    const frequency = fixture.nativeElement.querySelector('select[name="clientRecurrenceFrequency"]') as HTMLSelectElement;
    const recurring = fixture.nativeElement.querySelector('input[name="clientRecurring"]') as HTMLInputElement;
    expect(recurring.checked).toBe(true);
    frequency.value = 'monthly';
    frequency.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.clientDraft.recurrenceDay).toBeNull();

    const day = fixture.nativeElement.querySelector('select[name="clientRecurrenceDay"]') as HTMLSelectElement;
    expect(day.options).toHaveLength(32);
    day.options[31].selected = true;
    day.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    Object.assign(component.clientDraft, { firstName: 'Ada', lastName: 'Lovelace', phone: '333 1234567', notes: '', whatsappConsent: false });
    await component.saveClient();
    fixture.detectChanges();

    expect((savedClient as unknown as { recurrence?: unknown } | undefined)?.recurrence)
      .toEqual({ frequency: 'monthly', day: 31 });
    expect(fixture.nativeElement.querySelector('.client-recurrence')?.textContent).toContain('giorno 31');
  });

  it('requires a day before saving a recurring client', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      addClient(): void;
      saveClient(): Promise<void>;
      clientDraft: { firstName: string; lastName: string; phone: string; notes: string; whatsappConsent: boolean; recurrenceFrequency: string; recurrenceDay: number | null };
    };
    component.addClient();
    Object.assign(component.clientDraft, {
      firstName: 'Ada', lastName: 'Lovelace', phone: '333 7654321', notes: '', whatsappConsent: false,
      recurrenceFrequency: 'weekly', recurrenceDay: null,
    });

    await component.saveClient();
    fixture.detectChanges();

    expect(saveClientCalls).toBe(0);
    expect(fixture.nativeElement.querySelector('.form-error')?.textContent).toContain('giorno della settimana');
  });

  it('clears a saved recurrence when the client checkbox is turned off', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      editClient(client: Client): void;
      saveClient(): Promise<void>;
    };
    component.editClient({ ...sampleClient, phone: '+393331234567', recurrence: { frequency: 'weekly', day: 2 } });
    fixture.detectChanges();
    const recurring = fixture.nativeElement.querySelector('input[name="clientRecurring"]') as HTMLInputElement;
    recurring.click();
    await fixture.whenStable();

    await component.saveClient();

    expect(savedClient).toMatchObject({ recurrence: null });
  });

  it('omits recurrence fields when editing a legacy client with no recurrence preference', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      editClient(client: Client): void;
      saveClient(): Promise<void>;
    };
    component.editClient({ ...sampleClient, phone: '+393331234567', recurrence: null });

    await component.saveClient();

    expect(savedClient).not.toHaveProperty('recurrence');
  });

  it('preserves an existing recurrence when saving unrelated client details', async () => {
    const recurrence = { frequency: 'weekly' as const, day: 4 };
    const client = { ...sampleClient, phone: '+393337654321', recurrence };
    clientRows = [client];
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      clients: { (): Client[] };
      editClient(client: Client): void;
      saveClient(): Promise<void>;
      clientDraft: { notes: string };
    };
    expect(component.clients().map(({ id, recurrence: savedRecurrence }) => ({ id, recurrence: savedRecurrence })))
      .toEqual([{ id: client.id, recurrence }]);
    component.editClient(client);
    component.clientDraft.notes = 'Nota aggiornata';

    await component.saveClient();

    expect(saveClientCalls).toBe(1);
    expect(savedClient?.id).toBe(client.id);
    expect(savedClient).not.toHaveProperty('recurrence');
    expect(component.clients().map(({ id, recurrence: savedRecurrence }) => ({ id, recurrence: savedRecurrence })))
      .toEqual([{ id: client.id, recurrence }]);
  });

  it('saves an edited national number with the Italian prefix without displaying it', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as { editClient(client: Client): void; saveClient(): Promise<void> };
    component.editClient({ ...sampleClient, phone: '+393331234567' });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input[name="clientPhone"]') as HTMLInputElement;
    expect(input.value).toBe('3331234567');
    input.value = '+39 333 1234567';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(input.value).toBe('333 1234567');
    await component.saveClient();
    expect(savedClient?.phone).toBe('+393331234567');
  });

  it('shows a dismissible in-app confirmation before removing a client', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      removeClient(client: Client): void;
      pendingConfirmation(): unknown;
    };
    component.removeClient(sampleClient);
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('app-confirmation-dialog dialog') as HTMLDialogElement;
    expect(dialog?.open).toBe(true);
    expect(dialog.getAttribute('aria-labelledby')).toBe('confirmation-title');
    const dialogStyles = window.getComputedStyle(dialog);
    expect(dialogStyles.position).toBe('fixed');
    expect(dialogStyles.top).not.toBe('50%');
    const close = dialog.querySelector('button[aria-label="Chiudi conferma"]') as HTMLButtonElement;
    const closeStyles = window.getComputedStyle(close);
    expect(closeStyles.width).toBe('44px');
    expect(closeStyles.height).toBe('44px');
    expect(closeStyles.alignItems).toBe('center');
    expect(closeStyles.justifyItems).toBe('center');
    (fixture.nativeElement.querySelector('app-confirmation-dialog button[autofocus]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.pendingConfirmation()).toBeNull();
  });

  it('explains an authorization rejection when deleting a client', async () => {
    nextClientDeleteError = { code: '42501' };
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      removeClient(client: Client): void;
      acceptConfirmation(): Promise<void>;
      notice(): string;
    };
    component.removeClient(sampleClient);

    await component.acceptConfirmation();

    expect(component.notice()).toContain('Operazione non autorizzata');
  });

  it('blocks names longer than the database limit before saving a client', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      addClient(): void;
      clientDraft: { firstName: string; lastName: string; phone: string };
      saveClient(): Promise<void>;
      clientFormError(): string;
    };
    component.addClient();
    Object.assign(component.clientDraft, { firstName: 'A'.repeat(101), lastName: 'Rossi', phone: '3331234567' });

    await component.saveClient();

    expect(saveClientCalls).toBe(0);
    expect(component.clientFormError()).toContain('massimo 100');
  });

  it('blocks a duplicate client phone found by the repository when it is absent from the loaded list', async () => {
    matchingClientByPhone = {
      id: 'client-not-loaded', name: 'Grace Hopper', firstName: 'Grace', lastName: 'Hopper',
      phone: '+393337654321', whatsappConsent: false, notes: '', createdAt: '2026-01-01T00:00:00.000Z',
    };
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      addClient(): void;
      clientDraft: { firstName: string; lastName: string; phone: string };
      saveClient(): Promise<void>;
      clientFormError(): string;
    };
    component.addClient();
    Object.assign(component.clientDraft, { firstName: 'Grace', lastName: 'Hopper', phone: '3337654321' });

    await component.saveClient();

    expect(saveClientCalls).toBe(0);
    expect(component.clientFormError()).toContain('Esiste già una cliente con questo numero');
  });

  it('links an appointment to a matching client absent from the loaded directory instead of inserting a duplicate', async () => {
    matchingClientByPhone = {
      id: 'client-not-loaded', name: 'Grace Hopper', firstName: 'Grace', lastName: 'Hopper',
      phone: '+393337654321', whatsappConsent: false, notes: '', createdAt: '2026-01-01T00:00:00.000Z',
    };
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const instance = fixture.componentInstance as unknown as {
      selectedDate(): string;
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      saveAppointment(): Promise<void>;
    };
    Object.assign(instance.draft, { clientId: '', firstName: 'Grace', lastName: 'Hopper', phone: '3337654321', date: instance.selectedDate(), time: '10:30', endTime: '11:00', service: '', notes: '', reminderConsent: false, addToContacts: true, employeeId: null });

    await instance.saveAppointment();

    expect(saveClientCalls).toBe(0);
    expect(savedAppointment?.clientId).toBe('client-not-loaded');
  });

  it('blocks employee names longer than the database limit before saving', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      addEmployee(): void;
      employeeDraft: { firstName: string; lastName: string };
      saveEmployee(): Promise<void>;
      employeeFormError(): string;
    };
    component.addEmployee();
    Object.assign(component.employeeDraft, { firstName: 'A'.repeat(101), lastName: 'Rossi' });

    await component.saveEmployee();

    expect(employeeSaveCalls).toBe(0);
    expect(component.employeeFormError()).toContain('massimo 100');
  });

  it('blocks appointment times that violate the database half-hour rule', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      selectedDate(): string;
      draft: { clientId: string; firstName: string; lastName: string; phone: string; date: string; time: string; service: string; notes: string; reminderConsent: boolean; addToContacts: boolean; employeeId: string | null };
      formError(): string;
      saveAppointment(): Promise<void>;
    };
    Object.assign(component.draft, { clientId: '', firstName: 'Ada', lastName: 'Rossi', phone: '3331234567', date: component.selectedDate(), time: '10:15', service: '', notes: '', reminderConsent: false, addToContacts: false, employeeId: null });

    await component.saveAppointment();

    expect(savedAppointment).toBeUndefined();
    expect(component.formError()).toContain('30 minuti');
  });

  it('explains duplicate service names instead of silently ignoring the second entry', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      settingsDraft: { services: string[] };
      newService: string;
      addService(): void;
      settingsFormError(): string;
    };
    component.settingsDraft.services = ['Taglio'];
    component.newService = 'taglio';

    component.addService();

    expect(component.settingsDraft.services).toEqual(['Taglio']);
    expect(component.settingsFormError()).toContain('Esiste già un servizio');
  });

  it('blocks invalid daily schedule slots before calling the database repository', async () => {
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    await fixture.whenStable();
    const component = fixture.componentInstance as unknown as {
      shiftEditor: { set(value: unknown): void };
      saveHours(slots: number[]): Promise<void>;
      shiftError(): string;
    };
    component.shiftEditor.set({ name: 'Sissy', schedule: { date: '2026-11-24', employeeId: null, slots: [] } });

    await component.saveHours([4, 4]);

    expect(workScheduleSaveCalls).toBe(0);
    expect(component.shiftError()).toContain('fasce duplicate');
  });
});
