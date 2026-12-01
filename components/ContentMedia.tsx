import type { ContentMedia as MediaItem } from '@/lib/media';

export function getCoverMedia(media?: MediaItem[]) {
  return media?.find((item) => item.isCover) || media?.find((item) => item.type === 'image') || media?.[0];
}

export function ContentMedia({ media }: { media?: MediaItem[] }) {
  if (!media?.length) return null;
  return <div className="content-media-gallery" aria-label="Post media">{media.map((item, index) => <figure className={item.isCover ? 'content-media-item is-cover' : 'content-media-item'} key={`${item.url}-${index}`}>{item.type === 'video' ? <video src={item.url} controls preload="metadata" playsInline aria-label={item.alt} /> : <img src={item.url} alt={item.alt} loading={index === 0 ? 'eager' : 'lazy'} />}{item.caption && <figcaption>{item.caption}</figcaption>}</figure>)}</div>;
}
