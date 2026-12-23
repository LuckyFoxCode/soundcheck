import { formatMinutesToTime } from '#shared/domain/time';
import type { BookingSetupDraft, SetupGearSelection, SetupQueryInput } from '#shared/types/booking';

const SLUG_PATTERN = /^[a-z0-9-]+$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^(\d{2}):(\d{2})$/;
const POSITIVE_INT_PATTERN = /^\d+$/;

function isValidSlug(value: string | undefined): value is string {
  return typeof value === 'string' && SLUG_PATTERN.test(value);
}

function isValidIsoDate(value: string | undefined): value is string {
  if (typeof value !== 'string') {
    return false;
  }

  const match = DATE_PATTERN.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function normalizeGear(items: readonly SetupGearSelection[]): SetupGearSelection[] {
  const totals = new Map<string, number>();

  for (const item of items) {
    if (!isValidSlug(item.id) || !Number.isInteger(item.quantity) || item.quantity <= 0) {
      continue;
    }

    totals.set(item.id, (totals.get(item.id) ?? 0) + item.quantity);
  }

  return Array.from(totals.entries())
    .sort(([idA], [idB]) => (idA < idB ? -1 : 1))
    .map(([id, quantity]) => ({ id, quantity }));
}

function isValidMinuteBound(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 24 * 60;
}

export function serializeSetupQuery(setup: BookingSetupDraft): Record<string, string> {
  const query: Record<string, string> = {};

  if (isValidSlug(setup.studio)) {
    query.studio = setup.studio;
  }

  if (isValidIsoDate(setup.date)) {
    query.date = setup.date;
  }

  if (
    isValidMinuteBound(setup.startMinutes) &&
    isValidMinuteBound(setup.endMinutes) &&
    setup.startMinutes < setup.endMinutes
  ) {
    query.start = formatMinutesToTime(setup.startMinutes);
    query.end = formatMinutesToTime(setup.endMinutes);
  }

  const gear = normalizeGear(setup.gear);
  if (gear.length > 0) {
    query.gear = gear.map((item) => `${item.id}:${item.quantity}`).join(',');
  }

  return query;
}

function firstParam(value: string | string[] | null | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : (value ?? undefined);
}

function parseTimeToMinutes(value: string | undefined): number | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const match = TIME_PATTERN.exec(value);
  if (!match) {
    return undefined;
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const total = hours * 60 + minutes;

  if (minutes >= 60 || total > 24 * 60) {
    return undefined;
  }

  return total;
}

function parseGearParam(raw: string | undefined): SetupGearSelection[] {
  if (!raw) {
    return [];
  }

  const parsed: SetupGearSelection[] = [];

  for (const entry of raw.split(',')) {
    const parts = entry.split(':');
    if (parts.length !== 2) {
      continue;
    }

    const [id, rawQuantity] = parts;
    if (!id || !rawQuantity || !POSITIVE_INT_PATTERN.test(rawQuantity)) {
      continue;
    }

    parsed.push({ id, quantity: Number(rawQuantity) });
  }

  return normalizeGear(parsed);
}

export function parseSetupQuery(query: SetupQueryInput): BookingSetupDraft {
  const studio = firstParam(query.studio);
  const date = firstParam(query.date);
  const startMinutes = parseTimeToMinutes(firstParam(query.start));
  const endMinutes = parseTimeToMinutes(firstParam(query.end));
  const gear = parseGearParam(firstParam(query.gear));

  const draft: BookingSetupDraft = { gear };

  if (isValidSlug(studio)) {
    draft.studio = studio;
  }

  if (isValidIsoDate(date)) {
    draft.date = date;
  }

  if (startMinutes !== undefined && endMinutes !== undefined && startMinutes < endMinutes) {
    draft.startMinutes = startMinutes;
    draft.endMinutes = endMinutes;
  }

  return draft;
}
