'use client';

import { useMemo, useState } from 'react';
import type { ExecutiveLeader } from '@/lib/leaders';

export function ExecutiveAccountSetup({ leaders }: { leaders: ExecutiveLeader[] }) {
  const [leaderId, setLeaderId] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState<'request' | 'complete'>('request');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const selectedLeader = useMemo(() => leaders.find((leader) => leader._id === leaderId), [leaders, leaderId]);

  function chooseLeader(value: string) {
    setLeaderId(value);
    const leader = leaders.find((item) => item._id === value);
    setEmail(leader?.email || '');
    setPhone(leader?.phone || '');
    setBio(leader?.bio || '');
    setError('');
  }

  async function requestCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/auth/executive/request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ leaderId, email, phone, bio }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Unable to request verification.');
      setMessage(body.message || 'Verification code requested.');
      setStep('complete');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to request verification.'); }
    finally { setBusy(false); }
  }

  async function completeAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmPassword) { setError('The two passwords do not match.'); return; }
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/auth/executive/complete', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ leaderId, email, code, password }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Unable to activate the executive account.');
      window.location.href = body.redirect || '/admin?tab=content';
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to activate the executive account.'); setBusy(false); }
  }

  return <section className="form-card executive-setup-card" style={{ marginTop: 24 }}><div className="eyebrow">New executive account</div><h2 style={{ fontSize: 30 }}>Create your executive workspace account.</h2><p>Choose your existing public executive record, add or confirm your email and details, then ask the administrator for the verification code sent to the administration email.</p>{step === 'request' ? <form onSubmit={requestCode}><div className="field"><label htmlFor="setup-leader">Existing executive record</label><select id="setup-leader" value={leaderId} onChange={(event) => chooseLeader(event.target.value)} required><option value="">Choose your name and role</option>{leaders.map((leader) => <option key={leader._id || leader.slug} value={leader._id}>{leader.name} · {leader.role}{leader.accountEnabled ? ' · account active' : ''}</option>)}</select></div><div className="field" style={{ marginTop: 18 }}><label htmlFor="setup-email">Executive email</label><input id="setup-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="Your email address" /></div><div className="field" style={{ marginTop: 18 }}><label htmlFor="setup-phone">Phone number <span className="helper">optional</span></label><input id="setup-phone" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="e.g. 0723 456 789" /></div><div className="field" style={{ marginTop: 18 }}><label htmlFor="setup-bio">Short executive bio <span className="helper">optional</span></label><textarea id="setup-bio" value={bio} onChange={(event) => setBio(event.target.value)} rows={4} placeholder="Add a short public introduction if your record needs one." /></div>{error && <div className="notice" role="alert" style={{ background: '#f8e3de', color: '#8a2c1c', marginTop: 18 }}>{error}</div>}<div className="actions" style={{ marginTop: 20 }}><button className="button gold" type="submit" disabled={busy || !selectedLeader}>{busy ? 'Sending verification request…' : 'Request administrator verification code ↗'}</button></div></form> : <form onSubmit={completeAccount}><div className="notice" style={{ marginBottom: 18 }}><strong>Verification requested.</strong> {message} The administrator will give you the six-digit code after confirming your executive identity.</div><div className="field"><label htmlFor="setup-code">Administrator verification code</label><input id="setup-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required placeholder="Six digits" /></div><div className="field" style={{ marginTop: 18 }}><label htmlFor="setup-password">Create your password</label><input id="setup-password" type="password" minLength={10} value={password} onChange={(event) => setPassword(event.target.value)} required placeholder="At least 10 characters" /></div><div className="field" style={{ marginTop: 18 }}><label htmlFor="setup-confirm-password">Confirm your password</label><input id="setup-confirm-password" type="password" minLength={10} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required placeholder="Enter the same password again" /></div>{error && <div className="notice" role="alert" style={{ background: '#f8e3de', color: '#8a2c1c', marginTop: 18 }}>{error}</div>}<div className="actions" style={{ marginTop: 20 }}><button className="button gold" type="submit" disabled={busy}>{busy ? 'Activating account…' : 'Verify and create account ↗'}</button><button className="button alt" type="button" onClick={() => { setStep('request'); setMessage(''); setError(''); }}>Start again</button></div></form>}</section>;
}
