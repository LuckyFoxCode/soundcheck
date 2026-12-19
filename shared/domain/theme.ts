import type { ThemeMode } from '../types/theme';

export const THEME_MODES: readonly ThemeMode[] = ['dark', 'light'] as const;

export const DEFAULT_THEME_MODE: ThemeMode = 'dark';

export function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && (value === 'dark' || value === 'light');
}

export function normalizeThemeMode(value: unknown): ThemeMode {
  return isThemeMode(value) ? value : DEFAULT_THEME_MODE;
}
