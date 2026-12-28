import { formatMinutesToTime } from '#shared/domain/time';
import type { SlotConflict, SlotStatus, TimeRange, TimelineSlot } from '#shared/types/booking';

export interface HourGroupEntry {
  slot: TimelineSlot;
  index: number;
}

export interface HourGroup {
  label: string;
  entries: HourGroupEntry[];
}

export interface SlotAriaLabelOptions {
  isSelected: boolean;
  isProjectedBuffer: boolean;
  bufferMinutes: number;
}

export interface SlotClassOptions {
  status: SlotStatus;
  inPreview: boolean;
  hasPreviewConflict: boolean;
  inCommitted: boolean;
  inProjectedBuffer: boolean;
  isFocused: boolean;
}

export const SLOT_STATUS_CLASSES: Record<SlotStatus, string> = {
  available:
    'hw-control-surface cursor-pointer border-grid-default bg-elevated hover:border-strong hover:bg-panel',
  booked: 'cursor-not-allowed border-led-busy/35 bg-led-busy-soft',
  buffer: 'cursor-not-allowed border-led-warn/35 bg-led-warn-soft',
  maintenance: 'cursor-not-allowed border-dashed border-grid-default bg-canvas/75',
};

export function groupSlotsByHour(slots: readonly TimelineSlot[]): HourGroup[] {
  const groups: HourGroup[] = [];

  for (let i = 0; i < slots.length; i += 2) {
    const first = slots[i];
    if (!first) {
      continue;
    }

    const entries: HourGroupEntry[] = [{ slot: first, index: i }];
    const second = slots[i + 1];
    if (second) {
      entries.push({ slot: second, index: i + 1 });
    }

    groups.push({
      label: formatMinutesToTime(first.startMinutes),
      entries,
    });
  }

  return groups;
}

export function formatSelectionSummary(range: TimeRange | null): string | null {
  if (!range) {
    return null;
  }

  const durationMinutes = range.endMinutes - range.startMinutes;
  const hours = durationMinutes / 60;
  const durationLabel = Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`;

  return `${formatMinutesToTime(range.startMinutes)}–${formatMinutesToTime(range.endMinutes)} · ${durationLabel}`;
}

export function getConflictMessage(
  conflict: SlotConflict | null,
  bufferMinutes: number,
): string | null {
  if (!conflict) {
    return null;
  }

  switch (conflict.reason) {
    case 'booking':
      return 'Overlaps an existing booking. Choose an open time block.';
    case 'buffer':
      return `Requires a ${bufferMinutes}-minute turnaround buffer around existing bookings. Pick an earlier end or later start.`;
    case 'maintenance':
      return 'Reserved for studio maintenance. Choose another open window.';
    case 'invalid_range':
    default:
      return 'Minimum session length is 1 hour within studio operating hours.';
  }
}

function getSlotStatusText(status: SlotStatus, bufferMinutes: number): string {
  switch (status) {
    case 'available':
      return 'available';
    case 'booked':
      return 'booked';
    case 'buffer':
      return `${bufferMinutes}-minute turnaround buffer`;
    case 'maintenance':
      return 'maintenance';
  }
}

export function getSlotAriaLabel(slot: TimelineSlot, options: SlotAriaLabelOptions): string {
  const start = formatMinutesToTime(slot.startMinutes);
  const end = formatMinutesToTime(slot.endMinutes);

  if (options.isSelected) {
    return `${start} to ${end}, selected`;
  }
  if (options.isProjectedBuffer) {
    return `${start} to ${end}, projected ${options.bufferMinutes}-minute turnaround buffer after selection`;
  }

  return `${start} to ${end}, ${getSlotStatusText(slot.status, options.bufferMinutes)}`;
}

export function getSlotClasses(options: SlotClassOptions): string[] {
  const classes: string[] = [
    'relative flex h-14 w-full items-center justify-center rounded-slot border transition-colors duration-150 select-none focus-visible:z-10',
  ];

  if (options.inPreview && options.hasPreviewConflict) {
    classes.push('cursor-not-allowed border-led-busy bg-led-busy-soft');
  } else if (options.inPreview) {
    classes.push('cursor-grabbing border-signal bg-signal-soft');
  } else if (options.inCommitted) {
    classes.push('hw-signal-surface cursor-pointer border-signal bg-signal text-signal-ink');
  } else if (options.inProjectedBuffer) {
    classes.push(
      'cursor-pointer border-dashed border-led-warn/60 bg-led-warn-soft/55 hover:border-strong hover:bg-panel',
    );
  } else {
    classes.push(SLOT_STATUS_CLASSES[options.status]);
  }

  if (options.isFocused && !options.inCommitted && !options.inPreview) {
    classes.push('ring-1 ring-inset ring-strong');
  }

  return classes;
}
