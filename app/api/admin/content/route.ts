import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireWorkspacePermission } from '@/lib/auth';
import { getDb } from '@/lib/data';
import { contentPath, findPostById, listPosts, type ContentPaymentLink, type ContentType, type NotificationPreference, type PublicPost } from '@/lib/content';
import { ObjectId } from 'mongodb';
import { normalizeMedia } from '@/lib/media';

const types: ContentType[] = ['research', 'update', 'event', 'retreat'];
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100);
function invalidateContent(post?: Pick<PublicPost, 'type' | 'slug'>) {
  revalidatePath('/');
  revalidatePath('/research');
  revalidatePath('/updates');
  revalidatePath('/events');
  revalidatePath('/retreat');
  revalidatePath('/retreats');
  if (post) revalidatePath(contentPath(post));
}
function clean(body: Record<string, unknown>, existing?: PublicPost) {
  const title = String(body.title ?? existing?.title ?? '').trim();
  const type = String(body.type ?? existing?.type ?? 'research') as ContentType;
  const excerpt = String(body.excerpt ?? existing?.excerpt ?? '').trim();
  const contentBody = String(body.body ?? existing?.body ?? '').trim();
  const author = String(body.author ?? existing?.author ?? 'LULS Research Desk').trim();
  const eventDate = String(body.eventDate ?? existing?.eventDate ?? '').trim();
  const eventLocation = String(body.eventLocation ?? existing?.eventLocation ?? '').trim();
  const notificationPreference = String(body.notificationPreference ?? existing?.notificationPreference ?? 'in-app') as NotificationPreference;
  const paymentMethod = String(body.paymentMethod ?? existing?.paymentLink?.method ?? 'external') as 'external' | 'leetec-stk';
  const paymentUrl = String(body.paymentUrl ?? existing?.paymentLink?.url ?? '').trim();
  const paymentMode = String(body.paymentMode ?? existing?.paymentLink?.mode ?? 'fixed') as ContentPaymentLink['mode'];
  const paymentCurrency = String(body.paymentCurrency ?? existing?.paymentLink?.currency ?? 'KES').trim().toUpperCase().slice(0, 8);
  const paymentLabel = String(body.paymentLabel ?? existing?.paymentLink?.label ?? '').trim().slice(0, 100);
  const parsedPaymentAmount = Number(body.paymentAmount ?? existing?.paymentLink?.amount ?? 0);
  const paymentAmount = Number.isFinite(parsedPaymentAmount) && parsedPaymentAmount > 0 ? Math.round(parsedPaymentAmount * 100) / 100 : undefined;
  const paymentLink = (paymentUrl || paymentMethod === 'leetec-stk') ? { method: paymentMethod, ...(paymentUrl ? { url: paymentUrl } : {}), mode: paymentMode, ...(paymentAmount ? { amount: paymentAmount } : {}), currency: paymentCurrency || 'KES', ...(paymentLabel ? { label: paymentLabel } : {}) } : undefined;
  const media = normalizeMedia(body.media, existing?.media);
  const tags = String(body.tags ?? existing?.tags?.join(',') ?? '').split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 8);
  const slug = slugify(String(body.slug ?? existing?.slug ?? title));
  if (!title || title.length < 4) throw new Error('Add a clear post title.');
  if (!types.includes(type)) throw new Error('Choose Research, Community update, Event, or Retreat.');
  if (!excerpt || !contentBody) throw new Error('Add a short summary and post content.');
  if ((type === 'event' || type === 'retreat') && !eventDate) throw new Error('Add the event or retreat date.');
  if ((type === 'event' || type === 'retreat') && !eventLocation) throw new Error('Add the event or retreat location.');
  if (!slug) throw new Error('A usable post link could not be created.');
  if (!['in-app', 'email', 'both'].includes(notificationPreference)) throw new Error('Choose in-app, email, or both notification delivery.');
  if (paymentLink && type !== 'event' && type !== 'retreat') throw new Error('Payment methods can only be added to an event or retreat.');
  if (paymentUrl && !/^https?:\/\//i.test(paymentUrl)) throw new Error('Payment link must start with https:// or http://.');
  if (paymentUrl && paymentMethod !== 'external') throw new Error('Lee Tec STK payments do not use an external payment URL.');
  if (paymentLink && !['fixed', 'flexible'].includes(paymentMode)) throw new Error('Choose a fixed or flexible payment method.');
  if (paymentMethod === 'leetec-stk' && !paymentAmount) throw new Error('Add the total amount required for this event so members can pay in installments.');
  if (paymentLink && paymentMode === 'fixed' && !paymentAmount) throw new Error('Add a positive fixed payment amount.');
  if (!['external', 'leetec-stk'].includes(paymentMethod)) throw new Error('Choose a valid payment method.');
  return { title, type, excerpt, body: contentBody, author: author || 'LULS Research Desk', tags, slug, eventDate: eventDate || undefined, eventLocation: eventLocation || undefined, ...(paymentLink ? { paymentLink } : {}), media, notificationPreference, published: body.published === undefined ? (existing?.published ?? false) : Boolean(body.published), featured: body.featured === undefined ? (existing?.featured ?? false) : Boolean(body.featured) };
}

export async function GET() {
  if (!(await requireWorkspacePermission('content'))) return NextResponse.json({ error: 'Workspace permission required.' }, { status: 401 });
  return NextResponse.json({ posts: await listPosts() });
}

export async function POST(request: Request) {
  if (!(await requireWorkspacePermission('content'))) return NextResponse.json({ error: 'Workspace permission required.' }, { status: 401 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The database is not configured for this deployment.' }, { status: 503 });
    const values = clean(body);
    const duplicate = await db.collection('contentPosts').findOne({ type: values.type, slug: values.slug });
    if (duplicate) return NextResponse.json({ error: 'A post with this title/link already exists in this section.' }, { status: 409 });
    const now = new Date().toISOString();
    const post = { ...values, createdAt: now, updatedAt: now };
    const result = await db.collection('contentPosts').insertOne(post);
    invalidateContent(post);
    return NextResponse.json({ ok: true, post: { ...post, _id: result.insertedId.toString() } }, { status: 201 });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to create post.' }, { status: 400 }); }
}

export async function PATCH(request: Request) {
  if (!(await requireWorkspacePermission('content'))) return NextResponse.json({ error: 'Workspace permission required.' }, { status: 401 });
  try {
    const body = await request.json() as Record<string, unknown>;
    const id = String(body.id || '');
    const existing = await findPostById(id);
    if (!existing || !ObjectId.isValid(id)) return NextResponse.json({ error: 'Post not found.' }, { status: 404 });
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The database is not configured for this deployment.' }, { status: 503 });
    const values = clean(body, existing);
    const duplicate = await db.collection('contentPosts').findOne({ type: values.type, slug: values.slug, _id: { $ne: new ObjectId(id) } });
    if (duplicate) return NextResponse.json({ error: 'Another post already uses this section and link.' }, { status: 409 });
    const update = { ...values, updatedAt: new Date().toISOString() };
    const contentFields = ['title', 'type', 'excerpt', 'body', 'author', 'tags', 'slug', 'eventDate', 'eventLocation', 'paymentLink', 'media', 'published', 'notificationPreference'] as const;
    const contentChanged = contentFields.some((field) => JSON.stringify(existing[field]) !== JSON.stringify(values[field]));
    const notificationReset = contentChanged ? { notificationSentTo: [], notificationSentCount: 0, notificationFailedCount: 0 } : {};
    await db.collection('contentPosts').updateOne(
      { _id: new ObjectId(id) },
      { $set: { ...update, ...notificationReset }, ...(!values.paymentLink ? { $unset: { paymentLink: '', ...(contentChanged ? { notificationSentAt: '' } : {}) } } : contentChanged ? { $unset: { notificationSentAt: '' } } : {}) },
    );
    invalidateContent(existing);
    invalidateContent(update);
    return NextResponse.json({ ok: true, post: { ...existing, ...update, ...notificationReset, ...(contentChanged ? { notificationSentAt: undefined } : {}), _id: id } });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to update post.' }, { status: 400 }); }
}

export async function DELETE(request: Request) {
  if (!(await requireWorkspacePermission('content'))) return NextResponse.json({ error: 'Workspace permission required.' }, { status: 401 });
  try {
    const body = await request.json() as { id?: string };
    if (!body.id || !ObjectId.isValid(body.id)) return NextResponse.json({ error: 'Post not found.' }, { status: 404 });
    const db = await getDb();
    if (!db) return NextResponse.json({ error: 'The database is not configured for this deployment.' }, { status: 503 });
    const result = await db.collection('contentPosts').deleteOne({ _id: new ObjectId(body.id) });
    if (!result.deletedCount) return NextResponse.json({ error: 'Post not found.' }, { status: 404 });
    invalidateContent();
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: 'Unable to delete post.' }, { status: 400 }); }
}
