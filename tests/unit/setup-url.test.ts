import { describe, expect, it } from 'vitest';
import { parseSetupQuery, serializeSetupQuery } from '#shared/domain/setup-url';

describe('shared/domain/setup-url', () => {
  describe('serializeSetupQuery', () => {
    it('serializes a full setup into readable, deterministically sorted query params', () => {
      expect(
        serializeSetupQuery({
          studio: 'podcast-lab-b',
          date: '2026-12-25',
          startMinutes: 600,
          endMinutes: 750,
          gear: [
            { id: 'shure-sm7b', quantity: 2 },
            { id: 'dedicated-audio-engineer', quantity: 1 },
          ],
        }),
      ).toEqual({
        studio: 'podcast-lab-b',
        date: '2026-12-25',
        start: '10:00',
        end: '12:30',
        gear: 'dedicated-audio-engineer:1,shure-sm7b:2',
      });
    });

    it('merges duplicate gear IDs, omits zero/invalid entries, and drops incomplete time pairs', () => {
      expect(
        serializeSetupQuery({
          studio: 'vocal-booth-a',
          date: '2026-02-31',
          startMinutes: 600,
          gear: [
            { id: 'shure-sm7b', quantity: 1 },
            { id: 'shure-sm7b', quantity: 2 },
            { id: 'neumann-u87-ai', quantity: 0 },
            { id: 'bad id!', quantity: 3 },
          ],
        }),
      ).toEqual({
        studio: 'vocal-booth-a',
        gear: 'shure-sm7b:3',
      });
    });

    it('returns an empty object for an empty or fully invalid setup', () => {
      expect(
        serializeSetupQuery({
          studio: 'Invalid Slug',
          startMinutes: 720,
          endMinutes: 600,
          gear: [{ id: 'shure-sm7b', quantity: -1 }],
        }),
      ).toEqual({});
    });
  });

  describe('parseSetupQuery', () => {
    it('restores a valid setup from query params and supports array values', () => {
      expect(
        parseSetupQuery({
          studio: ['podcast-lab-b', 'vocal-booth-a'],
          date: '2026-12-25',
          start: '10:00',
          end: '12:30',
          gear: 'shure-sm7b:2,dedicated-audio-engineer:1,shure-sm7b:1',
        }),
      ).toEqual({
        studio: 'podcast-lab-b',
        date: '2026-12-25',
        startMinutes: 600,
        endMinutes: 750,
        gear: [
          { id: 'dedicated-audio-engineer', quantity: 1 },
          { id: 'shure-sm7b', quantity: 3 },
        ],
      });
    });

    it('ignores malformed, inverted, incomplete, or empty query values safely', () => {
      expect(
        parseSetupQuery({
          studio: '<script>',
          date: 'not-a-date',
          start: '24:30',
          end: '25:00',
          gear: 'bad,shure-sm7b:0,sony-fx3:-1,neumann:1.5,a:1:2,UPPER:2,sony-fx3-4k-cam:1',
        }),
      ).toEqual({
        gear: [{ id: 'sony-fx3-4k-cam', quantity: 1 }],
      });

      expect(
        parseSetupQuery({
          date: '2026-02-31',
          start: '12:00',
          end: '10:00',
        }),
      ).toEqual({ gear: [] });

      expect(
        parseSetupQuery({
          start: 'abc',
          end: '12:00',
        }),
      ).toEqual({ gear: [] });

      expect(
        parseSetupQuery({
          start: '10:00',
          end: null,
        }),
      ).toEqual({ gear: [] });

      expect(parseSetupQuery({})).toEqual({ gear: [] });
    });

    it('accepts 24:00 as a valid end boundary', () => {
      expect(
        parseSetupQuery({
          start: '22:00',
          end: '24:00',
        }),
      ).toEqual({
        startMinutes: 1320,
        endMinutes: 1440,
        gear: [],
      });
    });
  });
});
