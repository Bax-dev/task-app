import { configureStore } from '@reduxjs/toolkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiSlice } from '@/store/api';

describe('API access-token refresh', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('refreshes and retries /auth/me after its access token expires', async () => {
    const requests: string[] = [];
    let meAttempts = 0;

    const NativeRequest = Request;
    class AbsoluteRequest extends NativeRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        const resolved = typeof input === 'string' && input.startsWith('/')
          ? `http://localhost${input}`
          : input;
        super(resolved, init);
      }
    }
    vi.stubGlobal('Request', AbsoluteRequest);

    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const request = input instanceof Request ? input : new Request(input);
      const url = new URL(request.url);
      requests.push(url.pathname);

      if (url.pathname === '/api/auth/me' && meAttempts++ === 0) {
        return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
      }
      if (url.pathname === '/api/auth/refresh') {
        return Response.json({ success: true, data: { message: 'Token refreshed successfully' } });
      }
      if (url.pathname === '/api/auth/me') {
        return Response.json({
          success: true,
          data: { id: 'user-1', email: 'user@example.com', name: 'Test User' },
        });
      }
      return Response.json({}, { status: 404 });
    }));

    const store = configureStore({
      reducer: { [apiSlice.reducerPath]: apiSlice.reducer },
      middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
    });

    const result = await store.dispatch(apiSlice.endpoints.getMe.initiate()).unwrap();

    expect(result).toMatchObject({ id: 'user-1', email: 'user@example.com' });
    expect(requests).toEqual(['/api/auth/me', '/api/auth/refresh', '/api/auth/me']);
  });

  it('a signed-out visitor on a public page settles after one failed refresh instead of looping', async () => {
    const requests: string[] = [];
    const NativeRequest = Request;
    class AbsoluteRequest extends NativeRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        super(typeof input === 'string' && input.startsWith('/') ? `http://localhost${input}` : input, init);
      }
    }
    vi.stubGlobal('Request', AbsoluteRequest);
    vi.stubGlobal('window', { location: { pathname: '/', href: 'http://localhost/' } });
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL((input instanceof Request ? input : new Request(input)).url);
      requests.push(url.pathname);
      if (url.pathname === '/api/auth/logout') return Response.json({ success: true });
      return Response.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }));

    const store = configureStore({
      reducer: { [apiSlice.reducerPath]: apiSlice.reducer },
      middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
    });
    // Behave like the landing nav's useGetMeQuery: whenever the cache entry is wiped, subscribe again.
    // (Capped so a regression fails the test instead of hanging it.)
    let subs = 0;
    const subscribe = () => { if (subs++ < 10) store.dispatch(apiSlice.endpoints.getMe.initiate()); };
    store.subscribe(() => {
      if (apiSlice.endpoints.getMe.select()(store.getState() as any).isUninitialized) subscribe();
    });
    subscribe();
    await new Promise((resolve) => setTimeout(resolve, 300));

    // Concurrent subscribers (desktop + mobile nav) share one refresh; the point is it stops there.
    expect(requests.filter((r) => r === '/api/auth/refresh')).toHaveLength(1);
    expect(requests.length).toBeLessThanOrEqual(5);
  });

  it('a visitor with no session at all costs one request (no refresh, no logout)', async () => {
    const requests: string[] = [];
    const NativeRequest = Request;
    class AbsoluteRequest extends NativeRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        super(typeof input === 'string' && input.startsWith('/') ? `http://localhost${input}` : input, init);
      }
    }
    vi.stubGlobal('Request', AbsoluteRequest);
    vi.stubGlobal('window', { location: { pathname: '/', href: 'http://localhost/' } });
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      requests.push(new URL((input instanceof Request ? input : new Request(input)).url).pathname);
      return Response.json({ success: false, error: 'Not signed in', code: 'NO_SESSION' }, { status: 401 });
    }));
    const store = configureStore({
      reducer: { [apiSlice.reducerPath]: apiSlice.reducer },
      middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
    });
    await store.dispatch(apiSlice.endpoints.getMe.initiate());
    expect(requests).toEqual(['/api/auth/me']);
  });
});
