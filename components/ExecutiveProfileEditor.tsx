'use client';

import { useEffect, useState } from 'react';
import type { ExecutiveLeader } from '@/lib/leaders';

type Toast = { kind: 'success' | 'error'; text: string };

export function ExecutiveProfileEditor({ initialLeader }: { initialLeader: ExecutiveLeader }) {
  const [email, setEmail] = useState(initialLeader.email || '');
  const [phone, setPhone] = useState(initialLeader.phone || '');
  const [bio, setBio] = useState(initialLeader.bio || '');
  const [photo, setPhoto] = useState(initialLeader.photo || '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [toast, setToast] = useState<Toast | null>(null);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(null), 6500); return () => window.clearTimeout(timer); }, [toast]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setMessage(''); setError('');
    try {
      const response = await fetch('/api/auth/executive/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, phone, bio, photo }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Unable to update your public profile.');
      setEmail(body.leader?.email || ''); setPhone(body.leader?.phone || ''); setBio(body.leader?.bio || ''); setPhoto(body.leader?.photo || '');
      const text = 'Your public executive profile was updated and is now visible on the public leadership pages.'; setMessage(text); setToast({ kind: 'success', text });
    } catch (reason) { const text = reason instanceof Error ? reason.message : 'Unable to update your public profile.'; setError(text); setToast({ kind: 'error', text }); }
    finally { setBusy(false); }
  }

  return <>{toast && <div className={`toast toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'} aria-live={toast.kind === 'error' ? 'assertive' : 'polite'}><span aria-hidden="true">{toast.kind === 'error' ? '!' : '✓'}</span><div>{toast.text}</div><button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)}>×</button></div>}<section className="card admin-section-card executive-profile-editor"><div className="eyebrow">Your public leadership profile</div><h2 style={{ fontSize: 32 }}>Keep your public information current.</h2><p className="helper">Update your email, phone number, biography, or profile photo. Your name and executive role remain controlled by the administrator.</p><form onSubmit={save} className="form-grid" style={{ marginTop: 20 }}><div className="field"><label>Executive name</label><input value={initialLeader.name} readOnly aria-readonly="true" /></div><div className="field"><label>Executive role</label><input value={initialLeader.role} readOnly aria-readonly="true" /></div><div className="field"><label htmlFor="executive-profile-email">Public email</label><input id="executive-profile-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></div><div className="field"><label htmlFor="executive-profile-phone">Public phone</label><input id="executive-profile-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="0712 345 678" /></div><div className="field full"><label htmlFor="executive-profile-photo">Profile photo URL <span className="helper">optional</span></label><input id="executive-profile-photo" type="url" value={photo} onChange={(event) => setPhoto(event.target.value)} placeholder="https://…" /></div><div className="field full"><label htmlFor="executive-profile-bio">Public biography</label><textarea id="executive-profile-bio" value={bio} onChange={(event) => setBio(event.target.value)} maxLength={800} rows={5} placeholder="Introduce your LULS work, interests, and the support you offer members." /><span className="helper">{bio.length}/800 characters</span></div>{error && <div className="notice retreat-error full" role="alert">{error}</div>}{message && <div className="notice retreat-success full" role="status">{message}</div>}<div className="actions full"><button className="button gold" type="submit" disabled={busy}>{busy ? 'Saving profile…' : 'Save public profile ↗'}</button></div></form></section></>;
}
