const STORAGE_PREFIX = 'voice_ai_studio_v1_';

export const STORAGE_KEYS = {
  HISTORY: `${STORAGE_PREFIX}history`,
  CUSTOM_VOICES: `${STORAGE_PREFIX}custom_voices`,
  PROJECTS: `${STORAGE_PREFIX}projects`,
  PROJECT_FOLDERS: `${STORAGE_PREFIX}project_folders`,
  AI_PROJECTS: `${STORAGE_PREFIX}ai_projects`,
  SETTINGS: `${STORAGE_PREFIX}settings`,
  TICKETS: `${STORAGE_PREFIX}support_tickets`,
  NOTIFICATIONS_READ: `${STORAGE_PREFIX}notifications_read`,
  AI_CHATS: `${STORAGE_PREFIX}ai_chats`,
  DICTIONARY_BOOKMARKS: `${STORAGE_PREFIX}dictionary_bookmarks`,
} as const;

export function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function saveToStorage<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or private mode storage restrictions
  }
}

export function removeFromStorage(key: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors
  }
}
