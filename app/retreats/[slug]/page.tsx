import Link from 'next/link';
import { notFound } from 'next/navigation';
import { contentPath, findPost } from '@/lib/content';
import { ShareButton } from '@/components/ShareButton';
import { SocialShareButtons } from '@/components/SocialShareButtons';
import { ContentMedia, getCoverMedia } from '@/components/ContentMedia';
import { EventPaymentForm } from '@/components/EventPaymentForm';

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const post = await findPost('retreat', params.slug);
  if (!post) return { title: 'Retreat not found', robots: { index: false, follow: false } };
  const cover = getCoverMedia(post.media);
  return { title: post.title, description: post.excerpt, alternates: { canonical: contentPath(post) }, openGraph: { type: 'article', url: contentPath(post), title: post.title, description: post.excerpt, ...(cover?.type === 'image' ? { images: [{ url: cover.url, alt: cover.alt }] } : {}) }, twitter: { card: 'summary_large_image', title: post.title, description: post.excerpt, ...(cover?.type === 'image' ? { images: [cover.url] } : {}) } };
}

export default async function RetreatPost({ params }: { params: { slug: string } }) {
  const post = await findPost('retreat', params.slug);
  if (!post) notFound();
  return <article className="post-page section"><div className="actions" style={{ marginBottom: 28 }}><Link className="button alt" href="/research">← All research and events</Link><ShareButton title={post.title} text={post.excerpt} /><SocialShareButtons title={post.title} text={post.excerpt} /></div><div className="post-header"><div className="eyebrow">Retreat · {post.eventDate || 'Details inside'} · {post.eventLocation || 'LULS'}</div><h1>{post.title}</h1><p className="post-excerpt">{post.excerpt}</p><div className="post-meta">{post.author} · Published {new Date(post.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</div></div><ContentMedia media={post.media} /><div className="post-body">{post.body.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}<EventPaymentForm post={post} /></div></article>;
}
