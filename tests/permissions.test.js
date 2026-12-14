import { describe, it, expect } from 'vitest';
import { canModerate, canAdminister } from '../src/lib/permissions.js';
import { sanitizeLayout } from '../src/store/layout.js';

describe('role permissions', () => {
  it('shows moderation for report managers and everything for administrators', () => {
    expect(canModerate({ role: { permissions: '16' } })).toBe(true);
    expect(canAdminister({ role: { permissions: '16' } })).toBe(false);
    expect(canAdminister({ role: { permissions: '8' } })).toBe(true);
    expect(canModerate({ role: { permissions: '1' } })).toBe(true);
    expect(canAdminister({ role: { permissions: '1' } })).toBe(true);
  });
  it('hides both for normal users and accounts without a role', () => {
    expect(canModerate({ role: { permissions: '65536' } })).toBe(false);
    expect(canAdminister({})).toBe(false);
    expect(canModerate(null)).toBe(false);
    expect(canModerate({ role: { permissions: 'x' } })).toBe(false);
  });
});

describe('layout compose mode', () => {
  it('defaults to the dialog and keeps the panel choice', () => {
    expect(sanitizeLayout({ columns: [] }).compose).toBe('modal');
    expect(sanitizeLayout({ compose: 'panel', columns: [] }).compose).toBe('panel');
    expect(sanitizeLayout({ compose: 'weird', columns: [] }).compose).toBe('modal');
  });
});
