import { computed } from 'vue';
import { useCookie } from '#imports';
import { DEFAULT_THEME_MODE, normalizeThemeMode } from '#shared/domain/theme';
import type { ThemeMode } from '#shared/types/theme';

const THEME_COOKIE_NAME = 'soundcheck_theme';

export function useThemeMode() {
  const themeCookie = useCookie<ThemeMode>(THEME_COOKIE_NAME, {
    default: () => DEFAULT_THEME_MODE,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });

  const theme = computed<ThemeMode>({
    get: () => normalizeThemeMode(themeCookie.value),
    set: (next: ThemeMode) => {
      themeCookie.value = normalizeThemeMode(next);
    },
  });

  const isDark = computed(() => theme.value === 'dark');
  const isLight = computed(() => theme.value === 'light');

  function setTheme(next: ThemeMode): void {
    theme.value = next;
  }

  function toggleTheme(): ThemeMode {
    const next: ThemeMode = theme.value === 'dark' ? 'light' : 'dark';
    theme.value = next;
    return next;
  }

  return {
    theme,
    isDark,
    isLight,
    setTheme,
    toggleTheme,
  };
}
