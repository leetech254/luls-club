import React from 'react';
import type { ContentMedia as MediaItem } from '@/lib/media';

export function getCoverMedia(media?: MediaItem[]) {
  return media?.find((item) => item.isCover) || media?.find((item) => item.type === 'image') || media?.[0];
}

export function ContentMedia({ media }: { media?: MediaItem[] }) {
  if (!media?.length) return null;
  return <div className="content-media-gallery" aria-label="Post media">{media.map((item, index) => <figure className={item.isCover ? 'content-media-item is-cover' : 'content-media-item'} key={`${item.url}-${index}`}>{item.type === 'video' ? <video src={item.url} controls preload="metadata" playsInline aria-label={item.alt} /> : item.type === 'image' ? <img src={item.url} alt={item.alt} loading={index === 0 ? 'eager' : 'lazy'} /> : <div className="content-document-viewer"><div className="document-badge">{item.contentType === 'application/pdf' ? 'PDF' : 'DOC'}</div><strong>{item.name}</strong>{item.contentType === 'application/pdf' && <iframe src={item.url} title={`View ${item.name}`} loading="lazy" />}<div className="document-actions"><a className="button alt" href={item.url} target="_blank" rel="noreferrer">{item.contentType === 'application/pdf' ? 'Open calendar' : 'View document'} ↗</a><a className="button gold" href={item.url} download={item.name}>Download {item.contentType === 'application/pdf' ? 'PDF' : 'document'} ↓</a></div></div>}{item.caption && <figcaption>{item.caption}</figcaption>}</figure>)}</div>;
}
