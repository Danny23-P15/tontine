import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MainNavigation from '../components/main-navigation';
import { useAuth } from '../context/AuthContext';

export default function ProfileScreen() {
  const { user, logout } = useAuth();

  return (
    <View style={styles.screen}>
      <View style={styles.container}>
        <Text style={styles.title}>Profil</Text>
        <View style={styles.profileCard}>
          <View style={styles.initial}>
            <Text style={styles.initialText}>
              {user?.full_name?.trim().charAt(0).toUpperCase() || '?'}
            </Text>
          </View>
          <View style={styles.details}>
            <Text style={styles.label}>Nom</Text>
            <Text style={styles.value}>{user?.full_name || 'Non renseigné'}</Text>
            <Text style={[styles.label, styles.phoneLabel]}>Numéro de téléphone</Text>
            <Text style={styles.value}>{user?.phone_number || 'Non renseigné'}</Text>
          </View>
        </View>
        <Pressable
          style={styles.logoutButton}
          onPress={async () => {
            await logout();
            router.replace('/login');
          }}
          accessibilityRole="button"
        >
          <Text style={styles.logoutText}>Déconnexion</Text>
        </Pressable>
      </View>
      <MainNavigation active="profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f5f0' },
  container: {
    flex: 1,
    backgroundColor: '#f6f5f0',
    padding: 20,
    paddingTop: 64,
  },
  title: { color: '#111827', fontSize: 28, fontWeight: '800', marginBottom: 24 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ece9df',
  },
  initial: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#c6f45a',
    marginRight: 16,
  },
  initialText: { color: '#111827', fontSize: 24, fontWeight: '800' },
  details: { flex: 1 },
  label: { color: '#6b7280', fontSize: 13, fontWeight: '600' },
  value: { color: '#111827', fontSize: 16, fontWeight: '700', marginTop: 3 },
  phoneLabel: { marginTop: 16 },
  logoutButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
    paddingVertical: 15,
    borderRadius: 14,
    marginTop: 24,
  },
  logoutText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
});
