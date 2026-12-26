import { NextResponse } from 'next/server';
import { findMemberByIdentity, getDb } from '@/lib/data';
import { findPost, type PublicPost } from '@/lib/content';
import { getMpesaStatus, normalizeKenyanPhone, startMpesaPrompt } from '@/lib/leetec';
import { sendEventPaymentConfirmationEmail } from '@/lib/email';

const phonePattern = /^\+254(?:1[0-9]|7[0-9])[0-9]{7}$/;
const paidStatuses = new Set(['SUCCESS', 'SUCCESSFUL', 'COMPLETED', 'PAID', 'CONFIRMED']);
const rejectedStatuses = new Set(['FAILED', 'FAILED_PAYMENT', 'CANCELLED', 'REJECTED', 'DECLINED']);
function paymentState(value: string) { const status = value.toUpperCase(); return paidStatuses.has(status) ? 'paid' as const : rejectedStatuses.has(status) ? 'rejected' as const : 'pending' as const; }
function safeEventKey(value: string) { return value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 50); }
function publicMember(member: any) { return { name: member.name, schoolRegNo: member.schoolRegNo || null, email: member.email || null, phone: member.phone || null }; }
async function getEventPost(slug: string) { const event = await findPost('event', slug); return event || await findPost('retreat', slug); }
function targetAmount(post: PublicPost) { return Number(post.paymentLink?.amount || 0); }

async function summarize(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, eventSlug: string, memberRegNo: string, target: number) {
  const paidRows = await db.collection('eventPayments').find({ eventSlug, memberRegNo, status: 'paid' }).toArray();
  const totalPaid = paidRows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  return { totalPaid, remainingAmount: Math.max(0, Math.round((target - totalPaid) * 100) / 100), paymentCount: paidRows.length, fullyPaid: target > 0 && totalPaid >= target };
}

async function sendConfirmationIfNeeded(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, record: any, summary: { totalPaid: number; remainingAmount: number; fullyPaid: boolean }) {
  const claim = await db.collection('eventPayments').updateOne({ _id: record._id, status: 'paid', paymentEmailSentAt: { $exists: false } }, { $set: { paymentEmailSendingAt: new Date().toISOString(), totalPaid: summary.totalPaid, remainingAmount: summary.remainingAmount, fullyPaid: summary.fullyPaid } });
  if (claim.matchedCount !== 1) return 'already_sent';
  const email = await sendEventPaymentConfirmationEmail({ ...record, totalPaid: summary.totalPaid, remainingAmount: summary.remainingAmount, fullyPaid: summary.fullyPaid });
  await db.collection('eventPayments').updateOne({ _id: record._id }, email.sent ? { $set: { paymentEmailSentAt: new Date().toISOString(), paymentEmailId: email.id, paymentEmailStatus: 'sent' }, $unset: { paymentEmailSendingAt: '' } } : { $set: { paymentEmailStatus: email.configured ? 'failed' : 'not_configured' }, $unset: { paymentEmailSendingAt: '' } });
  return email.sent ? 'sent' : email.configured ? 'failed' : 'not_configured';
}

async function getPaidStatus(record: any, db: NonNullable<Awaited<ReturnType<typeof getDb>>>) {
  const post = await getEventPost(record.eventSlug);
  const target = post ? targetAmount(post) : Number(record.targetAmount || 0);
  if (record.status === 'pending') {
    const result = await getMpesaStatus(record.requestId);
    if (!result.configured || result.status === 'ERROR') return { ...record, providerConfigured: result.configured, providerStatus: result.status };
    const status = paymentState(result.status);
    const paidAt = status === 'paid' ? (record.paidAt || new Date().toISOString()) : record.paidAt;
    const receipt = result.receipt || record.receipt || null;
    await db.collection('eventPayments').updateOne({ _id: record._id }, { $set: { status, receipt, ...(paidAt ? { paidAt } : {}), updatedAt: new Date().toISOString(), providerStatus: result.status } });
    record = { ...record, status, receipt, paidAt, providerStatus: result.status };
    if (status === 'paid') {
      const summary = await summarize(db, record.eventSlug, record.memberRegNo, target);
      const emailStatus = await sendConfirmationIfNeeded(db, record, summary);
      return { ...record, ...summary, emailStatus };
    }
    return record;
  }
  const summary = await summarize(db, record.eventSlug, record.memberRegNo, target);
  return { ...record, ...summary };
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const eventSlug = String(body.eventSlug || '').trim().toLowerCase();
    const schoolRegNo = String(body.schoolRegNo || body.regNo || '').trim().toUpperCase();
    const contactPhone = normalizeKenyanPhone(String(body.contactPhone || ''));
    const mpesaPhone = normalizeKenyanPhone(String(body.mpesaPhone || ''));
    const submittedPickupLocation = String(body.pickupLocation || '').trim().slice(0, 160);
    if (!eventSlug || !schoolRegNo || !phonePattern.test(contactPhone) || !phonePattern.test(mpesaPhone)) return NextResponse.json({ error: 'Enter the event, school registration number, and valid contact and M-Pesa numbers.' }, { status: 400 });
    const selectedPost = await getEventPost(eventSlug);
    if (!selectedPost) return NextResponse.json({ error: 'This event could not be found.' }, { status: 404 });
    if (selectedPost.paymentLink?.method !== 'leetec-stk') return NextResponse.json({ error: 'Lee Tec STK payment is not enabled for this event.' }, { status: 409 });
    const member = await findMemberByIdentity(schoolRegNo, contactPhone);
    if (!member || member.status !== 'approved' || member.paymentStatus !== 'paid') return NextResponse.json({ error: 'Only approved LULS members with a completed registration payment can pay for this event.' }, { status: 403 });
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The payment database is not configured.' }, { status: 503 });
    const previousPayment = await db.collection('eventPayments').findOne({ eventSlug, memberRegNo: member.regNo, pickupLocation: { $exists: true, $nin: ['', null] } }, { sort: { createdAt: -1 }, projection: { pickupLocation: 1 } });
    const pickupLocation = submittedPickupLocation || String(previousPayment?.pickupLocation || '').trim().slice(0, 160);
    const target = targetAmount(selectedPost);
    const before = await summarize(db, eventSlug, member.regNo, target);
    if (target > 0 && before.remainingAmount <= 0) return NextResponse.json({ paymentStatus: 'paid', member: publicMember(member), ...before, message: 'Your event amount is already fully paid.' });
    const amount = Number(body.amount);
    const maximum = target > 0 ? before.remainingAmount : 100000;
    if (!Number.isFinite(amount) || amount < 1 || amount > Math.min(100000, maximum)) return NextResponse.json({ error: `Enter an installment between KES 1 and KES ${maximum}. Your remaining balance is KES ${maximum}.` }, { status: 400 });
    const existing = await db.collection('eventPayments').findOne({ eventSlug, memberRegNo: member.regNo, status: 'pending' }, { sort: { createdAt: -1 } });
    if (existing) return NextResponse.json({ paymentStatus: 'pending', requestId: existing.requestId, member: publicMember(member), ...before, message: 'A payment prompt is already active. Complete it on your M-Pesa phone, then refresh status.' }, { status: 409 });
    const requestId = `LULS-EVENT-${safeEventKey(eventSlug)}-${Date.now()}`;
    const prompt = await startMpesaPrompt({ phone: mpesaPhone, regNo: member.regNo, name: member.name, amount, accountReference: requestId });
    if (!prompt.accepted) return NextResponse.json({ error: prompt.error || 'Unable to start the Lee Tec STK prompt.' }, { status: 503 });
    const now = new Date().toISOString();
    const record = { eventId: selectedPost._id || eventSlug, eventSlug, eventTitle: selectedPost.title, targetAmount: target || null, pickupLocation, memberRegNo: member.regNo, schoolRegNo: member.schoolRegNo || schoolRegNo, memberName: member.name, email: member.email || '', contactPhone: member.phone, mpesaPhone, amount, currency: selectedPost.paymentLink.currency || 'KES', status: 'pending', requestId: prompt.requestId || requestId, reference: prompt.requestId || requestId, receipt: null, createdAt: now, updatedAt: now };
    await db.collection('eventPayments').createIndex({ eventSlug: 1, memberRegNo: 1, createdAt: -1 });
    await db.collection('eventPayments').insertOne(record);
    return NextResponse.json({ paymentStatus: 'pending', requestId: record.requestId, member: publicMember(member), ...before, installmentAmount: amount, targetAmount: target || null, message: `A ${record.currency} ${amount} Lee Tec M-Pesa prompt was sent to ${mpesaPhone}. Complete it, then check status.` }, { status: 201 });
  } catch { return NextResponse.json({ error: 'Unable to start the event payment right now.' }, { status: 500 }); }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const eventSlug = url.searchParams.get('eventSlug')?.trim().toLowerCase() || '';
    const requestId = url.searchParams.get('requestId')?.trim() || '';
    const schoolRegNo = url.searchParams.get('schoolRegNo')?.trim().toUpperCase() || '';
    const contactPhone = normalizeKenyanPhone(url.searchParams.get('contactPhone') || '');
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The payment database is not configured.' }, { status: 503 });
    const post = eventSlug ? await getEventPost(eventSlug) : null;
    if (!post) return NextResponse.json({ error: 'This event could not be found.' }, { status: 404 });
    if (!requestId && schoolRegNo && phonePattern.test(contactPhone)) {
      const member = await findMemberByIdentity(schoolRegNo, contactPhone);
      if (!member) return NextResponse.json({ error: 'No approved member matched that school registration number and contact phone.' }, { status: 404 });
      const summary = await summarize(db, eventSlug, member.regNo, targetAmount(post));
      const history = await db.collection('eventPayments').find({ eventSlug, memberRegNo: member.regNo, status: 'paid' }).sort({ paidAt: -1 }).project({ amount: 1, receipt: 1, paidAt: 1, pickupLocation: 1 }).toArray();
      const savedPickupLocation = history.find((item) => item.pickupLocation)?.pickupLocation || '';
      return NextResponse.json({ member: publicMember(member), ...summary, targetAmount: targetAmount(post) || null, pickupLocation: savedPickupLocation, history });
    }
    if (!requestId) return NextResponse.json({ error: 'Payment status request is incomplete.' }, { status: 400 });
    const record = await db.collection('eventPayments').findOne({ requestId, eventSlug });
    if (!record) return NextResponse.json({ error: 'Payment record not found.' }, { status: 404 });
    const current = await getPaidStatus(record, db);
    return NextResponse.json({ paymentStatus: current.status, receipt: current.receipt || null, providerConfigured: current.providerConfigured ?? true, providerStatus: current.providerStatus || null, amount: current.amount, currency: current.currency, eventTitle: current.eventTitle, member: { name: current.memberName, schoolRegNo: current.schoolRegNo || null }, totalPaid: current.totalPaid || 0, remainingAmount: current.remainingAmount ?? null, fullyPaid: Boolean(current.fullyPaid), emailStatus: current.emailStatus || current.paymentEmailStatus || 'not_sent' });
  } catch { return NextResponse.json({ error: 'Unable to check event payment status.' }, { status: 500 }); }
}
