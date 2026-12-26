import { NextResponse } from 'next/server';
import { getAdminSession, hasWorkspacePermission } from '@/lib/auth';
import { listMembers } from '@/lib/data';

export const dynamic = 'force-dynamic';
type ExportType = 'members' | 'registered-members' | 'payments' | 'retreat' | 'event';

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

function memberRegisterPdf(rows: Record<string, unknown>[], generatedAt: string) {
  const pageWidth = 595;
  const pageHeight = 842;
  const margin = 42;
  const tableTop = 704;
  const rowHeight = 24;
  const headerHeight = 28;
  const columns = [
    { key: 'registration_number', label: 'Registration number', x: margin, width: 170 },
    { key: 'name', label: 'Member name', x: margin + 170, width: 220 },
    { key: 'contact_phone', label: 'Phone number', x: margin + 390, width: pageWidth - margin * 2 - 390 },
  ];
  const escape = (value: unknown, limit = 40) => String(value ?? '').replace(/\\/g, '\\\\').replace(/[()]/g, '\\$&').replace(/[\r\n]+/g, ' ').slice(0, limit);
  const rowsPerPage = 24;
  const pages: string[] = [];
  for (let start = 0; start < rows.length || start === 0; start += rowsPerPage) {
    const pageRows = rows.slice(start, start + rowsPerPage);
    const pageNumber = Math.floor(start / rowsPerPage) + 1;
    const commands = [
      'q', '0.071 0.141 0.310 rg', `0 ${pageHeight - 112} ${pageWidth} 112 re`, 'f', 'Q',
      'BT', '/F2 21 Tf', '1 1 1 rg', `1 0 0 1 ${margin} ${pageHeight - 52} Tm`, '(LULS CLUB) Tj',
      '0 -22 Td', '/F1 10 Tf', '(Registered member contact list) Tj', '0 -15 Td', '/F1 8 Tf', '0.80 0.84 0.91 rg',
      `(${escape(`Generated ${generatedAt}`)}) Tj`, 'ET',
      'q', '0.788 0.588 0.180 rg', `${margin} ${pageHeight - 118} ${pageWidth - margin * 2} 5 re`, 'f', 'Q',
      'BT', '/F2 14 Tf', '0.071 0.141 0.310 rg', `1 0 0 1 ${margin} ${pageHeight - 150} Tm`, '(Registered members)',
      '0 -16 Td', '/F1 8 Tf', '0.42 0.45 0.52 rg', `(${escape(`${rows.length} member${rows.length === 1 ? '' : 's'} · page ${pageNumber}`)}) Tj`, 'ET',
      'q', '0.071 0.141 0.310 rg', `${margin} ${tableTop - headerHeight} ${pageWidth - margin * 2} ${headerHeight} re`, 'f', 'Q',
      'BT', '/F2 8 Tf', '1 1 1 rg',
    ];
    columns.forEach((column) => commands.push(`1 0 0 1 ${column.x + 8} ${tableTop - 18} Tm`, `(${column.label}) Tj`));
    commands.push('ET');
    pageRows.forEach((row, index) => {
      const y = tableTop - headerHeight - index * rowHeight;
      commands.push('q', index % 2 === 0 ? '0.965 0.949 0.906 rg' : '1 1 1 rg', `${margin} ${y - rowHeight} ${pageWidth - margin * 2} ${rowHeight} re`, 'f', 'Q', 'BT', '/F1 9 Tf', '0.071 0.141 0.310 rg');
      columns.forEach((column) => commands.push(`1 0 0 1 ${column.x + 8} ${y - 16} Tm`, `(${escape(row[column.key])}) Tj`));
      commands.push('ET');
    });
    commands.push('BT', '/F1 8 Tf', '0.42 0.45 0.52 rg', `1 0 0 1 ${margin} 28 Tm`, '(Laikipia University Language Scholars Community)', 'ET');
    pages.push(commands.join('\n'));
    if (!pageRows.length) break;
  }
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pages.map((_, index) => `${5 + index} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  ];
  pages.forEach((content, index) => {
    const contentId = 5 + pages.length + index;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`);
  });
  pages.forEach((content) => objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
  let output = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(output.length); output += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const startXref = output.length;
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n `).join('\n')}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${startXref}\n%%EOF`;
  return output;
}

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'Workspace authentication required.' }, { status: 401 });
  const url = new URL(request.url);
  const type = url.searchParams.get('type') as ExportType | null;
  const format = url.searchParams.get('format') || 'csv';
  const view = url.searchParams.get('view') || 'full';
  if (type !== 'members' && type !== 'registered-members' && type !== 'payments' && type !== 'retreat' && type !== 'event') return NextResponse.json({ error: 'Export type must be registered-members, payments, retreat, or event.' }, { status: 400 });
  const permission = type === 'payments' || type === 'event' ? 'payments' : type === 'retreat' ? 'retreats' : 'exports';
  if (!hasWorkspacePermission(session, permission) && !(type === 'event' && hasWorkspacePermission(session, 'retreats'))) return NextResponse.json({ error: 'You do not have permission to export these records.' }, { status: 403 });
  if (format !== 'csv' && format !== 'pdf') return NextResponse.json({ error: 'Export format must be csv or pdf.' }, { status: 400 });

  try {
    const members = await listMembers(true);
    const exportedAt = new Date().toISOString();
    if (type === 'event') {
      const db = await (await import('@/lib/data')).getDb();
      const eventSlug = url.searchParams.get('eventSlug')?.trim().toLowerCase() || '';
      const records = db ? await db.collection('eventPayments').find({ ...(eventSlug ? { eventSlug } : {}), status: 'paid' }).sort({ paidAt: -1, createdAt: -1 }).toArray() : [];
      const totals = new Map<string, number>();
      records.forEach((record) => totals.set(`${record.eventSlug}:${record.memberRegNo}`, (totals.get(`${record.eventSlug}:${record.memberRegNo}`) || 0) + Number(record.amount || 0)));
      const columns = ['event', 'pickup_location', 'school_registration_number', 'member_registration_number', 'member_name', 'email', 'contact_phone', 'mpesa_phone', 'installment_amount', 'total_paid', 'required_total', 'remaining_balance', 'currency', 'status', 'request_id', 'payment_reference', 'receipt', 'paid_at', 'created_at'];
      const rows = records.map((record) => { const totalPaid = totals.get(`${record.eventSlug}:${record.memberRegNo}`) || 0; const required = Number(record.targetAmount || 0); return { event: record.eventTitle, pickup_location: record.pickupLocation, school_registration_number: record.schoolRegNo, member_registration_number: record.memberRegNo, member_name: record.memberName, email: record.email, contact_phone: record.contactPhone, mpesa_phone: record.mpesaPhone, installment_amount: record.amount, total_paid: totalPaid, required_total: required || '', remaining_balance: required ? Math.max(0, required - totalPaid) : '', currency: record.currency, status: record.status, request_id: record.requestId, payment_reference: record.reference, receipt: record.receipt, paid_at: record.paidAt, created_at: record.createdAt }; });
      const body = format === 'pdf' ? pdf(rows, columns, 'LULS event paid-member list') : `\uFEFF${csv(rows, columns)}`;
      const filename = `luls-event-payments-${exportedAt.slice(0, 10)}.${format}`;
      return new NextResponse(body, { headers: { 'Content-Type': format === 'pdf' ? 'application/pdf' : 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${filename}"`, 'Cache-Control': 'no-store' } });
    }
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
    const compact = memberExport && format === 'pdf' && view === 'contact-list';
    const compactRows = rows.map((row) => ({ registration_number: row.registration_number, name: row.name, contact_phone: row.contact_phone }));
    const body = format === 'pdf' ? (compact ? memberRegisterPdf(compactRows, new Date(exportedAt).toLocaleString('en-GB')) : pdf(rows, columns, memberExport ? 'LULS registered members' : 'LULS payment records')) : `\uFEFF${csv(rows, columns)}`;
    if (format === 'pdf') return new NextResponse(body, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="luls-${compact ? 'member-contact-list' : type}-${exportedAt.slice(0, 10)}.pdf"`, 'Cache-Control': 'no-store' } });
    return new NextResponse(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="luls-${type}-${exportedAt.slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Unable to export records.' }, { status: 500 });
  }
}
