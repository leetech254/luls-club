'use client';

import { useMemo, useState } from 'react';

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : parts[0]?.slice(0, 2) || 'L').toUpperCase();
}

export function LeaderImage({ src, name, role, alt }: { src?: string; name: string; role: string; alt: string }) {
  const [failed, setFailed] = useState(!src);
  const initials = useMemo(() => getInitials(name), [name]);
  const tone = useMemo(() => {
    const value = [...name].reduce((total, character) => total + character.charCodeAt(0), 0) % 4;
    return `tone-${value + 1}`;
  }, [name]);
  if (failed) return <div className={`leader-photo-fallback ${tone}`} role="img" aria-label={`${alt} profile placeholder`}><span>{initials}</span><small>{role}</small></div>;
  return <img className="leader-photo" src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />;
}
