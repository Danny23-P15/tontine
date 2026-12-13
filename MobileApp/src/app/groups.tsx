import { styles } from '@/styles/groups';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  View,
} from 'react-native';
import MainNavigation from '../components/main-navigation';
import { checkCanCreateGroup } from '../services/groupPermissionService';
import { getMyGroups } from '../services/groupService';
import { Text } from '@/components/app-text';

type Group = {
  id: number;
  group_name: string;
  role: 'INITIATOR' | 'VALIDATOR';
  validators_count: number;
  is_active: boolean;
  created_at: string;
};

type GroupsResponse = {
  count: number;
  results: Group[];
};

// Couleurs des icônes, alternées d'une carte à l'autre
const CARD_COLORS = [
  { bg: '#e3f5b8', fg: '#4d7c0f' },
  { bg: '#e9defa', fg: '#6d4bc4' },
  { bg: '#fde3cf', fg: '#c2570c' },
];

export default function GroupesScreen() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [canCreateGroup, setCanCreateGroup] = useState<boolean | null>(null);
  const [checkingPermission, setCheckingPermission] = useState(true);
  const [permissionMessage, setPermissionMessage] = useState('');

  useEffect(() => {
    const checkPermission = async () => {
      try {
        const result = await checkCanCreateGroup();
        setCanCreateGroup(result.can_create);
        setPermissionMessage(result.reason ?? '');
      } catch (err) {
        console.error('Erreur de vérification des droits :', err);
        setCanCreateGroup(false);
        setPermissionMessage('Impossible de vérifier tes droits. Réessaie plus tard.');
      } finally {
        setCheckingPermission(false);
      }
    };
    checkPermission();
  }, []);

  const loadGroups = async () => {
    try {
      setError('');
      const data: GroupsResponse = await getMyGroups();
      setGroups(data.results);
    } catch (err) {
      console.error('Erreur lors du chargement des groupes :', err);
      setError('Impossible de charger les groupes. Vérifie ta connexion et réessaie.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

useEffect(() => {
  let isMounted = true;

  const fetchGroups = async () => {
    if (!isMounted) return;
    await loadGroups();
  };

  void fetchGroups();

  return () => {
    isMounted = false;
  };
}, []);

  const refreshGroups = () => {
    setRefreshing(true);
    loadGroups();
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#111827" />
          <Text style={styles.message}>Chargement des groupes...</Text>
        </View>
        <MainNavigation active="home" />
      </View>
    );
  }

  if (error && groups.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.error}>{error}</Text>
          <Text style={styles.retry} onPress={loadGroups}>
            Réessayer
          </Text>
        </View>
        <MainNavigation active="home" />
      </View>
    );
  }

  const Header = (
    <View>
      {/* Bandeau vert */}
      <View style={styles.hero}>
        <View style={styles.heroCircle} />

        <View style={styles.heroTopRow}>
          <Text style={styles.greeting}>BONJOUR</Text>
          <View style={styles.heroActions}>
            <Pressable
              onPress={() => router.push('/security-alerts')}
              accessibilityRole="button"
              accessibilityLabel="Ouvrir les alertes de sécurité"
              hitSlop={8}
            >
              <Ionicons name="shield-outline" size={22} color="#3f4a1f" />
            </Pressable>
            <Pressable
              onPress={() => router.push('/inbox')}
              accessibilityRole="button"
              accessibilityLabel="Ouvrir la boîte de réception"
              hitSlop={8}
            >
              <Ionicons name="notifications-outline" size={22} color="#3f4a1f" />
            </Pressable>
          </View>
        </View>

        <Text style={styles.heroTitle}>Validez ensemble,{'\n'}en toute confiance.</Text>
        <Text style={styles.heroSubtitle}>
          Gérez vos groupes de validation, on s’occupe du reste.
        </Text>

        {checkingPermission ? (
          <View style={styles.permissionRow}>
            <ActivityIndicator size="small" color="#111827" />
            <Text style={styles.permissionText}>Vérification des droits...</Text>
          </View>
        ) : (
          <>
            <Pressable
              style={[styles.createButton, !canCreateGroup && styles.disabledButton]}
              onPress={() => router.push('/groupCreation')}
              disabled={!canCreateGroup}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={20} color="#ffffff" />
              <Text style={styles.createButtonText}>
                {canCreateGroup ? 'Créer un groupe' : 'Création indisponible'}
              </Text>
            </Pressable>
            {!canCreateGroup && !!permissionMessage && (
              <Text style={styles.permissionError}>{permissionMessage}</Text>
            )}
          </>
        )}
      </View>

      {/* Raccourcis */}
      <View style={styles.shortcuts}>
        <Pressable
          style={styles.shortcut}
          onPress={() => router.push('/pendingoperation')}
          accessibilityRole="button"
        >
          <Ionicons name="notifications-outline" size={18} color="#111827" />
          <Text style={styles.shortcutText}>Notifications</Text>
        </Pressable>
        <Pressable
          style={styles.shortcut}
          onPress={() => router.push('/operations/initiated')}
          accessibilityRole="button"
        >
          <Ionicons name="swap-horizontal-outline" size={18} color="#111827" />
          <Text style={styles.shortcutText}>Mes opérations</Text>
        </Pressable>
      </View>

      {/* Titre de section */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionLabel}>ENSEMBLE</Text>
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>Vos groupes</Text>
          <Text style={styles.seeAll}>{groups.length} groupe(s)</Text>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={groups}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={Header}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refreshGroups} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.message}>Tu ne fais partie d’aucun groupe pour le moment.</Text>
        }
        renderItem={({ item, index }) => {
          const color = CARD_COLORS[index % CARD_COLORS.length];
          return (
            <Pressable style={styles.card} onPress={() => router.push(`/groupe/${item.id}`)}>
              <View style={[styles.iconBox, { backgroundColor: color.bg }]}>
                <Ionicons name="people-outline" size={26} color={color.fg} />
              </View>

              <View style={styles.cardBody}>
                <Text style={styles.groupName} numberOfLines={1}>
                  {item.group_name}
                </Text>
                <Text style={styles.info}>
                  {item.validators_count} validateur(s) ·{' '}
                  {item.role === 'INITIATOR' ? 'Initiateur' : 'Validateur'}
                </Text>
              </View>

              <View style={styles.cardRight}>
                <Text style={[styles.status, item.is_active ? styles.active : styles.inactive]}>
                  {item.is_active ? 'Actif' : 'Inactif'}
                </Text>
                <Text style={styles.statusHint}>Voir détails</Text>
              </View>
            </Pressable>
          );
        }}
      />
      <MainNavigation active="home" />
    </View>
  );
}
// accessibilityLabel