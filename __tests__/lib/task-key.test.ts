import { describe, it, expect } from 'vitest';
import { taskKey } from '@/lib/task-key';

describe('taskKey', () => {
  it('is ORG-SLUG-N everywhere', () => {
    expect(taskKey({ taskNumber: 12, project: { space: { organization: { slug: 'stocklogs' } } } })).toBe('STOCKLOGS-12');
    // Related tasks (parent, links) borrow the page task's org slug.
    expect(taskKey({ taskNumber: 3 }, 'qa-org')).toBe('QA-ORG-3');
  });
  it('falls back to #N without an org, and to nothing without a number', () => {
    expect(taskKey({ taskNumber: 7 })).toBe('#7');
    expect(taskKey({ taskNumber: null })).toBe('');
  });
});
