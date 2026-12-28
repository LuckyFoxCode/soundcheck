<script setup lang="ts">
import { computed } from 'vue';
import { calculateBookingTotal, formatPriceCents } from '#shared/domain/pricing';
import HwButton from '~/components/ui/HwButton.vue';
import HwLed, { type HwLedStatus } from '~/components/ui/HwLed.vue';
import HwPanel from '~/components/ui/HwPanel.vue';
import type { GearCatalogItem, GearCategory } from '~/utils/mockStudioData';

const props = withDefaults(
  defineProps<{
    items: readonly GearCatalogItem[];
    quantities: Record<string, number>;
    durationMinutes?: number | null;
  }>(),
  {
    durationMinutes: null,
  },
);

const emit = defineEmits<{
  increment: [gearId: string];
  decrement: [gearId: string];
  reset: [];
}>();

const CATEGORY_LABELS: Record<GearCategory, string> = {
  microphone: 'Microphone',
  camera: 'Camera',
  lighting: 'Lighting',
  engineer: 'Engineer',
};

const totalPatchedCount = computed<number>(() =>
  props.items.reduce((sum, item) => sum + (props.quantities[item.id] ?? 0), 0),
);

const panelMeta = computed<string>(() =>
  totalPatchedCount.value === 1 ? '1 unit patched' : `${totalPatchedCount.value} units patched`,
);

function getQuantity(gearId: string): number {
  return props.quantities[gearId] ?? 0;
}

function getRemainingStock(item: GearCatalogItem): number {
  return Math.max(0, item.totalStock - getQuantity(item.id));
}

function getRowLedStatus(item: GearCatalogItem): HwLedStatus {
  const qty = getQuantity(item.id);
  if (qty > 0) {
    return 'signal';
  }
  return item.totalStock > 0 ? 'idle' : 'busy';
}

function formatUnitRate(item: GearCatalogItem): string {
  const base = formatPriceCents(item.priceCents);
  return item.billingUnit === 'hourly' ? `${base}/hr` : `${base} flat`;
}

function formatLineEstimate(item: GearCatalogItem): string | null {
  const qty = getQuantity(item.id);
  if (qty <= 0) {
    return null;
  }

  if (item.billingUnit === 'hourly' && (!props.durationMinutes || props.durationMinutes <= 0)) {
    return `${formatPriceCents(item.priceCents * qty)}/hr`;
  }

  const effectiveDuration =
    props.durationMinutes && props.durationMinutes > 0 ? props.durationMinutes : 60;
  const { gearLines } = calculateBookingTotal({
    hourlyRateCents: 0,
    durationMinutes: effectiveDuration,
    gearItems: [
      {
        id: item.id,
        name: item.name,
        priceCents: item.priceCents,
        billingUnit: item.billingUnit,
        quantity: qty,
      },
    ],
  });

  const line = gearLines[0];
  return line ? formatPriceCents(line.subtotalCents) : null;
}
</script>

<template>
  <HwPanel
    title="Gear Rack"
    subtitle="Patch microphones, cameras, lighting, or an on-site engineer into your session."
    :meta="panelMeta"
    :padded="false"
  >
    <ul
      class="divide-y divide-grid"
      aria-label="Available studio equipment"
    >
      <li
        v-for="item in props.items"
        :key="item.id"
        :class="[
          'flex flex-col gap-3 px-5 py-4 transition-colors duration-150 sm:flex-row sm:items-center sm:justify-between sm:px-6',
          getQuantity(item.id) > 0 && 'bg-signal-soft/45',
        ]"
      >
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <HwLed
              :status="getRowLedStatus(item)"
              size="sm"
            />
            <span class="text-sm font-medium text-ink">
              {{ item.name }}
            </span>
            <span
              class="rounded-pill border border-grid bg-recessed px-2 py-0.5 text-[11px] font-medium text-ink-secondary"
            >
              {{ CATEGORY_LABELS[item.category] }}
            </span>
          </div>

          <p class="text-xs text-ink-secondary">
            {{ item.description }}
          </p>

          <div class="flex flex-wrap items-center gap-3 pt-0.5 font-mono text-xs tabular-nums">
            <span class="font-medium text-ink">
              {{ formatUnitRate(item) }}
            </span>
            <span :class="getRemainingStock(item) === 0 ? 'text-led-warn-text' : 'text-ink-muted'">
              {{
                getRemainingStock(item) === 0
                  ? 'All stock patched'
                  : `${getRemainingStock(item)}/${item.totalStock} available`
              }}
            </span>
            <span
              v-if="formatLineEstimate(item)"
              class="font-semibold text-signal-text"
            >
              +{{ formatLineEstimate(item) }}
            </span>
          </div>
        </div>

        <div class="flex shrink-0 items-center justify-end gap-2">
          <div
            class="hw-well-surface inline-flex items-center gap-1 rounded-pill border border-grid bg-recessed p-1"
            role="group"
            :aria-label="`${item.name} quantity controls`"
          >
            <HwButton
              variant="default"
              size="sm"
              pill
              class="size-7 min-h-0 px-0 font-mono text-sm"
              :disabled="getQuantity(item.id) <= 0"
              :aria-label="`Remove one ${item.name}`"
              @click="emit('decrement', item.id)"
            >
              −
            </HwButton>

            <span
              class="min-w-7 text-center font-mono text-sm font-semibold text-ink tabular-nums"
              aria-live="polite"
            >
              {{ getQuantity(item.id) }}
            </span>

            <HwButton
              variant="default"
              size="sm"
              pill
              class="size-7 min-h-0 px-0 font-mono text-sm"
              :disabled="getQuantity(item.id) >= item.totalStock"
              :aria-label="`Add one ${item.name}`"
              @click="emit('increment', item.id)"
            >
              +
            </HwButton>
          </div>
        </div>
      </li>
    </ul>

    <template #footer>
      <div class="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-secondary">
        <span>
          Shared Arts District stockroom — quantities clamp to catalog stock limits (live inventory
          check connects in Phase 3).
        </span>

        <HwButton
          v-if="totalPatchedCount > 0"
          variant="ghost"
          size="sm"
          @click="emit('reset')"
        >
          Clear gear
        </HwButton>
      </div>
    </template>
  </HwPanel>
</template>
