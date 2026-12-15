'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ExecutiveLeader } from '@/lib/leaders';

type AccessMode = 'admin' | 'executive';
type SetupStep = 'details' | 'verify';
type Toast = { kind: 'success' | 'error' | 'info'; text: string };

function EyeIcon({ hidden }: { hidden: boolean }) {
  return hidden ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.7 10.7 0 0 1 12 5c5.3 0 9.2 4.4 10 7-.3 1.1-1.1 2.5-2.3 3.7M6.2 6.2C3.8 7.7 2.4 10 2 12c.8 2.6 4.7 7 10 7 1.1 0 2.1-.2 3-.5" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="2.7" /></svg>;
}

function PasswordField({ id, name = 'password', label, value, onChange, placeholder, autoComplete, minLength }: { id: string; name?: string; label: string; value: string; onChange: (value: string) => void; placeholder: string; autoComplete?: string; minLength?: number }) {
  const [visible, setVisible] = useState(false);
  return <div className="field password-field"><label htmlFor={id}>{label}</label><div className="password-input-wrap"><input id={id} name={name} type={visible ? 'text' : 'password'} autoComplete={autoComplete} minLength={minLength} value={value} onChange={(event) => onChange(event.target.value)} required placeholder={placeholder} /><button type="button" className="password-toggle" onClick={() => setVisible((current) => !current)} aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={visible} title={visible ? 'Hide password' : 'Show password'}><EyeIcon hidden={visible} /><span>{visible ? 'Hide' : 'Show'}</span></button></div></div>;
}

export function ExecutiveWorkspaceAccess({ leaders, initialError }: { leaders: ExecutiveLeader[]; initialError?: string }) {
  const [accountType, setAccountType] = useState<AccessMode>('executive');
  const [leaderId, setLeaderId] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [code, setCode] = useState('');
  const [setupStep, setSetupStep] = useState<SetupStep>('details');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError ? 'Those login details were not accepted. Check the selected record, email, and password.' : '');
  const [message, setMessage] = useState('');
  const [toast, setToast] = useState<Toast | null>(null);
  const selectedLeader = useMemo(() => leaders.find((leader) => leader._id === leaderId), [leaders, leaderId]);
  const hasEmail = Boolean(email);
  const accountActive = Boolean(selectedLeader?.accountEnabled);
  const accountReady = accountActive && Boolean(selectedLeader?.email);

  useEffect(() => {
    if (initialError) setToast({ kind: 'error', text: 'Sign-in was not completed. Check your account details and try again.' });
  }, [initialError]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 6500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function showToast(kind: Toast['kind'], text: string) {
    setToast({ kind, text });
  }

  function changeAccountType(value: AccessMode) {
    setAccountType(value);
    setError(''); setMessage(''); setPassword(''); setCode(''); setConfirmPassword('');
  }

  function chooseLeader(value: string) {
    const leader = leaders.find((item) => item._id === value);
    setLeaderId(value);
    setEmail(leader?.email || '');
    setPhone(leader?.phone || '');
    setBio(leader?.bio || '');
    setPassword(''); setCode(''); setConfirmPassword(''); setSetupStep('details'); setError(''); setMessage('');
  }

  async function requestVerification(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/auth/executive/request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ leaderId, email, phone, bio }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Unable to request administrator verification.');
      setMessage(body.message || 'The verification code was sent to the administrator.');
      showToast('success', 'Verification requested. Ask the administrator for the six-digit code.');
      setSetupStep('verify');
    } catch (reason) { const text = reason instanceof Error ? reason.message : 'Unable to request administrator verification.'; setError(text); showToast('error', text); }
    finally { setBusy(false); }
  }

  async function completeAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirmPassword) { const text = 'The two passwords do not match. Check both fields and try again.'; setError(text); showToast('error', text); return; }
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/auth/executive/complete', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ leaderId, email, code, password }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Unable to activate the executive account.');
      window.location.href = body.redirect || '/admin?tab=content';
    } catch (reason) { const text = reason instanceof Error ? reason.message : 'Unable to activate the executive account.'; setError(text); showToast('error', text); setBusy(false); }
  }

  const loginAction = accountType === 'admin' || accountReady;
  return <form className="form-card admin-login-card" action={loginAction ? '/api/auth/login' : undefined} method={loginAction ? 'post' : undefined} onSubmit={!loginAction && setupStep === 'details' ? requestVerification : !loginAction ? completeAccount : undefined}>
    {toast && <div className={`toast toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'} aria-live={toast.kind === 'error' ? 'assertive' : 'polite'}><span aria-hidden="true">{toast.kind === 'error' ? '!' : '✓'}</span><div>{toast.text}</div><button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)}>×</button></div>}
    {error && <div className="notice" role="alert" style={{ background: '#f8e3de', color: '#8a2c1c' }}>{error}</div>}
    <div className="notice"><strong>{accountType === 'admin' ? 'Administrator access:' : accountReady ? 'Executive account detected:' : accountActive ? 'Executive account recovery:' : 'Executive account setup:'}</strong> {accountType === 'admin' ? 'Use your configured administrator email and password.' : accountReady ? 'This record already has an account. Sign in with its executive email and personal password.' : accountActive ? 'This record is marked active but has no configured email. Add the email below, then request administrator verification to restore access.' : 'This record does not have an account yet. Add the missing details, then request the administrator verification code.'}</div>
    <div className="field"><label htmlFor="account-type">Account type</label><select id="account-type" name="accountType" value={accountType} onChange={(event) => changeAccountType(event.target.value as AccessMode)}><option value="executive">Executive member</option><option value="admin">Administrator</option></select></div>
    {accountType === 'executive' && <>
      <div className="field" style={{ marginTop: 18 }}><label htmlFor="executive-name">Select your executive member record</label><select id="executive-name" name="leaderId" value={leaderId} onChange={(event) => chooseLeader(event.target.value)} required><option value="">Choose your name and role</option>{leaders.map((leader) => <option key={leader._id || leader.slug} value={leader._id}>{leader.name} · {leader.role}{leader.accountEnabled && leader.email ? ' · account active' : leader.accountEnabled ? ' · email recovery needed' : ''}</option>)}</select></div>
      {selectedLeader && !selectedLeader.email && <div className="notice" style={{ marginTop: 18 }}><strong>Email not configured:</strong> add your executive email below so the administrator can verify this account.</div>}
      <div className="field" style={{ marginTop: 18 }}><label htmlFor="executive-email">Executive email {hasEmail && <span className="helper">· loaded from your record</span>}</label><input id="executive-email" name="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder={selectedLeader?.email ? 'Executive email on record' : 'Add your executive email'} /></div>
      {!accountReady && setupStep === 'details' && <><div className="field" style={{ marginTop: 18 }}><label htmlFor="executive-phone">Phone number <span className="helper">optional</span></label><input id="executive-phone" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="e.g. 0723 456 789" /></div><div className="field" style={{ marginTop: 18 }}><label htmlFor="executive-bio">Short public bio <span className="helper">optional</span></label><textarea id="executive-bio" value={bio} onChange={(event) => setBio(event.target.value)} rows={3} placeholder="Add a short executive introduction if needed." /></div></>}
      {!accountReady && setupStep === 'verify' && <><div className="notice" style={{ marginTop: 18 }}><strong>Verification requested.</strong> {message} Enter the six-digit code sent to the administration email. After verification, the executive email above will be saved automatically and will not need to be entered again.</div><div className="field" style={{ marginTop: 18 }}><label htmlFor="verification-code">Administrator verification code</label><input id="verification-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required placeholder="Six digits" /></div><div style={{ marginTop: 18 }}><PasswordField id="new-password" label="Create your password" value={password} onChange={setPassword} minLength={10} autoComplete="new-password" placeholder="At least 10 characters" /></div><div style={{ marginTop: 18 }}><PasswordField id="confirm-password" label="Confirm your password" value={confirmPassword} onChange={setConfirmPassword} minLength={10} autoComplete="new-password" placeholder="Enter the same password again" /></div></>}
      {accountReady && <div style={{ marginTop: 18 }}><PasswordField id="executive-password" label="Password" value={password} onChange={setPassword} autoComplete="current-password" placeholder="Your personal executive password" /></div>}
    </>}
    {accountType === 'admin' && <><div className="field" style={{ marginTop: 18 }}><label htmlFor="admin-email">Administrator email</label><input id="admin-email" name="email" type="email" autoComplete="username" required placeholder="Your configured administrator email" /></div><div style={{ marginTop: 18 }}><PasswordField id="admin-password" label="Password" value={password} onChange={setPassword} autoComplete="current-password" placeholder="Administrator password" /></div></>}
    <div className="actions" style={{ marginTop: 24 }}><button className="button gold" type="submit" disabled={busy || (accountType === 'executive' && (!selectedLeader || !email))}>{busy ? (loginAction ? 'Signing in…' : setupStep === 'verify' ? 'Activating account…' : 'Sending verification request…') : (accountType === 'admin' || accountReady ? 'Sign in to workspace ↗' : setupStep === 'verify' ? 'Verify and create account ↗' : 'Request administrator verification code ↗')}</button>{!loginAction && setupStep === 'verify' && <button className="button alt" type="button" onClick={() => { setSetupStep('details'); setMessage(''); setError(''); }}>Change details</button>}</div>
  </form>;
}
