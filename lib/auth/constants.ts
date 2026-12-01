// Todo: Read these core configuration values from the environemnt variables.
export const SESSION_COOKIE_NAME = 'session';
export const ACCESS_TOKEN_MAX_AGE = 60 * 15; // 15 minutes

export const REFRESH_COOKIE_NAME = 'refresh_token';
export const REFRESH_MARKER_COOKIE_NAME = 'refresh_session';
export const REFRESH_TOKEN_MAX_AGE = 60 * 60 * 24 * 30; // 30 days, in seconds
export const OAUTH_STATE_COOKIE = 'google_oauth_state';

// Pages that require login. Shared by middleware (server gate) and store/api.ts (client redirect on expired session).
export const PROTECTED_ROUTES = ['/dashboard', '/organizations', '/projects', '/tasks', '/team', '/settings', '/spaces', '/notes', '/notifications', '/boards', '/labels', '/sprints', '/workflows', '/automations', '/integrations', '/saved-filters', '/dashboards', '/issue-types', '/custom-fields', '/reports', '/calendar', '/favorites', '/activity-logs', '/daily-reports'];
export const isProtectedPath = (pathname: string) => PROTECTED_ROUTES.some((route) => pathname.startsWith(route));
