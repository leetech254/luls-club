import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Executive leader not found',
  description: 'The requested LULS executive leader profile could not be found.',
  robots: { index: false, follow: false },
  alternates: { canonical: '/scholars' },
};

export default function ScholarNotFound() {
  return (
    <div className="form-page">
      <div className="form-head">
        <div className="eyebrow">Public leadership</div>
        <h1>Executive leader not found.</h1>
        <p>The requested executive leader profile is not available. Return to the public leadership page to browse current LULS leaders.</p>
        <div className="actions" style={{ marginTop: 24 }}>
          <Link className="button" href="/scholars">Back to executive leaders ↗</Link>
          <Link className="button alt" href="/">Back to homepage</Link>
        </div>
      </div>
    </div>
  );
}
