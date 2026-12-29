import { describe, expect, it } from 'vitest';
import { calculateAvailableGearStock, findGearStockShortages } from '#shared/domain/gear-stock';
import type { GearStockReservation, GearStockUsage } from '#shared/types/booking';

describe('shared/domain/gear-stock', () => {
  describe('calculateAvailableGearStock', () => {
    it('returns full stock when there are no overlapping reservations', () => {
      expect(calculateAvailableGearStock(2, { startMinutes: 600, endMinutes: 720 }, [])).toBe(2);
    });

    it('treats turnaround buffers as occupied and allows exact back-to-back handoff', () => {
      // 13:30-15:30 + 30m buffer occupies [810, 960)
      const usages: GearStockUsage[] = [
        { startMinutes: 810, endMinutes: 930, bufferMinutes: 30, status: 'pending', quantity: 1 },
      ];

      // 16:00-18:30 + 30m buffer is [960, 1140) -> touches at 960, zero conflict
      expect(calculateAvailableGearStock(1, { startMinutes: 960, endMinutes: 1110 }, usages)).toBe(
        1,
      );

      // 15:30-16:30 + 30m buffer is [930, 1020) -> overlaps buffer [930, 960)
      expect(calculateAvailableGearStock(1, { startMinutes: 930, endMinutes: 990 }, usages)).toBe(
        0,
      );

      // Candidate trailing buffer [780, 810) touches existing start 810 -> zero conflict
      expect(calculateAvailableGearStock(1, { startMinutes: 690, endMinutes: 780 }, usages)).toBe(
        1,
      );

      // Candidate trailing buffer [810, 840) overlaps existing start 810 -> conflict
      expect(calculateAvailableGearStock(1, { startMinutes: 720, endMinutes: 810 }, usages)).toBe(
        0,
      );
    });

    it('uses peak concurrent usage instead of summing sequential reservations inside a wide window', () => {
      const usages: GearStockUsage[] = [
        // 10:00-11:00 + 30m buffer = [600, 690)
        { startMinutes: 600, endMinutes: 660, bufferMinutes: 30, status: 'confirmed', quantity: 1 },
        // 11:30-12:30 + 30m buffer = [690, 780)
        { startMinutes: 690, endMinutes: 750, bufferMinutes: 30, status: 'confirmed', quantity: 1 },
      ];

      // Wide candidate 09:30-13:00 overlaps both sequentially, but never simultaneously
      expect(calculateAvailableGearStock(2, { startMinutes: 570, endMinutes: 780 }, usages)).toBe(
        1,
      );
    });

    it('sums genuinely overlapping reservations, ignores cancelled or zero-quantity entries, and clamps at zero', () => {
      const usages: GearStockUsage[] = [
        { startMinutes: 600, endMinutes: 720, bufferMinutes: 30, status: 'confirmed', quantity: 2 },
        { startMinutes: 660, endMinutes: 780, bufferMinutes: 30, status: 'pending', quantity: 2 },
        { startMinutes: 600, endMinutes: 780, bufferMinutes: 30, status: 'cancelled', quantity: 5 },
        { startMinutes: 600, endMinutes: 780, bufferMinutes: 30, status: 'confirmed', quantity: 0 },
      ];

      expect(calculateAvailableGearStock(3, { startMinutes: 660, endMinutes: 720 }, usages)).toBe(
        0,
      );
      expect(calculateAvailableGearStock(6, { startMinutes: 660, endMinutes: 720 }, usages)).toBe(
        2,
      );
    });

    it('supports custom candidate bufferMinutes and rejects invalid numeric inputs', () => {
      const usages: GearStockUsage[] = [
        { startMinutes: 720, endMinutes: 780, bufferMinutes: 0, status: 'confirmed', quantity: 1 },
      ];
      expect(
        calculateAvailableGearStock(1, { startMinutes: 660, endMinutes: 720 }, usages, 0),
      ).toBe(1);

      expect(() =>
        calculateAvailableGearStock(-1, { startMinutes: 600, endMinutes: 660 }, []),
      ).toThrow(RangeError);
      expect(() =>
        calculateAvailableGearStock(1, { startMinutes: 660, endMinutes: 660 }, []),
      ).toThrow(RangeError);
      expect(() =>
        calculateAvailableGearStock(1, { startMinutes: 600, endMinutes: 660 }, [], -10),
      ).toThrow(RangeError);
    });
  });

  describe('findGearStockShortages', () => {
    it('reports only items where requested quantity exceeds available concurrent stock', () => {
      const stockByGearId = new Map<string, number>([
        ['gear-sm7b', 6],
        ['gear-u87', 2],
        ['gear-engineer', 2],
      ]);

      const reservations: GearStockReservation[] = [
        {
          startMinutes: 600,
          endMinutes: 720,
          bufferMinutes: 30,
          status: 'confirmed',
          gearItems: [
            { gearItemId: 'gear-sm7b', quantity: 3 },
            { gearItemId: 'gear-u87', quantity: 2 },
          ],
        },
        {
          startMinutes: 660,
          endMinutes: 780,
          bufferMinutes: 30,
          status: 'cancelled',
          gearItems: [{ gearItemId: 'gear-engineer', quantity: 2 }],
        },
      ];

      const shortages = findGearStockShortages(
        stockByGearId,
        [
          { gearItemId: 'gear-sm7b', quantity: 3 },
          { gearItemId: 'gear-u87', quantity: 1 },
          { gearItemId: 'gear-engineer', quantity: 2 },
          { gearItemId: 'gear-missing', quantity: 1 },
          { gearItemId: 'gear-sm7b', quantity: 0 },
        ],
        { startMinutes: 660, endMinutes: 780 },
        reservations,
      );

      expect(shortages).toEqual([
        { gearItemId: 'gear-u87', requested: 1, available: 0, totalStock: 2 },
        { gearItemId: 'gear-missing', requested: 1, available: 0, totalStock: 0 },
      ]);
    });
  });
});
