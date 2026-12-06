import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'LULS Executive Leaders',
  description: 'Meet the public executive leadership team of the Laikipia University Language Scholars Community. Member records and contact details are protected.',
  alternates: { canonical: '/scholars' },
  openGraph: {
    type: 'website',
    title: 'LULS Executive Leaders | LULS',
    description: 'The public executive leadership page for the Laikipia University Language Scholars Community.',
    url: '/scholars',
  },
};

export default function ScholarsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
