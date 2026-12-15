import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'LULS Retreats',
  description: 'Current LULS retreat information, dates, locations, and booking instructions published by the coordination desk.',
  alternates: { canonical: '/retreat' },
  openGraph: { type: 'website', title: 'LULS Retreats', description: 'Discover current LULS retreat information published by the coordination desk.', url: '/retreat' },
  twitter: { card: 'summary', title: 'LULS Retreats', description: 'Discover current LULS retreat information published by the coordination desk.' },
};

export default function RetreatLayout({ children }: { children: React.ReactNode }) {
  return children;
}
