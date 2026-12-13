
import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Text, TextInput } from '@/components/app-text';
import { BarChart, PieChart } from 'react-native-gifted-charts';
import { styles } from '@/styles/statistics';

import {
  StatisticsData,
  StatisticsPeriod,
  getGroupStatistics,
} from '../../services/statisticsService';

const STATUS_COLORS = {
  success: '#84cc16',
  rejected: '#dc2626',
  expired: '#f59e0b',
};

// maxChartValue

const LIME = '#c6f45a';
const DARK = '#111827';
const BG = '#f6f5f0';
const MUTED = '#737373';

const PERIODS: { label: string; value: StatisticsPeriod }[] = [
  { label: 'Jour', value: 'day' },
  { label: 'Semaine', value: 'week' },
  { label: 'Mois', value: 'month' },
];

const formatAr = (amount: number) => {
  return `${new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 0,
  }).format(amount)} Ar`;
};

export default function GroupStatisticsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width: screenWidth } = useWindowDimensions();

  const [period, setPeriod] = useState<StatisticsPeriod>('day');
  const [statistics, setStatistics] = useState<StatisticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Récupération des statistiques à chaque changement de période
  useFocusEffect(
    useCallback(() => {
    let active = true;

    const loadStatistics = async () => {
      if (!id || Number.isNaN(Number(id))) {
        setError('Identifiant du groupe invalide.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');

        const data = await getGroupStatistics(Number(id), period);

        if (active) {
          setStatistics(data);
        }
      } catch (err: any) {
        console.error(
          'Erreur de chargement des statistiques :',
          err.response?.data ?? err.message
        );

        if (active) {
          setError(
            err.response?.data?.detail ??
              'Impossible de charger les statistiques. Vérifie ta connexion.'
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadStatistics();

    return () => {
      active = false;
    };
  }, [id, period]));
// Conversion des montants reçus sous forme de chaînes en nombres
  const chartData = useMemo(() => {
    if (!statistics) return [];

    return statistics.chart.data.map((item, index) => {
      let label = item.label;

      // Pour éviter de surcharger l'axe horizontal
      if (period === 'day' && index % 6 !== 0) {
        label = '';
      }

      if (period === 'month' && index % 5 !== 0 && index !== statistics.chart.data.length - 1) {
        label = '';
      }

      const cleanedTotal =
        typeof item.total === 'string'
          ? item.total.replace(/\s+/g, '').replace(',', '.')
          : item.total;
      const numericValue = Number(cleanedTotal);

      return {
        value: Number.isFinite(numericValue) && numericValue > 0 ? numericValue : 0,
        label,
        frontColor: LIME,
      };
    });
  }, [statistics, period]);

  // Somme des montants de tous les intervalles affichés
  const totalAmount = useMemo(() => {
    return chartData.reduce((sum, item) => sum + item.value, 0);
  }, [chartData]);

  const maxChartValue = useMemo(() => {
    const maxVal = Math.max(0, ...chartData.map((item) => item.value));
    return maxVal > 0 ? Math.ceil(maxVal * 1.15) : 10;
  }, [chartData]);

    const pieData = useMemo(() => {
    if (!statistics) return [];

    return [
      { key: 'success', label: 'Réussies', value: statistics.successful_transactions, color: STATUS_COLORS.success },
      { key: 'rejected', label: 'Refusées', value: statistics.failed_transactions, color: STATUS_COLORS.rejected },
      { key: 'expired', label: 'Expirées', value: statistics.expired_transactions ?? 0, color: STATUS_COLORS.expired },
    ];
  }, [statistics]);

  const pieTotal = pieData.reduce((sum, item) => sum + item.value, 0);

  const chartWidth = Math.max(200, screenWidth - 74);

  const retry = () => {
    // Le changement temporaire de période n'est pas nécessaire :
    // le bouton relance simplement le chargement en remontant l'écran.
    setPeriod((current) => current);
    setLoading(true);
    setError('');
    getGroupStatistics(Number(id), period)
      .then(setStatistics)
      .catch((err) => {
        console.error('Erreur de rechargement :', err);
        setError('Impossible de recharger les statistiques.');
      })
      .finally(() => setLoading(false));
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* En-tête */}
      <View style={styles.header}>
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={22} color={DARK} />
        </Pressable>

        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Statistiques</Text>
          <Text style={styles.headerSubtitle}>
            Vue financière du groupe
          </Text>
        </View>

        <View style={styles.headerIcon}>
          <Ionicons
            name="stats-chart"
            size={22}
            color={DARK}
          />
        </View>
      </View>


      {loading && !statistics ? (
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={DARK} />
          <Text style={styles.loadingText}>
            Chargement des statistiques...
          </Text>
        </View>
      ) : error && !statistics ? (
        <View style={styles.centerContent}>
          <Ionicons
            name="alert-circle-outline"
            size={48}
            color="#dc2626"
          />

          <Text style={styles.errorTitle}>
            Une erreur est survenue
          </Text>

          <Text style={styles.errorText}>{error}</Text>

          <Pressable style={styles.retryButton} onPress={retry}>
            <Text style={styles.retryButtonText}>
              Réessayer
            </Text>
          </Pressable>
        </View>
      ) : statistics ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={loading && !!statistics}
              onRefresh={retry}
              tintColor={DARK}
            />
          }
        >
          {/* Nom du groupe */}
          <View style={styles.groupHeader}>
            <Text style={styles.groupLabel}>GROUPE</Text>
            <Text style={styles.groupName}>
              {statistics.group_name}
            </Text>
          </View>

          {/* Cartes statistiques */}
          <View style={styles.cardsGrid}>
            <View style={styles.statCard}>
              <View style={styles.cardIcon}>
                <Ionicons
                  name="checkmark-circle"
                  size={21}
                  color="#4d7c0f"
                />
              </View>

              <Text style={styles.statValue}>
                {statistics.successful_transactions}
              </Text>

              <Text style={styles.statLabel}>
                Transactions réussies
              </Text>
            </View>

            <View style={styles.statCard}>
              <View style={[styles.cardIcon, styles.failedIcon]}>
                <Ionicons
                  name="close-circle"
                  size={21}
                  color="#dc2626"
                />
              </View>

              <Text style={styles.statValue}>
                {statistics.failed_transactions}
              </Text>

              <Text style={styles.statLabel}>
                Transactions refusées
              </Text>
            </View>
          </View>

          {/* Taux de réussite */}
          <View style={styles.successCard}>
            <View style={styles.successTop}>
              <View>
                <Text style={styles.successLabel}>
                  Taux de réussite
                </Text>
                <Text style={styles.successValue}>
                  {statistics.success_rate.toLocaleString('fr-FR')} %
                </Text>
              </View>

              <View style={styles.successIcon}>
                <Ionicons
                  name="trending-up"
                  size={25}
                  color={DARK}
                />
              </View>
            </View>

            <View style={styles.progressBackground}>
              <View
                style={[
                  styles.progressValue,
                  {
                    width: `${Math.min(
                      100,
                      Math.max(0, statistics.success_rate)
                    )}%`,
                  },
                ]}
              />
            </View>

            <Text style={styles.successDescription}>
              {statistics.successful_transactions} transaction(s) réussie(s)
              sur {statistics.total_transactions}
            </Text>
          </View>

                    {/* Répartition des transactions */}
          <View style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <View>
                <Text style={styles.chartTitle}>Répartition</Text>
                <Text style={styles.chartSubtitle}>
                  Réussies, refusées et expirées
                </Text>
              </View>
              <View style={styles.chartIcon}>
                <Ionicons name="pie-chart" size={20} color={DARK} />
              </View>
            </View>

            {pieTotal > 0 ? (
              <>
                <View style={styles.pieContainer}>
                  <PieChart
                    data={pieData.filter((item) => item.value > 0)}
                    donut
                    radius={85}
                    innerRadius={55}
                    innerCircleColor="#ffffff"
                    isAnimated={false}
                    centerLabelComponent={() => (
                      <View style={{ alignItems: 'center' }}>
                        <Text style={styles.pieCenterValue}>{pieTotal}</Text>
                        <Text style={styles.pieCenterLabel}>transactions</Text>
                      </View>
                    )}
                  />
                </View>

                <View style={styles.pieLegend}>
                  {pieData.map((item) => {
                    const percent = Math.round((item.value / pieTotal) * 100);
                    return (
                      <View key={item.key} style={styles.pieLegendRow}>
                        <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                        <Text style={styles.pieLegendLabel}>{item.label}</Text>
                        <Text style={styles.pieLegendValue}>
                          {item.value} · {percent} %
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </>
            ) : (
              <View style={styles.emptyChart}>
                <Ionicons name="pie-chart-outline" size={38} color="#9ca3af" />
                <Text style={styles.emptyChartText}>
                  Aucune transaction à afficher.
                </Text>
              </View>
            )}
          </View>

          {/* Graphique */}
          <View style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <View>
                <Text style={styles.chartTitle}>
                  Évolution des montants
                </Text>
                <Text style={styles.chartSubtitle}>
                  Montants des transactions exécutées
                </Text>
              </View>

              <View style={styles.chartIcon}>
              {loading ? (
                <ActivityIndicator size="small" color={DARK} />
              ) : (
                <Ionicons name="bar-chart" size={20} color={DARK} />
              )}
            </View>
            </View>

            {/* Sélection de la période */}
            <View style={styles.periodSelector}>
              {PERIODS.map((item) => {
                const selected = period === item.value;

                return (
                  <Pressable
                    key={item.value}
                    onPress={() => setPeriod(item.value)}
                    style={[
                      styles.periodButton,
                      selected && styles.periodButtonActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.periodText,
                        selected && styles.periodTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Montant total */}
            <View style={styles.totalAmountContainer}>
              <Text style={styles.totalAmountLabel}>
                Montant total sur la période
              </Text>

              <Text style={styles.totalAmountValue}>
                {formatAr(totalAmount)}
              </Text>
            </View>

            {/* BarChart */}
        {chartData.length > 0 ? (
                      <View style={{ overflow: 'hidden' }}>
                        <BarChart
                          data={chartData}
                          width={chartWidth}
                          height={210}
                          barWidth={18}
                          spacing={16}
                          initialSpacing={10}
                          endSpacing={10}
                          maxValue={maxChartValue}
                          noOfSections={4}
                          roundedTop
                          hideRules
                          hideYAxisText
                          yAxisLabelWidth={0}
                          xAxisColor="#e5e7eb"
                          yAxisColor="transparent"
                          xAxisLabelTextStyle={styles.axisLabel}
                          isAnimated={false}
                        />
                      </View>
                    ) : (
              <View style={styles.emptyChart}>
                <Ionicons
                  name="bar-chart-outline"
                  size={38}
                  color="#9ca3af"
                />
                <Text style={styles.emptyChartText}>
                  Aucune donnée disponible pour cette période.
                </Text>
              </View>
            )}

            <View style={styles.chartLegend}>
              <View style={styles.legendDot} />
              <Text style={styles.legendText}>
                Montant des transactions (Ar)
              </Text>
            </View>
          </View>

          {/* Nombre total */}
          <View style={styles.totalTransactionsCard}>
            <View style={styles.totalTransactionsIcon}>
              <Ionicons
                name="receipt-outline"
                size={23}
                color={DARK}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.totalTransactionsLabel}>
                Total des transactions réussies
              </Text>
              <Text style={styles.totalTransactionsValue}>
                {statistics.total_transactions}
              </Text>
            </View>
          </View>

          <Text style={styles.footerText}>
            Les montants affichés correspondent aux transactions
            effectivement exécutées.
          </Text>
        </ScrollView>
      ) : null}
      
    </View>
  );
}


