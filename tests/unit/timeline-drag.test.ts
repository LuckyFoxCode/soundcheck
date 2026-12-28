import { ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { buildTimelineSlots } from '#shared/domain/slots';
import type { ScheduleBlocks, SlotConflict, TimeRange } from '#shared/types/booking';
import { useTimelineDrag } from '../../app/composables/useTimelineDrag';

const EMPTY_BLOCKS: ScheduleBlocks = {
  bookings: [],
  maintenance: [],
};

const SCHEDULE_WITH_BLOCKS: ScheduleBlocks = {
  bookings: [{ startMinutes: 660, endMinutes: 750, bufferMinutes: 30, status: 'confirmed' }], // 11:00-12:30 + 30m buffer (12:30-13:00)
  maintenance: [{ startMinutes: 900, endMinutes: 960 }], // 15:00-16:00
};

describe('useTimelineDrag', () => {
  it('commits a valid range when dragging forward across available slots', () => {
    const slots = buildTimelineSlots(EMPTY_BLOCKS);
    const onCommit = vi.fn<(range: TimeRange) => void>();

    const drag = useTimelineDrag({
      slots,
      blocks: EMPTY_BLOCKS,
      onCommit,
    });

    // Slot 2 is 10:00-10:30 (600-630), slot 5 is 11:30-12:00 (690-720)
    drag.startDrag(2);
    expect(drag.isDragging.value).toBe(true);
    expect(drag.previewRange.value).toEqual({ startMinutes: 600, endMinutes: 630 });

    drag.updateDrag(5);
    expect(drag.previewRange.value).toEqual({ startMinutes: 600, endMinutes: 720 });

    drag.endDrag();
    expect(drag.isDragging.value).toBe(false);
    expect(drag.previewRange.value).toBeNull();
    expect(onCommit).toHaveBeenCalledWith({ startMinutes: 600, endMinutes: 720 });
  });

  it('commits a valid range when dragging backward (right-to-left)', () => {
    const slots = buildTimelineSlots(EMPTY_BLOCKS);
    const onCommit = vi.fn<(range: TimeRange) => void>();

    const drag = useTimelineDrag({
      slots,
      blocks: EMPTY_BLOCKS,
      onCommit,
    });

    drag.startDrag(5);
    drag.updateDrag(2);
    expect(drag.previewRange.value).toEqual({ startMinutes: 600, endMinutes: 720 });

    drag.endDrag();
    expect(onCommit).toHaveBeenCalledWith({ startMinutes: 600, endMinutes: 720 });
  });

  it('auto-expands a single click on a 30-minute slot to the 60-minute minimum duration', () => {
    const slots = buildTimelineSlots(EMPTY_BLOCKS);
    const onCommit = vi.fn<(range: TimeRange) => void>();

    const drag = useTimelineDrag({
      slots,
      blocks: EMPTY_BLOCKS,
      onCommit,
    });

    // Slot 6 is 12:00-12:30 (720-750); single click should commit 12:00-13:00 (720-780)
    drag.startDrag(6);
    drag.endDrag();

    expect(onCommit).toHaveBeenCalledWith({ startMinutes: 720, endMinutes: 780 });
  });

  it('refuses to start drag on booked, buffer, or maintenance slots and reports conflict', () => {
    const slots = buildTimelineSlots(SCHEDULE_WITH_BLOCKS);
    const onCommit = vi.fn<(range: TimeRange) => void>();
    const onConflict = vi.fn<(conflict: SlotConflict) => void>();

    const drag = useTimelineDrag({
      slots,
      blocks: SCHEDULE_WITH_BLOCKS,
      onCommit,
      onConflict,
    });

    // Slot 4 is 11:00-11:30 (booked), slot 7 is 12:30-13:00 (buffer), slot 12 is 15:00-15:30 (maintenance)
    drag.startDrag(4);
    expect(drag.isDragging.value).toBe(false);
    expect(onConflict).toHaveBeenLastCalledWith(expect.objectContaining({ reason: 'booking' }));

    drag.startDrag(7);
    expect(drag.isDragging.value).toBe(false);
    expect(onConflict).toHaveBeenLastCalledWith(expect.objectContaining({ reason: 'buffer' }));

    drag.startDrag(12);
    expect(drag.isDragging.value).toBe(false);
    expect(onConflict).toHaveBeenLastCalledWith(expect.objectContaining({ reason: 'maintenance' }));

    expect(onCommit).not.toHaveBeenCalled();
  });

  it('blocks commit when dragging across a booking or into the 30-minute turnaround buffer', () => {
    const slots = buildTimelineSlots(SCHEDULE_WITH_BLOCKS);
    const onCommit = vi.fn<(range: TimeRange) => void>();
    const onConflict = vi.fn<(conflict: SlotConflict) => void>();

    const drag = useTimelineDrag({
      slots,
      blocks: SCHEDULE_WITH_BLOCKS,
      onCommit,
      onConflict,
    });

    // Slot 1 is 09:30-10:00, slot 3 is 10:30-11:00 -> ends at 11:00, so its 30m turnaround buffer hits 11:00 booking
    drag.startDrag(1);
    drag.updateDrag(3);
    expect(drag.previewConflict.value?.reason).toBe('buffer');

    drag.endDrag();
    expect(onCommit).not.toHaveBeenCalled();
    expect(onConflict).toHaveBeenCalledWith(expect.objectContaining({ reason: 'buffer' }));
  });

  it('blocks single-click expansion when it would exceed closing time', () => {
    const slots = buildTimelineSlots(EMPTY_BLOCKS);
    const onCommit = vi.fn<(range: TimeRange) => void>();
    const onConflict = vi.fn<(conflict: SlotConflict) => void>();

    const drag = useTimelineDrag({
      slots,
      blocks: EMPTY_BLOCKS,
      onCommit,
      onConflict,
    });

    // Last slot is 21:30-22:00 (index 25); expanding to 60m would end at 22:30 (invalid_range)
    drag.startDrag(slots.length - 1);
    drag.endDrag();

    expect(onCommit).not.toHaveBeenCalled();
    expect(onConflict).toHaveBeenCalledWith(expect.objectContaining({ reason: 'invalid_range' }));
  });

  it('moves focusedIndex with ArrowLeft and ArrowRight clamped to timeline bounds', () => {
    const slots = buildTimelineSlots(EMPTY_BLOCKS);
    const onCommit = vi.fn<(range: TimeRange) => void>();
    const preventDefault = vi.fn();

    const drag = useTimelineDrag({
      slots,
      blocks: EMPTY_BLOCKS,
      onCommit,
    });

    expect(drag.focusedIndex.value).toBe(0);

    drag.handleKeydown({ key: 'ArrowLeft', preventDefault });
    expect(drag.focusedIndex.value).toBe(0);
    expect(preventDefault).toHaveBeenCalledTimes(1);

    drag.handleKeydown({ key: 'ArrowRight', preventDefault });
    drag.handleKeydown({ key: 'ArrowRight', preventDefault });
    expect(drag.focusedIndex.value).toBe(2);

    drag.setFocusedIndex(slots.length - 1);
    drag.handleKeydown({ key: 'ArrowRight', preventDefault });
    expect(drag.focusedIndex.value).toBe(slots.length - 1);
  });

  it('selects a 60-minute range with Enter or Space and extends/shrinks with Shift+Arrow', () => {
    const slots = buildTimelineSlots(EMPTY_BLOCKS);
    const selectedRange = ref<TimeRange | null>(null);
    const onCommit = vi.fn<(range: TimeRange) => void>((range) => {
      selectedRange.value = range;
    });

    const drag = useTimelineDrag({
      slots,
      blocks: EMPTY_BLOCKS,
      selectedRange,
      onCommit,
    });

    // Focus slot 4 (11:00-11:30) and press Enter -> selects 11:00-12:00 (660-720)
    drag.setFocusedIndex(4);
    drag.handleKeydown({ key: 'Enter' });
    expect(selectedRange.value).toEqual({ startMinutes: 660, endMinutes: 720 });

    // Shift+ArrowRight extends end by 30m -> 11:00-12:30 (660-750)
    drag.handleKeydown({ key: 'ArrowRight', shiftKey: true });
    expect(selectedRange.value).toEqual({ startMinutes: 660, endMinutes: 750 });

    // Shift+ArrowLeft shrinks end by 30m -> 11:00-12:00 (660-720)
    drag.handleKeydown({ key: 'ArrowLeft', shiftKey: true });
    expect(selectedRange.value).toEqual({ startMinutes: 660, endMinutes: 720 });

    // Space on slot 10 (14:00-14:30) -> selects 14:00-15:00 (840-900)
    drag.setFocusedIndex(10);
    drag.handleKeydown({ key: ' ' });
    expect(selectedRange.value).toEqual({ startMinutes: 840, endMinutes: 900 });
  });

  it('reports conflict when Shift+ArrowRight hits a booking or buffer', () => {
    const slots = buildTimelineSlots(SCHEDULE_WITH_BLOCKS);
    // 09:00-10:30 (540-630) is valid; extending to 11:00 (660) hits the 30m buffer before 11:00 booking
    const selectedRange = ref<TimeRange | null>({ startMinutes: 540, endMinutes: 630 });
    const onCommit = vi.fn<(range: TimeRange) => void>((range) => {
      selectedRange.value = range;
    });
    const onConflict = vi.fn<(conflict: SlotConflict) => void>();

    const drag = useTimelineDrag({
      slots,
      blocks: SCHEDULE_WITH_BLOCKS,
      selectedRange,
      onCommit,
      onConflict,
    });

    drag.handleKeydown({ key: 'ArrowRight', shiftKey: true });
    expect(onCommit).not.toHaveBeenCalled();
    expect(onConflict).toHaveBeenCalledWith(expect.objectContaining({ reason: 'buffer' }));
    expect(selectedRange.value).toEqual({ startMinutes: 540, endMinutes: 630 });
  });

  it('cancels an active drag or clears selection on Escape', () => {
    const slots = buildTimelineSlots(EMPTY_BLOCKS);
    const onCommit = vi.fn<(range: TimeRange) => void>();
    const onClear = vi.fn();

    const drag = useTimelineDrag({
      slots,
      blocks: EMPTY_BLOCKS,
      onCommit,
      onClear,
    });

    drag.startDrag(2);
    drag.updateDrag(4);
    drag.handleKeydown({ key: 'Escape' });
    expect(drag.isDragging.value).toBe(false);
    expect(drag.previewRange.value).toBeNull();
    expect(onClear).not.toHaveBeenCalled();

    drag.handleKeydown({ key: 'Escape' });
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
