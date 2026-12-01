import { ObjectId } from 'mongodb';
import { getDb } from '@/lib/data';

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
};

function serialize(leader: ExecutiveLeader & { _id?: ObjectId | string }): ExecutiveLeader {
  return { ...leader, _id: leader._id?.toString() };
}

export async function listExecutiveLeaders(publishedOnly = true) {
  const db = await getDb();
  if (!db) return [] as ExecutiveLeader[];
  const query = publishedOnly ? { published: true } : {};
  const leaders = await db.collection<ExecutiveLeader>('executiveLeaders').find(query).sort({ sortOrder: 1, createdAt: 1 }).toArray();
  return leaders.map(serialize);
}

export async function findExecutiveLeaderBySlug(slug: string, publishedOnly = true) {
  const db = await getDb();
  if (!db) return null;
  const query: Record<string, unknown> = { slug };
  if (publishedOnly) query.published = true;
  const leader = await db.collection<ExecutiveLeader>('executiveLeaders').findOne(query);
  return leader ? serialize(leader) : null;
}
