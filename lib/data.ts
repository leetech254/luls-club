import { MongoClient, type Filter } from 'mongodb';
import { Member } from '@/lib/preview';
import { getKenyanPhoneCandidates, normalizeKenyanPhone } from '@/lib/leetec';
import { buildLegacyMembers } from '@/lib/legacy-members';
export type { Member } from '@/lib/preview';

let clientPromise: Promise<MongoClient> | null = null;
export async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;
  if (!clientPromise) clientPromise = new MongoClient(uri).connect();
  const client = await clientPromise;
  const db = client.db(process.env.MONGODB_DB || 'luls_portal');
  await purgeUnpaidRegistrationRecords(db);
  await ensureMemberIdentifiers(db);
  await ensureLegacyMembers(db);
  await removeExactDuplicateMemberRecords(db);
  await normalizeClubRegistrationNumbers(db);
  await ensureMemberRegistrationIndexes(db);
  return db;
}

export async function nextClubRegNo(db: Awaited<ReturnType<MongoClient['db']>>) {
  const year = new Date().getFullYear().toString().slice(-2);
  let sequence = await db.collection('members').countDocuments({}) + 1;
  let candidate = `LULS/CLUB/${String(sequence).padStart(4, '0')}/${year}`;
  while (await db.collection('members').findOne({ $or: [{ clubRegNo: candidate }, { regNo: candidate }] }, { projection: { _id: 1 } })) {
    sequence += 1;
    candidate = `LULS/CLUB/${String(sequence).padStart(4, '0')}/${year}`;
  }
  return candidate;
}

async function purgeUnpaidRegistrationRecords(db: Awaited<ReturnType<MongoClient['db']>>) {
  await db.collection('members').deleteMany({
    $or: [
      { paymentStatus: { $in: ['rejected', 'cancelled', 'canceled', 'failed', 'declined'] } },
      { status: { $in: ['rejected', 'cancelled', 'canceled', 'failed', 'declined'] } },
      { paymentStatus: 'pending', paymentRequestId: { $exists: true } },
    ],
  });
  await db.collection('registrationPayments').deleteMany({
    status: { $in: ['rejected', 'cancelled', 'canceled', 'failed', 'declined'] },
  });
}

async function ensureMemberIdentifiers(db: Awaited<ReturnType<MongoClient['db']>>) {
  const members = await db.collection<Member>('members').find({ $or: [{ clubRegNo: { $exists: false } }, { clubRegNo: { $eq: null } }, { clubRegNo: '' }] } as any).sort({ createdAt: 1, _id: 1 }).toArray();
  for (const member of members) {
    const clubRegNo = await nextClubRegNo(db);
    const schoolRegNo = member.schoolRegNo || (!member.regNo.startsWith('LULS/') ? member.regNo : undefined);
    await db.collection('members').updateOne({ regNo: member.regNo }, { $set: { clubRegNo, regNo: clubRegNo, ...(schoolRegNo ? { schoolRegNo } : {}) } });
  }
}

async function normalizeClubRegistrationNumbers(db: Awaited<ReturnType<MongoClient['db']>>) {
  const members = await db.collection<Member>('members').find({}).sort({ createdAt: 1, _id: 1 }).toArray();
  if (!members.length) return;
  const year = new Date().getFullYear().toString().slice(-2);
  const assignments = members.map((member, index) => ({ member, next: `LULS/CLUB/${String(index + 1).padStart(4, '0')}/${year}` }));
  if (assignments.every(({ member, next }) => member.regNo === next && member.clubRegNo === next)) return;

  const mappings = assignments.map(({ member, next }) => ({
    old: [member.regNo, member.clubRegNo].filter((value): value is string => Boolean(value)),
    next,
  }));
  for (const { member } of assignments) {
    const temporary = `LULS/RENUMBER/${String(member._id)}`;
    await db.collection('members').updateOne({ _id: member._id as any }, { $set: { regNo: temporary, clubRegNo: temporary } });
  }
  for (const { old, next } of mappings) {
    if (!old.length) continue;
    await db.collection('registrationPayments').updateMany({ $or: [{ regNo: { $in: old } }, { clubRegNo: { $in: old } }] }, { $set: { regNo: next, clubRegNo: next } });
    await db.collection('retreatPayments').updateMany({ memberRegNo: { $in: old } }, { $set: { memberRegNo: next } });
  }
  for (const { member, next } of assignments) {
    const schoolRegNo = member.schoolRegNo || (!member.regNo.startsWith('LULS/') ? member.regNo : undefined);
    await db.collection('members').updateOne({ _id: member._id as any }, { $set: { regNo: next, clubRegNo: next, ...(schoolRegNo ? { schoolRegNo } : {}) } });
  }
}

async function removeExactDuplicateMemberRecords(db: Awaited<ReturnType<MongoClient['db']>>) {
  const members = await db.collection<Member>('members').find({}).sort({ createdAt: 1, _id: 1 }).toArray();
  const canonicalIds = new Set(deduplicateMembers(members).map((member) => String(member._id)));
  const duplicateIds = members.filter((member) => member._id && !canonicalIds.has(String(member._id))).map((member) => member._id).filter(Boolean);
  if (duplicateIds.length) await db.collection('members').deleteMany({ _id: { $in: duplicateIds as any[] } });
}

async function ensureMemberRegistrationIndexes(db: Awaited<ReturnType<MongoClient['db']>>) {
  await db.collection('members').createIndex({ regNo: 1 }, { unique: true });
  await db.collection('members').createIndex({ clubRegNo: 1 }, { unique: true, sparse: true });
  await db.collection('members').createIndex({ schoolRegNo: 1 }, { unique: true, sparse: true });
  await db.collection('members').createIndex({ phone: 1 }, { unique: true });
}

function hasUsableStoredEmail(value?: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function memberIdentityKeys(member: Member) {
  const numbers = [member.regNo, member.clubRegNo, member.schoolRegNo]
    .filter((value): value is string => Boolean(value?.trim()))
    .map((value) => `number:${value.trim().toUpperCase()}`);
  const phone = normalizeKenyanPhone(member.phone || '');
  return [...numbers, ...(phone ? [`phone:${phone}`] : [])];
}

function memberCompletenessScore(member: Member) {
  return [
    hasUsableStoredEmail(member.email) ? 4 : 0,
    member.schoolRegNo?.trim() ? 2 : 0,
    member.year?.trim() ? 2 : 0,
    member.phone?.trim() ? 1 : 0,
    member.paymentStatus === 'paid' ? 1 : 0,
  ].reduce((total, value) => total + value, 0);
}

/** Removes duplicate database rows while retaining the most complete copy. */
export function deduplicateMembers(members: Member[]) {
  const canonical = new Map<string, Member>();
  for (const member of members) {
    const keys = memberIdentityKeys(member);
    const existing = keys.map((key) => canonical.get(key)).find(Boolean);
    if (!existing) {
      keys.forEach((key) => canonical.set(key, member));
      continue;
    }
    const preferred = memberCompletenessScore(member) > memberCompletenessScore(existing) ? member : existing;
    [...new Set([...keys, ...memberIdentityKeys(existing)])].forEach((key) => canonical.set(key, preferred));
  }
  return [...new Set(canonical.values())].sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
}

async function ensureLegacyMembers(db: Awaited<ReturnType<typeof getDb>>) {
  if (!db) return;
  const legacyMembers = buildLegacyMembers();
  const existing = await db.collection<Member>('members').find({}, { projection: { regNo: 1, clubRegNo: 1, schoolRegNo: 1, phone: 1, name: 1 } }).toArray();
  const seenNumbers = new Set(existing.flatMap((member) => [member.regNo, member.clubRegNo, member.schoolRegNo].flatMap((value) => typeof value === 'string' && value ? [value.trim().toUpperCase()] : [])));
  const seenPhones = new Set(existing.map((member) => normalizeKenyanPhone(member.phone)).filter(Boolean));
  const seenNames = new Set(existing.map((member) => member.name.toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean));

  for (const member of legacyMembers) {
    const numbers = [member.regNo, member.clubRegNo].flatMap((value) => typeof value === 'string' && value ? [value.trim().toUpperCase()] : []);
    const nameKey = member.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const phoneKey = normalizeKenyanPhone(member.phone);
    if (numbers.some((number) => seenNumbers.has(number)) || seenPhones.has(phoneKey) || seenNames.has(nameKey)) continue;
    try {
      await db.collection<Member>('members').insertOne(member);
      numbers.forEach((number) => seenNumbers.add(number));
      seenPhones.add(phoneKey);
      seenNames.add(nameKey);
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
}

export async function listMembers(includePending = false) {
  const db = await getDb();
  if (!db) return [];
  await ensureLegacyMembers(db);
  const query: Partial<Member> = includePending ? {} : { status: 'approved' };
  const members = await db.collection<Member>('members').find(query).sort({ createdAt: 1, _id: 1 }).toArray();
  return deduplicateMembers(members).map((m) => ({ ...m, _id: m._id?.toString() }));
}

export async function getPublicMemberMetrics(excludedNames: string[] = []) {
  const db = await getDb();
  if (!db) return { activeMembers: 0, paidMembers: 0, researchInterests: 0 };
  const members = db.collection<Member>('members');
  void excludedNames;
  const memberFilter = {};
  const approvedFilter: Filter<Member> = { ...memberFilter, status: 'approved' };
  const [activeMembers, paidMembers, interestRows] = await Promise.all([
    members.countDocuments(approvedFilter),
    members.countDocuments({ ...approvedFilter, paymentStatus: 'paid' }),
    members.aggregate<{ _id: string }>([
      { $match: approvedFilter },
      { $unwind: '$interests' },
      { $match: { interests: { $type: 'string', $ne: '' } } },
      { $group: { _id: { $toLower: '$interests' } } },
    ]).toArray(),
  ]);
  return { activeMembers, paidMembers, researchInterests: interestRows.length };
}

export async function findMemberByIdentity(regNo: string, phone: string) {
  const normalizedRegNo = regNo.trim().toUpperCase();
  const phoneCandidates = getKenyanPhoneCandidates(phone);
  const db = await getDb();
  if (!db) return null;
  await ensureLegacyMembers(db);
  const member = await db.collection<Member>('members').findOne({ $and: [{ $or: [{ regNo: normalizedRegNo }, { schoolRegNo: normalizedRegNo }, { clubRegNo: normalizedRegNo }] }, { phone: { $in: phoneCandidates } }] });
  return member ? { ...member, _id: member._id?.toString() } : null;
}

export async function findMemberByLookup(value: string) {
  const input = value.trim();
  const normalizedRegNo = input.toUpperCase();
  const phoneCandidates = getKenyanPhoneCandidates(input);
  const escapedName = input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const db = await getDb();
  if (!db) return null;
  await ensureLegacyMembers(db);
  const exactName = await db.collection<Member>('members').findOne({ name: { $regex: `^${escapedName}$`, $options: 'i' } });
  if (exactName) return { ...exactName, _id: exactName._id?.toString() };
  const member = await db.collection<Member>('members').findOne({ $or: [{ regNo: normalizedRegNo }, { schoolRegNo: normalizedRegNo }, { clubRegNo: normalizedRegNo }, { phone: { $in: phoneCandidates } }, { name: { $regex: escapedName, $options: 'i' } }] });
  return member ? { ...member, _id: member._id?.toString() } : null;
}
