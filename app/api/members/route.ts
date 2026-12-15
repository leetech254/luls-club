import { NextResponse } from 'next/server';
import { findMemberByIdentity, findMemberByLookup, getDb, nextClubRegNo } from '@/lib/data';
import { getKenyanPhoneCandidates, startMpesaPrompt, normalizeKenyanPhone } from '@/lib/leetec';
import { maskPhone } from '@/lib/privacy';
import { sendMemberEmailUpdateConfirmation } from '@/lib/email';
import { getMemberYear } from '@/lib/preview';
import type { Member } from '@/lib/preview';
import { hasUsableMemberEmail } from '@/lib/member-email';

function slugify(value: string) { return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''); }
const regNoPattern = /^[A-Z]{2,5}\/[A-Z0-9]{2,12}\/[0-9]{3,8}\/[0-9]{2}$/;
const kenyanMobilePattern = /^\+254(?:1[0-9]|7[0-9])[0-9]{7}$/;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const lookup = url.searchParams.get('lookup') || '';
  const regNo = url.searchParams.get('regNo') || '';
  const phone = url.searchParams.get('phone') || '';
  if (!lookup && (!regNo || !phone)) return NextResponse.json({ error: 'Enter a registration number, full name, or phone number.' }, { status: 400 });
  const member = lookup ? await findMemberByLookup(lookup) : await findMemberByIdentity(regNo, phone);
  if (!member) return NextResponse.json({ registered: false, message: 'No matching LULS registration was found.' }, { status: 404 });
  const membershipStatus = member.paymentStatus === 'paid' ? 'approved' : member.status;
  if (membershipStatus !== member.status) {
    const db = await getDb();
    if (db) await db.collection('members').updateOne({ regNo: member.regNo }, { $set: { status: membershipStatus } });
  }
  const memberYear = getMemberYear(member);
  return NextResponse.json({ registered: true, member: { regNo: member.regNo, schoolRegNo: member.schoolRegNo || null, clubRegNo: member.clubRegNo || member.regNo, year: memberYear || null, status: membershipStatus, createdAt: member.createdAt, paymentPhone: maskPhone(member.paymentPhone), paymentStatus: member.paymentStatus, paymentAmount: member.paymentAmount, paymentCurrency: member.paymentCurrency, paymentReceipt: member.paymentReceipt, paidAt: member.paidAt, profileFields: { email: hasUsableMemberEmail(member.email), schoolRegNo: Boolean(member.schoolRegNo?.trim()), year: Boolean(memberYear) }, profileComplete: Boolean(hasUsableMemberEmail(member.email) && member.schoolRegNo?.trim() && memberYear) } });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const year = String(body.year || body.level || '').trim();
    const required = ['schoolRegNo', 'name', 'phone', 'mpesaPhone', 'email', 'role', 'interests'];
    for (const key of required) if (!String(body[key] || '').trim()) return NextResponse.json({ error: `${key === 'mpesaPhone' ? 'M-Pesa STK Push number' : key} is required.` }, { status: 400 });
    if (!year) return NextResponse.json({ error: 'Year of study is required.' }, { status: 400 });
    if (!hasUsableMemberEmail(String(body.email || '').trim())) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });

    const schoolRegNo = String(body.schoolRegNo || body.regNo || '').trim().toUpperCase();
    const phone = normalizeKenyanPhone(String(body.phone));
    const mpesaPhone = normalizeKenyanPhone(String(body.mpesaPhone));
    if (!regNoPattern.test(schoolRegNo)) return NextResponse.json({ error: 'Use a format like ED/ART/1158/25 or LULS/LEGACY/0004/26.' }, { status: 400 });
    if (!kenyanMobilePattern.test(phone)) return NextResponse.json({ error: 'Enter a valid Kenyan contact number, for example 0116 123 456, 0723 456 789, or 254723456789.' }, { status: 400 });
    if (!kenyanMobilePattern.test(mpesaPhone)) return NextResponse.json({ error: 'Enter a valid Kenyan M-Pesa number, for example 0116 123 456, 0723 456 789, or 254723456789.' }, { status: 400 });

    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The registration database is not configured yet.' }, { status: 503 });
    await db.collection('registrationPayments').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    const expiryCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await db.collection('registrationPayments').deleteMany({ status: 'pending', $or: [{ expiresAt: { $lte: new Date() } }, { expiresAt: { $exists: false }, createdAt: { $lte: expiryCutoff.toISOString() } }] });
    const existing = await db.collection('members').findOne({ $or: [{ regNo: schoolRegNo }, { schoolRegNo }, { phone: { $in: getKenyanPhoneCandidates(String(body.phone)) } }] });
    if (existing) return NextResponse.json({ error: 'That school registration number or phone number is already registered.' }, { status: 409 });
    const activePayment = schoolRegNo ? await db.collection('registrationPayments').findOne({ schoolRegNo, status: 'pending' }) : null;
    if (activePayment) return NextResponse.json({ error: 'A registration payment is already in progress for that school registration number. Complete it on the selected M-Pesa phone, then refresh the status.', requestId: activePayment.paymentRequestId, paymentStatus: 'pending', paymentMessage: 'An active payment was found. We will continue checking it automatically.' }, { status: 409 });
    const clubRegNo = await nextClubRegNo(db);

    const name = String(body.name).trim();
    const prompt = await startMpesaPrompt({ phone: mpesaPhone, regNo: clubRegNo, name });
    if (!prompt.accepted) return NextResponse.json({ error: prompt.error || 'Unable to start the M-Pesa prompt.' }, { status: 503 });

    const payment = {
      type: 'registration',
      regNo: clubRegNo,
      clubRegNo,
      schoolRegNo: schoolRegNo || undefined,
      name,
      email: String(body.email).trim().toLowerCase(),
      phone,
      paymentPhone: mpesaPhone,
      level: String(body.level || year).trim(),
      year,
      role: 'LULS member',
      interests: String(body.interests).split(',').map((x: string) => x.trim()).filter(Boolean),
      bio: String(body.bio || '').trim(),
      status: 'pending' as const,
      paymentStatus: 'pending' as const,
      paymentAmount: 100,
      paymentCurrency: 'KES' as const,
      paymentReference: prompt.requestId,
      paymentRequestId: prompt.requestId,
      paymentMethod: 'M-Pesa STK Push',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    };
    await db.collection('registrationPayments').createIndex({ regNo: 1 }, { unique: true });
    await db.collection('registrationPayments').replaceOne({ regNo: clubRegNo }, payment, { upsert: true });
    return NextResponse.json({ ok: true, paymentStarted: true, clubRegNo, schoolRegNo: schoolRegNo || null, message: `M-Pesa prompt sent to ${mpesaPhone}. Your LULS club number is ${clubRegNo}. The member account will be created only after the KES 100 payment succeeds.`, requestId: prompt.requestId }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: 'Unable to start registration payment right now.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json() as { regNo?: string; phone?: string; email?: string; schoolRegNo?: string; year?: string };
    const regNo = String(body.regNo || '').trim().toUpperCase();
    const phone = normalizeKenyanPhone(String(body.phone || ''));
    const email = String(body.email || '').trim().toLowerCase();
    const schoolRegNo = String(body.schoolRegNo || '').trim().toUpperCase();
    const year = String(body.year || '').trim();
    if (!regNo || !phone) return NextResponse.json({ error: 'Enter your school or LULS club number and contact phone number.' }, { status: 400 });
    if (!kenyanMobilePattern.test(phone)) return NextResponse.json({ error: 'Enter the same valid Kenyan contact phone used during registration.' }, { status: 400 });
    if (!email && !schoolRegNo && !year) return NextResponse.json({ error: 'Add an email, school registration number, or year to update.' }, { status: 400 });
    if (email && !hasUsableMemberEmail(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The member database is not configured yet.' }, { status: 503 });
    const member = await db.collection<Member>('members').findOne({ $and: [{ $or: [{ regNo }, { schoolRegNo: regNo }, { clubRegNo: regNo }] }, { phone: { $in: getKenyanPhoneCandidates(String(body.phone || '')) } }] });
    if (!member) return NextResponse.json({ error: 'We could not verify those details. Use the exact registration number and contact phone saved on the account.' }, { status: 403 });
    const now = new Date().toISOString();
    if (schoolRegNo && schoolRegNo !== member.schoolRegNo) {
      const duplicate = await db.collection<Member>('members').findOne({ schoolRegNo, _id: { $ne: member._id } });
      if (duplicate) return NextResponse.json({ error: 'That school registration number is already linked to another member.' }, { status: 409 });
    }
    const update = { ...(email ? { email, emailUpdatedAt: now } : {}), ...(schoolRegNo ? { schoolRegNo } : {}), ...(year ? { year } : {}), detailsUpdatedAt: now };
    await db.collection<Member>('members').updateOne({ _id: member._id }, { $set: update });
    const confirmationEmail = email || member.email;
    let emailStatus: 'sent' | 'failed' | 'not_configured' | 'not_requested' = 'not_requested';
    if (hasUsableMemberEmail(confirmationEmail)) {
      const confirmation = await sendMemberEmailUpdateConfirmation({ ...member, ...update, email: confirmationEmail } as unknown as Member);
      emailStatus = confirmation.sent ? 'sent' : confirmation.configured ? 'failed' : 'not_configured';
      await db.collection<Member>('members').updateOne({ _id: member._id }, { $set: { emailUpdateConfirmationStatus: emailStatus, ...(confirmation.id ? { emailUpdateConfirmationId: confirmation.id, emailUpdateConfirmationSentAt: new Date().toISOString() } : {}) } });
    }
    const updatedEmail = email || member.email || null;
    const updatedSchoolRegNo = schoolRegNo || member.schoolRegNo || null;
    const updatedYear = year || getMemberYear(member) || null;
    return NextResponse.json({ ok: true, email: updatedEmail, schoolRegNo: updatedSchoolRegNo, year: updatedYear, profileFields: { email: hasUsableMemberEmail(updatedEmail || undefined), schoolRegNo: Boolean(updatedSchoolRegNo), year: Boolean(updatedYear) }, profileComplete: Boolean(hasUsableMemberEmail(updatedEmail || undefined) && updatedSchoolRegNo && updatedYear), emailStatus, message: emailStatus === 'sent' ? 'Your details were updated and a confirmation email was sent.' : 'Your existing LULS member record was verified and updated successfully.' });
  } catch {
    return NextResponse.json({ error: 'Unable to update your member details right now.' }, { status: 500 });
  }
}
