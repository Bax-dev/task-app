import type { MetadataRoute } from 'next';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// Signed-in app routes and the API have nothing for search engines.
const PRIVATE = [
  '/api/', '/invite/', '/dashboard', '/dashboards', '/tasks', '/projects', '/boards', '/sprints', '/spaces',
  '/notes', '/calendar', '/reports', '/daily-reports', '/activity-logs', '/automations', '/workflows',
  '/integrations', '/issue-types', '/labels', '/favorites', '/saved-filters', '/notifications',
  '/organizations', '/settings', '/team',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: PRIVATE },
    sitemap: `${APP_URL}/sitemap.xml`,
    host: APP_URL,
  };
}
