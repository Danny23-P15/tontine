import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/app-text';
import { styles } from '@/styles/history';
import { getGroupOperations, GroupOperation } from '../../../services/groupService';

const DARK = '#111827';
type DateFilter = 'all' | 'today' | '7days' | '30days';

const DATE_FILTERS: { value: DateFilter; label: string }[] = [
  { value: 'all', label: 'Toutes les dates' },
  { value: 'today', label: 'Aujourd’hui' },
  { value: '7days', label: '7 derniers jours' },
  { value: '30days', label: '30 derniers jours' },
];

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'En attente',
  COMPLETED: 'Approuvée',
  APPROVED: 'Approuvée',
  REJECTED: 'Refusée',
  CANCELLED: 'Annulée',
  EXPIRED: 'Expirée',
};

const formatAmount = (value: number | null) => {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return null;
  }

  return `${Number(value).toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} Ar`;
};

export default function GroupTransactionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [operations, setOperations] = useState<GroupOperation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');

  const loadOperations = useCallback(async () => {
    if (!id) {
      setError('Identifiant du groupe introuvable.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setError('');
      const response = await getGroupOperations(Number(id), search);
      setOperations(response.results);
    } catch (err: unknown) {
      console.error("Erreur de chargement de l'historique des transactions :", err);
      setError("Impossible de charger l'historique des transactions.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, search]);

  useEffect(() => {
    void loadOperations();
  }, [loadOperations]);

  const transactions = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dateThreshold =
      dateFilter === 'today'
        ? startOfToday
        : dateFilter === '7days'
          ? new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000)
          : dateFilter === '30days'
            ? new Date(startOfToday.getTime() - 29 * 24 * 60 * 60 * 1000)
            : null;

    return operations.filter((operation) => {
      const operationType = operation.operation_type.toUpperCase();
      if (operationType !== 'TRANSACTION' && operationType !== 'DISTRIBUTION') {
        return false;
      }

      if (!dateThreshold) return true;
      const createdAt = new Date(operation.created_at);
      return !Number.isNaN(createdAt.getTime()) && createdAt >= dateThreshold && createdAt <= now;
    });
  }, [dateFilter, operations]);

  const formatDate = (value: string | null) => {
    if (!value) return 'Non disponible';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Non disponible';

    return date.toLocaleString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderTransaction = ({ item }: { item: GroupOperation }) => {
    const status = item.status.toUpperCase();
    const statusColor =
      status === 'COMPLETED' || status === 'APPROVED'
        ? '#2f7d4a'
        : status === 'REJECTED'
          ? '#c2412b'
          : status === 'PENDING'
            ? '#a16207'
            : '#6b7280';
    const amount = formatAmount(item.amount);
    const title =
      item.operation_type.toUpperCase() === 'DISTRIBUTION'
        ? 'Distribution du solde'
        : 'Transaction';

    return (
      <Pressable
        style={styles.operationCard}
        onPress={() =>
          router.push(
            `/groupe/operations/history/${encodeURIComponent(item.reference)}`
          )
        }
        accessibilityRole="button"
        accessibilityLabel={`Voir le détail de la transaction ${item.reference}`}
      >
        <View style={styles.operationHeader}>
          <View style={styles.operationIcon}>
            <Ionicons name="receipt-outline" size={21} color={DARK} />
          </View>
          <View style={styles.operationTitleBox}>
            <Text style={styles.operationTitle}>{title}</Text>
            <Text style={styles.reference}>Réf. {item.reference}</Text>
          </View>
          <Text style={[styles.status, { color: statusColor }]}>
            {STATUS_LABELS[status] ?? item.status}
          </Text>
        </View>

        <View style={styles.details}>
          {amount ? <DetailRow label="Montant" value={amount} /> : null}
          <DetailRow label="Initiée par" value={item.initiator_phone_number} />
          <DetailRow label="Date" value={formatDate(item.created_at)} />
          {item.completed_at ? (
            <DetailRow label="Terminée le" value={formatDate(item.completed_at)} />
          ) : null}
        </View>
      </Pressable>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={DARK} />
        <Text style={styles.helper}>Chargement de l'historique...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Retour"
        >
          <Ionicons name="chevron-back" size={22} color={DARK} />
        </Pressable>
        <Text style={styles.topBarTitle}>Historique des transactions</Text>
        <View style={styles.topBarSpacer} />
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search-outline" size={20} color="#6b7280" />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher une référence..."
          placeholderTextColor="#9ca3af"
          value={search}
          onChangeText={setSearch}
          accessibilityLabel="Rechercher une référence"
          returnKeyType="search"
          autoCorrect={false}
        />
      </View>

      <View style={styles.filters}>
        <Text style={styles.filterTitle}>Période</Text>
        <View style={styles.filterOptions}>
          {DATE_FILTERS.map((filter) => (
            <FilterChip
              key={filter.value}
              label={filter.label}
              selected={dateFilter === filter.value}
              onPress={() => setDateFilter(filter.value)}
            />
          ))}
        </View>
      </View>

      <FlatList
        data={transactions}
        keyExtractor={(item) => item.reference}
        renderItem={renderTransaction}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadOperations();
            }}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={32} color="#9ca3af" />
            <Text style={styles.emptyText}>
              {error ||
                (operations.length > 0
                  ? 'Aucune transaction ne correspond à la période sélectionnée.'
                  : 'Aucune transaction enregistrée pour ce groupe.')}
            </Text>
            {error ? (
              <Pressable
                style={styles.retryButton}
                onPress={() => {
                  setLoading(true);
                  void loadOperations();
                }}
                accessibilityRole="button"
              >
                <Text style={styles.retryButtonText}>Réessayer</Text>
              </Pressable>
            ) : null}
          </View>
        }
      />
    </View>
  );
}

function FilterChip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.filterChip, selected && styles.filterChipSelected]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
    >
      <Text style={[styles.filterChipText, selected && styles.filterChipTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={[styles.detailRow, styles.detailRowBorder]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}
