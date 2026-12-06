'use client';

import { useState } from 'react';

export function LeaderImage({ src, alt, fallback = '/luls-mark.svg' }: { src?: string; alt: string; fallback?: string }) {
  const [imageSrc, setImageSrc] = useState(src || fallback);
  return <img className="leader-photo" src={imageSrc} alt={alt} loading="lazy" onError={() => { if (imageSrc !== fallback) setImageSrc(fallback); }} />;
}
