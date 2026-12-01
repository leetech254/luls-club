import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { getAdminSession } from '@/lib/auth';
import { getDb } from '@/lib/data';
import { listExecutiveLeaders } from '@/lib/leaders';
import { normalizeKenyanPhone } from '@/lib/leetec';

function slugify(value: string) { return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''); }
function clean(body: Record<string, unknown>) {
  const name = String(body.name || '').trim();
  const role = String(body.role || '').trim();
  const phone = normalizeKenyanPhone(String(body.phone || ''));
  const bio = String(body.bio || '').trim();
  const photo = String(body.photo || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const sortOrder = Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 0;
  if (!name || !role || !bio) throw new Error('Name, leadership role, and biography are required.');
  if (phone && !/^\+254(?:1[0-9]|7[0-9])[0-9]{7}$/.test(phone)) throw new Error('Enter a valid Kenyan leader phone number.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address or leave it blank.');
  if (photo && !/^https?:\/\//i.test(photo)) throw new Error('Leader photo must be an HTTPS or HTTP image URL.');
  return { name, role, phone, bio, photo: photo || undefined, email: email || undefined, sortOrder, published: body.published !== false };
}

export async function GET() {
  if (!(await getAdminSession())) return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  try { return NextResponse.json({ leaders: await listExecutiveLeaders(false) }); }
  catch { return NextResponse.json({ error: 'Unable to load executive leaders.' }, { status: 500 }); }
}

export async function POST(request: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  try {
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The database is not configured for this deployment.' }, { status: 503 });
    const body = await request.json() as Record<string, unknown>;
    const values = clean(body);
    const existing = await db.collection('executiveLeaders').findOne({ name: { $regex: `^${values.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } }, { projection: { _id: 1 } });
    if (existing) return NextResponse.json({ error: 'This executive leader is already in the public leadership directory. Edit the existing record instead.' }, { status: 409 });
    const now = new Date().toISOString();
    const slug = `${slugify(values.name)}-${Date.now().toString().slice(-6)}`;
    const record = { ...values, slug, createdAt: now, updatedAt: now };
    await db.collection('executiveLeaders').insertOne(record);
    return NextResponse.json({ ok: true, leader: record }, { status: 201 });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to add executive leader.' }, { status: 400 }); }
}

export async function PATCH(request: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  try {
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The database is not configured for this deployment.' }, { status: 503 });
    const body = await request.json() as Record<string, unknown>;
    const id = String(body.id || '');
    if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Executive leader record not found.' }, { status: 404 });
    const values = clean(body);
    const updatedAt = new Date().toISOString();
    const result = await db.collection('executiveLeaders').updateOne({ _id: new ObjectId(id) }, { $set: { ...values, updatedAt } });
    if (!result.matchedCount) return NextResponse.json({ error: 'Executive leader record not found.' }, { status: 404 });
    const leader = await db.collection('executiveLeaders').findOne({ _id: new ObjectId(id) });
    return NextResponse.json({ ok: true, leader: leader ? { ...leader, _id: leader._id.toString() } : null });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to update executive leader.' }, { status: 400 }); }
}

export async function DELETE(request: Request) {
  if (!(await getAdminSession())) return NextResponse.json({ error: 'Admin authentication required.' }, { status: 401 });
  try {
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The database is not configured for this deployment.' }, { status: 503 });
    const id = new URL(request.url).searchParams.get('id') || '';
    if (!ObjectId.isValid(id)) return NextResponse.json({ error: 'Executive leader record not found.' }, { status: 404 });
    const result = await db.collection('executiveLeaders').deleteOne({ _id: new ObjectId(id) });
    if (!result.deletedCount) return NextResponse.json({ error: 'Executive leader record not found.' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: 'Unable to remove executive leader.' }, { status: 400 }); }
}
