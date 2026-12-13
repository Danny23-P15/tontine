import { StyleSheet } from 'react-native';

export const LIME = '#F6C300';
export const DARK = '#111827';

export const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f5f0' },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: '#f6f5f0',
  },
  list: { paddingBottom: 30 },

  // Hero
  hero: {
    backgroundColor: LIME,
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 32,
    overflow: 'hidden',
  },
  heroCircle: {
    position: 'absolute',
    right: -50,
    bottom: -50,
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 22,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  heroActions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  greeting: { fontSize: 12, fontWeight: '700', letterSpacing: 1, color: '#3f4a1f' },
  heroTitle: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '800',
    color: DARK,
    marginBottom: 12,
  },
  heroSubtitle: { fontSize: 15, color: '#3f4a1f', marginBottom: 22 },
  createButton: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#000000',
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 14,
  },
  disabledButton: { backgroundColor: '#6b7280' },
  createButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  permissionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  permissionText: { color: '#3f4a1f' },
  permissionError: { color: '#991b1b', fontSize: 13, marginTop: 10 },

  // Raccourcis
  shortcuts: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    marginTop: 16,
  },
  shortcut: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e8e6dc',
  },
  shortcutText: { fontSize: 14, fontWeight: '600', color: DARK },

  // Section
  sectionHeader: { paddingHorizontal: 20, marginTop: 24, marginBottom: 14 },
  sectionLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 1, color: '#6b7280' },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  sectionTitle: { fontSize: 24, fontWeight: '800', color: DARK },
  seeAll: { fontSize: 14, color: '#4b5563', fontWeight: '500' },

  // Cartes
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ece9df',
    gap: 14,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1 },
  groupName: { fontSize: 17, fontWeight: '700', color: DARK, marginBottom: 4 },
  info: { fontSize: 13, color: '#6b7280' },
  cardRight: { alignItems: 'flex-end' },
  status: { fontSize: 15, fontWeight: '700' },
  active: { color: '#166534' },
  inactive: { color: '#b91c1c' },
  statusHint: { fontSize: 12, color: '#9ca3af', marginTop: 2 },

  // États
  message: { color: '#6b7280', textAlign: 'center', marginTop: 12 },
  error: { color: '#dc2626', textAlign: 'center', marginBottom: 16 },
  retry: { color: DARK, fontWeight: 'bold', padding: 10 },
});