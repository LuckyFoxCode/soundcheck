<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useRoute } from '#imports';
import { useAudioSfx } from '~/composables/useAudioSfx';
import { useRoleMode } from '~/composables/useRoleMode';
import { useThemeMode } from '~/composables/useThemeMode';
import { ROLE_MODES } from '#shared/domain/role';
import type { RoleMode } from '#shared/types/role';
import HwButton from '~/components/ui/HwButton.vue';
import HwLed from '~/components/ui/HwLed.vue';
import HwToggle from '~/components/ui/HwToggle.vue';

const route = useRoute();
const { role, isOwner, setRole } = useRoleMode();
const { isDark, toggleTheme } = useThemeMode();
const { enabled: sfxEnabled, setEnabled: setSfxEnabled, playClick, playRelay } = useAudioSfx();

const navLinks = [
  { to: '/studios', label: 'Studios' },
  { to: '/book', label: 'Book' },
] as const;

function isNavActive(path: string): boolean {
  return route.path === path || route.path.startsWith(`${path}/`);
}

function handleNavClick(path: string): void {
  if (!isNavActive(path)) {
    playClick();
  }
}

const radioRefs = ref<Partial<Record<RoleMode, HTMLButtonElement | null>>>({});

const sfxModel = computed<boolean>({
  get: () => sfxEnabled.value,
  set: (next: boolean) => {
    setSfxEnabled(next);
  },
});

const roleLabels: Record<RoleMode, string> = {
  client: 'Client',
  owner: 'Owner',
};

function selectRole(next: RoleMode): void {
  if (role.value === next) {
    return;
  }
  setRole(next);
  playRelay();
}

function handleToggleTheme(): void {
  toggleTheme();
  playClick();
}

function setRadioRef(mode: RoleMode, el: unknown): void {
  radioRefs.value[mode] = el instanceof HTMLButtonElement ? el : null;
}

async function handleRoleKeydown(event: KeyboardEvent, currentIndex: number): Promise<void> {
  let targetIndex = -1;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
    targetIndex = (currentIndex + 1) % ROLE_MODES.length;
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    targetIndex = (currentIndex - 1 + ROLE_MODES.length) % ROLE_MODES.length;
  } else if (event.key === 'Home') {
    targetIndex = 0;
  } else if (event.key === 'End') {
    targetIndex = ROLE_MODES.length - 1;
  }

  if (targetIndex === -1) {
    return;
  }

  event.preventDefault();
  const nextMode = ROLE_MODES[targetIndex];
  if (!nextMode) {
    return;
  }
  selectRole(nextMode);
  await nextTick();
  radioRefs.value[nextMode]?.focus();
}
</script>

<template>
  <header class="hw-header-backdrop sticky top-0 z-30 border-b border-grid">
    <div
      class="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2.5 px-4 py-2.5 sm:px-6"
    >
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div class="flex items-center gap-3">
          <NuxtLink
            to="/"
            aria-label="SOUNDCHECK home"
            class="inline-flex items-center gap-3 rounded-control transition-opacity hover:opacity-90"
            @click="handleNavClick('/')"
          >
            <span
              class="hw-control-surface flex size-9 shrink-0 items-center justify-center rounded-control border border-grid-default bg-elevated text-ink"
              aria-hidden="true"
            >
              <svg
                class="size-4"
                viewBox="0 0 16 16"
                fill="none"
              >
                <rect
                  x="1.5"
                  y="6"
                  width="2.2"
                  height="4"
                  rx="1.1"
                  fill="currentColor"
                  fill-opacity="0.55"
                />
                <rect
                  x="5.2"
                  y="2.5"
                  width="2.2"
                  height="11"
                  rx="1.1"
                  fill="currentColor"
                />
                <rect
                  x="8.9"
                  y="4.5"
                  width="2.2"
                  height="7"
                  rx="1.1"
                  fill="var(--accent-signal)"
                />
                <rect
                  x="12.6"
                  y="6.8"
                  width="2.2"
                  height="2.4"
                  rx="1.1"
                  fill="currentColor"
                  fill-opacity="0.55"
                />
              </svg>
            </span>

            <span class="text-sm font-semibold tracking-tight text-ink">SOUNDCHECK</span>
          </NuxtLink>

          <HwLed
            :status="isOwner ? 'signal' : 'ok'"
            size="sm"
            :label="isOwner ? 'Owner mode active' : 'Client mode active'"
          />
          <span class="hidden text-xs text-ink-muted xl:inline">Studio Booking</span>
        </div>

        <span
          class="hidden h-5 w-px bg-grid sm:inline-block"
          aria-hidden="true"
        />

        <nav
          aria-label="Primary"
          class="flex items-center gap-2.5"
        >
          <NuxtLink
            v-for="link in navLinks"
            :key="link.to"
            :to="link.to"
            :aria-current="isNavActive(link.to) ? 'page' : undefined"
            :class="[
              'inline-flex min-h-8 items-center rounded-control border px-3 text-xs font-medium transition-colors duration-150 select-none',
              isNavActive(link.to)
                ? 'hw-control-surface border-grid-default bg-elevated text-ink'
                : 'border-transparent text-ink-secondary hover:bg-elevated/60 hover:text-ink',
            ]"
            @click="handleNavClick(link.to)"
          >
            {{ link.label }}
          </NuxtLink>
        </nav>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 sm:gap-3">
        <div
          role="radiogroup"
          aria-label="Workspace mode"
          class="hw-well-surface inline-flex rounded-pill border border-grid bg-recessed p-1"
        >
          <button
            v-for="(mode, index) in ROLE_MODES"
            :key="mode"
            :ref="(el) => setRadioRef(mode, el)"
            type="button"
            role="radio"
            :aria-checked="role === mode"
            :tabindex="role === mode ? 0 : -1"
            :class="[
              'min-h-7 cursor-pointer rounded-pill px-3.5 text-xs font-semibold transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] select-none',
              role === mode
                ? mode === 'owner'
                  ? 'hw-signal-surface bg-signal text-signal-ink'
                  : 'hw-thumb-surface bg-elevated text-ink'
                : 'text-ink-secondary hover:text-ink',
            ]"
            @click="selectRole(mode)"
            @keydown="(event) => handleRoleKeydown(event, index)"
          >
            {{ roleLabels[mode] }}
          </button>
        </div>

        <HwButton
          variant="default"
          size="icon"
          sfx="none"
          class="!size-9"
          :aria-label="isDark ? 'Switch to light theme' : 'Switch to dark theme'"
          :title="isDark ? 'Switch to Soft Light theme' : 'Switch to Dark Obsidian theme'"
          @click="handleToggleTheme"
        >
          <svg
            v-if="isDark"
            class="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle
              cx="12"
              cy="12"
              r="4"
            />
            <path
              d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"
            />
          </svg>
          <svg
            v-else
            class="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
          </svg>
        </HwButton>

        <span
          class="hidden h-5 w-px bg-grid sm:inline-block"
          aria-hidden="true"
        />

        <HwToggle
          v-model="sfxModel"
          label="SFX"
          on-label="ON"
          off-label="OFF"
          size="sm"
          tone="signal"
          :sfx="false"
        />
      </div>
    </div>
  </header>
</template>
