import { describe, it, expect } from 'vitest';
import { isProtectedPath } from '@/lib/auth/constants';

describe('isProtectedPath', () => {
  it('leaves public pages alone', () => {
    for (const p of ['/', '/privacy', '/faq', '/user-manual', '/login', '/invite/abc']) {
      expect(isProtectedPath(p)).toBe(false);
    }
  });
  it('gates app pages, including nested ones', () => {
    for (const p of ['/dashboard', '/projects/1/tasks/2', '/daily-reports']) {
      expect(isProtectedPath(p)).toBe(true);
    }
  });
});
