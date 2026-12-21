// Settings / onboarding / in-progress storage helpers extracted from
// src/main.ts as part of the god-file split. Pure storage functions:
// read/write localStorage only.
import type { InProgressNoteEntry, InProgressRevisionEntry } from '@shared/types/appTypes';

export const ONBOARDING_DONE_KEY = 'bseb_onboarding_done';
export const IN_PROGRESS_NOTES_KEY = 'bseb_in_progress_notes_v1';
export const IN_PROGRESS_REV_KEY = 'bseb_in_progress_rev_v1';

export function isOnboardingDone(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_DONE_KEY) === '1';
  } catch {
    return true;
  }
}

export function markOnboardingDone(): void {
  try {
    localStorage.setItem(ONBOARDING_DONE_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export function loadInProgressNotes(): InProgressNoteEntry[] {
  try {
    const raw = localStorage.getItem(IN_PROGRESS_NOTES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function saveInProgressNotes(items: InProgressNoteEntry[]): void {
  try {
    localStorage.setItem(IN_PROGRESS_NOTES_KEY, JSON.stringify(items.slice(0, 5)));
  } catch {
    // ignore storage errors
  }
}

export function loadInProgressRevision(): InProgressRevisionEntry | null {
  try {
    const raw = localStorage.getItem(IN_PROGRESS_REV_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as InProgressRevisionEntry;
    return p && p.subjectId && p.total > 1 ? p : null;
  } catch {
    return null;
  }
}
