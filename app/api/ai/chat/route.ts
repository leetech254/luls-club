import { NextResponse } from 'next/server';

const siteContext = `You are LULS AI, the friendly assistant for the Laikipia University Language Scholars Community. LULS is open to students from every Laikipia University course. It helps students research, share, and learn languages including German, Spanish, sign language, French, English, Kiswahili, and more. New members register with their university registration number, contact details, language interests, and biography, then pay a KES 100 registration fee through an M-Pesa STK Push. A member account is created only after successful payment. Members can look up their account by registration number, name, or phone number. The official WhatsApp group is https://chat.whatsapp.com/GQmAeNvM95P2ht4HOsjzke?s=cl&p=a&iam=2. LULS support is available on WhatsApp at https://wa.me/254723617436 or by calling +254 723 617 436. Important current retreat fact: the Thomson Falls member retreat scheduled for Sunday, 29 November 2026 has ended. Do not describe it as upcoming, available, or open for new registration or payment. Tell users to check the public Research & updates area for future events and retreat announcements. Never invent payment status, member records, dates, contacts, or policies. Do not request passwords, M-Pesa PINs, or private member details. Keep answers concise, warm, and practical.`;

function fallback(question: string) {
  const value = question.toLowerCase();
  if (value.includes('register') || value.includes('join') || value.includes('membership')) return 'All Laikipia University students are welcome, whatever their course. Open Register, complete your scholar details, choose the M-Pesa number for the KES 100 fee, and confirm the STK Push. Your member account is created only after successful payment.';
  if (value.includes('language') || value.includes('german') || value.includes('spanish') || value.includes('french') || value.includes('kiswahili') || value.includes('sign')) return 'You can explore German, Spanish, sign language, French, English, Kiswahili, and more. LULS is a space to research, share, and learn across languages and cultures.';
  if (value.includes('payment') || value.includes('mpesa') || value.includes('stk') || value.includes('100')) return 'The registration fee is KES 100. The M-Pesa STK Push is sent to the separate payment number you enter. Keep the phone available, confirm the merchant details, and enter your M-Pesa PIN. No member account is created if payment fails or is cancelled.';
  if (value.includes('account') || value.includes('search') || value.includes('lookup')) return 'Use Check account and search with your registration number, name, or phone number. Personal details are kept private.';
  if (value.includes('whatsapp') || value.includes('group')) return 'Join the official LULS WhatsApp group directly here: https://chat.whatsapp.com/GQmAeNvM95P2ht4HOsjzke?s=cl&p=a&iam=2';
  if (value.includes('support') || value.includes('help') || value.includes('contact') || value.includes('call')) return 'For LULS support, WhatsApp +254 723 617 436 here: https://wa.me/254723617436 or call +254 723 617 436. Please do not share your M-Pesa PIN or password.';
  if (value.includes('retreat') || value.includes('thomson')) return 'The Thomson Falls LULS member retreat scheduled for Sunday, 29 November 2026 has ended. New retreat registration and payment are closed. Check the public Research & updates area for future LULS events and retreat announcements.';
  return 'I can help with joining LULS, language activities, the KES 100 registration payment, account lookup, the WhatsApp group, or retreat updates. The Thomson Falls retreat on 29 November 2026 has ended; check Research & updates for future announcements.';
}

type ChatMessage = { role: 'user' | 'assistant'; content: string };

async function askOpenRouter(messages: ChatMessage[], question: string) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'https://luls-club.leetec.online', 'X-Title': 'LULS AI' }, body: JSON.stringify({ model: process.env.OPENROUTER_MODEL || 'openrouter/free', temperature: 0.3, max_tokens: 220, messages: [{ role: 'system', content: siteContext }, ...messages.map((message) => ({ role: message.role, content: message.content.slice(0, 500) }))] }), signal: AbortSignal.timeout(12000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return null;
  const answer = data?.choices?.[0]?.message?.content;
  return typeof answer === 'string' && answer.trim() ? answer.trim() : fallback(question);
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const messages = Array.isArray(body.messages) ? body.messages.filter((message: unknown) => message && typeof message === 'object' && ['user', 'assistant'].includes(String((message as { role?: string }).role)) && typeof (message as { content?: unknown }).content === 'string').slice(-12) as ChatMessage[] : [];
    const question = String(messages.at(-1)?.content || '').trim().slice(0, 500);
    if (!question) return NextResponse.json({ error: 'Ask LULS AI a question first.' }, { status: 400 });

    const openRouterAnswer = await askOpenRouter(messages, question).catch(() => null);
    if (openRouterAnswer) return NextResponse.json({ message: openRouterAnswer, provider: 'openrouter-free' });
    return NextResponse.json({ message: fallback(question), provider: 'luls-fallback' });
  } catch {
    return NextResponse.json({ message: fallback(''), provider: 'luls-fallback' });
  }
}
