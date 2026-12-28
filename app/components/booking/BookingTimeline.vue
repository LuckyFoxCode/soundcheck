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

interface HourGroup {
  label: string;
  entries: { slot: TimelineSlot; index: number }[];
}

const hourGroups = computed<HourGroup[]>(() => {
  const groups: HourGroup[] = [];
  for (let i = 0; i < props.slots.length; i += 2) {
    const first = props.slots[i];
    if (!first) {
      continue;
    }
    const entries: { slot: TimelineSlot; index: number }[] = [{ slot: first, index: i }];
    const second = props.slots[i + 1];
    if (second) {
      entries.push({ slot: second, index: i + 1 });
    }
    groups.push({
      label: formatMinutesToTime(first.startMinutes),
      entries,
    });
  }
  return groups;
});

const closeTimeLabel = computed<string>(() => {
  const lastSlot = props.slots[props.slots.length - 1];
  return lastSlot ? formatMinutesToTime(lastSlot.endMinutes) : '22:00';
});

const timelineMeta = computed<string>(() => {
  const open = hourGroups.value[0]?.label ?? '09:00';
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

const SLOT_STATUS_CLASSES: Record<SlotStatus, string> = {
  available:
    'hw-control-surface cursor-pointer border-grid-default bg-elevated hover:border-strong hover:bg-panel',
  booked: 'cursor-not-allowed border-led-busy/35 bg-led-busy-soft',
  buffer: 'cursor-not-allowed border-led-warn/35 bg-led-warn-soft',
  maintenance: 'cursor-not-allowed border-dashed border-grid-default bg-canvas/75',
};

const projectedBufferRange = computed<TimeRange | null>(() => {
  const range = activeDisplayRange.value;
  if (!range || drag.previewConflict.value || props.bufferMinutes <= 0) {
    return null;
  }

  return {
    startMinutes: range.endMinutes,
    endMinutes: range.endMinutes + props.bufferMinutes,
  };
});

function isSlotInRange(slot: TimelineSlot, range: TimeRange | null): boolean {
  return range !== null && rangesOverlap(slot, range);
}

function isSlotSelected(slot: TimelineSlot): boolean {
  return isSlotInRange(slot, activeDisplayRange.value);
}

function isProjectedBuffer(slot: TimelineSlot): boolean {
  return (
    slot.status === 'available' &&
    !isSlotSelected(slot) &&
    isSlotInRange(slot, projectedBufferRange.value)
  );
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
  if (isSlotSelected(slot)) {
    return `${start} to ${end}, selected`;
  }
  if (isProjectedBuffer(slot)) {
    return `${start} to ${end}, projected ${props.bufferMinutes}-minute turnaround buffer after selection`;
  }
  return `${start} to ${end}, ${slotStatusText(slot.status)}`;
}

function slotClasses(slot: TimelineSlot, index: number): string[] {
  const inPreview = isSlotInRange(slot, drag.previewRange.value);
  const inCommitted = !drag.isDragging.value && isSlotInRange(slot, props.selectedRange);
  const inProjectedBuffer = isProjectedBuffer(slot);
  const isFocused = index === drag.focusedIndex.value;
  const classes: string[] = [
    'relative flex h-14 w-full items-center justify-center rounded-slot border transition-colors duration-150 select-none focus-visible:z-10',
  ];

  if (inPreview && drag.previewConflict.value) {
    classes.push('cursor-not-allowed border-led-busy bg-led-busy-soft');
  } else if (inPreview) {
    classes.push('cursor-grabbing border-signal bg-signal-soft');
  } else if (inCommitted) {
    classes.push('hw-signal-surface cursor-pointer border-signal bg-signal text-signal-ink');
  } else if (inProjectedBuffer) {
    classes.push(
      'cursor-pointer border-dashed border-led-warn/60 bg-led-warn-soft/55 hover:border-strong hover:bg-panel',
    );
  } else {
    classes.push(SLOT_STATUS_CLASSES[slot.status]);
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
    <div class="space-y-3.5">
      <div
        class="flex min-h-8 flex-wrap items-center justify-between gap-3"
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
        <div class="min-w-240">
          <div
            class="relative mb-1.5 grid grid-cols-13 gap-2 font-mono text-[10px] tracking-tight text-ink-secondary tabular-nums"
            aria-hidden="true"
          >
            <span
              v-for="group in hourGroups"
              :key="group.label"
              class="border-l border-strong pb-1 pl-1 leading-none tracking-tighter"
            >
              {{ group.label }}
            </span>
            <span
              class="pointer-events-none absolute top-0 right-0 border-r border-strong pr-1 pb-1 leading-none tracking-tighter"
            >
              {{ closeTimeLabel }}
            </span>
          </div>

          <div
            role="listbox"
            aria-multiselectable="true"
            :aria-label="timelineAriaLabel"
            class="grid grid-cols-13 gap-2"
          >
            <div
              v-for="group in hourGroups"
              :key="group.label"
              role="presentation"
              class="grid grid-cols-2 gap-1"
            >
              <button
                v-for="entry in group.entries"
                :key="entry.slot.startMinutes"
                :ref="(el) => setSlotButtonRef(el, entry.index)"
                type="button"
                role="option"
                :tabindex="entry.index === drag.focusedIndex.value ? 0 : -1"
                :aria-label="slotAriaLabel(entry.slot)"
                :aria-selected="isSlotSelected(entry.slot)"
                :aria-disabled="entry.slot.status !== 'available'"
                :class="slotClasses(entry.slot, entry.index)"
                @pointerdown="handlePointerDown($event, entry.index)"
                @pointerenter="handlePointerEnter(entry.index)"
                @focus="drag.setFocusedIndex(entry.index)"
                @keydown="handleSlotKeydown"
              >
                <span
                  v-if="entry.slot.status === 'buffer'"
                  class="font-mono text-[10px] font-semibold tracking-tight text-led-warn-text uppercase"
                  aria-hidden="true"
                >
                  30m
                </span>
                <span
                  v-else-if="isProjectedBuffer(entry.slot)"
                  class="font-mono text-[10px] font-medium tracking-tight text-led-warn-text"
                  aria-hidden="true"
                >
                  +30m
                </span>
                <span
                  v-else-if="entry.slot.status === 'maintenance'"
                  class="font-mono text-[10px] font-semibold tracking-tight text-ink-secondary uppercase"
                  aria-hidden="true"
                >
                  Mnt
                </span>
              </button>
            </div>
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
  </HwPanel>
</template>
