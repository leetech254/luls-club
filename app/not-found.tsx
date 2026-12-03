import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'The requested LULS page could not be found.',
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <div className="form-page">
      <div className="form-head">
        <div className="eyebrow">LULS public site</div>
        <h1>That page is not available.</h1>
        <p>The link may be outdated or the content may have been unpublished. Browse the public LULS pages to find current research, events, leaders, and community updates.</p>
        <div className="actions" style={{ marginTop: 24 }}>
          <Link className="button" href="/">Back to homepage ↗</Link>
          <Link className="button alt" href="/research">Explore public updates</Link>
        </div>
      </div>
    </div>
  );
}
