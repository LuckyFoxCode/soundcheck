<script setup lang="ts">
import { computed } from 'vue';
import type { LocationQuery, LocationQueryRaw, LocationQueryValue } from 'vue-router';
import { useHead, useRoute, useRouter } from '#imports';
import { formatPriceCents } from '#shared/domain/pricing';
import { buildTimelineSlots } from '#shared/domain/slots';
import HwButton from '~/components/ui/HwButton.vue';
import HwLed from '~/components/ui/HwLed.vue';
import HwPanel from '~/components/ui/HwPanel.vue';
import { useAudioSfx } from '~/composables/useAudioSfx';
import {
  MOCK_STUDIOS,
  getMockScheduleBlocks,
  type StudioCatalogItem,
  type StudioFormat,
} from '~/utils/mockStudioData';

useHead({
  title: 'Studios — SOUNDCHECK',
});

type FormatFilter = 'all' | StudioFormat;

interface StudioFilters {
  format: FormatFilter;
  capacity: number | null;
  maxRate: number | null;
}

const FORMAT_OPTIONS: readonly { value: FormatFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'vocal', label: 'Vocal' },
  { value: 'podcast', label: 'Podcast' },
  { value: 'video', label: 'Video' },
];

const CAPACITY_OPTIONS: readonly { value: number | null; label: string }[] = [
  { value: null, label: 'Any' },
  { value: 2, label: '2+' },
  { value: 4, label: '4+' },
  { value: 6, label: '6+' },
];

const MAX_RATE_OPTIONS: readonly { value: number | null; label: string }[] = [
  { value: null, label: 'Any' },
  { value: 75, label: '≤ $75' },
  { value: 100, label: '≤ $100' },
  { value: 160, label: '≤ $160' },
];

const FILTER_QUERY_KEY_SET: ReadonlySet<string> = new Set(['format', 'capacity', 'maxRate']);
const VALID_FORMATS = new Set<FormatFilter>(FORMAT_OPTIONS.map((option) => option.value));
const VALID_CAPACITIES = new Set<number>(
  CAPACITY_OPTIONS.flatMap((option) => (option.value === null ? [] : [option.value])),
);
const VALID_MAX_RATES = new Set<number>(
  MAX_RATE_OPTIONS.flatMap((option) => (option.value === null ? [] : [option.value])),
);
const FORMAT_LABELS = Object.fromEntries(
  FORMAT_OPTIONS.filter(
    (option): option is { value: StudioFormat; label: string } => option.value !== 'all',
  ).map((option) => [option.value, option.label]),
) as Record<StudioFormat, string>;

const route = useRoute();
const router = useRouter();
const { playClick } = useAudioSfx();

function readFirstQueryValue(
  value: LocationQueryValue | LocationQueryValue[] | undefined,
): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === 'string' ? first : undefined;
}

function parseFormat(raw: string | undefined): FormatFilter {
  if (raw && VALID_FORMATS.has(raw as FormatFilter)) {
    return raw as FormatFilter;
  }
  return 'all';
}

function parseAllowlistedInt(raw: string | undefined, allowed: ReadonlySet<number>): number | null {
  if (!raw || !/^\d+$/.test(raw)) {
    return null;
  }
  const parsed = Number(raw);
  return allowed.has(parsed) ? parsed : null;
}

function parseFilters(query: LocationQuery): StudioFilters {
  return {
    format: parseFormat(readFirstQueryValue(query.format)),
    capacity: parseAllowlistedInt(readFirstQueryValue(query.capacity), VALID_CAPACITIES),
    maxRate: parseAllowlistedInt(readFirstQueryValue(query.maxRate), VALID_MAX_RATES),
  };
}

const filters = computed<StudioFilters>(() => parseFilters(route.query));

const hasActiveFilters = computed<boolean>(
  () =>
    filters.value.format !== 'all' ||
    filters.value.capacity !== null ||
    filters.value.maxRate !== null,
);

const activeStudios = computed<readonly StudioCatalogItem[]>(() =>
  MOCK_STUDIOS.filter((studio) => studio.isActive),
);

const openMinutesBySlug = computed<Record<string, number>>(() => {
  const map: Record<string, number> = {};
  for (const studio of activeStudios.value) {
    const slots = buildTimelineSlots(getMockScheduleBlocks(studio.slug));
    map[studio.slug] = slots.reduce(
      (sum, slot) =>
        slot.status === 'available' ? sum + (slot.endMinutes - slot.startMinutes) : sum,
      0,
    );
  }
  return map;
});

const filteredStudios = computed<StudioCatalogItem[]>(() =>
  activeStudios.value.filter((studio) => {
    if (filters.value.format !== 'all' && studio.format !== filters.value.format) {
      return false;
    }
    if (filters.value.capacity !== null && studio.capacity < filters.value.capacity) {
      return false;
    }
    if (filters.value.maxRate !== null && studio.hourlyRateCents > filters.value.maxRate * 100) {
      return false;
    }
    return true;
  }),
);

const matchSummary = computed<string>(() => {
  const total = activeStudios.value.length;
  const matched = filteredStudios.value.length;
  if (matched === 0) {
    return `0 of ${total} rooms match`;
  }
  if (matched === total) {
    return `${total} ${total === 1 ? 'room' : 'rooms'} available`;
  }
  return `${matched} of ${total} rooms match`;
});

function formatOpenHours(slug: string): string {
  const minutes = openMinutesBySlug.value[slug] ?? 0;
  if (minutes <= 0) {
    return 'Full';
  }
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`;
}

function getOpenMinutes(slug: string): number {
  return openMinutesBySlug.value[slug] ?? 0;
}

function getBookRoute(slug: string): { path: string; query: { studio: string } } {
  return {
    path: '/book',
    query: { studio: slug },
  };
}

function updateFilters(patch: Partial<StudioFilters>): void {
  const next: StudioFilters = {
    ...filters.value,
    ...patch,
  };

  if (
    next.format === filters.value.format &&
    next.capacity === filters.value.capacity &&
    next.maxRate === filters.value.maxRate
  ) {
    return;
  }

  playClick();

  const query: LocationQueryRaw = Object.fromEntries(
    Object.entries(route.query).filter(([key]) => !FILTER_QUERY_KEY_SET.has(key)),
  );

  if (next.format !== 'all') {
    query.format = next.format;
  }
  if (next.capacity !== null) {
    query.capacity = String(next.capacity);
  }
  if (next.maxRate !== null) {
    query.maxRate = String(next.maxRate);
  }

  void router.replace({ query });
}

function resetFilters(): void {
  updateFilters({
    format: 'all',
    capacity: null,
    maxRate: null,
  });
}

function filterPillClasses(isActive: boolean, isNarrowing: boolean): string[] {
  const classes = [
    'min-h-7 cursor-pointer rounded-pill border px-3 text-xs font-medium whitespace-nowrap transition-all duration-150 select-none',
  ];

  if (isActive && isNarrowing) {
    classes.push('hw-thumb-surface border-signal/45 bg-elevated text-ink');
  } else if (isActive) {
    classes.push('hw-thumb-surface border-transparent bg-elevated text-ink');
  } else {
    classes.push('border-transparent text-ink-secondary hover:text-ink');
  }

  return classes;
}
</script>

<template>
  <main
    id="main-content"
    class="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"
  >
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <h1 class="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Studio Catalog</h1>
        <p class="max-w-2xl text-sm text-ink-secondary">
          Arts District, Los Angeles · Compare acoustics, capacity, and hourly rates.
        </p>
      </div>

      <div
        role="status"
        aria-live="polite"
        class="inline-flex shrink-0 items-center gap-2 rounded-pill border border-grid bg-panel px-3 py-1.5"
      >
        <HwLed
          :status="filteredStudios.length > 0 ? 'ok' : 'idle'"
          size="sm"
        />
        <span class="font-mono text-xs font-medium text-ink-secondary tabular-nums">
          {{ matchSummary }}
        </span>
      </div>
    </div>

    <HwPanel
      surface="panel"
      :padded="true"
    >
      <div class="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div class="space-y-2">
          <p
            id="filter-format-label"
            class="text-xs font-medium text-ink-secondary"
          >
            Format
          </p>
          <div
            role="group"
            aria-labelledby="filter-format-label"
            class="hw-well-surface inline-flex flex-wrap items-center gap-1 rounded-pill border border-grid bg-recessed p-1"
          >
            <button
              v-for="option in FORMAT_OPTIONS"
              :key="option.value"
              type="button"
              :aria-pressed="filters.format === option.value"
              :class="filterPillClasses(filters.format === option.value, option.value !== 'all')"
              @click="updateFilters({ format: option.value })"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <div class="space-y-2">
          <p
            id="filter-capacity-label"
            class="text-xs font-medium text-ink-secondary"
          >
            Min capacity
          </p>
          <div
            role="group"
            aria-labelledby="filter-capacity-label"
            class="hw-well-surface inline-flex flex-wrap items-center gap-1 rounded-pill border border-grid bg-recessed p-1"
          >
            <button
              v-for="option in CAPACITY_OPTIONS"
              :key="option.label"
              type="button"
              :aria-pressed="filters.capacity === option.value"
              :class="[
                ...filterPillClasses(filters.capacity === option.value, option.value !== null),
                option.value !== null && 'font-mono tabular-nums',
              ]"
              @click="updateFilters({ capacity: option.value })"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <div class="space-y-2">
          <p
            id="filter-rate-label"
            class="text-xs font-medium text-ink-secondary"
          >
            Max rate / hr
          </p>
          <div
            role="group"
            aria-labelledby="filter-rate-label"
            class="hw-well-surface inline-flex flex-wrap items-center gap-1 rounded-pill border border-grid bg-recessed p-1"
          >
            <button
              v-for="option in MAX_RATE_OPTIONS"
              :key="option.label"
              type="button"
              :aria-pressed="filters.maxRate === option.value"
              :class="[
                ...filterPillClasses(filters.maxRate === option.value, option.value !== null),
                option.value !== null && 'font-mono tabular-nums',
              ]"
              @click="updateFilters({ maxRate: option.value })"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <div
          v-if="hasActiveFilters"
          class="flex shrink-0 items-center self-end sm:ml-auto"
        >
          <HwButton
            variant="default"
            size="sm"
            pill
            sfx="none"
            class="h-9.5 px-3.5 whitespace-nowrap"
            @click="resetFilters"
          >
            <svg
              class="size-3.5 shrink-0"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9L2.5 5.7" />
              <path d="M2.5 2.8v2.9h2.9" />
            </svg>
            <span>Reset filters</span>
          </HwButton>
        </div>
      </div>
    </HwPanel>

    <section
      v-if="filteredStudios.length > 0"
      aria-label="Available studio rooms"
      class="grid gap-5 md:grid-cols-2 lg:grid-cols-3"
    >
      <HwPanel
        v-for="studio in filteredStudios"
        :key="studio.id"
        as="article"
        surface="panel"
        border="subtle"
        :padded="false"
        class="flex h-full flex-col transition-colors duration-150 hover:border-grid-default"
      >
        <div class="flex flex-1 flex-col gap-5 p-5 sm:p-6">
          <div class="flex items-center justify-between gap-3">
            <span
              class="rounded-pill border border-grid bg-recessed px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary"
            >
              {{ FORMAT_LABELS[studio.format] }}
            </span>

            <HwLed
              :status="getOpenMinutes(studio.slug) > 0 ? 'ok' : 'busy'"
              size="sm"
              :label="getOpenMinutes(studio.slug) > 0 ? 'Open today' : 'Fully booked'"
              show-label
            />
          </div>

          <div class="space-y-1.5">
            <h2 class="text-lg font-semibold tracking-tight text-ink">
              {{ studio.name }}
            </h2>
            <p class="text-xs font-medium text-ink-muted">
              {{ studio.subtitle }}
            </p>
            <p class="pt-1 text-sm leading-relaxed text-ink-secondary">
              {{ studio.description }}
            </p>
          </div>

          <dl class="mt-auto grid grid-cols-3 gap-3 border-t border-grid pt-4">
            <div>
              <dt class="text-[11px] text-ink-muted">Capacity</dt>
              <dd class="mt-1 font-mono text-sm font-medium text-ink tabular-nums">
                Up to {{ studio.capacity }}
              </dd>
            </div>
            <div>
              <dt class="text-[11px] text-ink-muted">Buffer</dt>
              <dd class="mt-1 font-mono text-sm font-medium text-ink tabular-nums">
                {{ studio.turnaroundMinutes }}m
              </dd>
            </div>
            <div>
              <dt class="text-[11px] text-ink-muted">Open today</dt>
              <dd class="mt-1 font-mono text-sm font-medium text-ink tabular-nums">
                {{ formatOpenHours(studio.slug) }}
              </dd>
            </div>
          </dl>

          <ul
            class="flex flex-wrap gap-1.5"
            :aria-label="`${studio.name} included features`"
          >
            <li
              v-for="feature in studio.features"
              :key="feature"
              class="rounded-pill border border-grid bg-elevated px-2.5 py-0.5 text-[11px] text-ink-secondary"
            >
              {{ feature }}
            </li>
          </ul>
        </div>

        <template #footer>
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-baseline gap-1 font-mono tabular-nums">
              <span class="text-lg font-semibold text-ink">
                {{ formatPriceCents(studio.hourlyRateCents) }}
              </span>
              <span class="text-xs text-ink-muted">/hr</span>
            </div>

            <NuxtLink
              :to="getBookRoute(studio.slug)"
              class="hw-signal-surface inline-flex min-h-10 items-center justify-center gap-1.5 rounded-control bg-signal px-5 text-sm font-semibold tracking-[-0.01em] text-signal-ink transition-all duration-150 ease-out select-none hover:bg-signal-hover active:translate-y-px"
              @click="playClick()"
            >
              <span>Book room</span>
              <svg
                class="size-3.5 shrink-0"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M3.5 8h9" />
                <path d="M8.5 4l4 4-4 4" />
              </svg>
            </NuxtLink>
          </div>
        </template>
      </HwPanel>
    </section>

    <HwPanel
      v-else
      surface="recessed"
      border="subtle"
    >
      <div class="flex flex-col items-center gap-3 py-8 text-center">
        <HwLed
          status="idle"
          size="md"
        />
        <h2 class="text-base font-semibold tracking-tight text-ink">
          No studios match these filters
        </h2>
        <p class="max-w-md text-sm text-ink-secondary">
          Try raising the maximum hourly rate, lowering the minimum capacity, or viewing all studio
          formats.
        </p>
        <div class="pt-1">
          <HwButton
            variant="primary"
            size="sm"
            sfx="none"
            @click="resetFilters"
          >
            Reset filters
          </HwButton>
        </div>
      </div>
    </HwPanel>
  </main>
</template>
