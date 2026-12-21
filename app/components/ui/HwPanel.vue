<script setup lang="ts">
export type HwPanelSurface = 'panel' | 'elevated' | 'recessed' | 'canvas';
export type HwPanelBorder = 'subtle' | 'default' | 'strong' | 'none';
export type HwPanelTag = 'section' | 'div' | 'article' | 'aside';

const props = withDefaults(
  defineProps<{
    as?: HwPanelTag;
    surface?: HwPanelSurface;
    border?: HwPanelBorder;
    padded?: boolean;
    title?: string;
    subtitle?: string;
    meta?: string;
  }>(),
  {
    as: 'section',
    surface: 'panel',
    border: 'subtle',
    padded: true,
    title: undefined,
    subtitle: undefined,
    meta: undefined,
  },
);

const surfaceClasses: Record<HwPanelSurface, string> = {
  panel: 'bg-panel hw-panel-surface',
  elevated: 'bg-elevated hw-panel-surface',
  recessed: 'bg-recessed hw-well-surface',
  canvas: 'bg-canvas',
};

const borderClasses: Record<HwPanelBorder, string> = {
  subtle: 'border border-grid',
  default: 'border border-grid-default',
  strong: 'border border-strong',
  none: 'border-0',
};
</script>

<template>
  <component
    :is="props.as"
    :class="[
      'rounded-panel transition-colors duration-200',
      surfaceClasses[props.surface],
      borderClasses[props.border],
    ]"
  >
    <div
      v-if="props.title || props.subtitle || props.meta || $slots.header"
      class="flex items-start justify-between gap-4 border-b border-grid px-5 py-4 sm:px-6"
    >
      <slot name="header">
        <div class="min-w-0 flex-1">
          <h2
            v-if="props.title"
            class="text-sm font-semibold tracking-tight text-ink sm:text-[15px]"
          >
            {{ props.title }}
          </h2>
          <p
            v-if="props.subtitle"
            class="mt-0.5 text-xs text-ink-secondary"
          >
            {{ props.subtitle }}
          </p>
        </div>
        <span
          v-if="props.meta"
          class="shrink-0 rounded-pill border border-grid bg-recessed px-2.5 py-0.5 font-mono text-[11px] font-medium whitespace-nowrap text-ink-secondary tabular-nums"
        >
          {{ props.meta }}
        </span>
      </slot>
    </div>

    <div :class="['flex-1', props.padded ? 'p-5 sm:p-6' : undefined]">
      <slot />
    </div>

    <div
      v-if="$slots.footer"
      class="border-t border-grid px-5 py-3.5 sm:px-6"
    >
      <slot name="footer" />
    </div>
  </component>
</template>
