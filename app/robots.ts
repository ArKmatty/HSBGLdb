import { MetadataRoute } from 'next';
import { getSiteBaseUrl } from '@/lib/home';

export default function robots(): MetadataRoute.Robots {
  const cleanBaseUrl = getSiteBaseUrl();

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: '/admin/',
    },
    sitemap: `${cleanBaseUrl}/sitemap.xml`,
  };
}
