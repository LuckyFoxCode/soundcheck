import { TURNAROUND_BUFFER_MINUTES } from '#shared/domain/time';
import type {
  GearStockReservation,
  GearStockShortage,
  GearStockUsage,
  TimeRange,
} from '#shared/types/booking';

interface SweepEvent {
  at: number;
  delta: number;
}

function assertNonNegativeInteger(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative integer`);
  }
}

export function calculateAvailableGearStock(
  totalStock: number,
  candidate: TimeRange,
  usages: readonly GearStockUsage[],
  candidateBufferMinutes: number = TURNAROUND_BUFFER_MINUTES,
): number {
  assertNonNegativeInteger(totalStock, 'totalStock');
  assertNonNegativeInteger(candidateBufferMinutes, 'candidateBufferMinutes');

  if (
    !Number.isInteger(candidate.startMinutes) ||
    !Number.isInteger(candidate.endMinutes) ||
    candidate.endMinutes <= candidate.startMinutes
  ) {
    throw new RangeError('candidate range must have integer startMinutes < endMinutes');
  }

  const windowStart = candidate.startMinutes;
  const windowEnd = candidate.endMinutes + candidateBufferMinutes;
  const events: SweepEvent[] = [];

  for (const usage of usages) {
    if (usage.status === 'cancelled' || usage.quantity <= 0) {
      continue;
    }

    const usageStart = usage.startMinutes;
    const usageEnd = usage.endMinutes + usage.bufferMinutes;
    const overlapStart = Math.max(windowStart, usageStart);
    const overlapEnd = Math.min(windowEnd, usageEnd);

    if (overlapStart < overlapEnd) {
      events.push({ at: overlapStart, delta: usage.quantity });
      events.push({ at: overlapEnd, delta: -usage.quantity });
    }
  }

  // Release stock before acquiring at the same boundary to honor half-open [start, end) windows.
  events.sort((a, b) => a.at - b.at || a.delta - b.delta);

  let currentUsed = 0;
  let peakUsed = 0;

  for (const event of events) {
    currentUsed += event.delta;
    if (currentUsed > peakUsed) {
      peakUsed = currentUsed;
    }
  }

  return Math.max(0, totalStock - peakUsed);
}

export function findGearStockShortages(
  totalStockByGearId: ReadonlyMap<string, number>,
  requestedItems: readonly { gearItemId: string; quantity: number }[],
  candidate: TimeRange,
  reservations: readonly GearStockReservation[],
  candidateBufferMinutes: number = TURNAROUND_BUFFER_MINUTES,
): GearStockShortage[] {
  const shortages: GearStockShortage[] = [];

  for (const requestedItem of requestedItems) {
    if (requestedItem.quantity <= 0) {
      continue;
    }

    const totalStock = totalStockByGearId.get(requestedItem.gearItemId) ?? 0;
    const usages: GearStockUsage[] = [];

    for (const reservation of reservations) {
      for (const entry of reservation.gearItems) {
        if (entry.gearItemId === requestedItem.gearItemId) {
          usages.push({
            startMinutes: reservation.startMinutes,
            endMinutes: reservation.endMinutes,
            bufferMinutes: reservation.bufferMinutes,
            status: reservation.status,
            quantity: entry.quantity,
          });
        }
      }
    }

    const available = calculateAvailableGearStock(
      totalStock,
      candidate,
      usages,
      candidateBufferMinutes,
    );

    if (requestedItem.quantity > available) {
      shortages.push({
        gearItemId: requestedItem.gearItemId,
        requested: requestedItem.quantity,
        available,
        totalStock,
      });
    }
  }

  return shortages;
}
