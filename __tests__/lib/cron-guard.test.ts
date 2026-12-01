import { describe, it, expect, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { isCronRequest } from '@/lib/guards/auth-guard';

const req = (secret?: string) =>
  new NextRequest('http://x/api/daily-reports/reminders', { headers: secret ? { 'x-taskflow-cron-secret': secret } : {} });

describe('isCronRequest (guards the reminder endpoints)', () => {
  afterEach(() => { delete process.env.TASKFLOW_CRON_SECRET; });

  it('is closed when no secret is configured, even if a header is sent', () => {
    expect(isCronRequest(req('anything'))).toBe(false);
  });

  it('accepts only the exact secret', () => {
    process.env.TASKFLOW_CRON_SECRET = 's3cret';
    expect(isCronRequest(req('s3cret'))).toBe(true);
    expect(isCronRequest(req('s3cre'))).toBe(false);
    expect(isCronRequest(req())).toBe(false);
  });
});
