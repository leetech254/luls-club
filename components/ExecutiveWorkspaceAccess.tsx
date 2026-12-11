'use client';

import { useMemo, useState } from 'react';
import type { ExecutiveLeader } from '@/lib/leaders';

type AccessMode = 'admin' | 'executive';
type SetupStep = 'details' | 'verify';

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
  const selectedLeader = useMemo(() => leaders.find((leader) => leader._id === leaderId), [leaders, leaderId]);
  const hasEmail = Boolean(selectedLeader?.email || email);
  const accountActive = Boolean(selectedLeader?.accountEnabled);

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
      setSetupStep('verify');
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to request administrator verification.'); }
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

  const loginAction = accountType === 'admin' || accountActive;
  return <form className="form-card admin-login-card" action={loginAction ? '/api/auth/login' : undefined} method={loginAction ? 'post' : undefined} onSubmit={!loginAction && setupStep === 'details' ? requestVerification : !loginAction ? completeAccount : undefined}>
    {error && <div className="notice" role="alert" style={{ background: '#f8e3de', color: '#8a2c1c' }}>{error}</div>}
    <div className="notice"><strong>{accountType === 'admin' ? 'Administrator access:' : accountActive ? 'Executive account detected:' : 'Executive account setup:'}</strong> {accountType === 'admin' ? 'Use your configured administrator email and password.' : accountActive ? 'This record already has an account. Sign in with its executive email and personal password.' : 'This record does not have an account yet. Add the missing details, then request the administrator verification code.'}</div>
    <div className="field"><label htmlFor="account-type">Account type</label><select id="account-type" name="accountType" value={accountType} onChange={(event) => changeAccountType(event.target.value as AccessMode)}><option value="executive">Executive member</option><option value="admin">Administrator</option></select></div>
    {accountType === 'executive' && <>
      <div className="field" style={{ marginTop: 18 }}><label htmlFor="executive-name">Select your executive member record</label><select id="executive-name" name="leaderId" value={leaderId} onChange={(event) => chooseLeader(event.target.value)} required><option value="">Choose your name and role</option>{leaders.map((leader) => <option key={leader._id || leader.slug} value={leader._id}>{leader.name} · {leader.role}{leader.accountEnabled ? ' · account active' : ''}</option>)}</select></div>
      {selectedLeader && !selectedLeader.email && <div className="notice" style={{ marginTop: 18 }}><strong>Email not configured:</strong> add your executive email below so the administrator can verify this account.</div>}
      <div className="field" style={{ marginTop: 18 }}><label htmlFor="executive-email">Executive email {hasEmail && <span className="helper">· loaded from your record</span>}</label><input id="executive-email" name="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder={selectedLeader?.email ? 'Executive email on record' : 'Add your executive email'} /></div>
      {!accountActive && setupStep === 'details' && <><div className="field" style={{ marginTop: 18 }}><label htmlFor="executive-phone">Phone number <span className="helper">optional</span></label><input id="executive-phone" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="e.g. 0723 456 789" /></div><div className="field" style={{ marginTop: 18 }}><label htmlFor="executive-bio">Short public bio <span className="helper">optional</span></label><textarea id="executive-bio" value={bio} onChange={(event) => setBio(event.target.value)} rows={3} placeholder="Add a short executive introduction if needed." /></div></>}
      {!accountActive && setupStep === 'verify' && <><div className="notice" style={{ marginTop: 18 }}><strong>Verification requested.</strong> {message} Ask the administrator for the six-digit code sent to the administration email.</div><div className="field" style={{ marginTop: 18 }}><label htmlFor="verification-code">Administrator verification code</label><input id="verification-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required placeholder="Six digits" /></div><div className="field" style={{ marginTop: 18 }}><label htmlFor="new-password">Create your password</label><input id="new-password" type="password" minLength={10} value={password} onChange={(event) => setPassword(event.target.value)} required placeholder="At least 10 characters" /></div><div className="field" style={{ marginTop: 18 }}><label htmlFor="confirm-password">Confirm your password</label><input id="confirm-password" type="password" minLength={10} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required placeholder="Enter the same password again" /></div></>}
      {accountActive && <div className="field" style={{ marginTop: 18 }}><label htmlFor="executive-password">Password</label><input id="executive-password" name="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required placeholder="Your personal executive password" /></div>}
    </>}
    {accountType === 'admin' && <><div className="field" style={{ marginTop: 18 }}><label htmlFor="admin-email">Administrator email</label><input id="admin-email" name="email" type="email" autoComplete="username" required placeholder="Your configured administrator email" /></div><div className="field" style={{ marginTop: 18 }}><label htmlFor="admin-password">Password</label><input id="admin-password" name="password" type="password" autoComplete="current-password" required placeholder="Administrator password" /></div></>}
    <div className="actions" style={{ marginTop: 24 }}><button className="button gold" type="submit" disabled={busy || (accountType === 'executive' && (!selectedLeader || !email))}>{busy ? (loginAction ? 'Signing in…' : setupStep === 'verify' ? 'Activating account…' : 'Sending verification request…') : (accountType === 'admin' || accountActive ? 'Sign in to workspace ↗' : setupStep === 'verify' ? 'Verify and create account ↗' : 'Request administrator verification code ↗')}</button>{!loginAction && setupStep === 'verify' && <button className="button alt" type="button" onClick={() => { setSetupStep('details'); setMessage(''); setError(''); }}>Change details</button>}</div>
  </form>;
}
