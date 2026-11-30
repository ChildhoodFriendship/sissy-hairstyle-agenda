import { describe, expect, it, beforeEach } from 'vitest';
import { LegacySalonSettingsStorage } from './legacy-settings-storage';

const SETTINGS_KEY = 'sissy-agenda-settings-v1';

const validSettings = {
  salonName: 'Salone',
  defaultCountryCode: '+39',
  services: [],
  businessHours: { open: '', close: '', closedDays: [] },
  messageTemplates: { confirmation: 'Conferma', reminder: 'Promemoria' },
  demoDataEnabled: false,
};

describe('LegacySalonSettingsStorage', () => {
  beforeEach(() => localStorage.clear());

  it('preserves legacy settings that predate the demo-data flag for migration', async () => {
    const legacySettings = {
      salonName: 'Salone storico',
      defaultCountryCode: '+39',
      services: [],
      businessHours: { open: '', close: '', closedDays: [] },
      messageTemplates: { confirmation: 'Conferma', reminder: 'Promemoria' },
    };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(legacySettings));
    const storage = new LegacySalonSettingsStorage();

    const settings = await storage.loadLegacySettings();

    expect(settings.salonName).toBe('Salone storico');
    expect(settings.demoDataEnabled).toBe(false);
    expect(storage.hasStorageWarning()).toBe(false);
  });

  it('preserves malformed legacy settings and reports a storage warning', async () => {
    const raw = JSON.stringify({ ...validSettings, businessHours: [] });
    localStorage.setItem(SETTINGS_KEY, raw);
    const storage = new LegacySalonSettingsStorage();

    const settings = await storage.loadLegacySettings();

    expect(settings.businessHours).toEqual({ open: '', close: '', closedDays: [] });
    expect(storage.hasInvalidStoredSettings()).toBe(true);
    expect(storage.hasStorageWarning()).toBe(true);
    expect(localStorage.getItem(SETTINGS_KEY)).toBe(raw);
  });

  it('rejects a non-boolean demo-data flag that violates the settings table type', async () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...validSettings, demoDataEnabled: 'false' }));
    const storage = new LegacySalonSettingsStorage();

    const settings = await storage.loadLegacySettings();

    expect(settings.demoDataEnabled).toBe(false);
    expect(storage.hasInvalidStoredSettings()).toBe(true);
    expect(storage.hasStorageWarning()).toBe(true);
  });

  it('removes only the legacy settings record after successful migration', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(validSettings));
    localStorage.setItem('sissy-agenda-appointments-v1', '["legacy"]');
    localStorage.setItem('sissy-agenda-clients-v1', '["legacy"]');
    const storage = new LegacySalonSettingsStorage();

    storage.removeStoredSettings();

    expect(localStorage.getItem(SETTINGS_KEY)).toBeNull();
    expect(localStorage.getItem('sissy-agenda-appointments-v1')).toBe('["legacy"]');
    expect(localStorage.getItem('sissy-agenda-clients-v1')).toBe('["legacy"]');
  });
});
