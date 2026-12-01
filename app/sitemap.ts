import type { MetadataRoute } from 'next';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: [string, number][] = [
    ['', 1], ['/user-manual', 0.8], ['/faq', 0.7], ['/signup', 0.6], ['/login', 0.5], ['/privacy', 0.3], ['/cookies', 0.3],
  ];
  return pages.map(([path, priority]) => ({ url: `${APP_URL}${path}`, changeFrequency: 'monthly', priority }));
}
