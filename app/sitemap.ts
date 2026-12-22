import type { MetadataRoute } from 'next';
import { contentPath, listPosts } from '@/lib/content';
import { listExecutiveLeaders } from '@/lib/leaders';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://luls-club.leetec.online';
  const now = new Date();
  const pages = ['/', '/about', '/scholars', '/research', '/retreat'].map((path) => ({ url: `${base}${path}`, lastModified: now, changeFrequency: path === '/' ? 'weekly' as const : 'monthly' as const, priority: path === '/' ? 1 : 0.8 }));
  const posts = await listPosts({ publishedOnly: true });
  const postPages = posts.map((post) => ({ url: `${base}${contentPath(post)}`, lastModified: new Date(post.updatedAt), changeFrequency: 'monthly' as const, priority: post.type === 'event' || post.type === 'retreat' ? 0.8 : 0.7 }));
  const leaders = await listExecutiveLeaders(true);
  const leaderPages = leaders.map((leader) => ({ url: `${base}/scholars/${leader.slug}`, lastModified: new Date(leader.updatedAt), changeFrequency: 'monthly' as const, priority: 0.7 }));
  return [...pages, ...leaderPages, ...postPages];
}
