import type { RoleMode } from '../types/role';

export const ROLE_MODES: readonly RoleMode[] = ['client', 'owner'] as const;

export const DEFAULT_ROLE_MODE: RoleMode = 'client';

export function isRoleMode(value: unknown): value is RoleMode {
  return typeof value === 'string' && (value === 'client' || value === 'owner');
}

export function normalizeRoleMode(value: unknown): RoleMode {
  return isRoleMode(value) ? value : DEFAULT_ROLE_MODE;
}
