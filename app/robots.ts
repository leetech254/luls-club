import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://luls-club.leetec.online';
  return { rules: [{ userAgent: '*', allow: ['/', '/about', '/scholars', '/research', '/retreat', '/events/', '/retreats/', '/updates/'], disallow: ['/admin', '/api/', '/account', '/register'] }], sitemap: `${base}/sitemap.xml` };
}
