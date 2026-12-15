import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AdminContentManager } from '@/components/AdminContentManager';
import { AdminDashboard } from '@/components/AdminDashboard';
import { AdminMemberManager } from '@/components/AdminMemberManager';
import { ContentMedia } from '@/components/ContentMedia';
import type { PublicPost } from '@/lib/content';
import { sendContentAnnouncementEmail } from '@/lib/email';
import { getMemberYear } from '@/lib/preview';
import type { Member } from '@/lib/preview';
import { getKenyanPhoneCandidates } from '@/lib/leetec';
import { deduplicateMembers } from '@/lib/data';

const member: Member = {
  slug: 'ed-art-1158-25', regNo: 'ED/ART/1158/25', name: 'Test Member', role: 'LULS member', level: 'Year 4', interests: ['French'], bio: '', email: 'member@example.com', phone: '0712345678', status: 'approved', paymentStatus: 'paid', paymentAmount: 100, paymentCurrency: 'KES', retreatPaymentStatus: 'paid', retreatEmailStatus: 'sent', retreatAnnouncementEmailStatus: 'sent',
};

const event: PublicPost = {
  _id: '507f1f77bcf86cd799439011', type: 'event', title: 'Language research workshop', slug: 'language-research-workshop', excerpt: 'A practical LULS workshop.', body: 'Bring your questions.', tags: ['event'], author: 'LULS Desk', published: true, featured: true, createdAt: '2026-11-28T00:00:00.000Z', updatedAt: '2026-11-28T00:00:00.000Z', eventDate: 'Sunday, 29 November 2026 · 11:00 PM', eventLocation: 'Cherika pickup point', notificationSentCount: 1, media: [{ url: 'https://example.com/luls-workshop.jpg', type: 'image', contentType: 'image/jpeg', name: 'Workshop photo', alt: 'LULS workshop', caption: 'Students sharing language research.', isCover: true, uploadedAt: '2026-11-28T00:00:00.000Z' }, { url: 'https://example.com/luls-calendar.pdf', type: 'document', contentType: 'application/pdf', name: 'LULS calendar.pdf', alt: 'LULS calendar PDF', caption: '', isCover: false, uploadedAt: '2026-11-28T00:00:00.000Z' }],
};

test('content manager renders event and retreat publishing controls', () => {
  const html = renderToStaticMarkup(<AdminContentManager initialPosts={[event]} />);
  assert.match(html, /Event announcement/);
  assert.match(html, /Retreat announcement/);
  assert.match(html, /notify again/);
  assert.match(html, /Cherika pickup point/);
  assert.match(html, /Photos, videos, and documents/);
  assert.match(html, /2 files/);
  assert.match(html, /application\/pdf/);
});

test('admin dashboard renders all member filter controls and confirmed retreat metrics', () => {
  const html = renderToStaticMarkup(<AdminDashboard members={[member]} posts={[event]} email="admin@example.com" initialTab="search" />);
  assert.match(html, /All statuses/);
  assert.match(html, /All payments/);
  assert.match(html, /With email/);
  assert.match(html, /Retreat bookings/);
  assert.match(html, /1/);
});

test('legacy member study categories are recognized as years', () => {
  for (const category of ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Postgraduate']) {
    assert.equal(getMemberYear({ year: '', level: category }), category);
  }
  assert.equal(getMemberYear({ year: undefined, level: '  yEaR 2  ' }), 'Year 2');
  assert.equal(getMemberYear({ year: '', level: 'English' }), '');
  assert.equal(getMemberYear({ year: '', level: 'Year 5' }), '');
  assert.equal(getMemberYear({ year: 'Year 4', level: 'Year 2' }), 'Year 4');
  assert.equal(getMemberYear({ year: 'Postgraduate', level: 'English' }), 'Postgraduate');
  const html = renderToStaticMarkup(<AdminMemberManager initialMembers={[{ ...member, name: 'Virginia Irungu', regNo: 'ED/ART/0716/24', year: undefined, level: 'Year 3' }]} />);
  assert.match(html, /Virginia Irungu/);
  assert.match(html, />Year 3</);
  assert.doesNotMatch(html, /No year/);
});

test('member phone lookup accepts normalized and legacy local formats', () => {
  assert.deepEqual(getKenyanPhoneCandidates('0712 345 678'), ['+254712345678', '0712 345 678', '0712345678']);
  assert.deepEqual(getKenyanPhoneCandidates('+254712345678'), ['+254712345678', '0712345678']);
});

test('duplicate member records keep the most complete copy', () => {
  const incomplete = { ...member, _id: 'incomplete', email: '', schoolRegNo: undefined, year: undefined, level: 'English' };
  const complete = { ...member, _id: 'complete', email: 'member@example.com', schoolRegNo: 'ED/ART/1158/25', year: 'Year 4' };
  const result = deduplicateMembers([incomplete, complete]);
  assert.equal(result.length, 1);
  assert.equal(result[0]._id, 'complete');
});

test('public media renders PDF viewing and document download actions', () => {
  const html = renderToStaticMarkup(<ContentMedia media={[{ url: 'https://example.com/calendar.pdf', type: 'document', contentType: 'application/pdf', name: 'calendar.pdf', alt: 'LULS calendar', caption: '', isCover: false, uploadedAt: '2026-11-28T00:00:00.000Z' }, { url: 'https://example.com/calendar.docx', type: 'document', contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', name: 'calendar.docx', alt: 'LULS Word calendar', caption: '', isCover: false, uploadedAt: '2026-11-28T00:00:00.000Z' }]} />);
  assert.match(html, /<iframe/);
  assert.match(html, /Open calendar/);
  assert.match(html, /Download PDF/);
  assert.match(html, /View document/);
  assert.match(html, /Download document/);
});

test('event and retreat email templates render safe, client-friendly announcements', async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.RESEND_API_KEY;
  const originalFrom = process.env.EMAIL_FROM;
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const payloads: Array<Record<string, unknown>> = [];
  process.env.RESEND_API_KEY = 'test-key';
  process.env.EMAIL_FROM = 'LULS <updates@example.com>';
  process.env.NEXT_PUBLIC_SITE_URL = 'https://luls.example';
  globalThis.fetch = async (_input, init) => {
    payloads.push(JSON.parse(String(init?.body || '{}')) as Record<string, unknown>);
    return new Response(JSON.stringify({ id: 'email-test-id' }), { status: 200, headers: { 'content-type': 'application/json' } });
  };

  try {
    const posts = [
      { ...event, title: 'Language & research <workshop>', slug: 'language-research-workshop' },
      { ...event, type: 'retreat' as const, title: 'LULS retreat <2026>', slug: 'luls-retreat-2026', eventLocation: 'Thomson Falls' },
    ];
    for (const post of posts) {
      const result = await sendContentAnnouncementEmail(member, post);
      assert.equal(result.sent, true);
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = originalApiKey;
    if (originalFrom === undefined) delete process.env.EMAIL_FROM; else process.env.EMAIL_FROM = originalFrom;
    if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL; else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
  }

  assert.equal(payloads.length, 2);
  const [eventPayload, retreatPayload] = payloads;
  assert.match(String(eventPayload.subject), /^LULS Event:/);
  assert.match(String(retreatPayload.subject), /^LULS Retreat:/);
  for (const [payload, path, label] of [[eventPayload, '/events/language-research-workshop', 'LULS EVENT'], [retreatPayload, '/retreats/luls-retreat-2026', 'LULS RETREAT']] as const) {
    const html = String(payload.html);
    const text = String(payload.text);
    assert.match(html, new RegExp(label));
    assert.match(html, /style="/);
    assert.match(html, new RegExp(path));
    assert.match(html, /Sunday, 29 November 2026/);
    assert.match(html, /Thomson Falls|Cherika pickup point/);
    assert.match(text, new RegExp(path));
    assert.doesNotMatch(html, /<script/i);
    assert.equal((html.match(/<div\b/g) || []).length, (html.match(/<\/div>/g) || []).length);
  }
  assert.match(String(eventPayload.html), /Language &amp; research &lt;workshop&gt;/);
  assert.match(String(retreatPayload.html), /LULS retreat &lt;2026&gt;/);
});
