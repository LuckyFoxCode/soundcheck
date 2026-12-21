import { defineStore } from 'pinia';
import { computed } from 'vue';
import { useCookie } from '#imports';
import { DEFAULT_ROLE_MODE, normalizeRoleMode } from '#shared/domain/role';
import type { RoleMode } from '#shared/types/role';

const ROLE_COOKIE_NAME = 'soundcheck_role';

export const useRoleStore = defineStore('role', () => {
  const roleCookie = useCookie<RoleMode>(ROLE_COOKIE_NAME, {
    default: () => DEFAULT_ROLE_MODE,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });

  const role = computed<RoleMode>({
    get: () => normalizeRoleMode(roleCookie.value),
    set: (next: RoleMode) => {
      roleCookie.value = normalizeRoleMode(next);
    },
  });

  const isClient = computed(() => role.value === 'client');
  const isOwner = computed(() => role.value === 'owner');

  function setRole(next: RoleMode): void {
    role.value = next;
  }

  function toggleRole(): RoleMode {
    const next: RoleMode = role.value === 'client' ? 'owner' : 'client';
    role.value = next;
    return next;
  }

  return {
    role,
    isClient,
    isOwner,
    setRole,
    toggleRole,
  };
});
