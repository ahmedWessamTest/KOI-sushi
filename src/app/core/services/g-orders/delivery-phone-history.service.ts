import { Injectable, signal } from '@angular/core';

export const EGYPTIAN_MOBILE_REGEX = /^01[0125]\d{8}$/;
export const EGYPTIAN_MOBILE_PREFIX_REGEX = /^(0|01|01[0125]\d{0,8})$/;

const STORAGE_KEY = 'koi_saved_delivery_phones';
const MAX_SAVED_PHONES = 50;

export function sanitizeDeliveryPhone(value: string | null | undefined): string {
  return (value || '').replace(/\D/g, '').slice(0, 11);
}

export function isValidEgyptianPhone(value: string | null | undefined): boolean {
  return EGYPTIAN_MOBILE_REGEX.test(sanitizeDeliveryPhone(value));
}

@Injectable({
  providedIn: 'root',
})
export class DeliveryPhoneHistoryService {
  readonly phones = signal<string[]>(this.loadFromStorage());

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event: StorageEvent) => {
        if (event.key === STORAGE_KEY) {
          this.phones.set(this.loadFromStorage());
        }
      });
    }
  }

  addPhone(rawPhone: string | null | undefined): void {
    const phone = sanitizeDeliveryPhone(rawPhone);
    if (!EGYPTIAN_MOBILE_REGEX.test(phone)) {
      return;
    }

    const updated = [
      phone,
      ...this.phones().filter((existing) => existing !== phone),
    ].slice(0, MAX_SAVED_PHONES);

    this.phones.set(updated);
    this.saveToStorage(updated);
  }

  removePhone(rawPhone: string): void {
    const phone = sanitizeDeliveryPhone(rawPhone);
    const updated = this.phones().filter((existing) => existing !== phone);
    this.phones.set(updated);
    this.saveToStorage(updated);
  }

  getSuggestions(query: string): string[] {
    const normalized = sanitizeDeliveryPhone(query);
    const all = this.phones();
    if (!normalized) {
      return all;
    }

    const prefixMatches: string[] = [];
    const substringMatches: string[] = [];

    for (const phone of all) {
      if (phone.startsWith(normalized)) {
        prefixMatches.push(phone);
      } else if (phone.includes(normalized)) {
        substringMatches.push(phone);
      }
    }

    return [...prefixMatches, ...substringMatches];
  }

  private loadFromStorage(): string[] {
    if (typeof localStorage === 'undefined') {
      return [];
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }

      const seen = new Set<string>();
      const valid: string[] = [];
      for (const item of parsed) {
        if (typeof item !== 'string') continue;
        const phone = sanitizeDeliveryPhone(item);
        if (EGYPTIAN_MOBILE_REGEX.test(phone) && !seen.has(phone)) {
          seen.add(phone);
          valid.push(phone);
        }
      }
      return valid.slice(0, MAX_SAVED_PHONES);
    } catch {
      return [];
    }
  }

  private saveToStorage(phones: string[]): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(phones));
    } catch {
      // Ignore storage quota or access errors
    }
  }
}
