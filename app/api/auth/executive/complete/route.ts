import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'crypto';
import { ObjectId } from 'mongodb';
import { createAdminSession, hashWorkspacePassword } from '@/lib/auth';
import { getDb } from '@/lib/data';
import { sendExecutiveWelcomeEmail } from '@/lib/executive-email';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hashCode(code: string) {
  return createHash('sha256').update(code).digest('hex');
}

function safeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  const supplied = Buffer.from(left);
  const expected = Buffer.from(right);
  return timingSafeEqual(supplied, expected);
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { leaderId?: string; email?: string; code?: string; password?: string };
    const leaderId = String(body.leaderId || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const code = String(body.code || '').trim();
    const password = String(body.password || '');
    if (!ObjectId.isValid(leaderId) || !emailPattern.test(email) || !/^\d{6}$/.test(code)) return NextResponse.json({ error: 'Enter the six-digit administrator verification code and use the same executive email.' }, { status: 400 });
    if (password.length < 10) return NextResponse.json({ error: 'Create a password with at least 10 characters.' }, { status: 400 });

    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The account database is not configured for this deployment.' }, { status: 503 });
    const requestRecord = await db.collection('executiveAccountRequests').findOne({ leaderId, email });
    if (!requestRecord || new Date(String(requestRecord.expiresAt)).getTime() <= Date.now()) return NextResponse.json({ error: 'That verification request has expired. Start again to receive a new code.' }, { status: 400 });
    if (Number(requestRecord.attempts || 0) >= 5) return NextResponse.json({ error: 'Too many incorrect verification attempts. Start again to request a new code.' }, { status: 429 });
    if (!safeEqual(hashCode(code), String(requestRecord.codeHash || ''))) {
      await db.collection('executiveAccountRequests').updateOne({ _id: requestRecord._id }, { $inc: { attempts: 1 } });
      return NextResponse.json({ error: 'That verification code is not correct.' }, { status: 400 });
    }

    const leader = await db.collection('executiveLeaders').findOne({ _id: new ObjectId(leaderId), published: true });
    if (!leader) return NextResponse.json({ error: 'That executive record could not be found.' }, { status: 404 });
    const verifiedEmail = String(requestRecord.email || email).trim().toLowerCase();
    const passwordFields = hashWorkspacePassword(password);
    const updatedAt = new Date().toISOString();
    await db.collection('executiveLeaders').updateOne(
      { _id: new ObjectId(leaderId) },
      { $set: { email: verifiedEmail, emailVerifiedAt: updatedAt, ...(requestRecord.phone ? { phone: requestRecord.phone } : {}), ...(requestRecord.bio ? { bio: requestRecord.bio } : {}), ...passwordFields, accountEnabled: true, accountCreatedAt: updatedAt, updatedAt }, $unset: { verificationCodeHash: '' } },
    );
    await db.collection('executiveAccountRequests').deleteOne({ _id: requestRecord._id });
    const welcomeEmail = await sendExecutiveWelcomeEmail({ executiveEmail: email, leaderName: String(leader.name), leaderRole: String(leader.role) });

    const welcomeStatus = welcomeEmail.sent ? 'sent' : 'unavailable';
    const response = NextResponse.json({ ok: true, redirect: `/admin?tab=content&welcome=${welcomeStatus}`, welcomeEmailSent: welcomeEmail.sent, emailSaved: true, message: welcomeEmail.sent ? 'Your executive email was saved and your account is active. A welcome email was sent.' : 'Your executive email was saved and your account is active, but the welcome email could not be delivered.' });
    response.cookies.set('luls_admin_session', await createAdminSession({ email: verifiedEmail, name: String(leader.name), role: 'executive', leaderId, leaderRole: String(leader.role) }), { httpOnly: true, sameSite: 'none', secure: true, maxAge: 604800, path: '/' });
    return response;
  } catch {
    return NextResponse.json({ error: 'Unable to complete executive account setup.' }, { status: 500 });
  }
}
