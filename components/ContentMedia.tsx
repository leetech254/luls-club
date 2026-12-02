import React from 'react';
import type { ContentMedia as MediaItem } from '@/lib/media';

export function getCoverMedia(media?: MediaItem[]) {
  return media?.find((item) => item.isCover) || media?.find((item) => item.type === 'image') || media?.[0];
}

function isPdf(item: MediaItem) {
  return item.contentType === 'application/pdf';
}

function isOfficeDocument(item: MediaItem) {
  return item.contentType === 'application/msword' || item.contentType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
}

function getDocumentViewerUrl(item: MediaItem) {
  if (isPdf(item)) return item.url;
  if (isOfficeDocument(item)) return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(item.url)}`;
  return null;
}

function DocumentMedia({ item }: { item: MediaItem }) {
  const viewerUrl = getDocumentViewerUrl(item);
  const pdf = isPdf(item);
  return <div className="content-document-viewer">
    <div className="document-badge">{pdf ? 'PDF' : 'DOC'}</div>
    <strong>{item.name}</strong>
    {viewerUrl && <iframe src={viewerUrl} title={`View ${item.name}`} loading="lazy" allowFullScreen />}
    <p className="document-viewer-note">{pdf ? 'View the document below or open it in a new tab.' : 'The document is displayed using the Microsoft Office web viewer. You can also open or download the original file.'}</p>
    <div className="document-actions">
      <a className="button alt" href={item.url} target="_blank" rel="noreferrer">{pdf ? 'Open calendar' : 'View document'} ↗</a>
      <a className="button gold" href={item.url} download={item.name}>Download {pdf ? 'PDF' : 'document'} ↓</a>
    </div>
  </div>;
}

export function ContentMedia({ media }: { media?: MediaItem[] }) {
  if (!media?.length) return null;
  return <div className="content-media-gallery" aria-label="Post media">{media.map((item, index) => <figure className={item.isCover ? 'content-media-item is-cover' : 'content-media-item'} key={`${item.url}-${index}`}>
    {item.type === 'video' ? <video src={item.url} controls preload="metadata" playsInline aria-label={item.alt} /> : item.type === 'image' ? <img src={item.url} alt={item.alt} loading={index === 0 ? 'eager' : 'lazy'} /> : <DocumentMedia item={item} />}
    {item.caption && <figcaption>{item.caption}</figcaption>}
  </figure>)}</div>;
}
