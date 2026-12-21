import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME_MODE,
  THEME_MODES,
  isThemeMode,
  normalizeThemeMode,
} from '#shared/domain/theme';

describe('shared/domain/theme', () => {
  it('exposes dark and light theme modes with dark as default', () => {
    expect(THEME_MODES).toEqual(['dark', 'light']);
    expect(DEFAULT_THEME_MODE).toBe('dark');
  });

  it('validates theme mode strings strictly', () => {
    expect(isThemeMode('dark')).toBe(true);
    expect(isThemeMode('light')).toBe(true);
    expect(isThemeMode('system')).toBe(false);
    expect(isThemeMode('DARK')).toBe(false);
    expect(isThemeMode(null)).toBe(false);
    expect(isThemeMode(undefined)).toBe(false);
  });

  it('normalizes invalid values to dark mode', () => {
    expect(normalizeThemeMode('light')).toBe('light');
    expect(normalizeThemeMode('dark')).toBe('dark');
    expect(normalizeThemeMode('sepia')).toBe('dark');
    expect(normalizeThemeMode(undefined)).toBe('dark');
  });
});
