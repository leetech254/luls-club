import { NextResponse } from 'next/server';
import { createHash, randomInt } from 'crypto';
import { ObjectId } from 'mongodb';
import { getDb } from '@/lib/data';
import { normalizeKenyanPhone } from '@/lib/leetec';
import { sendExecutiveVerificationCodeEmail } from '@/lib/executive-email';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const codeLifetimeMs = 15 * 60 * 1000;

function hashCode(code: string) {
  return createHash('sha256').update(code).digest('hex');
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { leaderId?: string; email?: string; phone?: string; bio?: string };
    const leaderId = String(body.leaderId || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = normalizeKenyanPhone(String(body.phone || ''));
    const bio = String(body.bio || '').trim().slice(0, 1200);
    if (!ObjectId.isValid(leaderId) || !emailPattern.test(email)) return NextResponse.json({ error: 'Select your existing executive record and enter a valid executive email.' }, { status: 400 });
    if (String(body.phone || '').trim() && !phone) return NextResponse.json({ error: 'Enter a valid Kenyan phone number or leave it blank.' }, { status: 400 });

    const adminEmails = (process.env.ADMIN_EMAILS || '').split(',').map((value) => value.trim().toLowerCase()).filter((value) => emailPattern.test(value));
    if (!adminEmails.length) return NextResponse.json({ error: 'Executive verification is not configured. Ask the LULS administrator to configure ADMIN_EMAILS.' }, { status: 503 });
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The account database is not configured for this deployment.' }, { status: 503 });
    const leader = await db.collection('executiveLeaders').findOne({ _id: new ObjectId(leaderId), published: true });
    if (!leader) return NextResponse.json({ error: 'That executive record could not be found.' }, { status: 404 });
    if (leader.accountEnabled && leader.passwordHash && leader.email) return NextResponse.json({ error: 'This executive account already exists. Use the executive login instead.' }, { status: 409 });
    const existingEmail = await db.collection('executiveLeaders').findOne({ email, _id: { $ne: new ObjectId(leaderId) } });
    if (existingEmail) return NextResponse.json({ error: 'That email is already assigned to another executive record.' }, { status: 409 });

    const code = String(randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + codeLifetimeMs).toISOString();
    await db.collection('executiveAccountRequests').replaceOne(
      { leaderId },
      { leaderId, email, phone: phone || undefined, bio: bio || undefined, codeHash: hashCode(code), attempts: 0, createdAt: new Date().toISOString(), expiresAt },
      { upsert: true },
    );
    const notification = await sendExecutiveVerificationCodeEmail({ adminEmails, leaderName: String(leader.name), leaderRole: String(leader.role), executiveEmail: email, code, expiresAt });
    if (!notification.sent) {
      await db.collection('executiveAccountRequests').deleteOne({ leaderId });
      return NextResponse.json({ error: notification.error || 'The administrator notification could not be sent.' }, { status: 503 });
    }
    return NextResponse.json({ ok: true, message: 'Your request was sent for administrator verification. Ask the administrator for the six-digit code sent to the LULS administration email.' });
  } catch {
    return NextResponse.json({ error: 'Unable to start executive account verification.' }, { status: 500 });
  }
}
