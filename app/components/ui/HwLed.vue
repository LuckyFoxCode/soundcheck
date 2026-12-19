<script setup lang="ts">
export type HwLedStatus = 'ok' | 'busy' | 'warn' | 'signal' | 'idle';
export type HwLedSize = 'sm' | 'md';

const props = withDefaults(
  defineProps<{
    status?: HwLedStatus;
    label?: string;
    showLabel?: boolean;
    size?: HwLedSize;
    pulse?: boolean;
  }>(),
  {
    status: 'idle',
    label: undefined,
    showLabel: false,
    size: 'md',
    pulse: false,
  },
);

const dotClasses: Record<HwLedStatus, string> = {
  ok: 'bg-led-ok shadow-[0_0_8px_var(--led-ok)]',
  busy: 'bg-led-busy-dot shadow-[0_0_8px_var(--led-busy-dot)]',
  warn: 'bg-led-warn shadow-[0_0_8px_var(--led-warn)]',
  signal: 'bg-signal shadow-[0_0_9px_var(--accent-signal-glow)]',
  idle: 'bg-led-idle',
};

const sizeClasses: Record<HwLedSize, string> = {
  sm: 'size-2',
  md: 'size-2.5',
};
</script>

<template>
  <span
    v-if="props.showLabel && props.label"
    class="inline-flex items-center gap-2"
  >
    <span
      :class="[
        'inline-block shrink-0 rounded-pill ring-1 ring-black/15',
        dotClasses[props.status],
        sizeClasses[props.size],
        props.pulse && 'hw-led-pulse',
      ]"
      aria-hidden="true"
    />
    <span class="text-xs font-medium text-ink-secondary tabular-nums">
      {{ props.label }}
    </span>
  </span>

  <span
    v-else-if="props.label"
    role="img"
    :aria-label="props.label"
    :class="[
      'inline-block shrink-0 rounded-pill ring-1 ring-black/15',
      dotClasses[props.status],
      sizeClasses[props.size],
      props.pulse && 'hw-led-pulse',
    ]"
  />

  <span
    v-else
    aria-hidden="true"
    :class="[
      'inline-block shrink-0 rounded-pill ring-1 ring-black/15',
      dotClasses[props.status],
      sizeClasses[props.size],
      props.pulse && 'hw-led-pulse',
    ]"
  />
</template>
