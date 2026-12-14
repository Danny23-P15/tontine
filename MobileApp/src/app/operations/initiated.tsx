import { styles } from '@/styles/initiated';
import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  View
} from 'react-native';
import { Text, TextInput } from '@/components/app-text';
import MainNavigation from '../../components/main-navigation';
import RequestDirectionTabs from '../../components/request-direction-tabs';
import { cancelGroupCreation } from '../../services/groupCreationService';
import { getMyInitiatedOperations } from '../../services/groupService';
import { cancelOperation } from '../../services/operationService';

type Operation = {
  reference: string;
  group_name: string;
  operation_type: string;
  status: string;
  created_at: string;
  expires_at: string | null;
  approved_count: number;
  total_validators: number;
};

type Tab = 'all' | 'pending' | 'finished';

const LIME = '#F6C300';
const DARK = '#111827';
const BG = '#f6f5f0';

const TABS: { key: Tab; label: string }[] = [
  { key: 'all', label: 'Toutes' },
  { key: 'pending', label: 'En attente' },
  { key: 'finished', label: 'Terminées' },
];

// Couleurs par statut : fond de l'icône, couleur de l'icône, fond/texte de la pastille, barre
type StatusStyle = {
  label: string;
  iconBg: string;
  iconFg: string;
  pillBg: string;
  pillFg: string;
  bar: string;
};

const STATUS_STYLES: Record<string, StatusStyle> = {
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

const OPERATION_LABELS: Record<string, string> = {
  ADD_VALIDATOR: 'Ajout de validateur',
  REMOVE_VALIDATOR: 'Suppression de validateur',
  DELETE_GROUP: 'Suppression de groupe',
  TRANSACTION: 'Transaction',
  GROUP_CREATION: 'Création de groupe',
};

const OPERATION_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  ADD_VALIDATOR: 'person-add-outline',
  REMOVE_VALIDATOR: 'person-remove-outline',
  DELETE_GROUP: 'trash-outline',
  TRANSACTION: 'receipt-outline',
  GROUP_CREATION: 'people-outline',
};

const TEMP_GROUP_PREFIX = 'temp-group-';

const getTempGroupId = (reference: string): number | null => {
  if (!reference.startsWith(TEMP_GROUP_PREFIX)) return null;
  const id = Number(reference.slice(TEMP_GROUP_PREFIX.length));
  return Number.isInteger(id) ? id : null;
};

export default function InitiatedOperationsScreen() {
  const [operations, setOperations] = useState<Operation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [cancellingReference, setCancellingReference] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('all');

  const loadOperations = async () => {
    try {
      setError('');

      const data = await getMyInitiatedOperations();
      setOperations(data);
    } catch (err: any) {
      console.error(
        'Erreur de chargement des opérations :',
        err.response?.data ?? err.message
      );

      setError('Impossible de charger tes opérations.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadOperations();
    }, [])
  );

  const formatDate = (date: string | null, withTime = false) => {
    if (!date) return 'Non disponible';

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Non disponible';
    }

    return parsedDate.toLocaleString('fr-FR', {
      day: 'numeric',
      month: 'long',
      ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    });
  };

const handleCancelOperation = (item: Operation) => {
  const isGroupCreation = item.operation_type === 'GROUP_CREATION';

  Alert.alert(
    'Annuler la demande',
    isGroupCreation
      ? `Voulez-vous vraiment annuler la création du groupe « ${item.group_name} » ?`
      : `Voulez-vous vraiment annuler cette opération (${item.reference}) ?`,
    [
      { text: 'Non', style: 'cancel' },
      {
        text: 'Oui, annuler',
        style: 'destructive',
        onPress: async () => {
          if (cancellingReference !== null) return;

          try {
            setCancellingReference(item.reference);

            let result;
            if (isGroupCreation) {
              const tempGroupId = getTempGroupId(item.reference);
              if (tempGroupId === null) {
                throw new Error('Identifiant de la demande invalide.');
              }
              result = await cancelGroupCreation(tempGroupId);
            } else {
              result = await cancelOperation(item.reference);
            }

            Alert.alert(
              'Demande annulée',
              result?.detail ?? 'La demande a été annulée avec succès.'
            );

            await loadOperations();
          } catch (error: any) {
            console.error(
              'Erreur d’annulation :',
              error.response?.data ?? error.message
            );

            Alert.alert(
              'Erreur',
              error.response?.data?.detail ??
                error.message ??
                'Impossible d’annuler cette demande.'
            );
          } finally {
            setCancellingReference(null);
          }
        },
      },
    ]
  );
};
  const filteredOperations = operations.filter((op) => {
    if (tab === 'pending') return op.status === 'PENDING';
    if (tab === 'finished') return op.status !== 'PENDING';
    return true;
  });

  const renderOperation = ({ item }: { item: Operation }) => {
    const statusStyle = STATUS_STYLES[item.status] ?? {
      ...DEFAULT_STATUS,
      label: item.status,
    };

    const progress =
      item.total_validators > 0
        ? Math.min((item.approved_count / item.total_validators) * 100, 100)
        : 0;

    const iconName = OPERATION_ICONS[item.operation_type] ?? 'document-text-outline';
    const label = OPERATION_LABELS[item.operation_type] ?? item.operation_type;
    const cancelling = cancellingReference === item.reference;

    return (
      <View style={styles.card}>
        {/* En-tête : icône, type, statut */}
        <View style={styles.cardHeader}>
          <View style={[styles.iconBox, { backgroundColor: statusStyle.iconBg }]}>
            <Ionicons name={iconName} size={22} color={statusStyle.iconFg} />
          </View>

          <View style={styles.cardTitleBox}>
            <Text style={styles.cardEyebrow} numberOfLines={1}>
              Réf. {item.reference}
            </Text>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {label}
            </Text>
          </View>

          <View style={[styles.statusPill, { backgroundColor: statusStyle.pillBg }]}>
            <Text style={[styles.statusPillText, { color: statusStyle.pillFg }]}>
              {statusStyle.label}
            </Text>
          </View>
        </View>

        {/* Ligne grise : groupe */}
        <View style={styles.groupBox}>
          <Text style={styles.groupBoxText} numberOfLines={1}>
            {item.group_name}
          </Text>
        </View>

        {/* Progression */}
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>Progression</Text>
          <Text style={styles.progressCount}>
            {item.approved_count}/{item.total_validators} validations
          </Text>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${progress}%`, backgroundColor: statusStyle.bar },
            ]}
          />
        </View>

        <View style={styles.footerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.footerText}>
              Envoyée le {formatDate(item.created_at)}
            </Text>
            {item.expires_at && item.status === 'PENDING' && (
              <Text style={styles.expirationText}>
                Expire le {formatDate(item.expires_at, true)}
              </Text>
            )}
          </View>
          <Text style={styles.footerPercent}>{Math.round(progress)}%</Text>
        </View>

        {/* Annulation */}
        {item.status === 'PENDING' && (
          <Pressable
            style={[
              styles.cancelButton,
              cancellingReference !== null && styles.disabled,
            ]}
            onPress={() => handleCancelOperation(item)}
            disabled={cancellingReference !== null}
            accessibilityRole="button"
          >
            {cancelling ? (
              <ActivityIndicator size="small" color="#b91c1c" />
            ) : (
              <>
                <Text style={styles.cancelButtonText}>Annuler</Text>
              </>
            )}
          </Pressable>
        )}
      </View>
    );
  };

  const Header = (
    <View>
      {/* Bandeau sombre */}
      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>SUIVI DES VALIDATIONS</Text>
        <Text style={styles.heroTitle}>Vos demandes envoyées.</Text>
        <Text style={styles.heroSubtitle}>
          Consultez leur progression et la décision des validateurs.
        </Text>
      </View>

      {/* Onglets */}
      <View style={styles.tabsCard}>
        {TABS.map(({ key, label }) => {
          const active = tab === key;
          return (
            <Pressable
              key={key}
              style={[styles.tab, active && styles.tabActive]}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <RequestDirectionTabs active="sent" />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={DARK} />
          <Text style={styles.helper}>Chargement des opérations...</Text>
        </View>
        <MainNavigation active="requests" />
      </View>
    );
  }

  const emptyMessage =
    tab === 'pending'
      ? 'Aucune demande en attente.'
      : tab === 'finished'
        ? 'Aucune demande terminée.'
        : 'Tu n’as encore initié aucune opération.';

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Barre du haut */}
      <View style={styles.topBar}>
        <View style={styles.topBarSide}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Retour"
          >
            <Ionicons name="chevron-back" size={22} color={DARK} />
          </Pressable>
        </View>

        <Text style={styles.topBarTitle}>Mes demandes</Text>

        <View style={[styles.topBarSide, styles.topBarSideRight]}>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{operations.length}</Text>
          </View>
        </View>
      </View>

      <RequestDirectionTabs active="sent" />

      <FlatList
        data={filteredOperations}
        keyExtractor={(item) => item.reference}
        renderItem={renderOperation}
        ListHeaderComponent={Header}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadOperations();
            }}
          />
        }
        ListEmptyComponent={
          !error ? (
            <View style={styles.emptyBox}>
              <Ionicons name="paper-plane-outline" size={28} color="#9ca3af" />
              <Text style={styles.empty}>{emptyMessage}</Text>
            </View>
          ) : null
        }
      />
      <MainNavigation active="requests" />
    </View>
  );
}

