import { StyleSheet } from 'react-native';

const LIME = '#F6C300';
const DARK = '#111827';
const BG = '#f6f5f0';

export const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: BG },
  content: { flexGrow: 1 },

  // ----- Hero -----
  hero: {
    backgroundColor: LIME,
    height: 250,
    paddingHorizontal: 22,
    justifyContent: 'flex-end',
    paddingBottom: 32,
    overflow: 'hidden',
  },
  heroCircleBig: {
    position: 'absolute',
    right: -70,
    top: 10,
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 2,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  heroCircleSmall: {
    position: 'absolute',
    right: -20,
    bottom: -50,
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 22,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  heroTitle: {
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '800',
    color: DARK,
    maxWidth: 170,
  },
  heroLogo: {
    width: 300,
    height: 150,
    position: 'absolute',
    left: -30,
    top: 20,
    resizeMode: 'contain',
  },
  avatars: {
    position: 'absolute',
    right: 24,
    top: 80,
    flexDirection: 'row',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#e6fa9a',
  },
  avatarOverlap: { marginLeft: -12 },
  avatarDark: { backgroundColor: '#111827' },
  avatarCream: { backgroundColor: '#fbf7e8' },
  avatarPurple: { backgroundColor: '#8f73c4' },
  avatarText: { fontSize: 14, fontWeight: '800' },

  // ----- Formulaire -----
  form: {
    flex: 1,
    backgroundColor: BG,
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 36,
    marginTop: -20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#6b7280',
    marginBottom: 10,
  },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    color: DARK,
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: '#6b7280',
    marginBottom: 26,
  },

  label: { fontSize: 14, fontWeight: '700', color: DARK, marginBottom: 8 },
  labelInline: { marginBottom: 0 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 58,
  },
  inputBoxFocused: { borderColor: LIME },
  input: { flex: 1, fontSize: 16, color: DARK, paddingVertical: 0 },

  passwordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 8,
  },
  link: { fontSize: 12, fontWeight: '700', color: '#4d6b12' },
  error: { color: '#dc2626', fontSize: 13, marginTop: 12 },

  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#9ca3a0',
    height: 58,
    borderRadius: 16,
    marginTop: 26,
  },
  buttonActive: { backgroundColor: '#000000' },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },

  signupRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  signupText: { fontSize: 13, color: '#6b7280' },
  signupLink: { fontSize: 13, fontWeight: '700', color: DARK },
});