export type AppointmentStatus = 'confirmed' | 'cancelled' | 'completed';

export interface Appointment {
  id: string;
  clientId: string;
  clientName: string;
  phone: string;
  date: string;
  time: string;
  /** Appointment length in minutes. Missing legacy values are interpreted as 30. */
  durationMinutes?: number;
  service: string;
  notes: string;
  status: AppointmentStatus;
  reminderConsent: boolean;
  createdAt: string;
  employeeId?: string | null;
  employeeName?: string;
  demo?: boolean;
}

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  createdAt: string;
  isActive?: boolean;
}

export type ClientRecurrenceFrequency = 'weekly' | 'monthly';

export interface ClientRecurrence {
  frequency: ClientRecurrenceFrequency;
  /** ISO weekday (Monday = 1) or calendar day of month (1–31), depending on frequency. */
  day: number;
}

export interface Client {
  id: string;
  name: string;
  firstName?: string;
  lastName?: string;
  phone: string;
  whatsappConsent: boolean;
  notes: string;
  createdAt: string;
  recurrence?: ClientRecurrence | null;
  demo?: boolean;
}

export interface MessageTemplates {
  confirmation: string;
  reminder: string;
}

export interface BusinessHours {
  open: string;
  close: string;
  closedDays: number[];
}

export interface SalonSettings {
  salonName: string;
  defaultCountryCode: string;
  services: string[];
  businessHours: BusinessHours;
  messageTemplates: MessageTemplates;
  demoDataEnabled: boolean;
}

export interface AppointmentDraft {
  clientId?: string;
  clientName: string;
  phone: string;
  date: string;
  time: string;
  service: string;
  notes: string;
  reminderConsent: boolean;
  employeeId?: string | null;
}

export interface MessagePlaceholders {
  nome: string;
  data: string;
  ora: string;
  servizio: string;
  salone: string;
}
