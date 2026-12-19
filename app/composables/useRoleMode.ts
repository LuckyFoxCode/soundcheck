import { storeToRefs } from 'pinia';
import { useRoleStore } from '~/stores/role';
import type { RoleMode } from '#shared/types/role';

export function useRoleMode() {
  const store = useRoleStore();
  const { role, isClient, isOwner } = storeToRefs(store);

  function setRole(next: RoleMode): void {
    store.setRole(next);
  }

  function toggleRole(): RoleMode {
    return store.toggleRole();
  }

  return {
    role,
    isClient,
    isOwner,
    setRole,
    toggleRole,
  };
}
