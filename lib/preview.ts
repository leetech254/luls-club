export type Member = { _id?: string; slug: string; /** Backward-compatible primary lookup/payment identifier. */ regNo: string; schoolRegNo?: string; clubRegNo?: string; name: string; role: string; level: string; year?: string; interests: string[]; bio: string; email: string; phone: string; paymentPhone?: string; photo?: string; status: 'pending' | 'approved' | 'archived'; paymentStatus: 'unpaid' | 'pending' | 'paid' | 'rejected'; paymentAmount: number; paymentCurrency: 'KES'; paymentReference?: string; paymentMethod?: string; paymentRequestId?: string; paymentReceipt?: string; paidAt?: string; emailUpdatedAt?: string; emailUpdateConfirmationStatus?: 'sent' | 'failed' | 'not_configured'; emailUpdateConfirmationId?: string; emailUpdateConfirmationSentAt?: string; retreatPaymentStatus?: 'unpaid' | 'pending' | 'paid' | 'rejected'; retreatPaymentPhone?: string; retreatPaymentRequestId?: string; retreatPaymentReference?: string; retreatPaymentReceipt?: string; retreatPaidAt?: string; welcomeEmailSentAt?: string; welcomeEmailId?: string; welcomeEmailStatus?: 'sent' | 'failed'; retreatEmailSentAt?: string; retreatEmailId?: string; retreatEmailStatus?: 'sent' | 'failed'; retreatAnnouncementSentAt?: string; retreatAnnouncementEmailId?: string; retreatAnnouncementEmailStatus?: 'sent' | 'failed'; featured?: boolean; createdAt?: string; };
const YEAR_CATEGORIES = ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Postgraduate'] as const;

/** Returns the dedicated year, or recognizes old records that stored it in level. */
export function getMemberYear(member: Pick<Member, 'year' | 'level'>): string {
  const explicitYear = member.year?.trim();
  if (explicitYear) return explicitYear;
  const legacyLevel = member.level?.trim().toLowerCase();
  return YEAR_CATEGORIES.find((category) => category.toLowerCase() === legacyLevel) || '';
}

export const logoPath = 'https://files.manuscdn.com/user_upload_by_module/session_file/310519664040303032/bhLRzmHYrBfOMIrG.jpg';
