<script setup lang="ts">
import { computed, ref } from 'vue';
import { useAudioSfx } from '~/composables/useAudioSfx';
import { useRoleMode } from '~/composables/useRoleMode';
import { useThemeMode } from '~/composables/useThemeMode';
import { formatMinutesToTime } from '#shared/domain/time';
import HwButton from '~/components/ui/HwButton.vue';
import HwLed from '~/components/ui/HwLed.vue';
import HwPanel from '~/components/ui/HwPanel.vue';
import HwToggle from '~/components/ui/HwToggle.vue';

const { isOwner, setRole } = useRoleMode();
const { isDark } = useThemeMode();
const { enabled: sfxEnabled, playClick, playError, playRelay, playToggle } = useAudioSfx();

const rooms = [
  { id: 'vocal-a', name: 'Vocal A', rate: 45 },
  { id: 'podcast-b', name: 'Podcast B', rate: 65 },
  { id: 'video-c', name: 'Video C', rate: 110 },
] as const;

type RoomId = (typeof rooms)[number]['id'];

const selectedRoomId = ref<RoomId>('podcast-b');
const sessionHours = ref(2);
const phantomPower = ref(true);
const padAttenuation = ref(false);
const lastEvent = ref('Audio engine ready — SFX defaults to OFF.');

const activeRoom = computed(
  () => rooms.find((room) => room.id === selectedRoomId.value) ?? rooms[1],
);

const startMinutes = 14 * 60;
const endMinutes = computed(() => startMinutes + Math.round(sessionHours.value * 60));
const formattedRange = computed(
  () => `${formatMinutesToTime(startMinutes)} – ${formatMinutesToTime(endMinutes.value)}`,
);
const sessionEstimate = computed(() => Math.round(activeRoom.value.rate * sessionHours.value));

const dialCircumference = 452.39; // 2 * pi * 72
const dialOffset = computed(() => {
  const ratio = (sessionHours.value - 0.5) / 3.5;
  const visibleArc = 0.08 + ratio * 0.78;
  return dialCircumference * (1 - visibleArc);
});

const activeRoleSummary = computed(() =>
  isOwner.value
    ? 'Live schedule board, maintenance slot blocking, and studio gear stock controls connect here in Week 3.'
    : 'Multi-page studio catalog, drag-to-select timeline, and modular gear patchbay connect here in Week 2.',
);

function handleAction(label: string, fn: () => void): void {
  fn();
  lastEvent.value = sfxEnabled.value
    ? `Triggered ${label} via procedural Web Audio synth.`
    : `Triggered ${label} — flip SFX ON in the header to hear audio feedback.`;
}

function handleSwitchRole(): void {
  const next = isOwner.value ? 'client' : 'owner';
  setRole(next);
  handleAction(`relay → ${next}`, playRelay);
}

function selectRoom(id: RoomId): void {
  if (selectedRoomId.value === id) {
    return;
  }
  selectedRoomId.value = id;
  handleAction(`room ${id}`, playClick);
}

function adjustDuration(delta: number): void {
  const next = Math.max(0.5, Math.min(4, Number((sessionHours.value + delta).toFixed(1))));
  if (next === sessionHours.value) {
    handleAction('limit reached', playError);
    return;
  }
  sessionHours.value = next;
  handleAction(`duration ${next}h`, () => playToggle(delta > 0));
}

function handlePhantomChange(next: boolean): void {
  lastEvent.value = `48V phantom power switched ${next ? 'ON' : 'OFF'}.`;
}

function handlePadChange(next: boolean): void {
  lastEvent.value = `-20dB pad switched ${next ? 'ON' : 'OFF'}.`;
}
</script>

<template>
  <main
    id="main-content"
    class="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10"
  >
    <HwPanel
      border="default"
      :padded="false"
    >
      <div class="grid grid-cols-1 items-center gap-8 p-6 sm:p-8 lg:grid-cols-12">
        <div class="flex flex-col gap-5 lg:col-span-7">
          <div>
            <h1 class="text-3xl font-semibold tracking-tight text-balance text-ink sm:text-4xl">
              {{ isOwner ? 'Studio Owner Console' : 'Studio Booking Console' }}
            </h1>
            <p class="mt-3 max-w-xl text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
              {{ activeRoleSummary }}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <HwButton
              variant="primary"
              pill
              sfx="none"
              @click="handleSwitchRole"
            >
              Switch to {{ isOwner ? 'Client' : 'Owner' }} Mode
            </HwButton>
            <HwButton
              variant="default"
              pill
              sfx="none"
              @click="handleAction('click', playClick)"
            >
              Test Click
            </HwButton>
          </div>

          <dl class="mt-1 grid grid-cols-2 gap-3 border-t border-grid pt-4 sm:grid-cols-3">
            <div>
              <dt class="text-xs text-ink-muted">Active Mode</dt>
              <dd class="mt-1.5">
                <HwLed
                  :status="isOwner ? 'signal' : 'ok'"
                  :label="isOwner ? 'Owner' : 'Client'"
                  show-label
                  :pulse="isOwner"
                />
              </dd>
            </div>
            <div>
              <dt class="text-xs text-ink-muted">Theme</dt>
              <dd class="mt-1.5 text-xs font-medium text-ink">
                {{ isDark ? 'Dark Obsidian' : 'Soft Light' }}
              </dd>
            </div>
            <div class="col-span-2 sm:col-span-1">
              <dt class="text-xs text-ink-muted">Audio Engine</dt>
              <dd class="mt-1.5">
                <HwLed
                  :status="sfxEnabled ? 'ok' : 'idle'"
                  :label="sfxEnabled ? 'Web Audio Live' : 'Muted (Default)'"
                  show-label
                />
              </dd>
            </div>
          </dl>
        </div>

        <div class="flex flex-col items-center gap-4 lg:col-span-5">
          <div class="flex items-center gap-4 sm:gap-5">
            <HwButton
              size="icon"
              variant="default"
              sfx="none"
              aria-label="Decrease session duration by 30 minutes"
              @click="adjustDuration(-0.5)"
            >
              <svg
                class="size-4"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <path d="M3.5 8h9" />
              </svg>
            </HwButton>

            <div
              class="hw-well-surface relative flex size-44 items-center justify-center rounded-pill border border-grid bg-recessed sm:size-48"
            >
              <svg
                class="pointer-events-none absolute inset-0 size-full -rotate-90"
                viewBox="0 0 160 160"
                aria-hidden="true"
              >
                <circle
                  cx="80"
                  cy="80"
                  r="65"
                  fill="none"
                  stroke="currentColor"
                  class="text-ink/15"
                  stroke-width="2.2"
                  stroke-dasharray="1 5.8"
                />
                <circle
                  cx="80"
                  cy="80"
                  r="72"
                  fill="none"
                  stroke="currentColor"
                  class="text-ink/8"
                  stroke-width="3"
                />
                <circle
                  cx="80"
                  cy="80"
                  r="72"
                  fill="none"
                  stroke="var(--accent-signal)"
                  stroke-width="3.2"
                  stroke-linecap="round"
                  :stroke-dasharray="dialCircumference"
                  :stroke-dashoffset="dialOffset"
                  class="transition-[stroke-dashoffset] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style="filter: drop-shadow(0 0 5px var(--accent-signal-glow))"
                />
              </svg>

              <div
                class="hw-panel-surface relative z-10 flex size-32 flex-col items-center justify-center rounded-pill border border-grid bg-elevated sm:size-36"
              >
                <span
                  class="font-sans text-3xl font-semibold tracking-tight text-ink tabular-nums sm:text-[34px]"
                >
                  {{ sessionHours.toFixed(1)
                  }}<span class="ml-0.5 text-sm font-medium text-ink-secondary">h</span>
                </span>
                <span class="mt-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
                  {{ formattedRange }}
                </span>
                <span class="mt-1.5 font-mono text-xs font-semibold text-signal-text tabular-nums">
                  ${{ sessionEstimate }}
                </span>
              </div>
            </div>

            <HwButton
              size="icon"
              variant="default"
              sfx="none"
              aria-label="Increase session duration by 30 minutes"
              @click="adjustDuration(0.5)"
            >
              <svg
                class="size-4"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <path d="M8 3.5v9M3.5 8h9" />
              </svg>
            </HwButton>
          </div>

          <div
            role="group"
            aria-label="Preview studio room"
            class="hw-well-surface inline-flex items-center gap-1 rounded-pill border border-grid bg-recessed p-1"
          >
            <button
              v-for="room in rooms"
              :key="room.id"
              type="button"
              :aria-pressed="selectedRoomId === room.id"
              :class="[
                'cursor-pointer rounded-pill px-3 py-1 text-xs font-medium transition-all duration-150',
                selectedRoomId === room.id
                  ? 'hw-thumb-surface bg-elevated text-ink'
                  : 'text-ink-secondary hover:text-ink',
              ]"
              @click="selectRoom(room.id)"
            >
              {{ room.name }}
            </button>
          </div>
        </div>
      </div>
    </HwPanel>

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <HwPanel
        title="Hardware Primitives"
        subtitle="Calibrated anodized depth with WCAG AA+ contrast."
        meta="UNIT 01"
        class="flex flex-col"
      >
        <div class="flex flex-col gap-6">
          <div>
            <p class="mb-3 text-xs font-medium text-ink-muted">Button Variants</p>
            <div class="flex flex-wrap items-center gap-2">
              <HwButton
                size="sm"
                variant="default"
                sfx="none"
                @click="handleAction('default click', playClick)"
              >
                Default
              </HwButton>
              <HwButton
                size="sm"
                variant="primary"
                sfx="none"
                @click="handleAction('primary click', playClick)"
              >
                Primary
              </HwButton>
              <HwButton
                size="sm"
                variant="danger"
                sfx="none"
                @click="handleAction('error thud', playError)"
              >
                Danger
              </HwButton>
              <HwButton
                size="sm"
                variant="ghost"
                sfx="none"
                @click="handleAction('ghost click', playClick)"
              >
                Ghost
              </HwButton>
              <HwButton
                size="sm"
                variant="default"
                disabled
              >
                Disabled
              </HwButton>
              <HwButton
                size="sm"
                variant="default"
                loading
              >
                Syncing
              </HwButton>
            </div>
          </div>

          <div class="border-t border-grid pt-5">
            <p class="mb-3 text-xs font-medium text-ink-muted">Status Indicators</p>
            <div class="flex flex-wrap items-center gap-x-5 gap-y-2.5">
              <HwLed
                status="ok"
                label="Available"
                show-label
              />
              <HwLed
                status="warn"
                label="Buffer 30m"
                show-label
              />
              <HwLed
                status="busy"
                label="Booked"
                show-label
              />
              <HwLed
                status="signal"
                label="Owner"
                show-label
              />
              <HwLed
                status="idle"
                label="Standby"
                show-label
              />
            </div>
          </div>
        </div>

        <template #footer>
          <p class="font-mono text-xs text-ink-secondary tabular-nums">
            Contrast verified · Dark &amp; Light tokens ≥ 4.65:1
          </p>
        </template>
      </HwPanel>

      <HwPanel
        title="Tactile Controls & Audio SFX"
        subtitle="Recessed toggle wells with zero-asset Web Audio synth."
        meta="WEB AUDIO"
        class="flex flex-col"
      >
        <div class="flex flex-col gap-6">
          <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
            <HwToggle
              v-model="phantomPower"
              label="48V Phantom"
              tone="signal"
              @change="handlePhantomChange"
            />
            <HwToggle
              v-model="padAttenuation"
              label="-20dB Pad"
              tone="ok"
              @change="handlePadChange"
            />
          </div>

          <div class="border-t border-grid pt-5">
            <p class="mb-3 text-xs font-medium text-ink-muted">Procedural Voices</p>
            <div class="flex flex-wrap items-center gap-2">
              <HwButton
                size="sm"
                pill
                sfx="none"
                @click="handleAction('click', playClick)"
              >
                Click
              </HwButton>
              <HwButton
                size="sm"
                pill
                sfx="none"
                @click="handleAction('toggle-on', () => playToggle(true))"
              >
                Snap On
              </HwButton>
              <HwButton
                size="sm"
                pill
                sfx="none"
                @click="handleAction('toggle-off', () => playToggle(false))"
              >
                Snap Off
              </HwButton>
              <HwButton
                size="sm"
                pill
                sfx="none"
                @click="handleAction('relay', playRelay)"
              >
                Relay
              </HwButton>
              <HwButton
                size="sm"
                pill
                sfx="none"
                @click="handleAction('error', playError)"
              >
                Error
              </HwButton>
            </div>
          </div>
        </div>

        <template #footer>
          <p
            role="status"
            aria-live="polite"
            class="font-mono text-xs text-ink-secondary tabular-nums"
          >
            {{ lastEvent }}
          </p>
        </template>
      </HwPanel>
    </div>

    <HwPanel
      surface="elevated"
      :padded="false"
    >
      <dl class="grid grid-cols-2 divide-y divide-grid sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div class="p-5">
          <dt class="text-xs text-ink-muted">Stack</dt>
          <dd class="mt-1 text-sm font-semibold text-ink">Nuxt 4 + Tailwind v4</dd>
        </div>
        <div class="p-5">
          <dt class="text-xs text-ink-muted">Database</dt>
          <dd class="mt-1 text-sm font-semibold text-ink">Drizzle + libSQL</dd>
        </div>
        <div class="p-5">
          <dt class="text-xs text-ink-muted">Routes</dt>
          <dd class="mt-1 font-mono text-xs font-medium text-ink">/ · /studios · /book · /pass</dd>
        </div>
        <div class="p-5">
          <dt class="text-xs text-ink-muted">Signal Accent</dt>
          <dd
            class="mt-1 flex items-center gap-2 font-mono text-sm font-semibold text-ink tabular-nums"
          >
            <span
              class="inline-block size-3 rounded-pill bg-signal shadow-[0_0_8px_var(--accent-signal-glow)]"
              aria-hidden="true"
            />
            {{ isDark ? '#FF5B1F' : '#FF5514' }}
          </dd>
        </div>
      </dl>
    </HwPanel>
  </main>
</template>
