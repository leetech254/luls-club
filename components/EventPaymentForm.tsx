'use client';
import { useEffect, useState } from 'react';
import type { PublicPost } from '@/lib/content';

type Props = { post: PublicPost };
export function EventPaymentForm({ post }: Props) {
  const link = post.paymentLink;
  const [regNo, setRegNo] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [mpesaPhone, setMpesaPhone] = useState('');
  const [pickupLocation, setPickupLocation] = useState(post.eventLocation || '');
  const [amount, setAmount] = useState(link?.amount ? String(link.amount) : '');
  const [requestId, setRequestId] = useState('');
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const isStk = link?.method === 'leetec-stk';
  useEffect(() => {
    if (!requestId || status !== 'pending') return;
    const timer = window.setInterval(async () => {
      const response = await fetch(`/api/event-payments?eventSlug=${encodeURIComponent(post.slug)}&requestId=${encodeURIComponent(requestId)}`);
      const body = await response.json().catch(() => ({}));
      if (!response.ok) return;
      setStatus(body.paymentStatus || 'pending');
      if (body.paymentStatus === 'paid') { setMessage(`Payment confirmed${body.receipt ? ` · receipt ${body.receipt}` : ''}.`); window.clearInterval(timer); }
      if (body.paymentStatus === 'rejected') { setMessage('The M-Pesa payment was rejected or cancelled.'); window.clearInterval(timer); }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [post.slug, requestId, status]);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      const response = await fetch('/api/event-payments', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ eventSlug: post.slug, regNo, contactPhone, mpesaPhone, pickupLocation, ...(link?.mode === 'flexible' ? { amount } : {}) }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || 'Unable to start payment.');
      setRequestId(body.requestId || ''); setStatus(body.paymentStatus || 'pending'); setMessage(body.message || 'Payment prompt sent.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to start payment.'); }
    finally { setBusy(false); }
  }
  if (!link) return null;
  if (!isStk) return <section className="card event-payment-card" aria-label="Event payment"><div className="eyebrow">Event payment</div><h2>{link.label || 'Secure your place'}</h2><p>{link.mode === 'fixed' ? `Fixed contribution: ${link.currency} ${link.amount}` : 'Flexible contribution: enter the amount in the secure checkout.'}</p>{link.url && <a className="button gold" href={link.url} target="_blank" rel="noreferrer">{link.label || 'Open secure payment'} ↗</a>}</section>;
  return <section className="card event-payment-card" aria-label="Lee Tec event payment"><div className="eyebrow">Lee Tec M-Pesa payment</div><h2>{link.label || 'Pay for this event'}</h2><p>{link.mode === 'fixed' ? `Fixed amount: ${link.currency} ${link.amount}` : `Flexible amount in ${link.currency}.`}</p><form className="form-grid" onSubmit={submit}><div className="field"><label>LULS registration number</label><input value={regNo} onChange={(event) => setRegNo(event.target.value.toUpperCase())} required placeholder="LULS/CLUB/0001/26" /></div><div className="field"><label>Contact phone used on membership</label><input value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} required placeholder="0712 345 678" /></div><div className="field"><label>M-Pesa prompt number</label><input value={mpesaPhone} onChange={(event) => setMpesaPhone(event.target.value)} required placeholder="0712 345 678" /></div><div className="field"><label>Pick-up location</label><input value={pickupLocation} onChange={(event) => setPickupLocation(event.target.value)} required maxLength={160} placeholder="Cherika pickup point" /></div>{link.mode === 'flexible' && <div className="field"><label>Amount ({link.currency})</label><input type="number" min="1" max="100000" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} required /></div>}<div className="field full"><button className="button gold" type="submit" disabled={busy || status === 'pending'}>{busy ? 'Sending prompt…' : status === 'pending' ? 'Prompt active…' : `Send ${link.currency} prompt ↗`}</button></div></form>{message && <div className="notice" role="status" style={{ marginTop: 16 }}>{message}</div>}{status === 'pending' && <p className="helper" style={{ marginTop: 12 }}>Keep the M-Pesa phone available. This page checks the Lee Tec status automatically.</p>}</section>;
}
