import { onBeforeUnmount, readonly, ref, watch } from 'vue';
import type { LocationQuery, LocationQueryValue } from 'vue-router';
import { useRoute, useRouter } from '#imports';
import { parseSetupQuery, serializeSetupQuery } from '#shared/domain/setup-url';
import type { SetupQueryInput } from '#shared/types/booking';
import { useBookingDraftStore } from '~/stores/bookingDraft';

const SETUP_QUERY_KEYS = ['studio', 'date', 'start', 'end', 'gear'] as const;

function readFirstQueryValue(
  value: LocationQueryValue | LocationQueryValue[] | undefined,
): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === 'string' ? first : undefined;
}

function toSetupQueryInput(query: LocationQuery): SetupQueryInput {
  const input: SetupQueryInput = {};
  for (const key of SETUP_QUERY_KEYS) {
    const value = readFirstQueryValue(query[key]);
    if (value !== undefined) {
      input[key] = value;
    }
  }
  return input;
}

function queriesMatch(current: LocationQuery, next: Record<string, string>): boolean {
  return SETUP_QUERY_KEYS.every((key) => readFirstQueryValue(current[key]) === next[key]);
}

export function useSetupUrlSync() {
  const route = useRoute();
  const router = useRouter();
  const store = useBookingDraftStore();

  const copied = ref(false);
  let copyTimer: ReturnType<typeof setTimeout> | null = null;

  const initialParsed = parseSetupQuery(toSetupQueryInput(route.query));
  const hasInitialParams = Boolean(
    initialParsed.studio ||
    initialParsed.date ||
    initialParsed.startMinutes !== undefined ||
    initialParsed.gear.length > 0,
  );

  if (hasInitialParams) {
    store.applySetupDraft(initialParsed);
  }

  watch(
    () => store.setupDraft,
    (draft) => {
      const nextQuery = serializeSetupQuery(draft);
      if (queriesMatch(route.query, nextQuery)) {
        return;
      }

      void router.replace({ query: nextQuery });
    },
    { deep: true },
  );

  function buildShareUrl(): string {
    const query = serializeSetupQuery(store.setupDraft);
    const resolved = router.resolve({ path: route.path, query });
    if (import.meta.client) {
      return `${window.location.origin}${resolved.href}`;
    }
    return resolved.href;
  }

  async function copyShareUrl(): Promise<boolean> {
    if (!import.meta.client || !navigator.clipboard) {
      return false;
    }

    try {
      await navigator.clipboard.writeText(buildShareUrl());
      copied.value = true;

      if (copyTimer) {
        clearTimeout(copyTimer);
      }
      copyTimer = setTimeout(() => {
        copied.value = false;
        copyTimer = null;
      }, 2000);

      return true;
    } catch {
      return false;
    }
  }

  onBeforeUnmount(() => {
    if (copyTimer) {
      clearTimeout(copyTimer);
    }
  });

  return {
    copied: readonly(copied),
    buildShareUrl,
    copyShareUrl,
  };
}
