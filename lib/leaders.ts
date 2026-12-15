import { ObjectId } from 'mongodb';
import { getDb } from '@/lib/data';
import { executiveRoleRank, normalizeExecutiveRole } from '@/lib/leader-order';
export { executiveRoleRank, normalizeExecutiveRole } from '@/lib/leader-order';
export type ExecutiveLeader = {
  _id?: string;
  slug: string;
  name: string;
  role: string;
  phone: string;
  email?: string;
  bio: string;
  photo?: string;
  published: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  accountEnabled?: boolean;
};

function normalizePhoneCandidate(value: string) {
  const digits = value.replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) return `+${digits}`;
  if (digits.length === 10 && digits.startsWith('0')) return `+254${digits.slice(1)}`;
  return '';
}

export function parseExecutiveBulkText(text: string) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).flatMap((line) => {
    const cleaned = line.replace(/^\s*(?:\d+\s*[.)-]|[-*•])\s*/, '').trim().replace(/^\.+\s*/, '');
    if (!cleaned || /^luls leaders?\b/i.test(cleaned) || /^official members?\b/i.test(cleaned)) return [];
    const phoneMatch = cleaned.match(/(?:\+?254[\s-]?[17](?:[\s-]?\d){8}|0[17](?:[\s-]?\d){8})/);
    const phone = phoneMatch ? normalizePhoneCandidate(phoneMatch[0]) : '';
    const withoutPhone = phoneMatch ? `${cleaned.slice(0, phoneMatch.index)}${cleaned.slice((phoneMatch.index || 0) + phoneMatch[0].length)}`.trim() : cleaned;
    const parts = withoutPhone.split(/\s*(?:_|—|–|\||\t|\s+-\s+|-\s*(?=[A-Za-z])|:\s+)\s*/).map((part) => part.trim()).filter(Boolean);
    let name = (parts[0] || withoutPhone).replace(/^[.\s]+|[.\s]+$/g, '').trim();
    let role = parts.slice(1).join(' ').replace(/^[-_:\s]+|[-_:\s]+$/g, '').trim();
    if (!role) {
      const roleStart = withoutPhone.search(/\b(?:chairperson|vice\s+chairperson|secretary\s+general|treasurer|tresurer|organizing|organised|academic|research|partnership|engagement|publicity|communication|fourth|third|second|first|fitst|cs|pcs)\b/i);
      if (roleStart > 0) {
        name = withoutPhone.slice(0, roleStart).replace(/^[.\s]+|[.\s]+$/g, '').trim();
        role = withoutPhone.slice(roleStart).trim();
      }
    }
    if (!name || !role) return [];
    return [{ name, role: normalizeExecutiveRole(role), phone }];
  });
}

function serialize(leader: ExecutiveLeader & { _id?: ObjectId | string }): ExecutiveLeader {
  return {
    _id: leader._id?.toString(),
    slug: leader.slug,
    name: leader.name,
    role: leader.role,
    phone: leader.phone,
    email: leader.email,
    bio: leader.bio,
    photo: leader.photo,
    published: leader.published,
    sortOrder: leader.sortOrder,
    createdAt: leader.createdAt,
    updatedAt: leader.updatedAt,
    accountEnabled: leader.accountEnabled,
  };
}

export async function listExecutiveLeaders(publishedOnly = true) {
  const db = await getDb();
  if (!db) return [] as ExecutiveLeader[];
  const query = publishedOnly ? { published: true } : {};
  const leaders = await db.collection<ExecutiveLeader>('executiveLeaders').find(query).toArray();
  return leaders.map(serialize).sort((a, b) => executiveRoleRank(a.role) - executiveRoleRank(b.role) || a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
}

export async function findExecutiveLeaderBySlug(slug: string, publishedOnly = true) {
  const db = await getDb();
  if (!db) return null;
  const query: Record<string, unknown> = { slug };
  if (publishedOnly) query.published = true;
  const leader = await db.collection<ExecutiveLeader>('executiveLeaders').findOne(query);
  return leader ? serialize(leader) : null;
}

export async function findExecutiveLeaderById(id: string, publishedOnly = false) {
  const db = await getDb();
  if (!db || !ObjectId.isValid(id)) return null;
  const query: Record<string, unknown> = { _id: new ObjectId(id) };
  if (publishedOnly) query.published = true;
  const leader = await db.collection<ExecutiveLeader>('executiveLeaders').findOne(query);
  return leader ? serialize(leader) : null;
}
