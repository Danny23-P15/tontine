import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import { styles } from '@/styles/statistics';
import { Text } from '@/components/app-text';

import {
  OperationStatisticsData,
  getGroupOperationStatistics,
} from '../../services/operationStatisticsService';

const DARK = '#111827';

const TYPE_LABELS: Record<string, string> = {
  ADD_VALIDATOR: 'Ajouts de validateur',
  REMOVE_VALIDATOR: 'Suppressions de validateur',
  DELETE_GROUP: 'Suppression du groupe',
};

export default function GroupOperationStatisticsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [stats, setStats] = useState<OperationStatisticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!id || Number.isNaN(Number(id))) {
      setError('Identifiant du groupe invalide.');
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError('');
      setStats(await getGroupOperationStatistics(Number(id)));
    } catch (err: any) {
      console.error('Erreur statistiques opérations :', err.response?.data ?? err.message);
      setError(
        err.response?.data?.detail ??
          'Impossible de charger les statistiques. Vérifie ta connexion.'
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={DARK} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Statistiques</Text>
          <Text style={styles.headerSubtitle}>Opérations non financières</Text>
        </View>
        <View style={styles.headerIcon}>
          <Ionicons name="git-compare-outline" size={22} color={DARK} />
        </View>
      </View>

      {loading && !stats ? (
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={DARK} />
          <Text style={styles.loadingText}>Chargement des statistiques...</Text>
        </View>
      ) : error && !stats ? (
        <View style={styles.centerContent}>
          <Ionicons name="alert-circle-outline" size={48} color="#dc2626" />
          <Text style={styles.errorTitle}>Une erreur est survenue</Text>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryButton} onPress={load}>
            <Text style={styles.retryButtonText}>Réessayer</Text>
          </Pressable>
        </View>
      ) : stats ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={load} tintColor={DARK} />
          }
        >
          <View style={styles.groupHeader}>
            <Text style={styles.groupLabel}>GROUPE</Text>
            <Text style={styles.groupName}>{stats.group_name}</Text>
          </View>

          {/* Total */}
          <View style={styles.totalTransactionsCard}>
            <View style={styles.totalTransactionsIcon}>
              <Ionicons name="layers-outline" size={23} color={DARK} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.totalTransactionsLabel}>
                Nombre total d’opérations
              </Text>
              <Text style={styles.totalTransactionsValue}>
                {stats.total_operations}
              </Text>
            </View>
          </View>

          {/* Réussies / refusées */}
          <View style={[styles.cardsGrid, { marginTop: 12 }]}>
            <View style={styles.statCard}>
              <View style={styles.cardIcon}>
                <Ionicons name="checkmark-circle" size={21} color="#4d7c0f" />
              </View>
              <Text style={styles.statValue}>{stats.successful_operations}</Text>
              <Text style={styles.statLabel}>Opérations approuvées</Text>
            </View>

            <View style={styles.statCard}>
              <View style={[styles.cardIcon, styles.failedIcon]}>
                <Ionicons name="close-circle" size={21} color="#dc2626" />
              </View>
              <Text style={styles.statValue}>{stats.rejected_operations}</Text>
              <Text style={styles.statLabel}>Opérations refusées</Text>
            </View>
          </View>

          {/* Taux de réussite */}
          <View style={styles.successCard}>
            <View style={styles.successTop}>
              <View>
                <Text style={styles.successLabel}>Taux de réussite</Text>
                <Text style={styles.successValue}>
                  {stats.success_rate.toLocaleString('fr-FR')} %
                </Text>
              </View>
              <View style={styles.successIcon}>
                <Ionicons name="trending-up" size={25} color={DARK} />
              </View>
            </View>
            <View style={styles.progressBackground}>
              <View
                style={[
                  styles.progressValue,
                  { width: `${Math.min(100, Math.max(0, stats.success_rate))}%` },
                ]}
              />
            </View>
            <Text style={styles.successDescription}>
              Calculé sur les opérations réussies ou refusées
              {stats.pending_operations > 0
                ? ` (${stats.pending_operations} en attente non comptée${stats.pending_operations > 1 ? 's' : ''})`
                : ''}
              .
            </Text>
          </View>

          {/* Répartition par type */}
          <View style={styles.chartCard}>
            <Text style={styles.chartTitle}>Répartition par type</Text>
            {stats.by_type.map((item) => (
              <View
                key={item.operation_type}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  paddingVertical: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: '#f0eee6',
                }}
              >
                <Text style={styles.chartSubtitle}>
                  {TYPE_LABELS[item.operation_type] ?? item.operation_type}
                </Text>
                <Text style={{ fontWeight: '800', color: DARK }}>{item.count}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.footerText}>
            Seules les opérations non financières (validateurs, suppression du
            groupe) sont prises en compte.
          </Text>
        </ScrollView>
      ) : null}
    </View>
  );
}