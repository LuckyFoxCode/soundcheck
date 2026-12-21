<script setup lang="ts">
import { computed } from 'vue';
import { useAudioSfx } from '~/composables/useAudioSfx';

export type HwButtonVariant = 'default' | 'primary' | 'danger' | 'ghost';
export type HwButtonSize = 'sm' | 'md' | 'icon';
export type HwButtonSfx = 'click' | 'relay' | 'none';

const props = withDefaults(
  defineProps<{
    variant?: HwButtonVariant;
    size?: HwButtonSize;
    type?: 'button' | 'submit' | 'reset';
    pill?: boolean;
    pressed?: boolean;
    disabled?: boolean;
    loading?: boolean;
    sfx?: HwButtonSfx;
  }>(),
  {
    variant: 'default',
    size: 'md',
    type: 'button',
    pill: false,
    pressed: undefined,
    disabled: false,
    loading: false,
    sfx: 'click',
  },
);

const emit = defineEmits<{
  click: [event: MouseEvent];
}>();

const { playClick, playRelay } = useAudioSfx();

const isDisabled = computed(() => props.disabled || props.loading);

const variantClasses: Record<HwButtonVariant, string> = {
  default:
    'hw-control-surface border-grid-default bg-elevated text-ink hover:border-strong hover:bg-panel aria-pressed:border-signal aria-pressed:bg-signal-soft aria-pressed:text-signal-text',
  primary:
    'hw-signal-surface border-transparent bg-signal text-signal-ink hover:bg-signal-hover active:brightness-95',
  danger:
    'border-led-busy bg-led-busy text-white hover:border-led-busy-hover hover:bg-led-busy-hover',
  ghost:
    'border-transparent bg-transparent text-ink-secondary hover:bg-elevated hover:text-ink aria-pressed:border-grid-default aria-pressed:bg-elevated aria-pressed:text-ink',
};

const sizeClasses: Record<HwButtonSize, string> = {
  sm: 'min-h-8 gap-1.5 px-3 text-xs',
  md: 'min-h-10 gap-2 px-4 text-sm',
  icon: 'size-10 p-0',
};

function handleClick(event: MouseEvent): void {
  if (isDisabled.value) {
    return;
  }
  if (props.sfx === 'click') {
    playClick();
  } else if (props.sfx === 'relay') {
    playRelay();
  }
  emit('click', event);
}
</script>

<template>
  <button
    :type="props.type"
    :disabled="isDisabled"
    :aria-pressed="props.pressed"
    :aria-busy="props.loading || undefined"
    :class="[
      'inline-flex cursor-pointer items-center justify-center border font-medium tracking-[-0.01em] transition-all duration-150 ease-out select-none active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0',
      props.pill || props.size === 'icon' ? 'rounded-pill' : 'rounded-control',
      variantClasses[props.variant],
      sizeClasses[props.size],
    ]"
    @click="handleClick"
  >
    <svg
      v-if="props.loading"
      class="size-3.5 shrink-0 animate-spin motion-reduce:animate-none"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="8"
        cy="8"
        r="6"
        stroke="currentColor"
        stroke-opacity="0.3"
        stroke-width="2"
      />
      <path
        d="M14 8a6 6 0 0 0-6-6"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      />
    </svg>
    <slot />
  </button>
</template>
