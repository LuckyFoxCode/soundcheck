<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { rangesOverlap } from '#shared/domain/slots';
import { formatMinutesToTime, TURNAROUND_BUFFER_MINUTES } from '#shared/domain/time';
import type {
  ScheduleBlocks,
  SlotConflict,
  SlotStatus,
  TimeRange,
  TimelineSlot,
} from '#shared/types/booking';
import HwButton from '~/components/ui/HwButton.vue';
import HwLed from '~/components/ui/HwLed.vue';
import HwPanel from '~/components/ui/HwPanel.vue';
import { useAudioSfx } from '~/composables/useAudioSfx';
import { useTimelineDrag } from '~/composables/useTimelineDrag';

const props = withDefaults(
  defineProps<{
    slots: readonly TimelineSlot[];
    blocks: ScheduleBlocks;
    selectedRange: TimeRange | null;
    bufferMinutes?: number;
    studioName?: string;
    dateLabel?: string;
  }>(),
  {
    bufferMinutes: TURNAROUND_BUFFER_MINUTES,
    studioName: undefined,
    dateLabel: undefined,
  },
);

const emit = defineEmits<{
  select: [range: TimeRange];
  clear: [];
  conflict: [conflict: SlotConflict];
}>();

const { playClick, playError } = useAudioSfx();
const lastConflict = ref<SlotConflict | null>(null);
const slotButtonRefs = ref<(HTMLButtonElement | null)[]>([]);

const drag = useTimelineDrag({
  slots: () => props.slots,
  blocks: () => props.blocks,
  selectedRange: () => props.selectedRange,
  bufferMinutes: () => props.bufferMinutes,
  onCommit: (range) => {
    lastConflict.value = null;
    playClick();
    emit('select', range);
  },
  onClear: () => {
    lastConflict.value = null;
    emit('clear');
  },
  onConflict: (conflict) => {
    lastConflict.value = conflict;
    playError();
    emit('conflict', conflict);
  },
});

watch(
  () => [props.slots, props.blocks],
  () => {
    lastConflict.value = null;
    drag.cancelDrag();
  },
);

const activeDisplayRange = computed<TimeRange | null>(
  () => drag.previewRange.value ?? props.selectedRange,
);

const activeConflict = computed<SlotConflict | null>(
  () => drag.previewConflict.value ?? lastConflict.value,
);

const hourLabels = computed<string[]>(() => {
  const labels: string[] = [];
  for (let i = 0; i < props.slots.length; i += 2) {
    const slot = props.slots[i];
    if (slot) {
      labels.push(formatMinutesToTime(slot.startMinutes));
    }
  }
  return labels;
});

const closeTimeLabel = computed<string>(() => {
  const lastSlot = props.slots[props.slots.length - 1];
  return lastSlot ? formatMinutesToTime(lastSlot.endMinutes) : '22:00';
});

const timelineMeta = computed<string>(() => {
  const open = hourLabels.value[0] ?? '09:00';
  const windowLabel = `${open}–${closeTimeLabel.value} PT`;
  return props.dateLabel ? `${props.dateLabel} · ${windowLabel}` : windowLabel;
});

const timelineAriaLabel = computed<string>(() =>
  props.studioName
    ? `${props.studioName} session timeline, 30-minute slots`
    : 'Studio session timeline, 30-minute slots',
);

const formattedSelection = computed<string | null>(() => {
  const range = activeDisplayRange.value;
  if (!range) {
    return null;
  }

  const durationMinutes = range.endMinutes - range.startMinutes;
  const hours = durationMinutes / 60;
  const durationLabel = Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`;

  return `${formatMinutesToTime(range.startMinutes)}–${formatMinutesToTime(range.endMinutes)} · ${durationLabel}`;
});

const conflictMessage = computed<string | null>(() => {
  const conflict = activeConflict.value;
  if (!conflict) {
    return null;
  }

  switch (conflict.reason) {
    case 'booking':
      return 'Overlaps an existing booking. Choose an open time block.';
    case 'buffer':
      return `Requires a ${props.bufferMinutes}-minute turnaround buffer around existing bookings. Pick an earlier end or later start.`;
    case 'maintenance':
      return 'Reserved for studio maintenance. Choose another open window.';
    case 'invalid_range':
    default:
      return 'Minimum session length is 1 hour within studio operating hours.';
  }
});

function isSlotInRange(slot: TimelineSlot, range: TimeRange | null): boolean {
  return range !== null && rangesOverlap(slot, range);
}

function isSlotSelected(slot: TimelineSlot): boolean {
  return isSlotInRange(slot, activeDisplayRange.value);
}

function slotStatusText(status: SlotStatus): string {
  switch (status) {
    case 'available':
      return 'available';
    case 'booked':
      return 'booked';
    case 'buffer':
      return `${props.bufferMinutes}-minute turnaround buffer`;
    case 'maintenance':
      return 'maintenance';
  }
}

function slotAriaLabel(slot: TimelineSlot): string {
  const start = formatMinutesToTime(slot.startMinutes);
  const end = formatMinutesToTime(slot.endMinutes);
  const state = isSlotSelected(slot) ? 'selected' : slotStatusText(slot.status);
  return `${start} to ${end}, ${state}`;
}

function slotClasses(slot: TimelineSlot, index: number): string[] {
  const inPreview = isSlotInRange(slot, drag.previewRange.value);
  const inCommitted = !drag.isDragging.value && isSlotInRange(slot, props.selectedRange);
  const isFocused = index === drag.focusedIndex.value;
  const classes: string[] = [
    'relative h-14 w-full rounded-slot border transition-colors duration-150 select-none focus-visible:z-10',
  ];

  if (inPreview && drag.previewConflict.value) {
    classes.push('cursor-not-allowed border-led-busy bg-led-busy-soft');
  } else if (inPreview) {
    classes.push('cursor-grabbing border-signal bg-signal-soft');
  } else if (inCommitted) {
    classes.push('hw-signal-surface cursor-pointer border-signal bg-signal text-signal-ink');
  } else if (slot.status === 'available') {
    classes.push(
      'hw-control-surface cursor-pointer border-grid-default bg-elevated hover:border-strong hover:bg-panel',
    );
  } else if (slot.status === 'booked') {
    classes.push('cursor-not-allowed border-led-busy/35 bg-led-busy-soft');
  } else if (slot.status === 'buffer') {
    classes.push('cursor-not-allowed border-led-warn/35 bg-led-warn-soft');
  } else {
    classes.push('cursor-not-allowed border-dashed border-grid-default bg-canvas/75');
  }

  if (isFocused && !inCommitted && !inPreview) {
    classes.push('ring-1 ring-inset ring-strong');
  }

  return classes;
}

function setSlotButtonRef(el: unknown, index: number): void {
  slotButtonRefs.value[index] = el instanceof HTMLButtonElement ? el : null;
}

function handlePointerDown(event: PointerEvent, index: number): void {
  if (event.button !== 0) {
    return;
  }
  drag.startDrag(index);
}

function handlePointerEnter(index: number): void {
  if (drag.isDragging.value) {
    drag.updateDrag(index);
  }
}

function handleSlotKeydown(event: KeyboardEvent): void {
  const prevFocused = drag.focusedIndex.value;
  drag.handleKeydown(event);

  if (drag.focusedIndex.value !== prevFocused) {
    void nextTick(() => {
      slotButtonRefs.value[drag.focusedIndex.value]?.focus();
    });
  }
}

function handleClearClick(): void {
  lastConflict.value = null;
  drag.cancelDrag();
  emit('clear');
}

function handleGlobalPointerUp(): void {
  if (drag.isDragging.value) {
    drag.endDrag();
  }
}

function handleGlobalPointerCancel(): void {
  if (drag.isDragging.value) {
    drag.cancelDrag();
  }
}

onMounted(() => {
  window.addEventListener('pointerup', handleGlobalPointerUp);
  window.addEventListener('pointercancel', handleGlobalPointerCancel);
});

onBeforeUnmount(() => {
  window.removeEventListener('pointerup', handleGlobalPointerUp);
  window.removeEventListener('pointercancel', handleGlobalPointerCancel);
});
</script>

<template>
  <HwPanel
    title="Session Timeline"
    subtitle="Click for a 1-hour block, drag to extend, or use Arrow and Shift+Arrow keys."
    :meta="timelineMeta"
  >
    <div class="space-y-4">
      <div
        class="flex min-h-9 flex-wrap items-center justify-between gap-3"
        aria-live="polite"
      >
        <div
          v-if="conflictMessage"
          class="flex items-center gap-2 text-xs font-medium text-led-busy-dot"
        >
          <HwLed
            status="busy"
            size="sm"
          />
          <span>{{ conflictMessage }}</span>
        </div>

        <div
          v-else-if="formattedSelection"
          class="flex items-center gap-2.5"
        >
          <HwLed
            status="signal"
            size="sm"
          />
          <span class="text-xs font-medium text-ink-secondary">Selected window</span>
          <span
            class="rounded-pill border border-signal/35 bg-signal-soft px-2.5 py-0.5 font-mono text-xs font-semibold text-signal-text tabular-nums"
          >
            {{ formattedSelection }}
          </span>
        </div>

        <p
          v-else
          class="text-xs text-ink-secondary"
        >
          No time selected yet — minimum booking is 1 hour with a
          <span class="font-mono tabular-nums">{{ props.bufferMinutes }}m</span> turnaround buffer.
        </p>

        <HwButton
          v-if="props.selectedRange"
          variant="ghost"
          size="sm"
          @click="handleClearClick"
        >
          Clear selection
        </HwButton>
      </div>

      <div
        class="hw-well-surface overflow-x-auto rounded-control border border-grid bg-recessed p-3"
      >
        <div class="min-w-170">
          <div
            class="mb-2 flex items-center justify-between font-mono text-[11px] text-ink-muted tabular-nums"
            aria-hidden="true"
          >
            <div class="grid flex-1 grid-cols-13">
              <span
                v-for="label in hourLabels"
                :key="label"
                class="pl-0.5"
              >
                {{ label }}
              </span>
            </div>
            <span class="shrink-0 pl-1">{{ closeTimeLabel }}</span>
          </div>

          <div
            role="listbox"
            aria-multiselectable="true"
            :aria-label="timelineAriaLabel"
            class="grid grid-cols-26 gap-1"
          >
            <button
              v-for="(slot, index) in props.slots"
              :key="slot.startMinutes"
              :ref="(el) => setSlotButtonRef(el, index)"
              type="button"
              role="option"
              :tabindex="index === drag.focusedIndex.value ? 0 : -1"
              :aria-label="slotAriaLabel(slot)"
              :aria-selected="isSlotSelected(slot)"
              :aria-disabled="slot.status !== 'available'"
              :class="slotClasses(slot, index)"
              @pointerdown="handlePointerDown($event, index)"
              @pointerenter="handlePointerEnter(index)"
              @focus="drag.setFocusedIndex(index)"
              @keydown="handleSlotKeydown"
            >
              <span
                v-if="slot.status === 'buffer'"
                class="block font-mono text-[9px] font-semibold tracking-tight text-led-warn-text uppercase"
                aria-hidden="true"
              >
                30m
              </span>
              <span
                v-else-if="slot.status === 'maintenance'"
                class="block font-mono text-[9px] font-semibold tracking-tight text-ink-muted uppercase"
                aria-hidden="true"
              >
                Mnt
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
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
            label="30m Buffer"
            show-label
          />
          <HwLed
            status="busy"
            size="sm"
            label="Booked"
            show-label
          />
        </div>

        <p class="font-mono text-[11px] text-ink-muted">
          ←/→ focus · Enter 1h · Shift+←/→ resize · Esc clear
        </p>
      </div>
    </template>
  </HwPanel>
</template>
