import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = SITE_URL;

  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/api/og'],
      disallow: ['/api/', '/admin/', '/admin-login/', '/~offline'],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
