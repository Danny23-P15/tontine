import { Ionicons } from '@expo/vector-icons';
import { isAxiosError } from 'axios';
import { Stack, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/app-text';

import {
  getSecurityAlerts,
  markSecurityAlertAsRead,
  type SecurityAlert,
} from '../services/securityAlertService';

const LIME = '#F6C300';
const DARK = '#111827';
const HERO = '#1b231f';
const BG = '#f6f5f0';

const formatDateTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date inconnue';

  const day = date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const time = date.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${day}, ${time}`;
};

const getAmount = (alert: SecurityAlert): string | null => {
  const raw = alert.details?.transaction_amount ?? alert.details?.amount;
  const value = Number(raw);
  if (raw === undefined || raw === null || !Number.isFinite(value)) return null;

  return `${value.toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} Ar`;
};

export default function SecurityAlertsScreen() {
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const unreadCount = alerts.filter((a) => a.status === 'OPEN').length;

  const loadAlerts = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      setError('');
      const data = await getSecurityAlerts();
      setAlerts(data.results ?? []);
    } catch (err: unknown) {
      console.error('Erreur Security Alerts :', err);
      setError(
        (isAxiosError<{ detail?: string }>(err) &&
          typeof err.response?.data?.detail === 'string' &&
          err.response.data.detail) ||
          'Impossible de charger les alertes de sécurité.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAlerts();
  }, [loadAlerts]);

  const handleMarkAsRead = async (alert: SecurityAlert) => {
    if (markingId !== null) return;

    try {
      setMarkingId(alert.id);
      await markSecurityAlertAsRead(alert.id);

      setAlerts((current) =>
        current.map((a) =>
          a.id === alert.id
            ? { ...a, status: 'REVIEWED', reviewed_at: new Date().toISOString() }
            : a
        )
      );
    } catch (err: unknown) {
      console.error('Erreur marquage alerte :', err);
      Alert.alert('Erreur', 'Impossible de marquer cette alerte comme lue.');
    } finally {
      setMarkingId(null);
    }
  };

  const renderAlert = ({ item }: { item: SecurityAlert }) => {
    const amount = getAmount(item);
    const isUnread = item.status === 'OPEN';
    const subtitle = [item.group_name, item.user_phone_number]
      .filter(Boolean)
      .join(' · ');

    return (
      <Pressable
        onPress={() =>
          router.push({
            pathname: '/security-alerts/[id]',
            params: { id: String(item.id) },
          })
        }
        style={({ pressed }) => [
          styles.card,
          !isUnread && styles.cardRead,
          pressed && { opacity: 0.85 },
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Voir le détail de l'alerte : ${item.title}`}
      >
        <View style={styles.cardTop}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>Alerte</Text>
          </View>
          <Text style={styles.date}>{formatDateTime(item.created_at)}</Text>
        </View>

        <Text style={styles.cardTitle}>{item.title}</Text>
        {!!subtitle && <Text style={styles.cardSubtitle}>{subtitle}</Text>}

        {amount && <Text style={styles.amount}>{amount}</Text>}

        <View style={styles.motifBox}>
          <Text style={styles.motifText}>
            <Text style={styles.motifLabel}>Motif : </Text>
            {item.description}
          </Text>
        </View>

        {isUnread ? (
          <Pressable
            onPress={() => handleMarkAsRead(item)}
            disabled={markingId !== null}
            hitSlop={8}
            style={styles.markButton}
            accessibilityRole="button"
            accessibilityLabel="Marquer comme lue"
          >
            {markingId === item.id ? (
              <ActivityIndicator size="small" color={DARK} />
            ) : (
              <Text style={styles.markText}>Marquer comme lue</Text>
            )}
          </Pressable>
        ) : (
          <View style={styles.readRow}>
            <Ionicons name="checkmark-circle" size={16} color="#16a34a" />
            <Text style={styles.readText}>Lue</Text>
          </View>
        )}
      </Pressable>
    );
  };

  const countLabel =
    unreadCount === 0
      ? 'Aucune alerte non lue'
      : `${unreadCount} alerte${unreadCount > 1 ? 's' : ''} non lue${unreadCount > 1 ? 's' : ''}`;

  const Header = (
    <View>
      <View style={styles.hero}>
        <View style={styles.heroRing1} />
        <View style={styles.heroRing2} />

        <View style={styles.heroIcon}>
          <Ionicons name="warning-outline" size={26} color="#b45309" />
        </View>

          <Text style={styles.heroTitle}>Opérations{'\n'}inhabituelles / anomalies</Text>
          <Text style={styles.heroSubtitle}>
            Consultez les transactions signalées et le motif de chaque alerte.
          </Text>
      </View>

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>Opérations signalées</Text>
        <Text style={styles.sectionCount}>{countLabel}</Text>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={DARK} />
        <Text style={styles.loadingText}>Chargement des alertes...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          style={styles.topBarSide}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Retour"
        >
          <Ionicons name="chevron-back" size={24} color={DARK} />
        </Pressable>

        <Text style={styles.topBarTitle}>Alertes d’activité</Text>

        <View style={styles.topBarSide} />
      </View>

      <FlatList
        data={error ? [] : alerts}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderAlert}
        ListHeaderComponent={Header}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadAlerts(true)}
            colors={[DARK]}
            tintColor={DARK}
          />
        }
        ListEmptyComponent={
          error ? (
            <View style={styles.stateBox}>
              <Ionicons name="alert-circle-outline" size={30} color="#dc2626" />
              <Text style={styles.errorText}>{error}</Text>
              <Pressable
                style={styles.retryButton}
                onPress={() => loadAlerts()}
                accessibilityRole="button"
              >
                <Text style={styles.retryText}>Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.stateBox}>
              <Ionicons name="shield-checkmark-outline" size={38} color="#65a30d" />
              <Text style={styles.emptyTitle}>Aucune anomalie détectée</Text>
              <Text style={styles.emptyMessage}>
                Les alertes de sécurité de vos groupes apparaîtront ici.
              </Text>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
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
    backgroundColor: LIME,
    paddingTop: 54,
    paddingBottom: 14,
    paddingHorizontal: 16,
  },
  topBarSide: { width: 40, alignItems: 'flex-start' },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    color: DARK,
  },

  // ----- Hero sombre -----
  hero: {
    backgroundColor: '#000000',
    borderRadius: 24,
    marginHorizontal: 16,
    marginTop: 16,
    padding: 22,
    overflow: 'hidden',
  },
  heroRing1: {
    position: 'absolute',
    right: -50,
    top: -30,
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  heroRing2: {
    position: 'absolute',
    right: -10,
    top: 10,
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  heroIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: '#fcd9a0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  heroTitle: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 12,
  },
  heroSubtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: '#d1d5db',
  },

  // ----- Titre de section -----
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    marginTop: 24,
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: DARK },
  sectionCount: { fontSize: 12, fontWeight: '600', color: '#6b7280' },

  // ----- Cartes -----
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#ece9df',
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 18,
  },
  cardRead: { opacity: 0.75 },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  pill: {
    backgroundColor: '#fde8c4',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  pillText: { fontSize: 12, fontWeight: '700', color: '#b45309' },
  date: { fontSize: 12, color: '#6b7280' },

  cardTitle: { fontSize: 17, fontWeight: '800', color: DARK },
  cardSubtitle: { fontSize: 13, color: '#6b7280', marginTop: 4 },

  amount: {
    fontSize: 28,
    fontWeight: '800',
    color: DARK,
    marginTop: 16,
  },

  motifBox: {
    backgroundColor: '#fdf3e1',
    borderRadius: 14,
    padding: 14,
    marginTop: 16,
  },
  motifText: { fontSize: 13, lineHeight: 20, color: '#4b5563' },
  motifLabel: { fontWeight: '800', color: DARK },

  markButton: {
    alignSelf: 'flex-start',
    marginTop: 16,
    minHeight: 24,
    justifyContent: 'center',
  },
  markText: { fontSize: 13, fontWeight: '700', color: '#4b5563' },
  readRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
  },
  readText: { fontSize: 13, fontWeight: '700', color: '#16a34a' },

  // ----- États -----
  stateBox: {
    alignItems: 'center',
    paddingVertical: 50,
    paddingHorizontal: 30,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: DARK,
    textAlign: 'center',
  },
  emptyMessage: {
    fontSize: 13,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  errorText: { color: '#dc2626', textAlign: 'center', fontSize: 14 },
  retryButton: {
    backgroundColor: '#000000',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 14,
    marginTop: 6,
  },
  retryText: { color: '#ffffff', fontWeight: '700' },
});