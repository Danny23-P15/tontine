import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/app-text';

import MainNavigation from '../components/main-navigation';
import { useAuth } from '../context/AuthContext';
import { getMyGroups } from '../services/groupService';

type Group = {
  id: number;
  group_name: string;
  role: 'INITIATOR' | 'VALIDATOR';
};

type GroupsResponse = {
  count: number;
  results: Group[];
};

const LIME = '#c6f45a';
const DARK = '#111827';
const BG = '#f6f5f0';

const getInitials = (fullName?: string) => {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
};

export default function ProfileScreen() {
  const { user, logout } = useAuth();

  const [groups, setGroups] = useState<Group[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(true);
  const [groupsError, setGroupsError] = useState('');

  const initials = getInitials(user?.full_name);

  const loadGroups = useCallback(async () => {
    try {
      setGroupsError('');
      const data: GroupsResponse = await getMyGroups();
      setGroups(data.results ?? []);
    } catch (err) {
      console.error('Erreur lors du chargement des groupes :', err);
      setGroupsError('Impossible de charger tes groupes.');
    } finally {
      setLoadingGroups(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadGroups();
    }, [loadGroups])
  );

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <View style={styles.screen}>
      {/* ===== Barre du haut ===== */}
      <View style={styles.topBar}>
        <View style={styles.logo}>
          <Text style={styles.logoText}>V</Text>
        </View>

        <View style={styles.topBarActions}>
          <Pressable
            onPress={() => router.push('/notifications')}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={22} color={DARK} />
          </Pressable>

          <View style={styles.topAvatar}>
            <Text style={styles.topAvatarText}>{initials}</Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ===== Carte profil ===== */}
        <View style={styles.hero}>
          <View style={styles.heroCircleBig} />
          <View style={styles.heroCircleSmall} />

          <Text style={styles.heroEyebrow}>MON PROFIL</Text>

          <View style={styles.heroInitials}>
            <Text style={styles.heroInitialsText}>{initials}</Text>
          </View>

          <Text style={styles.heroName} numberOfLines={2}>
            {user?.full_name || 'Non renseigné'}
          </Text>
        </View>

        {/* ===== Coordonnées ===== */}
        <Text style={styles.sectionTitle}>Coordonnées</Text>

        <View style={styles.card}>
          <View style={styles.contactRow}>
            <View style={styles.contactIcon}>
              <Ionicons name="call-outline" size={20} color={DARK} />
            </View>
            <View style={styles.contactInfo}>
              <Text style={styles.contactLabel}>Numéro de téléphone</Text>
              <Text style={styles.contactValue}>
                {user?.phone_number || 'Non renseigné'}
              </Text>
            </View>
          </View>
        </View>

        {/* ===== Mes groupes ===== */}
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitleInline}>Mes groupes</Text>
          {!loadingGroups && !groupsError && (
            <Text style={styles.sectionCount}>
              {groups.length} groupe{groups.length > 1 ? 's' : ''}
            </Text>
          )}
        </View>

        <View style={styles.card}>
          {loadingGroups ? (
            <View style={styles.stateBox}>
              <ActivityIndicator color={DARK} />
            </View>
          ) : groupsError ? (
            <View style={styles.stateBox}>
              <Text style={styles.errorText}>{groupsError}</Text>
              <Pressable onPress={loadGroups} hitSlop={8}>
                <Text style={styles.retryText}>Réessayer</Text>
              </Pressable>
            </View>
          ) : groups.length === 0 ? (
            <View style={styles.stateBox}>
              <Text style={styles.emptyText}>
                Tu ne fais partie d’aucun groupe pour le moment.
              </Text>
            </View>
          ) : (
            groups.map((group, index) => {
              const isAdmin = group.role === 'INITIATOR';
              const isLast = index === groups.length - 1;

              return (
                <Pressable
                  key={group.id}
                  style={[styles.groupRow, !isLast && styles.groupRowBorder]}
                  onPress={() => router.push(`/groupe/${group.id}`)}
                  accessibilityRole="button"
                >
                  <Text style={styles.groupName} numberOfLines={1}>
                    {group.group_name}
                  </Text>

                  <View style={[styles.badge, isAdmin ? styles.badgeAdmin : styles.badgeMember]}>
                    <Text
                      style={[
                        styles.badgeText,
                        isAdmin ? styles.badgeTextAdmin : styles.badgeTextMember,
                      ]}
                    >
                      {isAdmin ? 'Administrateur' : 'Membre'}
                    </Text>
                  </View>
                </Pressable>
              );
            })
          )}
        </View>

        {/* ===== Tableau de bord ===== */}
        <Pressable
          style={styles.dashboardButton}
          onPress={() =>
            Alert.alert(
              'Tableau de bord',
              'Cette fonctionnalité sera bientôt disponible.'
            )
          }
          accessibilityRole="button"
        >
          <Ionicons name="stats-chart-outline" size={20} color="#ffffff" />
          <Text style={styles.dashboardText}>Tableau de bord</Text>
          <Ionicons name="chevron-forward" size={18} color="#ffffff" />
        </Pressable>

        {/* ===== Déconnexion ===== */}
        <Pressable
          style={styles.logoutButton}
          onPress={handleLogout}
          accessibilityRole="button"
        >
          <Ionicons name="log-out-outline" size={18} color="#b91c1c" />
          <Text style={styles.logoutText}>Déconnexion</Text>
        </Pressable>
      </ScrollView>

      <MainNavigation active="profile" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 30 },

  // ----- Barre du haut -----
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LIME,
    paddingTop: 54,
    paddingBottom: 12,
    paddingHorizontal: 20,
  },
  logo: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: DARK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { color: LIME, fontSize: 20, fontWeight: '800' },
  topBarActions: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  topAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fbf7e8',
    borderWidth: 2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topAvatarText: { fontSize: 12, fontWeight: '800', color: DARK },

  // ----- Carte profil -----
  hero: {
    backgroundColor: LIME,
    borderRadius: 28,
    padding: 22,
    overflow: 'hidden',
    minHeight: 190,
  },
  heroCircleBig: {
    position: 'absolute',
    right: -70,
    bottom: -90,
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.07)',
  },
  heroCircleSmall: {
    position: 'absolute',
    right: -30,
    bottom: -50,
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.07)',
  },
  heroEyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#3f4a1f',
  },
  heroInitials: {
    width: 62,
    height: 62,
    borderRadius: 18,
    backgroundColor: DARK,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  heroInitialsText: { color: LIME, fontSize: 24, fontWeight: '800' },
  heroName: { fontSize: 30, fontWeight: '800', color: DARK, marginTop: 18 },

  // ----- Sections -----
  sectionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: DARK,
    marginTop: 26,
    marginBottom: 12,
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 26,
    marginBottom: 12,
  },
  sectionTitleInline: { fontSize: 22, fontWeight: '800', color: DARK },
  sectionCount: { fontSize: 13, color: '#6b7280' },

  card: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ece9df',
    overflow: 'hidden',
  },

  // ----- Coordonnées -----
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
  },
  contactIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#e3f5b8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactInfo: { flex: 1 },
  contactLabel: { fontSize: 13, color: '#6b7280' },
  contactValue: { fontSize: 16, fontWeight: '800', color: DARK, marginTop: 3 },

  // ----- Groupes -----
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  groupRowBorder: { borderBottomWidth: 1, borderBottomColor: '#f0eee6' },
  groupName: { flex: 1, fontSize: 15, fontWeight: '700', color: DARK },
  badge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  badgeAdmin: { backgroundColor: '#e3f5b8' },
  badgeMember: { backgroundColor: '#f0eee6' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  badgeTextAdmin: { color: '#3f4a1f' },
  badgeTextMember: { color: '#4b5563' },

  stateBox: { alignItems: 'center', paddingVertical: 24, gap: 8 },
  emptyText: { color: '#6b7280', textAlign: 'center', fontSize: 13 },
  errorText: { color: '#dc2626', textAlign: 'center', fontSize: 13 },
  retryText: { color: DARK, fontWeight: '700' },

  // ----- Tableau de bord -----
  dashboardButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: DARK,
    borderRadius: 18,
    paddingVertical: 20,
    paddingHorizontal: 18,
    marginTop: 22,
  },
  dashboardText: { flex: 1, color: '#ffffff', fontSize: 15, fontWeight: '800' },

  // ----- Déconnexion -----
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fee2e2',
    borderRadius: 14,
    paddingVertical: 15,
    marginTop: 14,
  },
  logoutText: { color: '#b91c1c', fontSize: 15, fontWeight: '700' },
});