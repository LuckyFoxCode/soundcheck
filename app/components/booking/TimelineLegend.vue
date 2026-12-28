<script setup lang="ts">
import { TURNAROUND_BUFFER_MINUTES } from '#shared/domain/time';
import HwLed from '~/components/ui/HwLed.vue';

const props = withDefaults(
  defineProps<{
    bufferMinutes?: number;
  }>(),
  {
    bufferMinutes: TURNAROUND_BUFFER_MINUTES,
  },
);
</script>

<template>
  <div class="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-secondary">
    <div class="flex flex-wrap items-center gap-4">
      <HwLed
        status="ok"
        size="sm"
        label="Available"
        show-label
      />
      <HwLed
        status="signal"
        size="sm"
        label="Selected"
        show-label
      />
      <HwLed
        status="warn"
        size="sm"
        :label="`${props.bufferMinutes}m Buffer`"
        show-label
      />
      <HwLed
        status="busy"
        size="sm"
        label="Booked"
        show-label
      />
      <span class="inline-flex items-center gap-2">
        <span
          class="inline-block size-2.5 shrink-0 rounded-pill border border-dashed border-ink-muted bg-elevated"
          aria-hidden="true"
        />
        <span class="text-xs font-medium text-ink-secondary">Maintenance</span>
      </span>
    </div>

    <p class="font-mono text-[11px] text-ink-muted">
      ←/→ focus · Enter 1h · Shift+←/→ resize · Esc clear
    </p>
  </div>
</template>
