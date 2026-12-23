import { describe, expect, it } from 'vitest';
import { calculateBookingTotal, formatPriceCents } from '#shared/domain/pricing';

describe('shared/domain/pricing', () => {
  describe('calculateBookingTotal', () => {
    it('calculates studio subtotal for whole and half hours without gear', () => {
      expect(
        calculateBookingTotal({
          hourlyRateCents: 6500,
          durationMinutes: 90,
        }),
      ).toEqual({
        durationMinutes: 90,
        studioSubtotalCents: 9750,
        gearSubtotalCents: 0,
        totalCents: 9750,
        gearLines: [],
      });
    });

    it('calculates flat and hourly gear items, rounds odd cents, and omits zero-quantity items', () => {
      expect(
        calculateBookingTotal({
          hourlyRateCents: 9999,
          durationMinutes: 90,
          gearItems: [
            {
              id: 'gear-sm7b',
              name: 'Shure SM7B',
              priceCents: 1500,
              billingUnit: 'flat',
              quantity: 2,
            },
            {
              id: 'gear-engineer',
              name: 'Audio Engineer',
              priceCents: 7500,
              billingUnit: 'hourly',
              quantity: 1,
            },
            {
              id: 'gear-u87',
              name: 'Neumann U87 Ai',
              priceCents: 4500,
              billingUnit: 'flat',
              quantity: 0,
            },
          ],
        }),
      ).toEqual({
        durationMinutes: 90,
        studioSubtotalCents: 14999,
        gearSubtotalCents: 14250,
        totalCents: 29249,
        gearLines: [
          {
            id: 'gear-sm7b',
            name: 'Shure SM7B',
            priceCents: 1500,
            billingUnit: 'flat',
            quantity: 2,
            subtotalCents: 3000,
          },
          {
            id: 'gear-engineer',
            name: 'Audio Engineer',
            priceCents: 7500,
            billingUnit: 'hourly',
            quantity: 1,
            subtotalCents: 11250,
          },
        ],
      });
    });

    it('throws RangeError for non-integer, negative, zero-duration, or non-finite inputs', () => {
      expect(() => calculateBookingTotal({ hourlyRateCents: 6500, durationMinutes: 0 })).toThrow(
        RangeError,
      );
      expect(() => calculateBookingTotal({ hourlyRateCents: 6500, durationMinutes: -30 })).toThrow(
        RangeError,
      );
      expect(() => calculateBookingTotal({ hourlyRateCents: 6500, durationMinutes: 60.5 })).toThrow(
        RangeError,
      );
      expect(() => calculateBookingTotal({ hourlyRateCents: -100, durationMinutes: 60 })).toThrow(
        RangeError,
      );
      expect(() =>
        calculateBookingTotal({ hourlyRateCents: Number.NaN, durationMinutes: 60 }),
      ).toThrow(RangeError);
      expect(() =>
        calculateBookingTotal({
          hourlyRateCents: 6500,
          durationMinutes: 60,
          gearItems: [
            {
              id: 'gear-bad-qty',
              name: 'Broken qty',
              priceCents: 1000,
              billingUnit: 'flat',
              quantity: -1,
            },
          ],
        }),
      ).toThrow(RangeError);
      expect(() =>
        calculateBookingTotal({
          hourlyRateCents: 6500,
          durationMinutes: 60,
          gearItems: [
            {
              id: 'gear-bad-price',
              name: 'Broken price',
              priceCents: 1000.5,
              billingUnit: 'flat',
              quantity: 1,
            },
          ],
        }),
      ).toThrow(RangeError);
    });
  });

  describe('formatPriceCents', () => {
    it('formats integer cents as USD currency strings', () => {
      expect(formatPriceCents(0)).toBe('$0.00');
      expect(formatPriceCents(6500)).toBe('$65.00');
      expect(formatPriceCents(9750)).toBe('$97.50');
      expect(formatPriceCents(125050)).toBe('$1,250.50');
      expect(formatPriceCents(-6500)).toBe('-$65.00');
    });

    it('throws RangeError for non-integer cents', () => {
      expect(() => formatPriceCents(65.5)).toThrow(RangeError);
      expect(() => formatPriceCents(Number.NaN)).toThrow(RangeError);
    });
  });
});
