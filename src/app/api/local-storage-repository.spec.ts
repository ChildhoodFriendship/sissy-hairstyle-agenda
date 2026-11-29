import { describe, expect, it, beforeEach } from 'vitest';
import { LocalStorageRepository } from './local-storage-repository';
import type { Appointment } from '../library/models';
import type { AppointmentBatchWriteEntry } from './repositories';

const SETTINGS_KEY = 'sissy-agenda-settings-v1';

const validSettings = {
  salonName: 'Salone',
  defaultCountryCode: '+39',
  services: [],
  businessHours: { open: '', close: '', closedDays: [] },
  messageTemplates: { confirmation: 'Conferma', reminder: 'Promemoria' },
  demoDataEnabled: false,
};

describe('LocalStorageRepository legacy settings validation', () => {
  beforeEach(() => localStorage.clear());

  it('preserves legacy settings that predate the demo-data flag', async () => {
    const legacySettings = {
      salonName: 'Salone storico',
      defaultCountryCode: '+39',
      services: [],
      businessHours: { open: '', close: '', closedDays: [] },
      messageTemplates: { confirmation: 'Conferma', reminder: 'Promemoria' },
    };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(legacySettings));
    const repository = new LocalStorageRepository();

    const settings = await repository.loadSettings();

    expect(settings.salonName).toBe('Salone storico');
    expect(settings.demoDataEnabled).toBe(false);
    expect(repository.hasStorageWarning()).toBe(false);
  });

  it('rejects a truthy non-object business-hours value before it can be migrated to Supabase', async () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...validSettings, businessHours: [] }));
    const repository = new LocalStorageRepository();

    const settings = await repository.loadSettings();

    expect(settings.businessHours).toEqual({ open: '', close: '', closedDays: [] });
    expect(repository.hasStorageWarning()).toBe(true);
  });

  it('rejects a non-boolean demo-data flag that violates the settings table type', async () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...validSettings, demoDataEnabled: 'false' }));
    const repository = new LocalStorageRepository();

    const settings = await repository.loadSettings();

    expect(settings.demoDataEnabled).toBe(false);
    expect(repository.hasStorageWarning()).toBe(true);
  });
});

describe('LocalStorageRepository appointment batches', () => {
  beforeEach(() => localStorage.clear());

  it('persists a recurrence batch together without replacing unrelated appointments', async () => {
    const repository = new LocalStorageRepository();
    const existing: Appointment = {
      id: 'existing', clientId: '', clientName: 'Existing', phone: '+393331234567',
      date: '2026-11-06', time: '09:00', durationMinutes: 30, service: '', notes: '',
      status: 'confirmed', reminderConsent: false, createdAt: '2026-01-01T00:00:00.000Z',
      employeeId: null, employeeName: 'Admin',
    };
    const first: Appointment = { ...existing, id: 'series-1', time: '10:00', service: 'Piega' };
    const second: Appointment = { ...first, id: 'series-2', date: '2026-11-20' };
    await repository.saveAppointment(existing);
    const batchRepository = repository as LocalStorageRepository & {
      saveAppointments(entries: AppointmentBatchWriteEntry[]): Promise<void>;
    };

    await batchRepository.saveAppointments([{ appointment: first }, { appointment: second }]);

    expect(await repository.listAppointments()).toEqual([existing, first, second]);
  });
});
