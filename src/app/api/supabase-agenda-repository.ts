import { inject, Injectable } from '@angular/core';
import type { AppointmentBatchWriteEntry, AppointmentRepository, AppointmentWriteOptions, ClientRepository, EmployeeRepository, SettingsRepository } from './repositories';
import { LegacySalonSettingsStorage } from './legacy-settings-storage';
import { SUPABASE_CLIENT } from './supabase-client';
import type { Appointment, Client, ClientRecurrence, ClientRecurrenceFrequency, Employee, SalonSettings } from '../library/models';
import type { DailyWorkSchedule } from '../library/work-schedule';

interface ClientRow {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  whatsapp_consent: boolean;
  notes: string;
  created_at: string;
  recurrence_frequency?: ClientRecurrenceFrequency | null;
  recurrence_day?: number | null;
}

interface AppointmentRow {
  id: string;
  client_id: string | null;
  client_name: string;
  phone: string;
  appointment_date: string;
  appointment_time: string;
  service: string;
  notes: string;
  status: Appointment['status'];
  reminder_consent: boolean;
  created_at: string;
  employee_id: string | null;
  employee_name: string;
  duration_minutes?: number | null;
}

interface EmployeeRow {
  id: string;
  first_name: string;
  last_name: string;
  created_at: string;
  is_active: boolean;
}

const SETTINGS_COLUMNS = 'salon_name,default_country_code,business_hours,message_templates,demo_data_enabled';

@Injectable({ providedIn: 'root' })
export class SupabaseAgendaRepository implements AppointmentRepository, ClientRepository, EmployeeRepository, SettingsRepository {
  private readonly supabase = inject(SUPABASE_CLIENT);
  private readonly legacySettings = inject(LegacySalonSettingsStorage);
  private settingsUnavailable = false;
  private appointmentFeatureSchemaReady = false;

  async listAppointments(): Promise<Appointment[]> {
    const client = this.requireClient();
    const rows = await fetchAllRows<AppointmentRow>((from, to) => client.from('appointments')
      .select('*', { count: 'exact' }).order('appointment_date').order('appointment_time').order('id').range(from, to));
    return rows.map((row) => ({
      id: row.id,
      clientId: row.client_id ?? '',
      clientName: row.client_name,
      phone: row.phone,
      date: row.appointment_date,
      time: row.appointment_time.slice(0, 5),
      service: row.service,
      notes: row.notes,
      status: row.status,
      reminderConsent: row.reminder_consent,
      createdAt: row.created_at,
      employeeId: row.employee_id,
      employeeName: row.employee_name,
      durationMinutes: row.duration_minutes ?? 30,
    }));
  }

  async ensureAppointmentFeatureSchema(): Promise<void> {
    if (this.appointmentFeatureSchemaReady) return;
    const { error } = await this.requireClient().from('appointments')
      .select('duration_minutes,overlap_acknowledgement').limit(0);
    if (!error) {
      this.appointmentFeatureSchemaReady = true;
      return;
    }
    if (isMissingAppointmentFeatureColumns(error)) {
      throw { code: 'APPOINTMENT_FEATURE_MIGRATION_REQUIRED', message: 'Appointment duration/overlap migration is missing.' };
    }
    throw error;
  }

  async saveAppointment(item: Appointment, options: AppointmentWriteOptions = {}): Promise<void> {
    const client = this.requireClient();
    await this.ensureAppointmentFeatureSchema();
    const { error } = await client.from('appointments').upsert(appointmentWritePayload(item, options));
    if (error) {
      if (isMissingAppointmentFeatureColumns(error)) {
        this.appointmentFeatureSchemaReady = false;
        throw { code: 'APPOINTMENT_FEATURE_MIGRATION_REQUIRED', message: 'Appointment duration/overlap migration is missing.' };
      }
      throw error;
    }
  }

  async saveAppointments(entries: AppointmentBatchWriteEntry[]): Promise<void> {
    if (!entries.length) return;
    const ids = entries.map(({ appointment }) => appointment.id);
    if (new Set(ids).size !== ids.length) throw new Error('Appointment batch contains duplicate IDs.');
    const client = this.requireClient();
    await this.ensureAppointmentFeatureSchema();
    const { error } = await client.from('appointments').insert(entries.map(({ appointment, options }) =>
      appointmentWritePayload(appointment, options),
    ));
    if (error) {
      if (isMissingAppointmentFeatureColumns(error)) {
        this.appointmentFeatureSchemaReady = false;
        throw { code: 'APPOINTMENT_FEATURE_MIGRATION_REQUIRED', message: 'Appointment duration/overlap migration is missing.' };
      }
      throw error;
    }
  }

  async deleteAppointment(id: string): Promise<void> {
    const { error } = await this.requireClient().from('appointments').delete().eq('id', id);
    if (error) throw error;
  }

  async listClients(): Promise<Client[]> {
    const client = this.requireClient();
    const rows = await fetchAllRows<ClientRow>((from, to) => client.from('clients')
      .select('*', { count: 'exact' }).order('last_name').order('first_name').order('id').range(from, to));
    return rows.map(mapClientRow);
  }

  async findClientByPhone(phone: string): Promise<Client | null> {
    const { data, error } = await this.requireClient().from('clients').select('*').eq('phone', phone).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return mapClientRow(data as ClientRow);
  }

  async saveClient(item: Client): Promise<void> {
    const parts = item.name.trim().split(/\s+/);
    const firstName = item.firstName?.trim() || parts.shift() || '';
    const fallbackLastName = parts[0] === firstName ? parts.slice(1).join(' ') : parts.join(' ');
    const lastName = item.lastName === undefined ? fallbackLastName : item.lastName.trim();
    const payload: Record<string, unknown> = {
      id: item.id,
      first_name: firstName,
      last_name: lastName,
      phone: item.phone,
      whatsapp_consent: item.whatsappConsent,
      notes: item.notes,
      created_at: item.createdAt,
    };
    if (item.recurrence !== undefined) {
      payload['recurrence_frequency'] = item.recurrence?.frequency ?? null;
      payload['recurrence_day'] = item.recurrence?.day ?? null;
    }
    const { error } = await this.requireClient().from('clients').upsert(payload);
    if (error) {
      if (item.recurrence !== undefined && isMissingClientRecurrenceColumns(error)) {
        throw { code: 'CLIENT_RECURRENCE_MIGRATION_REQUIRED', message: 'Client recurrence migration is missing.' };
      }
      throw error;
    }
  }

  async createImportedClient(contact: Pick<Client, 'firstName' | 'lastName' | 'phone'>): Promise<Client> {
    const { data, error } = await this.requireClient().from('clients').insert({
      first_name: contact.firstName,
      last_name: contact.lastName,
      phone: contact.phone,
    }).select('*').single();
    if (error) throw error;
    return mapClientRow(data as ClientRow);
  }

  async deleteClient(id: string): Promise<void> {
    const { error } = await this.requireClient().from('clients').delete().eq('id', id);
    if (error) throw error;
  }

  async listEmployees(): Promise<Employee[]> {
    const client = this.requireClient();
    const rows = await fetchAllRows<EmployeeRow>((from, to) => client.from('employees')
      .select('*', { count: 'exact' }).order('last_name').order('first_name').order('id').range(from, to));
    return rows.map((row) => ({
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      createdAt: row.created_at,
      isActive: row.is_active,
    }));
  }

  async saveEmployee(item: Employee): Promise<void> {
    const { error } = await this.requireClient().from('employees').upsert({
      id: item.id,
      first_name: item.firstName,
      last_name: item.lastName,
      created_at: item.createdAt,
      is_active: item.isActive !== false,
    });
    if (error) throw error;
  }

  async deleteEmployee(id: string): Promise<void> {
    const { error } = await this.requireClient().from('employees').update({ is_active: false }).eq('id', id);
    if (error) throw error;
  }

  async listWorkSchedules(date: string): Promise<DailyWorkSchedule[]> {
    const client = this.requireClient();
    const rows = await fetchAllRows<{ work_date: string; employee_id: string | null; slots: number[] }>((from, to) =>
      client.from('daily_work_schedules').select('work_date,employee_id,slots', { count: 'exact' })
        .eq('work_date', date).order('employee_id').range(from, to));
    return rows.map((row) => ({ date: row.work_date, employeeId: row.employee_id, slots: row.slots }));
  }

  async saveWorkSchedule(schedule: DailyWorkSchedule): Promise<void> {
    const { error } = await this.requireClient().from('daily_work_schedules').upsert({
      work_date: schedule.date,
      employee_id: schedule.employeeId,
      slots: schedule.slots,
    }, { onConflict: 'owner_id,work_date,employee_id' });
    if (error) throw error;
  }

  async ensureDefaultWorkSchedules(schedules: readonly DailyWorkSchedule[]): Promise<void> {
    if (!schedules.length) return;
    const { error } = await this.requireClient().from('daily_work_schedules').upsert(
      schedules.map((schedule) => ({
        work_date: schedule.date,
        employee_id: schedule.employeeId,
        slots: schedule.slots,
      })),
      { onConflict: 'owner_id,work_date,employee_id', ignoreDuplicates: true },
    );
    if (error) throw error;
  }

  async listServices(): Promise<string[]> {
    const client = this.requireClient();
    const rows = await fetchAllRows<{ name: string }>((from, to) => client.from('salon_services')
      .select('name', { count: 'exact' }).order('position').order('name').order('id').range(from, to));
    return rows.map((row) => row.name);
  }

  async loadSettings(): Promise<SalonSettings> {
    let fallback: SalonSettings | undefined;
    try {
      const remoteSettings = await this.readSettings();
      if (remoteSettings) {
        this.settingsUnavailable = false;
        this.legacySettings.removeStoredSettings();
        return remoteSettings;
      }

      fallback = await this.legacySettings.loadLegacySettings();
      if (!this.legacySettings.hasStoredSettings()) {
        this.settingsUnavailable = false;
        return { ...fallback, services: [] };
      }

      if (this.legacySettings.hasInvalidStoredSettings()) {
        // Preserve malformed legacy data instead of overwriting it with defaults during migration.
        this.settingsUnavailable = false;
        return { ...fallback, services: [] };
      }

      await this.migrateLegacyServices(fallback.services);
      await this.upsertSettings(fallback, true);
      const migratedSettings = await this.readSettings();
      if (!migratedSettings) throw new Error('Salon settings migration did not produce a row.');
      this.legacySettings.removeStoredSettings();
      this.settingsUnavailable = false;
      return migratedSettings;
    } catch {
      this.settingsUnavailable = true;
      fallback ??= await this.legacySettings.loadLegacySettings();
      return { ...fallback, services: [] };
    }
  }

  hasSettingsWarning(): boolean {
    return this.settingsUnavailable;
  }

  hasStorageWarning(): boolean {
    return this.legacySettings.hasStorageWarning();
  }

  async saveSettings(settings: SalonSettings): Promise<void> {
    try {
      await this.upsertSettings(settings);
      this.settingsUnavailable = false;
      this.legacySettings.removeStoredSettings();
    } catch (error) {
      this.settingsUnavailable = true;
      throw error;
    }
  }

  async saveServices(services: string[]): Promise<void> {
    const client = this.requireClient();
    const uniqueNames = new Map<string, string>();
    for (const service of services) {
      const name = service.trim();
      const key = name.toLocaleLowerCase();
      if (key && !uniqueNames.has(key)) uniqueNames.set(key, name);
    }
    const names = [...uniqueNames.values()];
    const data = await fetchAllRows<{ id: string; name: string }>((from, to) => client.from('salon_services')
      .select('id,name', { count: 'exact' }).order('id').range(from, to));

    const wanted = new Set(names.map((name) => name.toLocaleLowerCase()));
    const removedIds = (data as { id: string; name: string }[])
      .filter((row) => !wanted.has(row.name.toLocaleLowerCase())).map((row) => row.id);
    if (removedIds.length) {
      const { error: deleteError } = await client.from('salon_services').delete().in('id', removedIds);
      if (deleteError) throw deleteError;
    }
    if (names.length) {
      const { error: upsertError } = await client.from('salon_services').upsert(
        names.map((name, position) => ({ name, position })),
        { onConflict: 'owner_id,name' },
      );
      if (upsertError) throw upsertError;
    }
  }

  async importBackup(_text: string): Promise<boolean> {
    return false;
  }

  async seedDemoData(): Promise<boolean> {
    return false;
  }

  async removeDemoData(): Promise<void> {}

  private requireClient() {
    if (!this.supabase) throw new Error('Configurazione Supabase mancante.');
    return this.supabase;
  }

  private async readSettings(): Promise<SalonSettings | null> {
    const { data, error } = await this.requireClient().from('salon_settings')
      .select(SETTINGS_COLUMNS).maybeSingle();
    if (error) throw error;
    return data ? salonSettingsFromRow(data) : null;
  }

  private async upsertSettings(settings: SalonSettings, ignoreDuplicates = false): Promise<void> {
    const { error } = await this.requireClient().from('salon_settings').upsert({
      salon_name: settings.salonName,
      default_country_code: settings.defaultCountryCode,
      business_hours: settings.businessHours,
      message_templates: settings.messageTemplates,
      demo_data_enabled: settings.demoDataEnabled,
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'owner_id',
      ...(ignoreDuplicates ? { ignoreDuplicates: true } : {}),
    });
    if (error) throw error;
  }

  private async migrateLegacyServices(services: string[]): Promise<void> {
    const uniqueNames = new Map<string, string>();
    for (const service of services) {
      const name = service.trim();
      const key = name.toLocaleLowerCase('it');
      if (key && !uniqueNames.has(key)) uniqueNames.set(key, name);
    }
    const names = [...uniqueNames.values()];
    if (!names.length) return;

    const client = this.requireClient();
    const existing = await fetchAllRows<{ name: string; position: number }>((from, to) =>
      client.from('salon_services').select('name,position', { count: 'exact' })
        .order('position').order('name').order('id').range(from, to));
    const existingNames = new Set(existing.map((service) => service.name.toLocaleLowerCase('it')));
    const additions = names.filter((name) => !existingNames.has(name.toLocaleLowerCase('it')));
    if (additions.length) {
      const nextPosition = existing.reduce((max, service) => Math.max(max, service.position), -1) + 1;
      const { error } = await client.from('salon_services').upsert(
        additions.map((name, index) => ({ name, position: nextPosition + index })),
        { onConflict: 'owner_id,name', ignoreDuplicates: true },
      );
      if (error) throw error;
    }

    const persistedNames = new Set((await this.listServices()).map((name) => name.toLocaleLowerCase('it')));
    if (names.some((name) => !persistedNames.has(name.toLocaleLowerCase('it')))) {
      throw new Error('Legacy salon services migration did not persist all service names.');
    }
  }
}

function salonSettingsFromRow(value: unknown): SalonSettings {
  if (!isRecord(value) || typeof value['salon_name'] !== 'string' ||
      typeof value['default_country_code'] !== 'string' || typeof value['demo_data_enabled'] !== 'boolean') {
    throw new Error('Invalid salon settings row.');
  }

  const hours = value['business_hours'];
  const templates = value['message_templates'];
  if (!isRecord(hours) || typeof hours['open'] !== 'string' || typeof hours['close'] !== 'string' ||
      !Array.isArray(hours['closedDays']) || !hours['closedDays'].every((day) =>
        typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6) ||
      !isRecord(templates) || typeof templates['confirmation'] !== 'string' ||
      typeof templates['reminder'] !== 'string') {
    throw new Error('Invalid salon settings JSON.');
  }

  return {
    salonName: value['salon_name'],
    defaultCountryCode: value['default_country_code'],
    services: [],
    businessHours: {
      open: hours['open'],
      close: hours['close'],
      closedDays: [...hours['closedDays']] as number[],
    },
    messageTemplates: {
      confirmation: templates['confirmation'],
      reminder: templates['reminder'],
    },
    demoDataEnabled: value['demo_data_enabled'],
  };
}

function isMissingAppointmentFeatureColumns(error: unknown): boolean {
  if (!isRecord(error)) return false;
  const code = typeof error['code'] === 'string' ? error['code'] : '';
  const message = typeof error['message'] === 'string' ? error['message'] : '';
  return ['PGRST204', '42703'].includes(code) && /duration_minutes|overlap_acknowledgement/i.test(message);
}

function isMissingClientRecurrenceColumns(error: unknown): boolean {
  if (!isRecord(error)) return false;
  const code = typeof error['code'] === 'string' ? error['code'] : '';
  const message = [error['message'], error['details'], error['hint']]
    .filter((value): value is string => typeof value === 'string').join(' ');
  return ['PGRST204', '42703'].includes(code) && /recurrence_frequency|recurrence_day/i.test(message);
}

function mapClientRow(row: ClientRow): Client {
  return {
    id: row.id,
    name: [row.first_name, row.last_name].filter(Boolean).join(' '),
    firstName: row.first_name,
    lastName: row.last_name,
    phone: row.phone,
    whatsappConsent: row.whatsapp_consent,
    notes: row.notes,
    createdAt: row.created_at,
    recurrence: mapClientRecurrence(row),
  };
}

function mapClientRecurrence(row: ClientRow): ClientRecurrence | null {
  const { recurrence_frequency: frequency, recurrence_day: day } = row;
  if (frequency == null && day == null) return null;
  if ((frequency === 'weekly' && typeof day === 'number' && Number.isInteger(day) && day >= 1 && day <= 7) ||
      (frequency === 'monthly' && typeof day === 'number' && Number.isInteger(day) && day >= 1 && day <= 31)) {
    return { frequency, day };
  }
  throw new Error('Invalid client recurrence data returned from Supabase.');
}

function appointmentWritePayload(item: Appointment, options: AppointmentWriteOptions = {}) {
  return {
    id: item.id,
    client_id: item.clientId || null,
    client_name: item.clientName,
    phone: item.phone,
    appointment_date: item.date,
    appointment_time: item.time,
    duration_minutes: item.durationMinutes ?? 30,
    overlap_acknowledgement: options.overlapAcknowledgement ?? [],
    service: item.service,
    notes: item.notes,
    status: item.status,
    reminder_consent: item.reminderConsent,
    created_at: item.createdAt,
    employee_id: item.employeeId ?? null,
    employee_name: item.employeeName || 'Admin',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const PAGE_SIZE = 500;

async function fetchAllRows<Row>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: unknown; count: number | null }>,
): Promise<Row[]> {
  const rows: Row[] = [];
  let offset = 0;
  let expectedCount: number | null = null;
  for (;;) {
    const { data, error, count } = await fetchPage(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    if (count === null) throw new Error('Database result count is unavailable; refusing to use an incomplete list.');
    if (expectedCount === null) expectedCount = count;
    else if (count !== expectedCount) {
      throw new Error('Database result count changed during pagination; refusing to use an inconsistent list.');
    }
    const page = data ?? [];
    rows.push(...page);
    if (rows.length >= expectedCount) return rows;
    if (page.length === 0) throw new Error('Database returned an incomplete page.');
    offset += page.length;
  }
}
