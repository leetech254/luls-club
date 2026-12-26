import type { Member } from '@/lib/preview';
import { contentPath, type ContentType, type PublicPost } from '@/lib/content';

export function escapeHtml(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] || character);
}

function config() {
  return { apiKey: process.env.RESEND_API_KEY || '', from: process.env.EMAIL_FROM || '', replyTo: process.env.EMAIL_REPLY_TO || '' };
}

const contentEmailTemplates: Record<ContentType, { label: string; subjectLabel: string; intro: string; cta: string }> = {
  event: { label: 'LULS EVENT', subjectLabel: 'Event', intro: 'A new LULS event has been published for the community.', cta: 'View event details' },
  retreat: { label: 'LULS RETREAT', subjectLabel: 'Retreat', intro: 'A new LULS retreat announcement has been published for members.', cta: 'View retreat details' },
  research: { label: 'LULS RESEARCH', subjectLabel: 'Research post', intro: 'A new LULS research post is available from the public knowledge desk.', cta: 'Read the research post' },
  update: { label: 'LULS COMMUNITY UPDATE', subjectLabel: 'Community update', intro: 'A new LULS community update is available for you.', cta: 'Read the community update' },
};

export async function sendPaymentWelcomeEmail(member: Member, receipt?: string) {
  const { apiKey, from, replyTo } = config();
  if (!apiKey || !from) return { sent: false as const, configured: false as const, error: 'Email is not configured. Add RESEND_API_KEY and EMAIL_FROM in Vercel.' };
  if (!member.email) return { sent: false as const, configured: true as const, error: 'Member email address is missing.' };

  const paidDate = member.paidAt ? new Date(member.paidAt).toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' }) : new Date().toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' });
  const safeName = escapeHtml(member.name);
  const safeRegNo = escapeHtml(member.regNo);
  const safeSchoolRegNo = escapeHtml(member.schoolRegNo || 'Not supplied');
  const safeClubRegNo = escapeHtml(member.clubRegNo || member.regNo);
  const safeYear = escapeHtml(member.year || 'Not supplied');
  const safeReceipt = escapeHtml(receipt || member.paymentReceipt || 'Pending provider receipt');
  const safePaidDate = escapeHtml(paidDate);
  const safePhone = escapeHtml(member.paymentPhone || member.phone);
  const safeReference = escapeHtml(member.paymentReference || member.paymentRequestId || 'Available in your LULS account');
  const idempotencyKey = `luls-payment-welcome/${member.paymentRequestId || member.paymentReference || member.regNo}`.slice(0, 256);
  const subject = `Welcome to LULS, ${member.name} · KES 100 payment confirmed`;
  const text = `Dear ${member.name},\n\nThank you for registering with Laikipia University Language Scholars Community. Your KES 100 registration payment has been confirmed with status SUCCESS, and you are now an official LULS member.\n\nSchool registration number: ${member.schoolRegNo || 'Not supplied'}\nYear of study: ${member.year || 'Not supplied'}\nLULS club number: ${member.clubRegNo || member.regNo}\nM-Pesa number: ${member.paymentPhone || member.phone}\nM-Pesa receipt: ${receipt || member.paymentReceipt || 'Pending provider receipt'}\nPayment status: SUCCESS\nPayment date: ${paidDate}\nLee Tec request/payment reference: ${member.paymentReference || member.paymentRequestId || 'Available in your LULS account'}\nAmount: KES 100\n\nKeep this email for your records. You can check your account at ${process.env.NEXT_PUBLIC_SITE_URL || ''}/account.\n\nWelcome to the circle,\nLaikipia University Language Scholars Community`;
  const html = `<div style="background:#f6f1e7;padding:32px 16px;font-family:Arial,sans-serif;color:#12244f"><div style="max-width:620px;margin:0 auto;background:#fffdf8;border:1px solid #e5ddce"><div style="background:#12244f;padding:28px 32px;color:#fffdf8"><div style="font-size:12px;letter-spacing:3px;color:#e8c36c;font-weight:700">LAIKIPIA UNIVERSITY</div><div style="font-size:18px;letter-spacing:2px;margin-top:8px">LANGUAGE SCHOLARS COMMUNITY</div></div><div style="padding:32px"><div style="color:#a07626;font-size:11px;letter-spacing:2px;font-weight:700">PAYMENT CONFIRMED · OFFICIAL MEMBER</div><h1 style="font-family:Georgia,serif;font-size:34px;margin:14px 0;color:#12244f">Welcome, ${safeName}.</h1><p style="font-size:16px;line-height:1.7;color:#546076">Thank you for registering. Your KES 100 payment has been confirmed with status <strong>SUCCESS</strong>, and you are now an official member of Laikipia University Language Scholars Community.</p><div style="background:#f1eadc;padding:20px;margin:24px 0"><div style="font-size:11px;color:#806f55;letter-spacing:1px">MEMBERSHIP RECEIPT</div><p style="line-height:1.8;margin:10px 0"><strong>School registration number:</strong> ${safeSchoolRegNo}<br/><strong>Year of study:</strong> ${safeYear}<br/><strong>LULS club number:</strong> ${safeClubRegNo}<br/><strong>M-Pesa number:</strong> ${safePhone}<br/><strong>Receipt:</strong> ${safeReceipt}<br/><strong>Payment status:</strong> SUCCESS<br/><strong>Payment date:</strong> ${safePaidDate}<br/><strong>Lee Tec reference:</strong> ${safeReference}<br/><strong>Amount:</strong> KES 100</p></div><p style="font-size:14px;line-height:1.7;color:#546076">Keep this email for your records. Your account is now available through the LULS member lookup.</p><a href="${escapeHtml(process.env.NEXT_PUBLIC_SITE_URL || '')}/account" style="display:inline-block;background:#c9962e;color:#12244f;padding:14px 18px;text-decoration:none;font-weight:700">View my LULS account</a><p style="font-size:14px;line-height:1.7;color:#546076;margin-top:28px">Welcome to the circle,<br/><strong>Laikipia University Language Scholars Community</strong></p></div></div></div>`;
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey };
  const payload: Record<string, unknown> = { from, to: [member.email], subject, html, text };
  if (replyTo) payload.reply_to = replyTo;

  try {
    const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers, body: JSON.stringify(payload) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { sent: false as const, configured: true as const, error: data?.message || data?.name || `Email provider returned HTTP ${response.status}.` };
    return { sent: true as const, configured: true as const, id: data?.id ? String(data.id) : undefined };
  } catch {
    return { sent: false as const, configured: true as const, error: 'Unable to connect to the email provider.' };
  }
}

export async function sendMemberEmailUpdateConfirmation(member: Member) {
  const { apiKey, from, replyTo } = config();
  if (!apiKey || !from) return { sent: false as const, configured: false as const, error: 'Email is not configured.' };
  if (!member.email) return { sent: false as const, configured: true as const, error: 'Member email address is missing.' };
  const safeName = escapeHtml(member.name);
  const safeSchoolRegNo = escapeHtml(member.schoolRegNo || 'Not supplied');
  const safeClubRegNo = escapeHtml(member.clubRegNo || member.regNo);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://luls-club.leetec.online';
  const subject = 'LULS member details updated successfully';
  const safeYear = escapeHtml(member.year || 'Not supplied');
  const text = `Dear ${member.name},\n\nYour LULS member details were updated successfully.\n\nSchool registration number: ${member.schoolRegNo || 'Not supplied'}\nLULS club number: ${member.clubRegNo || member.regNo}\nYear of study: ${member.year || 'Not supplied'}\nEmail: ${member.email}\n\nYou can check your account at ${siteUrl}/account.\n\nLaikipia University Language Scholars Community`;
  const html = `<div style="background:#f6f1e7;padding:32px 16px;font-family:Arial,sans-serif;color:#12244f"><div style="max-width:620px;margin:0 auto;background:#fffdf8;border:1px solid #e5ddce"><div style="background:#12244f;padding:28px 32px;color:#fffdf8"><div style="font-size:12px;letter-spacing:3px;color:#e8c36c;font-weight:700">LAIKIPIA UNIVERSITY</div><div style="font-size:18px;letter-spacing:2px;margin-top:8px">LANGUAGE SCHOLARS COMMUNITY</div></div><div style="padding:32px"><div style="color:#a07626;font-size:11px;letter-spacing:2px;font-weight:700">MEMBER DETAILS UPDATED</div><h1 style="font-family:Georgia,serif;font-size:32px;margin:14px 0;color:#12244f">Your LULS record is up to date.</h1><p style="font-size:16px;line-height:1.7;color:#546076">Dear ${safeName}, your member details were updated successfully. Future LULS research, event, retreat, and community notifications will use the email address below.</p><div style="background:#f1eadc;padding:20px;margin:24px 0;line-height:1.9"><strong>School registration number:</strong> ${safeSchoolRegNo}<br/><strong>LULS club number:</strong> ${safeClubRegNo}<br/><strong>Year of study:</strong> ${safeYear}<br/><strong>Email:</strong> ${escapeHtml(member.email)}</div><a href="${escapeHtml(`${siteUrl}/account`)}" style="display:inline-block;background:#c9962e;color:#12244f;padding:14px 18px;text-decoration:none;font-weight:700">View my LULS account</a><p style="font-size:14px;line-height:1.7;color:#546076;margin-top:28px">Laikipia University Language Scholars Community</p></div></div></div>`;
  const updateKey = String((member as Member & { emailUpdateAt?: string }).emailUpdateAt || Date.now());
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `luls-email-update/${member.clubRegNo || member.regNo}/${updateKey}`.slice(0, 256) };
  const payload: Record<string, unknown> = { from, to: [member.email], subject, html, text };
  if (replyTo) payload.reply_to = replyTo;
  try {
    const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers, body: JSON.stringify(payload) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { sent: false as const, configured: true as const, error: data?.message || data?.name || `Email provider returned HTTP ${response.status}.` };
    return { sent: true as const, configured: true as const, id: data?.id ? String(data.id) : undefined };
  } catch { return { sent: false as const, configured: true as const, error: 'Unable to connect to the email provider.' }; }
}

export async function sendRetreatPaymentConfirmationEmail(member: Member, receipt?: string) {
  const { apiKey, from, replyTo } = config();
  if (!apiKey || !from) return { sent: false as const, configured: false as const, error: 'Email is not configured. Add RESEND_API_KEY and EMAIL_FROM in Vercel.' };
  if (!member.email) return { sent: false as const, configured: true as const, error: 'Member email address is missing.' };

  const paidDate = member.retreatPaidAt ? new Date(member.retreatPaidAt).toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' }) : new Date().toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' });
  const safeName = escapeHtml(member.name);
  const safeRegNo = escapeHtml(member.regNo);
  const safeReceipt = escapeHtml(receipt || member.retreatPaymentReceipt || 'Pending provider receipt');
  const safePaidDate = escapeHtml(paidDate);
  const safePhone = escapeHtml(member.retreatPaymentPhone || member.paymentPhone || member.phone);
  const safeReference = escapeHtml(member.retreatPaymentReference || member.retreatPaymentRequestId || 'Available in your LULS account');
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || '';
  const idempotencyKey = `luls-retreat-payment/${member.retreatPaymentRequestId || member.retreatPaymentReference || member.regNo}`.slice(0, 256);
  const subject = `retreat payment confirmed · ${member.name}`;
  const text = `Dear ${member.name},\n\nYour KES 200 the published retreat retreat payment has been confirmed. You are booked for the LULS member retreat on the published retreat date.\n\nEvent: LULS member retreat\nRetreat date: the published retreat date\nDestination: the announced LULS retreat destination\nRegistration number: ${member.regNo}\nEmail: ${member.email || 'Not supplied'}\nContact phone: ${member.phone}\nRetreat M-Pesa number: ${member.retreatPaymentPhone || member.paymentPhone || member.phone}\nM-Pesa receipt: ${receipt || member.retreatPaymentReceipt || 'Pending provider receipt'}\nPayment status: SUCCESS\nPayment date: ${paidDate}\nLee Tec reference: ${member.retreatPaymentReference || member.retreatPaymentRequestId || 'Available in your LULS account'}\nAmount: KES 200\n\nKeep this email for your records. You can check your booking at ${siteUrl}/retreat.\n\nWe look forward to travelling with you,\nLaikipia University Language Scholars Community`;
  const html = `<div style="background:#f6f1e7;padding:32px 16px;font-family:Arial,sans-serif;color:#12244f"><div style="max-width:620px;margin:0 auto;background:#fffdf8;border:1px solid #e5ddce"><div style="background:#12244f;padding:28px 32px;color:#fffdf8"><div style="font-size:12px;letter-spacing:3px;color:#e8c36c;font-weight:700">LAIKIPIA UNIVERSITY</div><div style="font-size:18px;letter-spacing:2px;margin-top:8px">LANGUAGE SCHOLARS COMMUNITY</div></div><div style="padding:32px"><div style="color:#a07626;font-size:11px;letter-spacing:2px;font-weight:700">RETREAT BOOKING CONFIRMED</div><h1 style="font-family:Georgia,serif;font-size:34px;margin:14px 0;color:#12244f">See you at the published retreat, ${safeName}.</h1><p style="font-size:16px;line-height:1.7;color:#546076">Your KES 200 contribution has been confirmed. You are booked for the LULS member retreat on <strong>the published retreat date</strong>.</p><div style="background:#f1eadc;padding:20px;margin:24px 0"><div style="font-size:11px;color:#806f55;letter-spacing:1px">RETREAT PAYMENT RECEIPT</div><p style="line-height:1.8;margin:10px 0"><strong>Member:</strong> ${safeName}<br/><strong>Registration number:</strong> ${safeRegNo}<br/><strong>Email:</strong> ${escapeHtml(member.email || 'Not supplied')}<br/><strong>Contact phone:</strong> ${escapeHtml(member.phone)}<br/><strong>Retreat M-Pesa number:</strong> ${safePhone}<br/><strong>Receipt:</strong> ${safeReceipt}<br/><strong>Payment status:</strong> SUCCESS<br/><strong>Payment date:</strong> ${safePaidDate}<br/><strong>Lee Tec reference:</strong> ${safeReference}<br/><strong>Amount:</strong> KES 200<br/><strong>Destination:</strong> the announced LULS retreat destination</p></div><p style="font-size:14px;line-height:1.7;color:#546076">Keep this email for your records. It confirms your retreat payment and booking.</p><a href="${escapeHtml(`${siteUrl}/retreat`)}" style="display:inline-block;background:#c9962e;color:#12244f;padding:14px 18px;text-decoration:none;font-weight:700">View retreat details</a><p style="font-size:14px;line-height:1.7;color:#546076;margin-top:28px">We look forward to travelling with you,<br/><strong>Laikipia University Language Scholars Community</strong></p></div></div></div>`;
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey };
  const payload: Record<string, unknown> = { from, to: [member.email], subject, html, text };
  if (replyTo) payload.reply_to = replyTo;

  try {
    const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers, body: JSON.stringify(payload) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { sent: false as const, configured: true as const, error: data?.message || data?.name || `Email provider returned HTTP ${response.status}.` };
    return { sent: true as const, configured: true as const, id: data?.id ? String(data.id) : undefined };
  } catch { return { sent: false as const, configured: true as const, error: 'Unable to connect to the email provider.' }; }
}

export async function sendRetreatAnnouncementEmail(member: Member) {
  const { apiKey, from, replyTo } = config();
  if (!apiKey || !from) return { sent: false as const, configured: false as const, error: 'Email is not configured. Add RESEND_API_KEY and EMAIL_FROM in Vercel.' };
  if (!member.email) return { sent: false as const, configured: true as const, error: 'Member email address is missing.' };
  const safeName = escapeHtml(member.name);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://luls-club.leetec.online';
  const whatsapp = 'https://wa.me/254723617436';
  const subject = 'Important LULS retreat update · latest retreat arrangements';
  const text = `Dear ${member.name},\n\nThis is an important update for all approved LULS members about the the published retreat retreat.\n\nEvent: LULS member retreat\nDate: the published retreat date\nMeeting / pickup point: the published pickup point\nStart time: the published start time\nContribution: KES 200 for transport and entry\nPayment deadline: the published deadline time, the published deadline (East Africa Time)\n\nNew retreat payments close automatically at the deadline. If you have already started a payment prompt, complete it on your M-Pesa phone and keep your receipt.\n\nFor support, call +254 723 617 436 or WhatsApp us at ${whatsapp}.\nRetreat details: ${siteUrl}/retreat\n\nWe look forward to travelling with you,\nLaikipia University Language Scholars Community`;
  const html = `<div style="background:#f6f1e7;padding:32px 16px;font-family:Arial,sans-serif;color:#12244f"><div style="max-width:620px;margin:0 auto;background:#fffdf8;border:1px solid #e5ddce"><div style="background:#12244f;padding:28px 32px;color:#fffdf8"><div style="font-size:12px;letter-spacing:3px;color:#e8c36c;font-weight:700">LAIKIPIA UNIVERSITY</div><div style="font-size:18px;letter-spacing:2px;margin-top:8px">LANGUAGE SCHOLARS COMMUNITY</div></div><div style="padding:32px"><div style="color:#a07626;font-size:11px;letter-spacing:2px;font-weight:700">IMPORTANT RETREAT UPDATE</div><h1 style="font-family:Georgia,serif;font-size:32px;margin:14px 0;color:#12244f">LULS retreat details</h1><p style="font-size:16px;line-height:1.7;color:#546076">Dear ${safeName}, here are the confirmed arrangements for the LULS member retreat.</p><div style="background:#f1eadc;padding:20px;margin:24px 0;line-height:1.9"><strong>Date:</strong> the published retreat date<br/><strong>Meeting / pickup point:</strong> the published pickup point<br/><strong>Start time:</strong> the published start time<br/><strong>Contribution:</strong> KES 200 · Transport and entry<br/><strong>Payment deadline:</strong> the published deadline time, the published deadline (East Africa Time)</div><p style="font-size:14px;line-height:1.7;color:#546076"><strong>Important:</strong> New retreat payments close automatically at the deadline. If you have already started a payment prompt, complete it on your M-Pesa phone and keep your receipt.</p><p style="font-size:14px;line-height:1.7;color:#546076">Need help? Call <strong>+254 723 617 436</strong> or <a href="${whatsapp}" style="color:#1d6b42;font-weight:700">WhatsApp LULS support</a>.</p><a href="${escapeHtml(`${siteUrl}/retreat`)}" style="display:inline-block;background:#c9962e;color:#12244f;padding:14px 18px;text-decoration:none;font-weight:700">View retreat details</a><p style="font-size:14px;line-height:1.7;color:#546076;margin-top:28px">We look forward to travelling with you,<br/><strong>Laikipia University Language Scholars Community</strong></p></div></div></div>`;
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `luls-retreat-announcement/2026-11-28/${member.regNo}`.slice(0, 256) };
  const payload: Record<string, unknown> = { from, to: [member.email], subject, html, text };
  if (replyTo) payload.reply_to = replyTo;
  try {
    const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers, body: JSON.stringify(payload) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { sent: false as const, configured: true as const, error: data?.message || data?.name || `Email provider returned HTTP ${response.status}.` };
    return { sent: true as const, configured: true as const, id: data?.id ? String(data.id) : undefined };
  } catch { return { sent: false as const, configured: true as const, error: 'Unable to connect to the email provider.' }; }
}

export async function sendContentAnnouncementEmail(member: Member, post: PublicPost) {
  const { apiKey, from, replyTo } = config();
  if (!apiKey || !from) return { sent: false as const, configured: false as const, error: 'Email is not configured. Add RESEND_API_KEY and EMAIL_FROM in Vercel.' };
  if (!member.email) return { sent: false as const, configured: true as const, error: 'Member email address is missing.' };
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://luls-club.leetec.online';
  const template = contentEmailTemplates[post.type];
  const safeName = escapeHtml(member.name);
  const safeTitle = escapeHtml(post.title);
  const safeExcerpt = escapeHtml(post.excerpt);
  const safeDate = escapeHtml(post.eventDate || 'See event details');
  const safeLocation = escapeHtml(post.eventLocation || 'See event details');
  const path = contentPath(post);
  const subject = `LULS ${template.subjectLabel}: ${post.title}`;
  const isCalendarPost = post.type === 'event' || post.type === 'retreat';
  const detailText = isCalendarPost ? `\nDate: ${post.eventDate || 'See event details'}\nLocation: ${post.eventLocation || 'See event details'}` : '';
  const detailHtml = isCalendarPost ? `<div style="background:#f1eadc;padding:20px;margin:24px 0;line-height:1.9"><strong>Date:</strong> ${safeDate}<br/><strong>Location:</strong> ${safeLocation}</div>` : '';
  const text = `Dear ${member.name},\n\n${template.intro}\n\n${post.title}\n\n${post.excerpt}${detailText}\n\n${template.cta}: ${siteUrl}${path}\n\nLaikipia University Language Scholars Community`;
  const html = `<div style="background:#f6f1e7;padding:32px 16px;font-family:Arial,sans-serif;color:#12244f"><div style="max-width:620px;margin:0 auto;background:#fffdf8;border:1px solid #e5ddce"><div style="background:#12244f;padding:28px 32px;color:#fffdf8"><div style="font-size:12px;letter-spacing:3px;color:#e8c36c;font-weight:700">${template.label}</div><div style="font-size:18px;letter-spacing:2px;margin-top:8px">LANGUAGE SCHOLARS COMMUNITY</div></div><div style="padding:32px"><div style="color:#a07626;font-size:11px;letter-spacing:2px;font-weight:700">${template.subjectLabel.toUpperCase()}</div><h1 style="font-family:Georgia,serif;font-size:32px;margin:14px 0;color:#12244f">${safeTitle}</h1><p style="font-size:16px;line-height:1.7;color:#546076">Dear ${safeName}, ${template.intro}</p><p style="font-size:16px;line-height:1.7;color:#546076">${safeExcerpt}</p>${detailHtml}<a href="${escapeHtml(`${siteUrl}${path}`)}" style="display:inline-block;background:#c9962e;color:#12244f;padding:14px 18px;text-decoration:none;font-weight:700">${template.cta}</a><p style="font-size:14px;line-height:1.7;color:#546076;margin-top:28px">Laikipia University Language Scholars Community</p></div></div></div>`;
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `luls-content/${post.slug}/${member.regNo}`.slice(0, 256) };
  const payload: Record<string, unknown> = { from, to: [member.email], subject, html, text };
  if (replyTo) payload.reply_to = replyTo;
  try {
    const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers, body: JSON.stringify(payload) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { sent: false as const, configured: true as const, error: data?.message || data?.name || `Email provider returned HTTP ${response.status}.` };
    return { sent: true as const, configured: true as const, id: data?.id ? String(data.id) : undefined };
  } catch { return { sent: false as const, configured: true as const, error: 'Unable to connect to the email provider.' }; }
}


export async function sendEventPaymentConfirmationEmail(payment: { eventTitle: string; eventSlug: string; memberName: string; schoolRegNo?: string; email?: string; amount: number; currency: string; receipt?: string; paidAt?: string; pickupLocation?: string; totalPaid: number; remainingAmount: number; fullyPaid: boolean; requestId: string }) {
  const { apiKey, from, replyTo } = config();
  if (!apiKey || !from) return { sent: false as const, configured: false as const, error: 'Email is not configured. Add RESEND_API_KEY and EMAIL_FROM in Vercel.' };
  if (!payment.email) return { sent: false as const, configured: true as const, error: 'Member email address is missing.' };
  const safeName = escapeHtml(payment.memberName);
  const safeEvent = escapeHtml(payment.eventTitle);
  const safeSchoolRegNo = escapeHtml(payment.schoolRegNo || 'Not supplied');
  const safeReceipt = escapeHtml(payment.receipt || 'Pending provider receipt');
  const safePickup = escapeHtml(payment.pickupLocation || 'Not supplied');
  const paidAt = payment.paidAt ? new Date(payment.paidAt).toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' }) : new Date().toLocaleDateString('en-KE', { day: 'numeric', month: 'long', year: 'numeric' });
  const safePaidAt = escapeHtml(paidAt);
  const statusLine = payment.fullyPaid ? 'Your required event amount is now fully paid.' : `Your remaining event balance is ${payment.currency} ${payment.remainingAmount}. You may make another installment later.`;
  const subject = `${payment.eventTitle} payment confirmed · ${payment.currency} ${payment.amount}`;
  const text = `Dear ${payment.memberName},\n\nYour payment for ${payment.eventTitle} has been confirmed.\n\nSchool registration number: ${payment.schoolRegNo || 'Not supplied'}\nInstallment received: ${payment.currency} ${payment.amount}\nTotal paid so far: ${payment.currency} ${payment.totalPaid}\nRemaining balance: ${payment.currency} ${payment.remainingAmount}\nPick-up location: ${payment.pickupLocation || 'Not supplied'}\nM-Pesa receipt: ${payment.receipt || 'Pending provider receipt'}\nPayment date: ${paidAt}\n\n${statusLine}\n\nKeep this email for your records.\n\nLaikipia University Language Scholars Community`;
  const html = `<div style="background:#f6f1e7;padding:32px 16px;font-family:Arial,sans-serif;color:#12244f"><div style="max-width:620px;margin:0 auto;background:#fffdf8;border:1px solid #e5ddce"><div style="background:#12244f;padding:28px 32px;color:#fffdf8"><div style="font-size:12px;letter-spacing:3px;color:#e8c36c;font-weight:700">LULS EVENT PAYMENT</div><div style="font-size:18px;letter-spacing:2px;margin-top:8px">LANGUAGE SCHOLARS COMMUNITY</div></div><div style="padding:32px"><div style="color:#a07626;font-size:11px;letter-spacing:2px;font-weight:700">PAYMENT CONFIRMED</div><h1 style="font-family:Georgia,serif;font-size:32px;margin:14px 0;color:#12244f">Payment received, ${safeName}.</h1><p style="font-size:16px;line-height:1.7;color:#546076">Your payment for <strong>${safeEvent}</strong> has been confirmed.</p><div style="background:#f1eadc;padding:20px;margin:24px 0;line-height:1.9"><strong>School registration number:</strong> ${safeSchoolRegNo}<br/><strong>Installment received:</strong> ${escapeHtml(payment.currency)} ${payment.amount}<br/><strong>Total paid so far:</strong> ${escapeHtml(payment.currency)} ${payment.totalPaid}<br/><strong>Remaining balance:</strong> ${escapeHtml(payment.currency)} ${payment.remainingAmount}<br/><strong>Pick-up location:</strong> ${safePickup}<br/><strong>M-Pesa receipt:</strong> ${safeReceipt}<br/><strong>Payment date:</strong> ${safePaidAt}</div><p style="font-size:15px;line-height:1.7;color:#546076"><strong>${escapeHtml(statusLine)}</strong></p><p style="font-size:14px;line-height:1.7;color:#546076">Keep this email for your records. You can search your event payment details again using your school registration number and contact phone.</p><p style="font-size:14px;line-height:1.7;color:#546076;margin-top:28px">Laikipia University Language Scholars Community</p></div></div></div>`;
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `luls-event-payment/${payment.requestId}`.slice(0, 256) };
  const payload: Record<string, unknown> = { from, to: [payment.email], subject, html, text };
  if (replyTo) payload.reply_to = replyTo;
  try {
    const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers, body: JSON.stringify(payload) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { sent: false as const, configured: true as const, error: data?.message || data?.name || `Email provider returned HTTP ${response.status}.` };
    return { sent: true as const, configured: true as const, id: data?.id ? String(data.id) : undefined };
  } catch { return { sent: false as const, configured: true as const, error: 'Unable to connect to the email provider.' }; }
}
