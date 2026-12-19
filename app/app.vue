<script setup lang="ts">
import { useHead } from '#imports';
import { useThemeMode } from '~/composables/useThemeMode';

const { theme } = useThemeMode();

useHead({
  htmlAttrs: {
    'data-theme': theme,
  },
});
</script>

<template>
  <div class="min-h-dvh bg-canvas text-ink">
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-control focus:bg-signal focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-signal-ink"
    >
      Skip to main content
    </a>
    <AppHeader />
    <NuxtPage />
  </div>
</template>
