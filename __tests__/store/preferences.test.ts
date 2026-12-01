import { describe, it, expect } from 'vitest';
import reducer, { setAiChat, setColorMode, setSidebarCollapsed, resetPreferences, hydratePreferences, MAX_AI_CHAT_MESSAGES } from '@/store/slices/preferencesSlice';
import { updatePreferencesSchema } from '@/app/api/modules/users/types';

const fresh = () => reducer(undefined, { type: '@@init' });

describe('account preferences (no browser storage)', () => {
  it('starts from defaults, not from anything stored in the browser', () => {
    expect(fresh()).toMatchObject({ colorMode: 'system', sidebarCollapsed: false, taskPrefs: {}, aiChat: [] });
  });

  it('keeps only the last 40 AI chat messages', () => {
    const msgs = Array.from({ length: 50 }, (_, i) => ({ role: 'user' as const, content: `m${i}` }));
    const state = reducer(fresh(), setAiChat(msgs));
    expect(state.aiChat).toHaveLength(MAX_AI_CHAT_MESSAGES);
    expect(state.aiChat[0].content).toBe('m10');
  });

  it('signing out forgets the previous user, including their AI chat', () => {
    let state = reducer(fresh(), hydratePreferences({ colorMode: 'dark', aiChat: [{ role: 'user', content: 'secret' }] }));
    state = reducer(reducer(state, setSidebarCollapsed(true)), setColorMode('light'));
    expect(reducer(state, resetPreferences())).toEqual(fresh());
  });

  it('the server accepts the new fields and refuses oversized or unknown ones', () => {
    expect(updatePreferencesSchema.safeParse({ colorMode: 'dark', sidebarCollapsed: true, taskPrefs: { createSpaceId: '' } }).success).toBe(true);
    expect(updatePreferencesSchema.safeParse({ aiChat: Array(41).fill({ role: 'user', content: 'x' }) }).success).toBe(false);
    expect(updatePreferencesSchema.safeParse({ colorMode: 'neon' }).success).toBe(false);
    expect(updatePreferencesSchema.safeParse({ somethingElse: 1 }).success).toBe(false);
  });
});
