import { NextResponse } from 'next/server';
import { getAdminSession, hasWorkspacePermission } from '@/lib/auth';
import { listMembers } from '@/lib/data';

export const dynamic = 'force-dynamic';
type ExportType = 'members' | 'registered-members' | 'payments' | 'retreat';

function csvCell(value: unknown) {
  const text = value == null ? '' : Array.isArray(value) ? value.join('; ') : String(value);
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

function csv(rows: Record<string, unknown>[], columns: string[]) {
  return [columns, ...rows.map((row) => columns.map((column) => row[column]))]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n') + '\r\n';
}

function pdf(rows: Record<string, unknown>[], columns: string[], title: string) {
  const text = (value: unknown) => String(value ?? '').replace(/\\/g, '\\\\').replace(/[()]/g, '\\$&').replace(/[\r\n]+/g, ' ').slice(0, 92);
  const lines = [title, `Generated ${new Date().toLocaleString('en-GB')}`, columns.join(' | '), ...rows.map((row) => columns.map((column) => text(row[column])).join(' | '))];
  const commands = ['BT', '/F1 9 Tf', '48 780 Td', ...lines.flatMap((line) => [`(${text(line)}) Tj`, '0 -14 Td']), 'ET'].join('\n');
  const objects = [`<< /Type /Catalog /Pages 2 0 R >>`, `<< /Type /Pages /Kids [3 0 R] /Count 1 >>`, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`, `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`, `<< /Length ${commands.length} >>\nstream\n${commands}\nendstream`];
  let output = '%PDF-1.4\n'; const offsets = [0];
  objects.forEach((object, index) => { offsets.push(output.length); output += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const start = output.length; output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => String(offset).padStart(10, '0') + ' 00000 n ').join('\n')}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return output;
}

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Workspace authentication required.' }, { status: 401 });
  const url = new URL(request.url);
  const type = url.searchParams.get('type') as ExportType | null;
  const format = url.searchParams.get('format') || 'csv';
  if (type !== 'members' && type !== 'registered-members' && type !== 'payments' && type !== 'retreat') return NextResponse.json({ error: 'Export type must be registered-members, payments, or retreat.' }, { status: 400 });
  const permission = type === 'payments' ? 'payments' : type === 'retreat' ? 'retreats' : 'exports';
  if (!hasWorkspacePermission(session, permission)) return NextResponse.json({ error: 'You do not have permission to export these records.' }, { status: 403 });
  if (format !== 'csv' && format !== 'pdf') return NextResponse.json({ error: 'Export format must be csv or pdf.' }, { status: 400 });

  try {
    const members = await listMembers(true);
    const exportedAt = new Date().toISOString();
    if (type === 'retreat') {
      const db = await (await import('@/lib/data')).getDb();
      const records = db ? await db.collection('retreatPayments').find({ status: 'paid' }).sort({ paidAt: -1, createdAt: -1 }).toArray() : [];
      const recordedMembers = new Set(records.map((record) => record.memberRegNo));
      const legacyRecords = members.filter((member) => member.retreatPaymentStatus === 'paid' && !recordedMembers.has(member.regNo)).map((member) => ({ memberRegNo: member.regNo, memberName: member.name, email: member.email, contactPhone: member.phone, mpesaPhone: member.retreatPaymentPhone || member.paymentPhone, amount: 200, currency: 'KES', status: 'paid', requestId: member.retreatPaymentRequestId, reference: member.retreatPaymentReference, receipt: member.retreatPaymentReceipt, paidAt: member.retreatPaidAt, event: 'LULS retreat payment', retreatDate: undefined, destination: undefined, emailStatus: member.retreatEmailStatus, emailSentAt: member.retreatEmailSentAt, emailId: member.retreatEmailId, createdAt: member.createdAt, updatedAt: member.retreatPaidAt }));
      const allRecords = [...records, ...legacyRecords];
      const columns = ['member_registration_number', 'member_name', 'email', 'contact_phone', 'mpesa_phone', 'event', 'retreat_date', 'destination', 'amount', 'currency', 'status', 'request_id', 'payment_reference', 'receipt', 'paid_at', 'email_status', 'email_sent_at', 'email_id', 'created_at', 'updated_at'];
      const rows = allRecords.map((record) => ({ member_registration_number: record.memberRegNo, member_name: record.memberName, email: record.email, contact_phone: record.contactPhone, mpesa_phone: record.mpesaPhone, event: record.event, retreat_date: record.retreatDate, destination: record.destination, amount: record.amount, currency: record.currency, status: record.status, request_id: record.requestId, payment_reference: record.reference, receipt: record.receipt, paid_at: record.paidAt, email_status: record.emailStatus, email_sent_at: record.emailSentAt, email_id: record.emailId, created_at: record.createdAt, updated_at: record.updatedAt }));
      const body = format === 'pdf' ? pdf(rows, columns, 'LULS retreat payment records') : `\uFEFF${csv(rows, columns)}`;
      if (format === 'pdf') return new NextResponse(body, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="luls-retreat-${exportedAt.slice(0, 10)}.pdf"`, 'Cache-Control': 'no-store' } });
      return new NextResponse(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="luls-retreat-${exportedAt.slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' } });
    }
    const memberExport = type === 'members' || type === 'registered-members';
    const columns = memberExport
      ? ['registration_number', 'name', 'email', 'contact_phone', 'mpesa_stk_phone', 'role', 'study_level', 'interests', 'bio', 'membership_status', 'payment_status', 'payment_amount', 'payment_currency', 'payment_reference', 'payment_method', 'payment_request_id', 'payment_receipt', 'paid_at', 'registered_at', 'welcome_email_status', 'welcome_email_sent_at', 'welcome_email_id', 'slug', 'photo']
      : ['registration_number', 'member_name', 'contact_phone', 'mpesa_stk_phone', 'email', 'payment_status', 'payment_amount', 'payment_currency', 'payment_reference', 'payment_method', 'payment_request_id', 'payment_receipt', 'paid_at', 'registered_at'];
    const rows = members.map((member) => memberExport
      ? { registration_number: member.regNo, name: member.name, email: member.email, contact_phone: member.phone, mpesa_stk_phone: member.paymentPhone, role: member.role, study_level: member.level, interests: member.interests, bio: member.bio, membership_status: member.status, payment_status: member.paymentStatus, payment_amount: member.paymentAmount, payment_currency: member.paymentCurrency, payment_reference: member.paymentReference, payment_method: member.paymentMethod, payment_request_id: member.paymentRequestId, payment_receipt: member.paymentReceipt, paid_at: member.paidAt, registered_at: member.createdAt, welcome_email_status: member.welcomeEmailStatus, welcome_email_sent_at: member.welcomeEmailSentAt, welcome_email_id: member.welcomeEmailId, slug: member.slug, photo: member.photo }
      : { registration_number: member.regNo, member_name: member.name, contact_phone: member.phone, mpesa_stk_phone: member.paymentPhone, email: member.email, payment_status: member.paymentStatus, payment_amount: member.paymentAmount, payment_currency: member.paymentCurrency, payment_reference: member.paymentReference, payment_method: member.paymentMethod, payment_request_id: member.paymentRequestId, payment_receipt: member.paymentReceipt, paid_at: member.paidAt, registered_at: member.createdAt });
    const body = format === 'pdf' ? pdf(rows, columns, memberExport ? 'LULS registered members' : 'LULS payment records') : `\uFEFF${csv(rows, columns)}`;
    if (format === 'pdf') return new NextResponse(body, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="luls-${type}-${exportedAt.slice(0, 10)}.pdf"`, 'Cache-Control': 'no-store' } });
    return new NextResponse(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="luls-${type}-${exportedAt.slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Unable to export records.' }, { status: 500 });
  }
}
