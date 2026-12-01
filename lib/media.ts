export type ContentMedia = {
  url: string;
  pathname?: string;
  type: 'image' | 'video' | 'document';
  contentType: string;
  name: string;
  alt: string;
  caption: string;
  isCover: boolean;
  uploadedAt: string;
};

const allowedContentTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']);

export function normalizeMedia(value: unknown, existing: ContentMedia[] = []) {
  if (value === undefined) return existing;
  if (!Array.isArray(value)) throw new Error('Media attachments must be a list.');
  if (value.length > 8) throw new Error('You can attach up to 8 photos, videos, or documents to one post.');
  const media = value.map((item) => {
    const raw = item as Record<string, unknown>;
    const url = String(raw.url ?? '').trim();
    const contentType = String(raw.contentType ?? '').trim().toLowerCase();
    const type = raw.type === 'video' ? 'video' : raw.type === 'document' ? 'document' : 'image';
    if (!url || !url.startsWith('https://')) throw new Error('Every media attachment needs a secure public URL.');
    if (!allowedContentTypes.has(contentType)) throw new Error('One of the media file types is not supported.');
    return {
      url,
      pathname: String(raw.pathname ?? '').trim() || undefined,
      type,
      contentType,
      name: String(raw.name ?? 'LULS media').trim().slice(0, 120) || 'LULS media',
      alt: String(raw.alt ?? '').trim().slice(0, 180) || 'LULS community media',
      caption: String(raw.caption ?? '').trim().slice(0, 240),
      isCover: Boolean(raw.isCover),
      uploadedAt: String(raw.uploadedAt ?? new Date().toISOString()),
    } satisfies ContentMedia;
  });
  if (media.length && !media.some((item) => item.isCover) && media.some((item) => item.type === 'image')) media.find((item) => item.type === 'image')!.isCover = true;
  let coverSeen = false;
  return media.map((item) => {
    const isCover = item.isCover && !coverSeen;
    if (isCover) coverSeen = true;
    return { ...item, isCover };
  });
}

export function getCoverMedia(media?: ContentMedia[]) {
  return media?.find((item) => item.isCover) || media?.find((item) => item.type === 'image') || media?.[0];
}

export const mediaAllowedContentTypes = [...allowedContentTypes];
export const mediaMaxBytes = 100 * 1024 * 1024;
