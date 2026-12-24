import { computed, readonly, ref, toValue, type MaybeRefOrGetter } from 'vue';
import { DEFAULT_MIN_DURATION_MINUTES, findRangeConflict } from '#shared/domain/slots';
import { SLOT_STEP_MINUTES, TURNAROUND_BUFFER_MINUTES } from '#shared/domain/time';
import type { ScheduleBlocks, SlotConflict, TimeRange, TimelineSlot } from '#shared/types/booking';

export interface TimelineKeyEvent {
  key: string;
  shiftKey?: boolean;
  preventDefault?: () => void;
}

export interface UseTimelineDragOptions {
  slots: MaybeRefOrGetter<readonly TimelineSlot[]>;
  blocks: MaybeRefOrGetter<ScheduleBlocks>;
  selectedRange?: MaybeRefOrGetter<TimeRange | null>;
  bufferMinutes?: MaybeRefOrGetter<number>;
  minDurationMinutes?: MaybeRefOrGetter<number>;
  onCommit: (range: TimeRange) => void;
  onClear?: () => void;
  onConflict?: (conflict: SlotConflict) => void;
}

export function useTimelineDrag(options: UseTimelineDragOptions) {
  const isDragging = ref(false);
  const anchorIndex = ref<number | null>(null);
  const currentIndex = ref<number | null>(null);
  const focusedIndex = ref(0);

  const slotsList = computed(() => toValue(options.slots));
  const scheduleBlocks = computed(() => toValue(options.blocks));
  const bufferMinutes = computed(() => toValue(options.bufferMinutes) ?? TURNAROUND_BUFFER_MINUTES);
  const minDurationMinutes = computed(
    () => toValue(options.minDurationMinutes) ?? DEFAULT_MIN_DURATION_MINUTES,
  );

  const previewRange = computed<TimeRange | null>(() => {
    if (!isDragging.value || anchorIndex.value === null || currentIndex.value === null) {
      return null;
    }

    const slots = slotsList.value;
    const startIdx = Math.min(anchorIndex.value, currentIndex.value);
    const endIdx = Math.max(anchorIndex.value, currentIndex.value);
    const firstSlot = slots[startIdx];
    const lastSlot = slots[endIdx];

    if (!firstSlot || !lastSlot) {
      return null;
    }

    return {
      startMinutes: firstSlot.startMinutes,
      endMinutes: lastSlot.endMinutes,
    };
  });

  function resolveRangeConflict(range: TimeRange): SlotConflict | null {
    return findRangeConflict(range, scheduleBlocks.value, {
      bufferMinutes: bufferMinutes.value,
      minDurationMinutes: minDurationMinutes.value,
    });
  }

  function conflictForUnavailableSlot(slot: TimelineSlot): SlotConflict | null {
    if (slot.status === 'available') {
      return null;
    }

    const reason = slot.status === 'booked' ? 'booking' : slot.status;
    return {
      reason,
      range: { startMinutes: slot.startMinutes, endMinutes: slot.endMinutes },
    };
  }

  const previewConflict = computed<SlotConflict | null>(() => {
    if (!previewRange.value) {
      return null;
    }

    return resolveRangeConflict(previewRange.value);
  });

  function startDrag(slotIndex: number): void {
    const slot = slotsList.value[slotIndex];
    if (!slot) {
      return;
    }

    focusedIndex.value = slotIndex;

    const slotConflict = conflictForUnavailableSlot(slot);
    if (slotConflict) {
      options.onConflict?.(slotConflict);
      return;
    }

    isDragging.value = true;
    anchorIndex.value = slotIndex;
    currentIndex.value = slotIndex;
  }

  function updateDrag(slotIndex: number): void {
    if (!isDragging.value || !slotsList.value[slotIndex]) {
      return;
    }

    currentIndex.value = slotIndex;
    focusedIndex.value = slotIndex;
  }

  function cancelDrag(): void {
    isDragging.value = false;
    anchorIndex.value = null;
    currentIndex.value = null;
  }

  function commitCandidate(candidate: TimeRange): boolean {
    const conflict = resolveRangeConflict(candidate);
    if (conflict) {
      options.onConflict?.(conflict);
      return false;
    }

    options.onCommit(candidate);
    return true;
  }

  function setFocusedIndex(slotIndex: number): void {
    const maxIndex = slotsList.value.length - 1;
    if (maxIndex < 0) {
      focusedIndex.value = 0;
      return;
    }

    focusedIndex.value = Math.max(0, Math.min(maxIndex, slotIndex));
  }

  function commitFromFocusedSlot(): boolean {
    const slot = slotsList.value[focusedIndex.value];
    if (!slot) {
      return false;
    }

    const slotConflict = conflictForUnavailableSlot(slot);
    if (slotConflict) {
      options.onConflict?.(slotConflict);
      return false;
    }

    return commitCandidate({
      startMinutes: slot.startMinutes,
      endMinutes: slot.startMinutes + minDurationMinutes.value,
    });
  }

  function endDrag(): void {
    if (!isDragging.value || !previewRange.value) {
      return;
    }

    const rawRange = previewRange.value;
    const isSingleSlotClick = anchorIndex.value === currentIndex.value;
    const candidate: TimeRange =
      isSingleSlotClick && rawRange.endMinutes - rawRange.startMinutes < minDurationMinutes.value
        ? {
            startMinutes: rawRange.startMinutes,
            endMinutes: rawRange.startMinutes + minDurationMinutes.value,
          }
        : rawRange;

    cancelDrag();
    commitCandidate(candidate);
  }

  function handleKeydown(event: TimelineKeyEvent): void {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault?.();
      const delta = event.key === 'ArrowRight' ? 1 : -1;

      if (!event.shiftKey) {
        setFocusedIndex(focusedIndex.value + delta);
        return;
      }

      const current = toValue(options.selectedRange) ?? null;
      if (!current) {
        commitFromFocusedSlot();
        return;
      }

      const candidate: TimeRange = {
        startMinutes: current.startMinutes,
        endMinutes: current.endMinutes + delta * SLOT_STEP_MINUTES,
      };

      if (commitCandidate(candidate)) {
        const edgeIndex = slotsList.value.findIndex(
          (slot) => slot.endMinutes === candidate.endMinutes,
        );
        if (edgeIndex >= 0) {
          setFocusedIndex(edgeIndex);
        }
      }
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault?.();
      commitFromFocusedSlot();
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault?.();
      if (isDragging.value) {
        cancelDrag();
      } else {
        options.onClear?.();
      }
    }
  }

  return {
    isDragging: readonly(isDragging),
    focusedIndex: readonly(focusedIndex),
    previewRange,
    previewConflict,
    startDrag,
    updateDrag,
    endDrag,
    cancelDrag,
    setFocusedIndex,
    handleKeydown,
  };
}
