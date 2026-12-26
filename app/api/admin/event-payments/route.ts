import { NextResponse } from 'next/server';
import { requireWorkspacePermission } from '@/lib/auth';
import { getDb } from '@/lib/data';

export async function GET(request: Request) {
  const session = await requireWorkspacePermission('payments');
  if (!session && !(await requireWorkspacePermission('retreats'))) return NextResponse.json({ error: 'Payment workspace permission required.' }, { status: 403 });
  const eventSlug = new URL(request.url).searchParams.get('eventSlug')?.trim().toLowerCase() || '';
  const db = await getDb();
  if (!db) return NextResponse.json({ payments: [] });
  const query = eventSlug ? { eventSlug } : {};
  const payments = await db.collection('eventPayments').find(query).sort({ paidAt: -1, createdAt: -1 }).limit(1000).toArray();
  return NextResponse.json({ payments: payments.map((payment) => ({ ...payment, _id: payment._id.toString() })) });
}
