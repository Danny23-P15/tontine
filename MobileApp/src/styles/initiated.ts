import { StyleSheet } from 'react-native';

type Tab = 'all' | 'pending' | 'finished';


type StatusStyle = {
  label: string;
  iconBg: string;
  iconFg: string;
  pillBg: string;
  pillFg: string;
  bar: string;
};



const LIME = '#F6C300';
const DARK = '#111827';
const BG = '#f6f5f0';

export const STATUS_STYLES: Record<string, StatusStyle> = {
  PENDING: {
    label: 'En attente',
    iconBg: '#fbefc2',
    iconFg: '#a16207',
    pillBg: '#fbefc2',
    pillFg: '#a16207',
    bar: '#d4b73a',
  },
  COMPLETED: {
    label: 'Validée',
    iconBg: '#dcf2e0',
    iconFg: '#2f7d4a',
    pillBg: '#dcf2e0',
    pillFg: '#2f7d4a',
    bar: '#4f9d69',
  },
  APPROVED: {
    label: 'Approuvée',
    iconBg: '#dcf2e0',
    iconFg: '#2f7d4a',
    pillBg: '#dcf2e0',
    pillFg: '#2f7d4a',
    bar: '#4f9d69',
  },
  REJECTED: {
    label: 'Refusée',
    iconBg: '#fde0da',
    iconFg: '#c2412b',
    pillBg: '#fde0da',
    pillFg: '#c2412b',
    bar: '#e8664f',
  },
  CANCELLED: {
    label: 'Annulée',
    iconBg: '#f3f4f6',
    iconFg: '#6b7280',
    pillBg: '#f3f4f6',
    pillFg: '#6b7280',
    bar: '#9ca3af',
  },
  EXPIRED: {
    label: 'Expirée',
    iconBg: '#fde3cf',
    iconFg: '#c2570c',
    pillBg: '#fde3cf',
    pillFg: '#c2570c',
    bar: '#e08a3c',
  },
};

const DEFAULT_STATUS: StatusStyle = {
  label: '',
  iconBg: '#f3f4f6',
  iconFg: '#6b7280',
  pillBg: '#f3f4f6',
  pillFg: '#6b7280',
  bar: '#9ca3af',
};

const TABS: { key: Tab; label: string }[] = [
  { key: 'all', label: 'Toutes' },
  { key: 'pending', label: 'En attente' },
  { key: 'finished', label: 'Terminées' },
];

export const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: BG,
  },
  helper: { marginTop: 12, color: '#6b7280' },
  listContent: { paddingBottom: 40, flexGrow: 1 },

  // ----- Barre du haut -----
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 30,
    paddingBottom: 12,
    paddingHorizontal: 18,
    backgroundColor: BG,
  },
  topBarSide: { width: 60, alignItems: 'flex-start' },
  topBarSideRight: { alignItems: 'flex-end' },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: DARK,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#ece9df',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadge: {
    minWidth: 32,
    height: 32,
    paddingHorizontal: 8,
    borderRadius: 16,
    backgroundColor: LIME,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: { fontSize: 14, fontWeight: '800', color: DARK },

  // ----- Hero -----
  hero: {
    backgroundColor: '#000000',
    paddingHorizontal: 22,
    paddingTop: 30,
    paddingBottom: 56,
  },
  heroEyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#9ca3af',
    marginBottom: 12,
  },
  heroTitle: {
    fontSize: 20,
    lineHeight: 38,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 12,
  },
  heroSubtitle: { fontSize: 15, lineHeight: 22, color: '#d1d5db', maxWidth: 300 },

  // ----- Onglets -----
  tabsCard: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginTop: -30,
    marginBottom: 18,
    padding: 5,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ece9df',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  tabActive: { backgroundColor: BG },
  tabText: { fontSize: 14, fontWeight: '600', color: '#6b7280' },
  tabTextActive: { color: DARK, fontWeight: '800' },

  error: { color: '#dc2626', marginHorizontal: 22, marginBottom: 12 },

  // ----- Cartes -----
  card: {
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginBottom: 14,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ece9df',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleBox: { flex: 1 },
  cardEyebrow: { fontSize: 11, color: '#6b7280', marginBottom: 3 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: DARK },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  statusPillText: { fontSize: 11, fontWeight: '700' },

  groupBox: {
    backgroundColor: '#f5f4ef',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginTop: 14,
    marginBottom: 16,
  },
  groupBoxText: { fontSize: 13, color: '#6b7280' },

  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressLabel: { fontSize: 12, color: '#6b7280' },
  progressCount: { fontSize: 12, fontWeight: '700', color: DARK },
  progressTrack: {
    height: 7,
    backgroundColor: '#ece9df',
    borderRadius: 10,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 10 },

  footerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  footerText: { fontSize: 11, color: '#6b7280' },
  expirationText: { fontSize: 11, color: '#c2570c', marginTop: 3 },
  footerPercent: { fontSize: 11, fontWeight: '700', color: '#6b7280' },

  // ----- Annulation -----
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#000000',
    paddingVertical: 13,
    borderRadius: 14,
    marginTop: 16,
  },
  cancelButtonText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  disabled: { opacity: 0.6 },

  // ----- Vide -----
  emptyBox: { alignItems: 'center', paddingVertical: 50, gap: 10 },
  empty: { textAlign: 'center', color: '#6b7280' },
});