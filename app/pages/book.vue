<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useHead } from '#imports';
import { formatPriceCents } from '#shared/domain/pricing';
import { formatMinutesToTime } from '#shared/domain/time';
import type { TimeRange } from '#shared/types/booking';
import BookingTimeline from '~/components/booking/BookingTimeline.vue';
import GearRack from '~/components/booking/GearRack.vue';
import HwButton from '~/components/ui/HwButton.vue';
import HwLed from '~/components/ui/HwLed.vue';
import HwPanel from '~/components/ui/HwPanel.vue';
import { useAudioSfx } from '~/composables/useAudioSfx';
import { useSetupUrlSync } from '~/composables/useSetupUrlSync';
import { useBookingDraftStore } from '~/stores/bookingDraft';

useHead({
  title: 'Book a Session — SOUNDCHECK',
});

const store = useBookingDraftStore();
const { copied, copyShareUrl } = useSetupUrlSync();
const { playRelay } = useAudioSfx();

const previewConfirmed = ref(false);

const durationMinutes = computed<number | null>(() => {
  const range = store.selectedRange;
  return range ? range.endMinutes - range.startMinutes : null;
});

const selectedWindowLabel = computed<string | null>(() => {
  const range = store.selectedRange;
  if (!range) {
    return null;
  }

  const hours = (range.endMinutes - range.startMinutes) / 60;
  const durationLabel = Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`;
  return `${formatMinutesToTime(range.startMinutes)}–${formatMinutesToTime(range.endMinutes)} (${durationLabel})`;
});

watch(
  () => [store.studioSlug, store.date, store.startMinutes, store.endMinutes, store.gearQuantities],
  () => {
    previewConfirmed.value = false;
  },
);

function handleTimelineSelect(range: TimeRange): void {
  store.setTimeRange(range.startMinutes, range.endMinutes);
}

function handleDateInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  store.setDate(target.value);
}

async function handleShareClick(): Promise<void> {
  const ok = await copyShareUrl();
  if (ok) {
    playRelay();
  }
}

function handleClearGear(): void {
  for (const id of Object.keys(store.gearQuantities)) {
    store.setGearQuantity(id, 0);
  }
}

function handleConfirmPreview(): void {
  if (!store.hasValidSelection) {
    return;
  }
  previewConfirmed.value = true;
}
</script>

<template>
  <main
    id="main-content"
    class="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"
  >
    <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1">
        <h1 class="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Book a Session</h1>
        <p class="text-sm text-ink-secondary">
          Arts District, Los Angeles · All times in PT (09:00–22:00) with a 30-minute turnaround
          buffer.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <HwButton
          variant="default"
          size="sm"
          sfx="none"
          @click="handleShareClick"
        >
          <HwLed
            :status="copied ? 'ok' : 'idle'"
            size="sm"
          />
          <span>{{ copied ? 'Setup link copied' : 'Share Setup' }}</span>
        </HwButton>

        <HwButton
          v-if="store.selectedRange || store.selectedGearCount > 0"
          variant="ghost"
          size="sm"
          @click="store.resetDraft()"
        >
          Reset draft
        </HwButton>
      </div>
    </div>

    <HwPanel
      surface="panel"
      :padded="true"
    >
      <div class="grid gap-5 lg:grid-cols-12 lg:items-end">
        <div class="space-y-2 lg:col-span-8">
          <p class="text-xs font-medium text-ink-secondary">Studio room</p>
          <div
            class="grid gap-2.5 sm:grid-cols-3"
            role="group"
            aria-label="Select studio room"
          >
            <HwButton
              v-for="studio in store.studios"
              :key="studio.id"
              variant="default"
              size="md"
              :pressed="studio.slug === store.activeStudio.slug"
              class="h-auto flex-col items-start justify-between gap-1 px-3.5 py-2.5 text-left"
              @click="store.setStudio(studio.slug)"
            >
              <span class="flex w-full items-center justify-between gap-2">
                <span class="truncate text-xs font-semibold">{{ studio.name }}</span>
                <HwLed
                  :status="studio.slug === store.activeStudio.slug ? 'signal' : 'ok'"
                  size="sm"
                />
              </span>
              <span class="font-mono text-[11px] tabular-nums opacity-80">
                {{ formatPriceCents(studio.hourlyRateCents) }}/hr · up to {{ studio.capacity }}
              </span>
            </HwButton>
          </div>
        </div>

        <div class="space-y-2 lg:col-span-4">
          <label
            for="booking-date"
            class="block text-xs font-medium text-ink-secondary"
          >
            Session date
          </label>
          <input
            id="booking-date"
            type="date"
            :value="store.date"
            class="hw-control-surface min-h-11 w-full rounded-control border border-grid-default bg-elevated px-3.5 py-2 font-mono text-sm text-ink tabular-nums transition-colors hover:border-strong focus-visible:border-signal"
            @input="handleDateInput"
          />
        </div>
      </div>
    </HwPanel>

    <div class="grid gap-6 lg:grid-cols-12 lg:items-start">
      <div class="space-y-6 lg:col-span-8">
        <BookingTimeline
          :slots="store.timelineSlots"
          :blocks="store.scheduleBlocks"
          :selected-range="store.selectedRange"
          :buffer-minutes="store.activeStudio.turnaroundMinutes"
          :studio-name="store.activeStudio.name"
          :date-label="store.date"
          @select="handleTimelineSelect"
          @clear="store.clearTimeRange()"
        />

        <GearRack
          :items="store.gearCatalog"
          :quantities="store.gearQuantities"
          :duration-minutes="durationMinutes"
          @increment="store.incrementGear"
          @decrement="store.decrementGear"
          @reset="handleClearGear"
        />
      </div>

      <aside class="lg:sticky lg:top-20 lg:col-span-4">
        <HwPanel
          as="div"
          title="Session Estimate"
          :subtitle="store.activeStudio.subtitle"
          :meta="store.date"
        >
          <div class="space-y-4">
            <dl class="space-y-2.5 text-sm">
              <div class="flex items-center justify-between gap-3">
                <dt class="text-ink-secondary">Room</dt>
                <dd class="font-medium text-ink">{{ store.activeStudio.name }}</dd>
              </div>
              <div class="flex items-center justify-between gap-3">
                <dt class="text-ink-secondary">Window</dt>
                <dd class="font-mono text-xs text-ink tabular-nums">
                  {{ selectedWindowLabel ?? 'Not selected' }}
                </dd>
              </div>
              <div class="flex items-center justify-between gap-3">
                <dt class="text-ink-secondary">Turnaround buffer</dt>
                <dd class="font-mono text-xs text-ink-muted tabular-nums">
                  +{{ store.activeStudio.turnaroundMinutes }}m included
                </dd>
              </div>
            </dl>

            <div class="border-t border-grid pt-4">
              <div
                v-if="store.priceBreakdown"
                class="space-y-2.5 text-sm"
              >
                <div class="flex items-center justify-between gap-3">
                  <span class="text-ink-secondary">
                    Studio ({{ formatPriceCents(store.activeStudio.hourlyRateCents) }}/hr)
                  </span>
                  <span class="font-mono font-medium text-ink tabular-nums">
                    {{ formatPriceCents(store.priceBreakdown.studioSubtotalCents) }}
                  </span>
                </div>

                <div
                  v-for="line in store.priceBreakdown.gearLines"
                  :key="line.id"
                  class="flex items-center justify-between gap-3 text-xs"
                >
                  <span class="truncate text-ink-secondary">
                    {{ line.quantity }} × {{ line.name }}
                  </span>
                  <span class="shrink-0 font-mono text-ink tabular-nums">
                    {{ formatPriceCents(line.subtotalCents) }}
                  </span>
                </div>

                <div
                  class="flex items-baseline justify-between gap-3 border-t border-grid pt-3 text-base"
                >
                  <span class="font-semibold text-ink">Estimated total</span>
                  <span class="font-mono text-xl font-semibold text-ink tabular-nums">
                    {{ formatPriceCents(store.priceBreakdown.totalCents) }}
                  </span>
                </div>
              </div>

              <p
                v-else
                class="rounded-control border border-grid bg-recessed px-3.5 py-3 text-xs text-ink-secondary"
              >
                Select a time window on the timeline to calculate studio time and hourly gear
                pricing.
              </p>
            </div>

            <div
              v-if="previewConfirmed"
              class="rounded-control border border-led-ok/35 bg-led-ok-soft px-3.5 py-2.5 text-xs text-led-ok-text"
              role="status"
            >
              Setup validated and ready — live booking persistence and Call Sheet pass connect in
              Phase 3.
            </div>

            <div class="space-y-2 pt-1">
              <HwButton
                variant="primary"
                size="md"
                sfx="relay"
                class="w-full"
                :disabled="!store.hasValidSelection"
                @click="handleConfirmPreview"
              >
                Confirm Booking
              </HwButton>

              <HwButton
                variant="default"
                size="sm"
                sfx="none"
                class="w-full"
                @click="handleShareClick"
              >
                {{ copied ? 'Copied shareable link' : 'Copy Share Setup URL' }}
              </HwButton>
            </div>
          </div>
        </HwPanel>
      </aside>
    </div>
  </main>
</template>
