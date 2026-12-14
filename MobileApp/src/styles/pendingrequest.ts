import { StyleSheet } from 'react-native';
const COLORS = {
  hero: '#F6C300',
  ink: '#111827',
  text: '#334155',
  muted: '#94A3B8',
  border: '#E2E8F0',
  bg: '#F8FAFC',
  white: '#FFFFFF',
  green: '#16A34A',
  greenBg: '#DCFCE7',
  red: '#DC2626',
  redBg: '#FEE2E2',
  amber: '#B45309',
  amberBg: '#FEF3C7',
  blue: '#1D4ED8',
  blueBg: '#DBEAFE',
  slate: '#64748B',
  slateBg: '#E2E8F0',
};

const AVATAR_COLORS = [
  { bg: '#DCFCE7', fg: '#15803D' },
  { bg: '#E0E7FF', fg: '#4338CA' },
  { bg: '#FFEDD5', fg: '#C2410C' },
  { bg: '#FCE7F3', fg: '#BE185D' },
  { bg: '#CFFAFE', fg: '#0E7490' },
];

export const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    padding: 25,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.slate,
  },
  errorText: {
    color: COLORS.red,
    textAlign: 'center',
    fontSize: 14,
  },
  retryText: {
    color: COLORS.blue,
    fontWeight: '700',
    marginTop: 15,
  },
  backText: {
    color: COLORS.slate,
    marginTop: 20,
  },

  /* Nav */
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.ink,
  },

  /* Hero */
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.hero,
    paddingHorizontal: 20,
    paddingVertical: 24,
    gap: 16,
  },
  heroIcon: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTexts: {
    flex: 1,
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#3F4A1A',
    fontWeight: '500',
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.ink,
    marginTop: 2,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginTop: 8,
  },
  heroBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },

  /* Body */
  body: {
    padding: 16,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.slate,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.ink,
    marginTop: 4,
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 22,
  },
  countBadge: {
    minWidth: 28,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: COLORS.hero,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.ink,
  },

  /* Cartes */
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  noBorder: {
    borderBottomWidth: 0,
  },
  infoLabel: {
    fontSize: 12,
    color: COLORS.muted,
  },
  infoValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.ink,
  },
  footnote: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 10,
    marginLeft: 4,
  },

  /* Validateurs */
  validatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 12,
    fontWeight: '800',
  },
  validatorInfo: {
    flex: 1,
  },
  validatorName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.ink,
  },
  validatorDate: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 3,
  },
  rejectionReason: {
    fontSize: 11,
    color: COLORS.red,
    marginTop: 3,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },

  /* Notice personnelle */
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    marginTop: 18,
  },
  noticeIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeTexts: {
    flex: 1,
  },
  noticeTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.ink,
  },
  noticeText: {
    fontSize: 12,
    color: COLORS.slate,
    marginTop: 2,
  },

  /* Réponse */
  responseActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  responseButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptResponseButton: {
    backgroundColor: COLORS.ink,
  },
  rejectResponseButton: {
    backgroundColor: COLORS.redBg,
  },
  acceptResponseText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
  rejectResponseText: {
    color: COLORS.red,
    fontSize: 14,
    fontWeight: '700',
  },
  responseButtonDisabled: {
    opacity: 0.6,
  },

  /* Justificatif */
  receiptButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.ink,
    paddingVertical: 15,
    borderRadius: 14,
    marginTop: 18,
  },
  receiptButtonDisabled: { opacity: 0.6 },
  receiptButtonText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },

  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  rejectSheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
  },
  rejectSheetTitle: {
    color: COLORS.ink,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 14,
  },
  rejectInput: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.ink,
  },
  characterCount: {
    alignSelf: 'flex-end',
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 6,
  },
  rejectActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  rejectAction: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelAction: {
    backgroundColor: COLORS.slateBg,
  },
  cancelActionText: {
    color: COLORS.ink,
    fontWeight: '700',
  },
  confirmAction: {
    backgroundColor: COLORS.red,
  },
  confirmActionText: {
    color: COLORS.white,
    fontWeight: '700',
  },
  responseConfirmationOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  responseConfirmationCard: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 24,
    elevation: 10,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
  responseConfirmationIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  responseConfirmationTitle: {
    color: COLORS.ink,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  responseConfirmationMessage: {
    color: COLORS.slate,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
  },
  responseConfirmationButton: {
    alignSelf: 'stretch',
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    marginTop: 22,
  },
  responseConfirmationButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
  confirmReasonBox: {
    alignSelf: 'stretch',
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 14,
  },
  confirmReasonLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 4,
  },
  confirmReasonText: {
    color: COLORS.ink,
    fontSize: 13,
    lineHeight: 19,
  },
  confirmModalActions: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: 10,
    marginTop: 22,
  },
  confirmModalCancel: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.slateBg,
  },
  confirmModalCancelText: {
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  confirmModalPrimary: {
    flex: 1.25,
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmModalAccept: {
    backgroundColor: COLORS.ink,
  },
  confirmModalReject: {
    backgroundColor: COLORS.red,
  },
  confirmModalPrimaryText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
});