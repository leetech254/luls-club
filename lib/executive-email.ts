import { escapeHtml } from '@/lib/email';

function config() {
  return { apiKey: process.env.RESEND_API_KEY || '', from: process.env.EMAIL_FROM || '', replyTo: process.env.EMAIL_REPLY_TO || '' };
}

async function sendEmail(to: string[], subject: string, text: string, html: string, idempotencyKey: string) {
  const { apiKey, from, replyTo } = config();
  if (!apiKey || !from) return { sent: false as const, configured: false as const, error: 'Email is not configured. Add RESEND_API_KEY and EMAIL_FROM in Vercel.' };
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey.slice(0, 256) };
  const payload: Record<string, unknown> = { from, to, subject, text, html };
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

export async function sendExecutiveVerificationCodeEmail(input: { adminEmails: string[]; leaderName: string; leaderRole: string; executiveEmail: string; code: string; expiresAt: string }) {
  const safeName = escapeHtml(input.leaderName);
  const safeRole = escapeHtml(input.leaderRole);
  const safeEmail = escapeHtml(input.executiveEmail);
  const safeCode = escapeHtml(input.code);
  const safeExpiry = escapeHtml(new Date(input.expiresAt).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' }));
  const subject = `LULS executive account verification · ${input.leaderName}`;
  const text = `LULS executive account verification\n\nExecutive: ${input.leaderName}\nRole: ${input.leaderRole}\nEmail: ${input.executiveEmail}\n\nVerification code: ${input.code}\nExpires: ${new Date(input.expiresAt).toLocaleString('en-KE')}\n\nGive this code only to the verified executive after confirming their identity. The code is single-use.`;
  const html = `<div style="background:#f6f1e7;padding:32px 16px;font-family:Arial,sans-serif;color:#12244f"><div style="max-width:620px;margin:0 auto;background:#fffdf8;border:1px solid #e5ddce"><div style="background:#12244f;padding:28px 32px;color:#fffdf8"><div style="font-size:12px;letter-spacing:3px;color:#e8c36c;font-weight:700">LULS EXECUTIVE DESK</div><div style="font-size:18px;letter-spacing:2px;margin-top:8px">ACCOUNT VERIFICATION REQUEST</div></div><div style="padding:32px"><h1 style="font-family:Georgia,serif;font-size:30px;color:#12244f">Verify an executive account.</h1><p style="font-size:16px;line-height:1.7;color:#546076">An executive member has requested an account using the existing LULS leadership record below.</p><div style="background:#f1eadc;padding:20px;margin:24px 0;line-height:1.9"><strong>Name:</strong> ${safeName}<br/><strong>Role:</strong> ${safeRole}<br/><strong>Email:</strong> ${safeEmail}</div><div style="font-size:34px;letter-spacing:8px;font-weight:700;color:#12244f;text-align:center;background:#fff;border:2px dashed #c9962e;padding:18px;margin:24px 0">${safeCode}</div><p style="font-size:14px;line-height:1.7;color:#546076">Give this single-use code to the verified executive. It expires on <strong>${safeExpiry}</strong>.</p></div></div></div>`;
  return sendEmail(input.adminEmails, subject, text, html, `luls-executive-verification/${input.executiveEmail}/${input.code}`);
}

export async function sendExecutiveWelcomeEmail(input: { executiveEmail: string; leaderName: string; leaderRole: string }) {
  const safeName = escapeHtml(input.leaderName);
  const safeRole = escapeHtml(input.leaderRole);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://luls-club.leetec.online';
  const subject = `Welcome to the LULS executive workspace, ${input.leaderName}`;
  const text = `Dear ${input.leaderName},\n\nYour LULS executive workspace account is now active. You can sign in with ${input.executiveEmail} and the password you created.\n\nRole: ${input.leaderRole}\nWorkspace: ${siteUrl}/admin\n\nYou can publish LULS research, events, community updates, and learning resources.\n\nWelcome to the LULS executive desk.`;
  const html = `<div style="background:#f6f1e7;padding:32px 16px;font-family:Arial,sans-serif;color:#12244f"><div style="max-width:620px;margin:0 auto;background:#fffdf8;border:1px solid #e5ddce"><div style="background:#12244f;padding:28px 32px;color:#fffdf8"><div style="font-size:12px;letter-spacing:3px;color:#e8c36c;font-weight:700">LAIKIPIA UNIVERSITY</div><div style="font-size:18px;letter-spacing:2px;margin-top:8px">LANGUAGE SCHOLARS COMMUNITY</div></div><div style="padding:32px"><div style="color:#a07626;font-size:11px;letter-spacing:2px;font-weight:700">EXECUTIVE ACCOUNT ACTIVE</div><h1 style="font-family:Georgia,serif;font-size:32px;color:#12244f">Welcome, ${safeName}.</h1><p style="font-size:16px;line-height:1.7;color:#546076">Your executive workspace account is active. You can now sign in with your verified executive email and the password you created.</p><div style="background:#f1eadc;padding:20px;margin:24px 0;line-height:1.9"><strong>Executive role:</strong> ${safeRole}<br/><strong>Workspace:</strong> ${escapeHtml(`${siteUrl}/admin`)}</div><a href="${escapeHtml(`${siteUrl}/admin`)}" style="display:inline-block;background:#c9962e;color:#12244f;padding:14px 18px;text-decoration:none;font-weight:700">Open executive workspace</a><p style="font-size:14px;line-height:1.7;color:#546076;margin-top:28px">You can publish LULS research, events, community updates, and learning resources.</p></div></div></div>`;
  return sendEmail([input.executiveEmail], subject, text, html, `luls-executive-welcome/${input.executiveEmail}`);
}
