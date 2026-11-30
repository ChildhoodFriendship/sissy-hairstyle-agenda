import { Injectable } from '@angular/core';
import type { SalonSettings } from '../library/models';

const LEGACY_SETTINGS_KEY = 'sissy-agenda-settings-v1';

const defaultSettings: SalonSettings = {
  salonName: 'Il tuo salone',
  defaultCountryCode: '+39',
  services: [],
  businessHours: { open: '', close: '', closedDays: [] },
  messageTemplates: {
    confirmation: 'Ciao {nome}, il tuo appuntamento è fissato per {data} alle {ora}. A presto! — {salone}',
    reminder: 'Buongiorno {nome}, le ricordo il suo appuntamento il {data} alle {ora}. A presto! — {salone}',
  },
  demoDataEnabled: false,
};

/** Reads/removes only the pre-Supabase salon-settings record for migration. */
@Injectable({ providedIn: 'root' })
export class LegacySalonSettingsStorage {
  private storageUnavailable = false;
  private invalidStoredSettings = false;

  hasStorageWarning(): boolean {
    return this.storageUnavailable;
  }

  async loadLegacySettings(): Promise<SalonSettings> {
    const raw = this.readStoredSettings();
    if (raw === null) {
      this.invalidStoredSettings = false;
      return structuredClone(defaultSettings);
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      if (isSettings(parsed)) {
        this.invalidStoredSettings = false;
        return { ...structuredClone(defaultSettings), ...parsed };
      }
      this.markInvalidSettings();
    } catch {
      this.markInvalidSettings();
    }
    return structuredClone(defaultSettings);
  }

  hasInvalidStoredSettings(): boolean {
    return this.invalidStoredSettings;
  }

  hasStoredSettings(): boolean {
    try {
      if (typeof globalThis.localStorage === 'undefined') {
        this.storageUnavailable = true;
        return false;
      }
      return globalThis.localStorage.getItem(LEGACY_SETTINGS_KEY) !== null;
    } catch {
      this.storageUnavailable = true;
      return false;
    }
  }

  removeStoredSettings(): void {
    try {
      if (typeof globalThis.localStorage !== 'undefined') {
        globalThis.localStorage.removeItem(LEGACY_SETTINGS_KEY);
        this.invalidStoredSettings = false;
      }
    } catch {
      this.storageUnavailable = true;
    }
  }

  private readStoredSettings(): string | null {
    try {
      return globalThis.localStorage?.getItem(LEGACY_SETTINGS_KEY) ?? null;
    } catch {
      this.storageUnavailable = true;
      return null;
    }
  }

  private markInvalidSettings(): void {
    this.invalidStoredSettings = true;
    this.storageUnavailable = true;
  }
}

function isSettings(value: unknown): value is SalonSettings {
  if (!isRecord(value)) return false;
  const hours = value['businessHours'];
  const templates = value['messageTemplates'];
  return typeof value['salonName'] === 'string' && typeof value['defaultCountryCode'] === 'string' &&
    Array.isArray(value['services']) && value['services'].every((service) => typeof service === 'string') &&
    isRecord(hours) && typeof hours['open'] === 'string' && typeof hours['close'] === 'string' &&
    Array.isArray(hours['closedDays']) && hours['closedDays'].every((day) =>
      typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6) &&
    isRecord(templates) && typeof templates['confirmation'] === 'string' &&
    typeof templates['reminder'] === 'string' &&
    (value['demoDataEnabled'] === undefined || typeof value['demoDataEnabled'] === 'boolean');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
