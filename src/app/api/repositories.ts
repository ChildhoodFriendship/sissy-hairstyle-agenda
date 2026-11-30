import type { Appointment, Client, Employee, SalonSettings } from '../library/models';

export interface AppointmentOverlapAcknowledgement {
  id: string;
  date: string;
  time: string;
  durationMinutes: number;
  employeeId: string | null;
  employeeName: string;
  clientName: string;
}

export interface AppointmentWriteOptions {
  /** Exact overlap snapshots shown in the confirmation dialog for this write. */
  overlapAcknowledgement?: AppointmentOverlapAcknowledgement[];
}

export interface AppointmentBatchWriteEntry {
  appointment: Appointment;
  options?: AppointmentWriteOptions;
}

/** Backward-compatible name for the dashboard recurrence batch. */
export type AppointmentBatchItem = AppointmentBatchWriteEntry;

export interface AppointmentRepository {
  listAppointments(): Promise<Appointment[]>;
  saveAppointment(appointment: Appointment, options?: AppointmentWriteOptions): Promise<void>;
  /** Persist every new appointment in the batch or persist none of them. */
  saveAppointments(entries: AppointmentBatchWriteEntry[]): Promise<void>;
  deleteAppointment(id: string): Promise<void>;
}

export interface ClientRepository {
  listClients(): Promise<Client[]>;
  findClientByPhone(phone: string): Promise<Client | null>;
  saveClient(client: Client): Promise<void>;
  deleteClient(id: string): Promise<void>;
}

export interface EmployeeRepository {
  listEmployees(): Promise<Employee[]>;
  saveEmployee(employee: Employee): Promise<void>;
  deleteEmployee(id: string): Promise<void>;
}

export interface SettingsRepository {
  loadSettings(): Promise<SalonSettings>;
  saveSettings(settings: SalonSettings): Promise<void>;
  listServices(): Promise<string[]>;
  saveServices(services: string[]): Promise<void>;
}

export interface AgendaBackup {
  version: 1;
  exportedAt: string;
  appointments: Appointment[];
  clients: Client[];
  settings: SalonSettings;
}
