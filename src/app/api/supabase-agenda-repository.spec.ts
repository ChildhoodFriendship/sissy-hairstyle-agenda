import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { SupabaseAgendaRepository } from './supabase-agenda-repository';
import { SUPABASE_CLIENT } from './supabase-client';
import type { Client } from '../library/models';

describe('SupabaseAgendaRepository employee archival', () => {
  it('marks an employee inactive instead of deleting the row', async () => {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({ eq });
    const from = vi.fn().mockReturnValue({ update });
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });

    await TestBed.inject(SupabaseAgendaRepository).deleteEmployee('employee-1');

    expect(from).toHaveBeenCalledWith('employees');
    expect(update).toHaveBeenCalledWith({ is_active: false });
    expect(eq).toHaveBeenCalledWith('id', 'employee-1');
  });
});

describe('SupabaseAgendaRepository contact import', () => {
  it('inserts only imported first name, last name, and phone', async () => {
    const row = {
      id: 'client-1',
      first_name: 'Ada',
      last_name: 'Lovelace',
      phone: '+393331234567',
      whatsapp_consent: false,
      notes: '',
      created_at: '2026-11-29T10:00:00.000Z',
    };
    const query = {
      insert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: row, error: null }),
    };
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });
    const repository = TestBed.inject(SupabaseAgendaRepository) as SupabaseAgendaRepository & {
      createImportedClient(contact: { firstName: string; lastName: string; phone: string }): Promise<unknown>;
    };

    await expect(repository.createImportedClient({
      firstName: 'Ada', lastName: 'Lovelace', phone: '+393331234567',
    })).resolves.toMatchObject({
      id: 'client-1', firstName: 'Ada', lastName: 'Lovelace', phone: '+393331234567',
      whatsappConsent: false, notes: '',
    });

    expect(from).toHaveBeenCalledWith('clients');
    expect(query.insert).toHaveBeenCalledWith({
      first_name: 'Ada', last_name: 'Lovelace', phone: '+393331234567',
    });
    expect(query.select).toHaveBeenCalledWith('*');
    expect(query.single).toHaveBeenCalledOnce();
  });
});

describe('SupabaseAgendaRepository client recurrence', () => {
  it('maps stored weekly and monthly recurrence preferences when listing clients', async () => {
    const rows = [
      {
        id: 'client-weekly', first_name: 'Ada', last_name: 'Lovelace', phone: '+393****4567',
        whatsapp_consent: false, notes: '', created_at: '2026-01-01T00:00:00.000Z',
        recurrence_frequency: 'weekly', recurrence_day: 1,
      },
      {
        id: 'client-monthly', first_name: 'Grace', last_name: 'Hopper', phone: '+393****7654',
        whatsapp_consent: false, notes: '', created_at: '2026-01-02T00:00:00.000Z',
        recurrence_frequency: 'monthly', recurrence_day: 31,
      },
    ];
    const range = vi.fn().mockResolvedValue({ data: rows, error: null, count: rows.length });
    const query = { select: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), range };
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });

    const clients = await TestBed.inject(SupabaseAgendaRepository).listClients();

    expect(clients.map((client) => client.recurrence)).toEqual([
      { frequency: 'weekly', day: 1 }, { frequency: 'monthly', day: 31 },
    ]);
  });

  it('rejects malformed recurrence values returned by the database', async () => {
    const rows = [{
      id: 'client-invalid', first_name: 'Ada', last_name: 'Lovelace', phone: '+393****4567',
      whatsapp_consent: false, notes: '', created_at: '2026-01-01T00:00:00.000Z',
      recurrence_frequency: 'weekly', recurrence_day: 8,
    }];
    const range = vi.fn().mockResolvedValue({ data: rows, error: null, count: rows.length });
    const query = { select: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), range };
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });

    await expect(TestBed.inject(SupabaseAgendaRepository).listClients())
      .rejects.toThrow('Invalid client recurrence data returned from Supabase.');
  });

  it('writes recurrence values, preserves a blank surname, and omits optional columns for legacy saves', async () => {
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn().mockReturnValue({ upsert });
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });
    const repository = TestBed.inject(SupabaseAgendaRepository);
    const base: Client = {
      id: 'client-1', name: 'Ada Lovelace', firstName: 'Ada', lastName: 'Lovelace', phone: '+393****4567',
      whatsappConsent: false, notes: '', createdAt: '2026-01-01T00:00:00.000Z',
    };

    await repository.saveClient({ ...base, recurrence: { frequency: 'weekly', day: 1 } });
    await repository.saveClient({ ...base, id: 'client-2', recurrence: null });
    await repository.saveClient({ ...base, id: 'client-3' });
    await repository.saveClient({ ...base, id: 'client-4', name: 'Katia', firstName: 'Katia', lastName: '' });

    const payloads = upsert.mock.calls.map(([payload]) => payload as Record<string, unknown>);
    expect(payloads[0]).toMatchObject({ recurrence_frequency: 'weekly', recurrence_day: 1 });
    expect(payloads[1]).toMatchObject({ recurrence_frequency: null, recurrence_day: null });
    expect(payloads[2]).not.toHaveProperty('recurrence_frequency');
    expect(payloads[2]).not.toHaveProperty('recurrence_day');
    expect(payloads[3]).toMatchObject({ first_name: 'Katia', last_name: '' });
  });

  it('identifies missing recurrence columns when saving a recurring client', async () => {
    const upsert = vi.fn().mockResolvedValue({
      error: { code: 'PGRST204', message: "Could not find the 'recurrence_frequency' column of 'clients' in the schema cache" },
    });
    const from = vi.fn().mockReturnValue({ upsert });
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });

    await expect(TestBed.inject(SupabaseAgendaRepository).saveClient({
      id: 'client-1', name: 'Ada Lovelace', firstName: 'Ada', lastName: 'Lovelace', phone: '+393****4567',
      whatsappConsent: false, notes: '', createdAt: '2026-01-01T00:00:00.000Z',
      recurrence: { frequency: 'weekly', day: 1 },
    })).rejects.toMatchObject({ code: 'CLIENT_RECURRENCE_MIGRATION_REQUIRED' });
  });

  it('identifies PostgreSQL undefined-column errors for recurrence saves', async () => {
    const upsert = vi.fn().mockResolvedValue({
      error: { code: '42703', message: 'column recurrence_day of relation clients does not exist' },
    });
    const from = vi.fn().mockReturnValue({ upsert });
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });

    await expect(TestBed.inject(SupabaseAgendaRepository).saveClient({
      id: 'client-1', name: 'Ada Lovelace', firstName: 'Ada', lastName: 'Lovelace', phone: '+393****4567',
      whatsappConsent: false, notes: '', createdAt: '2026-01-01T00:00:00.000Z',
      recurrence: { frequency: 'monthly', day: 31 },
    })).rejects.toMatchObject({ code: 'CLIENT_RECURRENCE_MIGRATION_REQUIRED' });
  });
});

describe('SupabaseAgendaRepository salon services', () => {
  it('loads service names from the owner-scoped Supabase table', async () => {
    const query = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: [{ name: 'Taglio' }, { name: 'Piega' }], error: null, count: 2 }),
      then: (resolve: (value: { data: { name: string }[]; error: null }) => unknown) =>
        Promise.resolve(resolve({ data: [{ name: 'Taglio' }, { name: 'Piega' }], error: null })),
    };
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });

    const services = await TestBed.inject(SupabaseAgendaRepository).listServices();

    expect(from).toHaveBeenCalledWith('salon_services');
    expect(query.select).toHaveBeenCalledWith('name', { count: 'exact' });
    expect(query.order).toHaveBeenNthCalledWith(1, 'position');
    expect(query.range).toHaveBeenCalledWith(0, 499);
    expect(services).toEqual(['Taglio', 'Piega']);
  });

  it('deletes removed services and upserts the current ordered list', async () => {
    const query = {
      select: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      upsert: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: [{ id: 'service-2', name: 'Piega' }], error: null, count: 1 }),
      then: (resolve: (value: { data: { id: string; name: string }[]; error: null }) => unknown) =>
        Promise.resolve(resolve({ data: [{ id: 'service-2', name: 'Piega' }], error: null })),
    };
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });

    await TestBed.inject(SupabaseAgendaRepository).saveServices(['Taglio', ' Colore ']);

    expect(query.delete).toHaveBeenCalledOnce();
    expect(query.in).toHaveBeenCalledWith('id', ['service-2']);
    expect(query.upsert).toHaveBeenCalledWith([
      { name: 'Taglio', position: 0 }, { name: 'Colore', position: 1 },
    ], { onConflict: 'owner_id,name' });
  });
});

describe('SupabaseAgendaRepository salon settings', () => {
  const settingsKey = 'sissy-agenda-settings-v1';
  const localSettings = {
    salonName: 'Salone locale', defaultCountryCode: '+39', services: ['Servizio non persistito'],
    businessHours: { open: '09:00', close: '18:00', closedDays: [0] },
    messageTemplates: { confirmation: 'Conferma locale', reminder: 'Promemoria locale' },
    demoDataEnabled: true,
  };
  const row = {
    salon_name: 'Salone remoto', default_country_code: '+39',
    business_hours: { open: '08:30', close: '19:00', closedDays: [0, 1] },
    message_templates: { confirmation: 'Conferma remota', reminder: 'Promemoria remoto' },
    demo_data_enabled: false,
  };

  it('loads owner settings from Supabase and removes the stale local copy', async () => {
    localStorage.setItem(settingsKey, JSON.stringify(localSettings));
    const query = {
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: row, error: null }),
    };
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });
    const repository = TestBed.inject(SupabaseAgendaRepository);

    await expect(repository.loadSettings()).resolves.toEqual({
      salonName: 'Salone remoto', defaultCountryCode: '+39', services: [],
      businessHours: row.business_hours, messageTemplates: row.message_templates, demoDataEnabled: false,
    });
    expect(from).toHaveBeenCalledWith('salon_settings');
    expect(localStorage.getItem(settingsKey)).toBeNull();
    expect(repository.hasSettingsWarning()).toBe(false);
  });

  it('migrates legacy browser settings only when the owner has no remote row', async () => {
    localStorage.setItem(settingsKey, JSON.stringify({ ...localSettings, services: [] }));
    const query = {
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn()
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: row, error: null }),
      upsert: vi.fn().mockResolvedValue({ error: null }),
    };
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });
    const repository = TestBed.inject(SupabaseAgendaRepository);

    await expect(repository.loadSettings()).resolves.toMatchObject({
      salonName: 'Salone remoto', messageTemplates: row.message_templates,
    });
    expect(query.upsert).toHaveBeenCalledWith(expect.objectContaining({
      salon_name: 'Salone locale', default_country_code: '+39',
      business_hours: localSettings.businessHours,
      message_templates: localSettings.messageTemplates,
      demo_data_enabled: true,
    }), { onConflict: 'owner_id', ignoreDuplicates: true });
    expect(query.upsert.mock.calls[0][0]).not.toHaveProperty('services');
    expect(localStorage.getItem(settingsKey)).toBeNull();
  });

  it('migrates legacy service names to the remote catalog before removing settings', async () => {
    const storedValue = JSON.stringify(localSettings);
    localStorage.setItem(settingsKey, storedValue);
    const settingsQuery = {
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn()
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: row, error: null }),
      upsert: vi.fn().mockResolvedValue({ error: null }),
    };
    const serviceRows: { id: string; name: string; position: number }[] = [
      { id: 'service-existing', name: 'Esistente', position: 0 },
    ];
    const serviceReadbacks: (string | null)[] = [];
    const actions: string[] = [];
    const servicesQuery = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockImplementation(async (from: number, to: number) => {
        if (serviceRows.some((service) => service.name === localSettings.services[0])) {
          serviceReadbacks.push(localStorage.getItem(settingsKey));
          actions.push('services-readback');
        }
        return { data: serviceRows.slice(from, to + 1), error: null, count: serviceRows.length };
      }),
      upsert: vi.fn().mockImplementation(async (services: { name: string; position: number }[]) => {
        for (const [index, service] of services.entries()) {
          if (!serviceRows.some((existing) => existing.name === service.name)) {
            serviceRows.push({ ...service, id: `service-migrated-${index}` });
          }
        }
        return { error: null };
      }),
    };
    const from = vi.fn().mockImplementation((table: string) => {
      if (table === 'salon_services') return servicesQuery;
      return settingsQuery;
    });
    settingsQuery.upsert.mockImplementation(async () => {
      actions.push('settings-upsert');
      return { error: null };
    });
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });
    const repository = TestBed.inject(SupabaseAgendaRepository);

    await repository.loadSettings();

    expect(servicesQuery.upsert).toHaveBeenCalledWith(
      [{ name: 'Servizio non persistito', position: 1 }],
      { onConflict: 'owner_id,name', ignoreDuplicates: true },
    );
    expect(serviceReadbacks).toContain(storedValue);
    expect(actions.indexOf('services-readback')).toBeLessThan(actions.indexOf('settings-upsert'));
    expect(serviceRows.map((service) => service.name)).toEqual(['Esistente', 'Servizio non persistito']);
    expect(localStorage.getItem(settingsKey)).toBeNull();
  });

  it('preserves legacy settings when migrating their services fails', async () => {
    const storedValue = JSON.stringify(localSettings);
    localStorage.setItem(settingsKey, storedValue);
    const settingsQuery = {
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      upsert: vi.fn().mockResolvedValue({ error: null }),
    };
    const servicesQuery = {
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: [], error: null, count: 0 }),
      upsert: vi.fn().mockResolvedValue({ error: { code: 'PGRST205', message: 'Table not found' } }),
    };
    const from = vi.fn().mockImplementation((table: string) =>
      table === 'salon_services' ? servicesQuery : settingsQuery);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });
    const repository = TestBed.inject(SupabaseAgendaRepository);

    await expect(repository.loadSettings()).resolves.toMatchObject({
      salonName: localSettings.salonName,
      businessHours: localSettings.businessHours,
    });

    expect(servicesQuery.upsert).toHaveBeenCalledOnce();
    expect(settingsQuery.upsert).not.toHaveBeenCalled();
    expect(localStorage.getItem(settingsKey)).toBe(storedValue);
    expect(repository.hasSettingsWarning()).toBe(true);
  });

  it('preserves the browser copy and exposes a warning when remote migration fails', async () => {
    localStorage.setItem(settingsKey, JSON.stringify({ ...localSettings, services: [] }));
    const query = {
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      upsert: vi.fn().mockResolvedValue({ error: { code: 'PGRST205', message: 'Table not found' } }),
    };
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });
    const repository = TestBed.inject(SupabaseAgendaRepository);

    await expect(repository.loadSettings()).resolves.toMatchObject({
      salonName: 'Salone locale', businessHours: localSettings.businessHours,
    });
    expect(localStorage.getItem(settingsKey)).not.toBeNull();
    expect(repository.hasSettingsWarning()).toBe(true);
  });

  it('does not replace malformed legacy settings with defaults during remote migration', async () => {
    const malformedSettings = { ...localSettings, businessHours: [] };
    const storedValue = JSON.stringify(malformedSettings);
    localStorage.setItem(settingsKey, storedValue);
    const query = {
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      upsert: vi.fn().mockResolvedValue({ error: null }),
    };
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });
    const repository = TestBed.inject(SupabaseAgendaRepository);

    await repository.loadSettings();

    expect(query.upsert).not.toHaveBeenCalled();
    expect(localStorage.getItem(settingsKey)).toBe(storedValue);
    expect(repository.hasStorageWarning()).toBe(true);
  });

  it('preserves an empty legacy settings value instead of migrating defaults', async () => {
    localStorage.setItem(settingsKey, '');
    const query = {
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn()
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: row, error: null }),
      upsert: vi.fn().mockResolvedValue({ error: null }),
    };
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });
    const repository = TestBed.inject(SupabaseAgendaRepository);

    await repository.loadSettings();

    expect(query.upsert).not.toHaveBeenCalled();
    expect(localStorage.getItem(settingsKey)).toBe('');
    expect(repository.hasStorageWarning()).toBe(true);
  });

  it('migrates compatible legacy settings that do not contain demoDataEnabled', async () => {
    const legacySettings = {
      salonName: localSettings.salonName,
      defaultCountryCode: localSettings.defaultCountryCode,
      services: [],
      businessHours: localSettings.businessHours,
      messageTemplates: localSettings.messageTemplates,
    };
    localStorage.setItem(settingsKey, JSON.stringify(legacySettings));
    const query = {
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn()
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: row, error: null }),
      upsert: vi.fn().mockResolvedValue({ error: null }),
    };
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });
    const repository = TestBed.inject(SupabaseAgendaRepository);

    await repository.loadSettings();

    expect(query.upsert).toHaveBeenCalledWith(expect.objectContaining({
      salon_name: localSettings.salonName,
      default_country_code: localSettings.defaultCountryCode,
      demo_data_enabled: false,
    }), { onConflict: 'owner_id', ignoreDuplicates: true });
    expect(localStorage.getItem(settingsKey)).toBeNull();
  });

  it('ignores old appointment storage while migrating valid legacy settings', async () => {
    localStorage.setItem('sissy-agenda-appointments-v1', '{');
    localStorage.setItem(settingsKey, JSON.stringify({ ...localSettings, services: [] }));
    const query = {
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn()
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: row, error: null }),
      upsert: vi.fn().mockResolvedValue({ error: null }),
    };
    const from = vi.fn().mockReturnValue(query);
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });
    const repository = TestBed.inject(SupabaseAgendaRepository);
    await repository.loadSettings();

    expect(repository.hasStorageWarning()).toBe(false);
    expect(localStorage.getItem('sissy-agenda-appointments-v1')).toBe('{');
    expect(query.upsert).toHaveBeenCalledWith(expect.objectContaining({
      salon_name: localSettings.salonName,
      demo_data_enabled: true,
    }), { onConflict: 'owner_id', ignoreDuplicates: true });
    expect(localStorage.getItem(settingsKey)).toBeNull();
  });

  it('saves salon preferences remotely without keeping them in localStorage', async () => {
    localStorage.setItem(settingsKey, JSON.stringify(localSettings));
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const from = vi.fn().mockReturnValue({ upsert });
    TestBed.configureTestingModule({ providers: [{ provide: SUPABASE_CLIENT, useValue: { from } }] });
    const repository = TestBed.inject(SupabaseAgendaRepository);

    await repository.saveSettings(localSettings);

    expect(from).toHaveBeenCalledWith('salon_settings');
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
      salon_name: 'Salone locale', default_country_code: '+39',
      business_hours: localSettings.businessHours,
      message_templates: localSettings.messageTemplates,
      demo_data_enabled: true,
    }), { onConflict: 'owner_id' });
    expect(upsert.mock.calls[0][0]).not.toHaveProperty('services');
    expect(localStorage.getItem(settingsKey)).toBeNull();
  });
});
