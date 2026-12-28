import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { calculateBookingTotal } from '#shared/domain/pricing';
import { buildTimelineSlots, findRangeConflict } from '#shared/domain/slots';
import { isValidIsoDate } from '#shared/domain/time';
import type {
  BookingPriceBreakdown,
  BookingSetupDraft,
  PricingGearItem,
  ScheduleBlocks,
  SetupGearSelection,
  SlotConflict,
  TimeRange,
  TimelineSlot,
} from '#shared/types/booking';
import {
  DEFAULT_STUDIO,
  DEFAULT_STUDIO_SLUG,
  MOCK_GEAR,
  MOCK_STUDIOS,
  findMockGearById,
  findMockStudioBySlug,
  getDefaultBookingDate,
  getMockScheduleBlocks,
  type GearCatalogItem,
  type StudioCatalogItem,
} from '~/utils/mockStudioData';

export const useBookingDraftStore = defineStore('bookingDraft', () => {
  const studioSlug = ref<string>(DEFAULT_STUDIO_SLUG);
  const date = ref<string>(getDefaultBookingDate());
  const startMinutes = ref<number | null>(null);
  const endMinutes = ref<number | null>(null);
  const gearQuantities = ref<Record<string, number>>({});

  const studios = computed<readonly StudioCatalogItem[]>(() => MOCK_STUDIOS);
  const gearCatalog = computed<readonly GearCatalogItem[]>(() => MOCK_GEAR);

  const activeStudio = computed<StudioCatalogItem>(
    () => findMockStudioBySlug(studioSlug.value) ?? DEFAULT_STUDIO,
  );

  const scheduleBlocks = computed<ScheduleBlocks>(() =>
    getMockScheduleBlocks(activeStudio.value.slug),
  );

  const timelineSlots = computed<TimelineSlot[]>(() => buildTimelineSlots(scheduleBlocks.value));

  const selectedRange = computed<TimeRange | null>(() => {
    if (startMinutes.value === null || endMinutes.value === null) {
      return null;
    }

    return {
      startMinutes: startMinutes.value,
      endMinutes: endMinutes.value,
    };
  });

  const selectionConflict = computed<SlotConflict | null>(() => {
    if (!selectedRange.value) {
      return null;
    }

    return findRangeConflict(selectedRange.value, scheduleBlocks.value, {
      bufferMinutes: activeStudio.value.turnaroundMinutes,
    });
  });

  const hasValidSelection = computed<boolean>(
    () => selectedRange.value !== null && selectionConflict.value === null,
  );

  const selectedGearItems = computed<PricingGearItem[]>(() => {
    const items: PricingGearItem[] = [];

    for (const gear of MOCK_GEAR) {
      const quantity = gearQuantities.value[gear.id] ?? 0;
      if (quantity > 0) {
        items.push({
          id: gear.id,
          name: gear.name,
          priceCents: gear.priceCents,
          billingUnit: gear.billingUnit,
          quantity,
        });
      }
    }

    return items;
  });

  const selectedGearCount = computed<number>(() =>
    selectedGearItems.value.reduce((sum, item) => sum + item.quantity, 0),
  );

  const priceBreakdown = computed<BookingPriceBreakdown | null>(() => {
    const range = selectedRange.value;
    if (!range || range.endMinutes <= range.startMinutes) {
      return null;
    }

    return calculateBookingTotal({
      hourlyRateCents: activeStudio.value.hourlyRateCents,
      durationMinutes: range.endMinutes - range.startMinutes,
      gearItems: selectedGearItems.value,
    });
  });

  const setupDraft = computed<BookingSetupDraft>(() => {
    const gear: SetupGearSelection[] = Object.entries(gearQuantities.value)
      .filter(([, quantity]) => quantity > 0)
      .sort(([idA], [idB]) => (idA < idB ? -1 : 1))
      .map(([id, quantity]) => ({ id, quantity }));

    const draft: BookingSetupDraft = {
      studio: activeStudio.value.slug,
      date: date.value,
      gear,
    };

    if (selectedRange.value) {
      draft.startMinutes = selectedRange.value.startMinutes;
      draft.endMinutes = selectedRange.value.endMinutes;
    }

    return draft;
  });

  function clearTimeRange(): void {
    startMinutes.value = null;
    endMinutes.value = null;
  }

  function setStudio(slug: string): boolean {
    const target = findMockStudioBySlug(slug);
    if (!target) {
      return false;
    }

    if (studioSlug.value !== target.slug) {
      studioSlug.value = target.slug;
      clearTimeRange();
    }

    return true;
  }

  function setDate(isoDate: string): boolean {
    if (!isValidIsoDate(isoDate)) {
      return false;
    }

    if (date.value !== isoDate) {
      date.value = isoDate;
      clearTimeRange();
    }

    return true;
  }

  function setTimeRange(nextStart: number, nextEnd: number): void {
    startMinutes.value = nextStart;
    endMinutes.value = nextEnd;
  }

  function setGearQuantity(gearId: string, quantity: number): void {
    const item = findMockGearById(gearId);
    if (!item || !Number.isFinite(quantity)) {
      return;
    }

    const clamped = Math.max(0, Math.min(item.totalStock, Math.trunc(quantity)));
    if (clamped === 0) {
      gearQuantities.value = Object.fromEntries(
        Object.entries(gearQuantities.value).filter(([id]) => id !== gearId),
      );
      return;
    }

    gearQuantities.value = {
      ...gearQuantities.value,
      [gearId]: clamped,
    };
  }

  function incrementGear(gearId: string): void {
    const current = gearQuantities.value[gearId] ?? 0;
    setGearQuantity(gearId, current + 1);
  }

  function decrementGear(gearId: string): void {
    const current = gearQuantities.value[gearId] ?? 0;
    setGearQuantity(gearId, current - 1);
  }

  function applySetupDraft(draft: BookingSetupDraft): void {
    if (draft.studio) {
      const studio = findMockStudioBySlug(draft.studio);
      if (studio) {
        studioSlug.value = studio.slug;
      }
    }

    if (isValidIsoDate(draft.date)) {
      date.value = draft.date;
    }

    if (
      draft.startMinutes !== undefined &&
      draft.endMinutes !== undefined &&
      Number.isInteger(draft.startMinutes) &&
      Number.isInteger(draft.endMinutes) &&
      draft.startMinutes < draft.endMinutes
    ) {
      const candidate: TimeRange = {
        startMinutes: draft.startMinutes,
        endMinutes: draft.endMinutes,
      };
      const conflict = findRangeConflict(
        candidate,
        getMockScheduleBlocks(activeStudio.value.slug),
        { bufferMinutes: activeStudio.value.turnaroundMinutes },
      );

      if (conflict === null) {
        startMinutes.value = candidate.startMinutes;
        endMinutes.value = candidate.endMinutes;
      } else {
        clearTimeRange();
      }
    } else {
      clearTimeRange();
    }

    const nextGear: Record<string, number> = {};
    for (const entry of draft.gear) {
      const item = findMockGearById(entry.id);
      if (!item || !Number.isInteger(entry.quantity) || entry.quantity <= 0) {
        continue;
      }

      nextGear[item.id] = Math.min(item.totalStock, entry.quantity);
    }

    gearQuantities.value = nextGear;
  }

  function clearGear(): void {
    gearQuantities.value = {};
  }

  function resetDraft(): void {
    clearTimeRange();
    clearGear();
  }

  return {
    studioSlug,
    date,
    startMinutes,
    endMinutes,
    gearQuantities,
    studios,
    gearCatalog,
    activeStudio,
    scheduleBlocks,
    timelineSlots,
    selectedRange,
    selectionConflict,
    hasValidSelection,
    selectedGearItems,
    selectedGearCount,
    priceBreakdown,
    setupDraft,
    setStudio,
    setDate,
    setTimeRange,
    clearTimeRange,
    setGearQuantity,
    incrementGear,
    decrementGear,
    clearGear,
    applySetupDraft,
    resetDraft,
  };
});
