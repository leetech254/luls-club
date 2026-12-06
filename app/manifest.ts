import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'LULS Scholar Portal',
    short_name: 'LULS',
    id: '/',
    description: 'Laikipia University Linguistics Scholars Club registration, events, research, and member access.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f6f1e7',
    theme_color: '#12244f',
    orientation: 'portrait-primary',
    scope: '/',
    prefer_related_applications: false,
    lang: 'en-KE',
    categories: ['education', 'social', 'lifestyle'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
