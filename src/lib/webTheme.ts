import { STORAGE_KEYS } from '@/lib/storage/keys';
import { prepaintStorageRead, readRaw, writeRaw } from '@/lib/storage/safeStorage';

export type WebTheme = 'system' | 'light' | 'dark';

const DARK_QUERY = '(prefers-color-scheme: dark)';
let sessionPreference: WebTheme | undefined;

export function isWebThemePreviewEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.WEB_THEME_PREVIEW === 'true';
}

export function resolveWebTheme(preference: string | null, systemDark: boolean): 'light' | 'dark' {
  return preference === 'light' || preference === 'dark' ? preference : systemDark ? 'dark' : 'light';
}

export const webThemeBootstrap = `document.documentElement.dataset.webTheme=(${resolveWebTheme.toString()})(${prepaintStorageRead(STORAGE_KEYS.webTheme)},window.matchMedia(${JSON.stringify(DARK_QUERY)}).matches)`;

export function readWebTheme(): WebTheme {
  if (sessionPreference) return sessionPreference;
  const theme = readRaw(STORAGE_KEYS.webTheme);
  return theme === 'light' || theme === 'dark' ? theme : 'system';
}

function applyWebTheme(systemDark: boolean) {
  document.documentElement.dataset.webTheme = resolveWebTheme(readWebTheme(), systemDark);
}

export function setWebTheme(theme: WebTheme) {
  sessionPreference = theme;
  writeRaw(STORAGE_KEYS.webTheme, theme);
  applyWebTheme(window.matchMedia(DARK_QUERY).matches);
}

export function watchWebTheme() {
  const media = window.matchMedia(DARK_QUERY);
  const apply = () => applyWebTheme(media.matches);
  apply();
  media.addEventListener('change', apply);
  return () => media.removeEventListener('change', apply);
}
