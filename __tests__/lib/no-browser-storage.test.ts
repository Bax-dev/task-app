import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

// Product rule: user settings and sessions live in the account/cookies, never in browser storage.
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(name) ? [p] : [];
  });
}

describe('no browser storage', () => {
  it('no source file uses localStorage or sessionStorage', () => {
    const offenders = ['app', 'components', 'lib', 'store', 'hooks']
      .flatMap((d) => files(join(process.cwd(), d)))
      .filter((f) => /\b(localStorage|sessionStorage)\b/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
