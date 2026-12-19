import { describe, expect, it } from 'vitest';
import { DEFAULT_ROLE_MODE, ROLE_MODES, isRoleMode, normalizeRoleMode } from '#shared/domain/role';

describe('shared/domain/role', () => {
  it('exposes client and owner role modes with client as default', () => {
    expect(ROLE_MODES).toEqual(['client', 'owner']);
    expect(DEFAULT_ROLE_MODE).toBe('client');
  });

  it('validates role mode strings strictly', () => {
    expect(isRoleMode('client')).toBe(true);
    expect(isRoleMode('owner')).toBe(true);
    expect(isRoleMode('admin')).toBe(false);
    expect(isRoleMode('CLIENT')).toBe(false);
    expect(isRoleMode(null)).toBe(false);
    expect(isRoleMode(undefined)).toBe(false);
    expect(isRoleMode(123)).toBe(false);
  });

  it('normalizes invalid values to the default client mode', () => {
    expect(normalizeRoleMode('owner')).toBe('owner');
    expect(normalizeRoleMode('client')).toBe('client');
    expect(normalizeRoleMode('invalid')).toBe('client');
    expect(normalizeRoleMode(undefined)).toBe('client');
  });
});
