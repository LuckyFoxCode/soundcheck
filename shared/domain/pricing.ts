import type {
  BookingPriceBreakdown,
  BookingPriceInput,
  GearLinePrice,
} from '#shared/types/booking';

function assertNonNegativeInteger(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative integer`);
  }
}

export function calculateBookingTotal(input: BookingPriceInput): BookingPriceBreakdown {
  const { hourlyRateCents, durationMinutes, gearItems = [] } = input;

  assertNonNegativeInteger(hourlyRateCents, 'hourlyRateCents');
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) {
    throw new RangeError('durationMinutes must be a positive integer');
  }

  const studioSubtotalCents = Math.round((hourlyRateCents * durationMinutes) / 60);
  const gearLines: GearLinePrice[] = [];
  let gearSubtotalCents = 0;

  for (const item of gearItems) {
    assertNonNegativeInteger(item.priceCents, 'priceCents');
    assertNonNegativeInteger(item.quantity, 'quantity');

    if (item.quantity === 0) {
      continue;
    }

    const subtotalCents =
      item.billingUnit === 'hourly'
        ? Math.round((item.priceCents * item.quantity * durationMinutes) / 60)
        : item.priceCents * item.quantity;

    gearLines.push({ ...item, subtotalCents });
    gearSubtotalCents += subtotalCents;
  }

  return {
    durationMinutes,
    studioSubtotalCents,
    gearSubtotalCents,
    totalCents: studioSubtotalCents + gearSubtotalCents,
    gearLines,
  };
}

const USD_FORMATTER = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export function formatPriceCents(cents: number): string {
  if (!Number.isInteger(cents)) {
    throw new RangeError('cents must be an integer');
  }

  return USD_FORMATTER.format(cents / 100);
}
