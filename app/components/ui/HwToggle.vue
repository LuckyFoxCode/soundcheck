<script setup lang="ts">
import { computed } from 'vue';
import { useAudioSfx } from '~/composables/useAudioSfx';

export type HwToggleSize = 'sm' | 'md';
export type HwToggleTone = 'signal' | 'ok';

const modelValue = defineModel<boolean>({ default: false });

const props = withDefaults(
  defineProps<{
    id?: string;
    label: string;
    onLabel?: string;
    offLabel?: string;
    disabled?: boolean;
    size?: HwToggleSize;
    tone?: HwToggleTone;
    sfx?: boolean;
    hideLabel?: boolean;
  }>(),
  {
    id: undefined,
    onLabel: 'ON',
    offLabel: 'OFF',
    disabled: false,
    size: 'md',
    tone: 'signal',
    sfx: true,
    hideLabel: false,
  },
);

const emit = defineEmits<{
  change: [value: boolean];
}>();

const { playToggle } = useAudioSfx();

const stateLabel = computed(() => (modelValue.value ? props.onLabel : props.offLabel));

const trackSizeClass = computed(() =>
  props.size === 'sm' ? 'h-6 w-11 p-[3px]' : 'h-7 w-[52px] p-[3px]',
);
const thumbSizeClass = computed(() => (props.size === 'sm' ? 'size-[16px]' : 'size-[20px]'));

const thumbActiveClass = computed(() => {
  if (!modelValue.value) {
    return 'translate-x-0 bg-elevated hw-thumb-surface';
  }
  const shift = props.size === 'sm' ? 'translate-x-5' : 'translate-x-6';
  return props.tone === 'ok'
    ? `${shift} bg-led-ok shadow-[0_0_10px_var(--led-ok),inset_0_1px_0_rgba(255,255,255,0.45)] border-transparent`
    : `${shift} bg-signal shadow-[0_0_12px_var(--accent-signal-glow),inset_0_1px_0_rgba(255,255,255,0.4)] border-transparent`;
});

const pipClass = computed(() => {
  if (!modelValue.value) {
    return 'bg-led-idle';
  }
  return 'bg-white/80';
});

function handleToggle(): void {
  if (props.disabled) {
    return;
  }
  const next = !modelValue.value;
  modelValue.value = next;
  if (props.sfx) {
    playToggle(next);
  }
  emit('change', next);
}
</script>

<template>
  <button
    :id="props.id"
    type="button"
    role="switch"
    :aria-checked="modelValue"
    :aria-label="props.hideLabel ? props.label : undefined"
    :disabled="props.disabled"
    class="inline-flex cursor-pointer items-center gap-2.5 rounded-pill px-1 py-0.5 text-left select-none disabled:cursor-not-allowed disabled:opacity-45"
    @click="handleToggle"
  >
    <span
      aria-hidden="true"
      :class="[
        'hw-well-surface relative inline-flex shrink-0 items-center rounded-pill border border-grid bg-recessed transition-colors duration-200',
        trackSizeClass,
      ]"
    >
      <span
        :class="[
          'inline-flex items-center justify-center rounded-pill border border-grid-default transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
          thumbSizeClass,
          thumbActiveClass,
        ]"
      >
        <span :class="['block size-1.5 rounded-pill transition-colors duration-150', pipClass]" />
      </span>
    </span>

    <span
      v-if="!props.hideLabel"
      class="inline-flex items-baseline gap-1.5 text-xs font-medium tabular-nums"
    >
      <span class="text-ink-secondary">{{ props.label }}</span>
      <span
        :class="[
          'min-w-[2.5ch] font-mono text-[11px] font-semibold uppercase',
          modelValue
            ? props.tone === 'ok'
              ? 'text-led-ok-text'
              : 'text-signal-text'
            : 'text-ink-muted',
        ]"
      >
        {{ stateLabel }}
      </span>
    </span>
  </button>
</template>
