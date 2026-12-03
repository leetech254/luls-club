import Link from 'next/link';
import { notFound } from 'next/navigation';
import { findPost } from '@/lib/content';
import { ShareButton } from '@/components/ShareButton';
import { ContentMedia, getCoverMedia } from '@/components/ContentMedia';
import { SocialShareButtons } from '@/components/SocialShareButtons';

export async function generateMetadata({ params }: { params: { slug: string } }) { const post = await findPost('update', params.slug); if (!post) return { title: 'Community update not found', robots: { index: false, follow: false } }; const url = `/updates/${post.slug}`; return { title: post.title, description: post.excerpt, alternates: { canonical: url }, openGraph: { type: 'article', url, title: post.title, description: post.excerpt, images: [{ url: getCoverMedia(post.media)?.type === 'image' ? getCoverMedia(post.media)!.url : '/opengraph-image', width: 1200, height: 630, type: 'image/png', alt: getCoverMedia(post.media)?.alt || post.title }] }, twitter: { card: 'summary_large_image', title: post.title, description: post.excerpt, images: ['/opengraph-image'] } }; }

export default async function CommunityUpdate({ params }: { params: { slug: string } }) {
  const post = await findPost('update', params.slug);
  if (!post) notFound();
  return <article className="post-page section"><div className="actions" style={{ marginBottom: 28 }}><Link className="button alt" href="/research">← All research and updates</Link><ShareButton title={post.title} text={post.excerpt} /><SocialShareButtons title={post.title} text={post.excerpt} /></div><div className="post-header"><div className="eyebrow">Community update · {post.tags.join(' · ') || 'LULS'}</div><h1>{post.title}</h1><p className="post-excerpt">{post.excerpt}</p><div className="post-meta">{post.author} · Published {new Date(post.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</div></div><ContentMedia media={post.media} /><div className="post-body">{post.body.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div></article>;
}
