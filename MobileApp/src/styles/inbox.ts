import { StyleSheet } from 'react-native';
import { LIME, DARK } from './groups';
const BG = '#f6f5f0';

export const styles = StyleSheet.create({
  actionHint: { fontSize: 13, fontWeight: '600', color: '#4d7c0f', marginTop: 8 },
  container: { flex: 1, backgroundColor: BG },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: BG,
  },
  loadingText: { marginTop: 12, color: '#6b7280', fontSize: 13 },
  listContent: { paddingBottom: 40, flexGrow: 1 },

  // ----- Barre du haut -----
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 54,
    paddingBottom: 12,
    paddingHorizontal: 18,
    backgroundColor: BG,
  },
  topBarSide: { width: 60, alignItems: 'flex-start' },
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

  // ----- Hero -----
  hero: {
    backgroundColor: LIME,
    paddingHorizontal: 22,
    paddingTop: 30,
    paddingBottom: 34,
    overflow: 'hidden',
  },
  heroCircle: {
    position: 'absolute',
    right: -60,
    bottom: -60,
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 22,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  heroEyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#3f4a1f',
    marginBottom: 10,
  },
  heroTitle: { fontSize: 32, fontWeight: '800', color: DARK, marginBottom: 10 },
  heroSubtitle: { fontSize: 15, lineHeight: 22, color: '#3f4a1f', maxWidth: 280 },

  // ----- Compteur -----
  countRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 22,
    marginTop: 18,
    marginBottom: 12,
  },
  countText: { fontSize: 13, fontWeight: '700', color: DARK },
  refreshText: { fontSize: 13, fontWeight: '600', color: '#4b5563' },

  // ----- Lignes (une seule carte visuelle) -----
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    padding: 16,
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#ece9df',
  },
  rowFirst: {
    borderTopWidth: 1,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  rowLast: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#f0eee6',
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: { flex: 1 },
  title: { fontSize: 15, fontWeight: '700', color: DARK, marginBottom: 4 },
  message: { fontSize: 13, lineHeight: 19, color: '#4b5563' },
  date: { fontSize: 12, color: '#9ca3af', marginTop: 8 },

  // ----- États vide / erreur -----
  stateBox: {
    alignItems: 'center',
    paddingVertical: 50,
    paddingHorizontal: 30,
    gap: 10,
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: DARK },
  emptyMessage: { fontSize: 13, color: '#6b7280', textAlign: 'center' },
  errorText: { color: '#dc2626', textAlign: 'center', fontSize: 14 },
  retryButton: {
    backgroundColor: '#000000',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 14,
    marginTop: 6,
  },
  retryText: { color: '#ffffff', fontWeight: '700' },

    // ----- Bandeau "Opérations inhabituelles" -----
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff1e0',
    borderWidth: 1,
    borderColor: '#f9d9ab',
    borderRadius: 18,
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 14,
  },
  alertIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#fcd9a0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBody: { flex: 1 },
  alertTitle: { fontSize: 15, fontWeight: '800', color: DARK },
  alertSubtitle: { fontSize: 14, color: '#4b5563', marginTop: 2 },
});