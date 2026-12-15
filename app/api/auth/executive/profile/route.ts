import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { ObjectId } from 'mongodb';
import { getAdminSession } from '@/lib/auth';
import { getDb } from '@/lib/data';
import { normalizeKenyanPhone } from '@/lib/leetec';

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session || session.role !== 'executive' || !session.leaderId || !ObjectId.isValid(session.leaderId)) return NextResponse.json({ error: 'Executive authentication required.' }, { status: 401 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const email = String(body.email || '').trim().toLowerCase();
    const phoneInput = String(body.phone || '').trim();
    const phone = phoneInput ? normalizeKenyanPhone(phoneInput) : '';
    const bio = String(body.bio || '').trim().slice(0, 800);
    const photo = String(body.photo || '').trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Enter a valid public email address or leave it blank.' }, { status: 400 });
    if (phoneInput && !/^\+254(?:1[0-9]|7[0-9])[0-9]{7}$/.test(phone)) return NextResponse.json({ error: 'Enter a valid Kenyan phone number, for example 0712 345 678.' }, { status: 400 });
    if (photo && !/^https?:\/\//i.test(photo)) return NextResponse.json({ error: 'Profile photo must be an HTTPS or HTTP image URL.' }, { status: 400 });
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The database is not configured for this deployment.' }, { status: 503 });
    const existing = await db.collection<any>('executiveLeaders').findOne({ _id: new ObjectId(session.leaderId) });
    if (!existing) return NextResponse.json({ error: 'Your executive record could not be found.' }, { status: 404 });
    if (email) {
      const duplicate = await db.collection('executiveLeaders').findOne({ email, _id: { $ne: new ObjectId(session.leaderId) } }, { projection: { _id: 1 } });
      if (duplicate) return NextResponse.json({ error: 'That email is already configured for another executive record.' }, { status: 409 });
    }
    const updatedAt = new Date().toISOString();
    await db.collection('executiveLeaders').updateOne({ _id: new ObjectId(session.leaderId) }, { $set: { email: email || undefined, phone, bio, photo: photo || undefined, updatedAt } });
    revalidatePath('/'); revalidatePath('/scholars'); revalidatePath(`/scholars/${existing.slug}`);
    return NextResponse.json({ ok: true, leader: { ...existing, email: email || undefined, phone, bio, photo: photo || undefined, updatedAt, _id: session.leaderId } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to update your public profile.' }, { status: 400 });
  }
}
