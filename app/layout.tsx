import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Shell } from '@/components/Shell';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://luls-club.leetec.online';
const title = 'LULS | Laikipia University Language Scholars Community';
const description = 'Laikipia University Language Scholars Community for students who research, share, and learn English, Kiswahili, French, Spanish, German, sign language, and more.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: '%s | LULS' },
  description,
  applicationName: 'LULS Scholar Portal',
  manifest: '/manifest.webmanifest',
  keywords: ['Laikipia University Linguistics Scholars Club', 'Laikipia University language scholars', 'LULS Kenya', 'student linguistics research', 'English Kiswahili French Spanish German sign language'],
  authors: [{ name: 'Laikipia University Linguistics Scholars Club' }],
  creator: 'Laikipia University Linguistics Scholars Club',
  category: 'education',
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined },
  alternates: { canonical: '/' },
  icons: { icon: '/luls-mark.svg', apple: '/icons/icon-192.png' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'Laikipia University Language Scholars Community',
    title,
    description,
    locale: 'en_KE',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, type: 'image/png', alt: 'LULS — Laikipia University Language Scholars Community' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: [{ url: '/opengraph-image', alt: 'LULS — Laikipia University Language Scholars Community' }] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#12244f' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const organizationData = { '@context': 'https://schema.org', '@type': 'EducationalOrganization', name: 'Laikipia University Linguistics Scholars Club', alternateName: ['LULS', 'Laikipia University Language Scholars Community'], description, url: siteUrl, logo: `${siteUrl}/luls-mark.svg`, areaServed: 'Kenya', sameAs: ['https://chat.whatsapp.com/GQmAeNvM95P2ht4HOsjzke?s=cl&p=a&iam=2'] };
  const websiteData = { '@context': 'https://schema.org', '@type': 'WebSite', name: title, url: siteUrl, description, inLanguage: 'en-KE' };
  return <html lang="en"><body><Shell>{children}</Shell><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationData) }} /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteData) }} /></body></html>;
}
