import { NextResponse } from 'next/server';
import { findMemberByIdentity, getDb } from '@/lib/data';
import { findPost } from '@/lib/content';
import { getMpesaStatus, normalizeKenyanPhone, startMpesaPrompt } from '@/lib/leetec';

const phonePattern = /^\+254(?:1[0-9]|7[0-9])[0-9]{7}$/;
const paidStatuses = new Set(['SUCCESS', 'SUCCESSFUL', 'COMPLETED', 'PAID', 'CONFIRMED']);
const rejectedStatuses = new Set(['FAILED', 'FAILED_PAYMENT', 'CANCELLED', 'REJECTED', 'DECLINED']);
function paymentState(value: string) { const status = value.toUpperCase(); return paidStatuses.has(status) ? 'paid' as const : rejectedStatuses.has(status) ? 'rejected' as const : 'pending' as const; }
function safeEventKey(value: string) { return value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 50); }

async function getPaidStatus(record: any, db: NonNullable<Awaited<ReturnType<typeof getDb>>>) {
  if (record.status !== 'pending') return record;
  const result = await getMpesaStatus(record.requestId);
  if (!result.configured || result.status === 'ERROR') return { ...record, providerConfigured: result.configured, providerStatus: result.status };
  const status = paymentState(result.status);
  const paidAt = status === 'paid' ? (record.paidAt || new Date().toISOString()) : record.paidAt;
  const receipt = result.receipt || record.receipt || null;
  await db.collection('eventPayments').updateOne({ _id: record._id }, { $set: { status, receipt, ...(paidAt ? { paidAt } : {}), updatedAt: new Date().toISOString(), providerStatus: result.status } });
  return { ...record, status, receipt, paidAt, providerStatus: result.status };
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const eventSlug = String(body.eventSlug || '').trim().toLowerCase();
    const regNo = String(body.regNo || '').trim().toUpperCase();
    const contactPhone = normalizeKenyanPhone(String(body.contactPhone || ''));
    const mpesaPhone = normalizeKenyanPhone(String(body.mpesaPhone || ''));
    const pickupLocation = String(body.pickupLocation || '').trim().slice(0, 160);
    if (!eventSlug || !regNo || !pickupLocation || !phonePattern.test(contactPhone) || !phonePattern.test(mpesaPhone)) return NextResponse.json({ error: 'Enter the event, registration details, a valid M-Pesa number, and your pick-up location.' }, { status: 400 });
    const post = await findPost('event', eventSlug);
    if (!post && !(await findPost('retreat', eventSlug))) return NextResponse.json({ error: 'This event could not be found.' }, { status: 404 });
    const selectedPost = post || await findPost('retreat', eventSlug);
    if (selectedPost?.paymentLink?.method !== 'leetec-stk') return NextResponse.json({ error: 'Lee Tec STK payment is not enabled for this event.' }, { status: 409 });
    const member = await findMemberByIdentity(regNo, contactPhone);
    if (!member || member.status !== 'approved' || member.paymentStatus !== 'paid') return NextResponse.json({ error: 'Only approved LULS members with a completed registration payment can pay for this event.' }, { status: 403 });
    const amount = selectedPost.paymentLink.mode === 'fixed' ? Number(selectedPost.paymentLink.amount) : Number(body.amount);
    if (!Number.isFinite(amount) || amount < 1 || amount > 100000) return NextResponse.json({ error: 'Enter a payment amount between KES 1 and KES 100,000.' }, { status: 400 });
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The payment database is not configured.' }, { status: 503 });
    const existing = await db.collection('eventPayments').findOne({ eventSlug, memberRegNo: member.regNo, status: { $in: ['pending', 'paid'] } }, { sort: { createdAt: -1 } });
    if (existing?.status === 'paid') return NextResponse.json({ paymentStatus: 'paid', receipt: existing.receipt || null, message: 'Your payment for this event is already confirmed.' });
    if (existing?.status === 'pending') return NextResponse.json({ paymentStatus: 'pending', requestId: existing.requestId, message: 'A payment prompt is already active. Complete it on your M-Pesa phone, then refresh status.' }, { status: 409 });
    const requestId = `LULS-EVENT-${safeEventKey(eventSlug)}-${Date.now()}`;
    const prompt = await startMpesaPrompt({ phone: mpesaPhone, regNo: member.regNo, name: member.name, amount, accountReference: requestId });
    if (!prompt.accepted) return NextResponse.json({ error: prompt.error || 'Unable to start the Lee Tec STK prompt.' }, { status: 503 });
    const now = new Date().toISOString();
    const record = { eventId: selectedPost._id || eventSlug, eventSlug, eventTitle: selectedPost.title, pickupLocation, memberRegNo: member.regNo, memberName: member.name, email: member.email || '', contactPhone: member.phone, mpesaPhone, amount, currency: selectedPost.paymentLink.currency || 'KES', status: 'pending', requestId: prompt.requestId || requestId, reference: prompt.requestId || requestId, receipt: null, createdAt: now, updatedAt: now };
    await db.collection('eventPayments').createIndex({ eventSlug: 1, memberRegNo: 1, createdAt: -1 });
    await db.collection('eventPayments').insertOne(record);
    return NextResponse.json({ paymentStatus: 'pending', requestId: record.requestId, message: `A ${record.currency} ${amount} Lee Tec M-Pesa prompt was sent to ${mpesaPhone}. Complete it, then check status.` }, { status: 201 });
  } catch { return NextResponse.json({ error: 'Unable to start the event payment right now.' }, { status: 500 }); }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const requestId = url.searchParams.get('requestId')?.trim() || '';
    const eventSlug = url.searchParams.get('eventSlug')?.trim().toLowerCase() || '';
    if (!requestId || !eventSlug) return NextResponse.json({ error: 'Payment status request is incomplete.' }, { status: 400 });
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The payment database is not configured.' }, { status: 503 });
    const record = await db.collection('eventPayments').findOne({ requestId, eventSlug });
    if (!record) return NextResponse.json({ error: 'Payment record not found.' }, { status: 404 });
    const current = await getPaidStatus(record, db);
    return NextResponse.json({ paymentStatus: current.status, receipt: current.receipt || null, providerConfigured: current.providerConfigured ?? true, providerStatus: current.providerStatus || null, amount: current.amount, currency: current.currency, eventTitle: current.eventTitle });
  } catch { return NextResponse.json({ error: 'Unable to check event payment status.' }, { status: 500 }); }
}
