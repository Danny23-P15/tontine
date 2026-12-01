
import { Ionicons } from '@expo/vector-icons';
import { isAxiosError } from 'axios';
import { Stack, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Pressable,
    RefreshControl,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import {
    getSecurityAlerts,
    type SecurityAlert,
    type SecurityAlertResponse,
} from '../services/securityAlertService';

const LIME = '#c6f45a';
const DARK = '#111827';
const BG = '#f6f5f0';

const getAlertIcon = (
  type: string
): keyof typeof Ionicons.glyphMap => {
  switch (type) {
    case 'HIGH_TRANSACTION_AMOUNT':
      return 'cash-outline';

    case 'HIGH_BALANCE_USAGE':
      return 'wallet-outline';

    case 'REPEATED_REQUESTS':
      return 'repeat-outline';

    case 'SYSTEMATIC_REFUSALS':
      return 'close-circle-outline';

    case 'REPEATED_ATTEMPTS':
      return 'alert-circle-outline';

    default:
      return 'shield-checkmark-outline';
  }
};

const getSeverity = (severity: string) => {
  switch (severity) {
    case 'HIGH':
      return {
        label: 'Élevée',
        bg: '#fee2e2',
        color: '#b91c1c',
      };

    case 'MEDIUM':
      return {
        label: 'Moyenne',
        bg: '#ffedd5',
        color: '#c2410c',
      };

    case 'LOW':
      return {
        label: 'Faible',
        bg: '#dcfce7',
        color: '#15803d',
      };

    default:
      return {
        label: severity,
        bg: '#e5e7eb',
        color: '#4b5563',
      };
  }
};

const getStatus = (status: string) => {
  switch (status) {
    case 'OPEN':
      return { label: 'À examiner', color: '#dc2626' };

    case 'REVIEWED':
      return { label: 'Examinée', color: '#d97706' };

    case 'RESOLVED':
      return { label: 'Résolue', color: '#16a34a' };

    default:
      return { label: status, color: '#6b7280' };
  }
};

const formatRelativeDate = (value: string) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Date inconnue';

  const diffMinutes = Math.floor(
    (Date.now() - date.getTime()) / 60000
  );

  if (diffMinutes < 1) return 'À l’instant';
  if (diffMinutes < 60) return `Il y a ${diffMinutes} min`;

  const diffHours = Math.floor(diffMinutes / 60);

  if (diffHours < 24) return `Il y a ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);

  if (diffDays === 1) return 'Hier';
  if (diffDays < 7) return `Il y a ${diffDays} j`;

  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

export default function SecurityAlertsScreen() {
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadAlerts = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError('');

      const data: SecurityAlertResponse = await getSecurityAlerts();

      setAlerts(data.results ?? []);
      setCount(data.count ?? 0);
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
    let isActive = true;

    const fetchInitialAlerts = async () => {
      try {
        const data: SecurityAlertResponse = await getSecurityAlerts();
        if (!isActive) return;

        setAlerts(data.results ?? []);
        setCount(data.count ?? 0);
      } catch (err: unknown) {
        if (!isActive) return;
        console.error('Erreur Security Alerts :', err);

        setError(
          (isAxiosError<{ detail?: string }>(err) &&
            typeof err.response?.data?.detail === 'string' &&
            err.response.data.detail) ||
            'Impossible de charger les alertes de sécurité.'
        );
      } finally {
        if (isActive) setLoading(false);
      }
    };

    void fetchInitialAlerts();
    return () => {
      isActive = false;
    };
  }, []);

  const renderAlert = ({
    item,
    index,
  }: {
    item: SecurityAlert;
    index: number;
  }) => {
    const severity = getSeverity(item.severity);
    const status = getStatus(item.status);

    const isFirst = index === 0;
    const isLast = index === alerts.length - 1;

    return (
      <Pressable
        onPress={() =>
          router.push({
            pathname: '/security-alerts/[id]',
            params: { id: String(item.id) },
          })
        }
        style={({ pressed }) => [
          styles.row,
          isFirst && styles.rowFirst,
          isLast && styles.rowLast,
          !isLast && styles.rowBorder,
          pressed && styles.rowPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Voir le détail de l'alerte : ${item.title}`}
      >
        <View
          style={[
            styles.iconBox,
            { backgroundColor: severity.bg },
          ]}
        >
          <Ionicons
            name={getAlertIcon(item.alert_type)}
            size={23}
            color={severity.color}
          />
        </View>

        <View style={styles.rowBody}>
          <Text style={styles.title}>{item.title}</Text>

          <Text style={styles.groupName}>
            <Ionicons name="people-outline" size={13} color="#6b7280" />
            {' '}{item.group_name}
          </Text>

          <Text style={styles.message} numberOfLines={2}>
            {item.description}
          </Text>

          <View style={styles.metaRow}>
            <View
              style={[
                styles.severityBadge,
                { backgroundColor: severity.bg },
              ]}
            >
              <Text
                style={[
                  styles.severityText,
                  { color: severity.color },
                ]}
              >
                {severity.label}
              </Text>
            </View>

            <Text style={[styles.statusText, { color: status.color }]}>
              {status.label}
            </Text>
          </View>

          <Text style={styles.date}>
            {formatRelativeDate(item.created_at)}
          </Text>
        </View>

        <Ionicons
          name="chevron-forward"
          size={19}
          color="#9ca3af"
          style={styles.arrow}
        />
      </Pressable>
    );
  };

  const countLabel =
    count === 0
      ? 'Aucune alerte'
      : `${count} alerte${count > 1 ? 's' : ''} détectée${count > 1 ? 's' : ''}`;

  const Header = (
    <View>
      <View style={styles.hero}>
        <View style={styles.heroCircle} />

        <Text style={styles.heroEyebrow}>
          SURVEILLANCE DES ACTIVITÉS
        </Text>

        <Text style={styles.heroTitle}>
          Restez vigilants.
        </Text>

        <Text style={styles.heroSubtitle}>
          Consultez les comportements inhabituels détectés
          dans vos groupes.
        </Text>
      </View>

      <View style={styles.countRow}>
        <Text style={styles.countText}>{countLabel}</Text>

        <Pressable
          onPress={() => loadAlerts(true)}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text style={styles.refreshText}>Actualiser</Text>
        </Pressable>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />

        <ActivityIndicator size="large" color={DARK} />

        <Text style={styles.loadingText}>
          Chargement des alertes...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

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

        <Text style={styles.topBarTitle}>
          Alertes de sécurité
        </Text>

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
              <Ionicons
                name="alert-circle-outline"
                size={30}
                color="#dc2626"
              />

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
              <Ionicons
                name="shield-checkmark-outline"
                size={38}
                color="#65a30d"
              />

              <Text style={styles.emptyTitle}>
                Aucune anomalie détectée
              </Text>

              <Text style={styles.emptyMessage}>
                Les alertes de sécurité de vos groupes
                apparaîtront ici.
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

  loadingText: {
    marginTop: 12,
    color: '#6b7280',
    fontSize: 13,
  },

  listContent: {
    paddingBottom: 40,
    flexGrow: 1,
  },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 54,
    paddingBottom: 12,
    paddingHorizontal: 18,
    backgroundColor: BG,
  },

  topBarSide: {
    width: 60,
    alignItems: 'flex-start',
  },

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

  heroTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: DARK,
    marginBottom: 10,
  },

  heroSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: '#3f4a1f',
    maxWidth: 280,
  },

  countRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 22,
    marginTop: 18,
    marginBottom: 12,
  },

  countText: {
    fontSize: 13,
    fontWeight: '700',
    color: DARK,
  },

  refreshText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4b5563',
  },

  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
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

  rowPressed: {
    opacity: 0.75,
  },

  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  rowBody: {
    flex: 1,
  },

  title: {
    fontSize: 15,
    fontWeight: '700',
    color: DARK,
    marginBottom: 6,
  },

  groupName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 7,
  },

  message: {
    fontSize: 13,
    lineHeight: 19,
    color: '#4b5563',
  },

  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },

  severityBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },

  severityText: {
    fontSize: 11,
    fontWeight: '700',
  },

  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },

  date: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 8,
  },

  arrow: {
    alignSelf: 'center',
  },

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

  errorText: {
    color: '#dc2626',
    textAlign: 'center',
    fontSize: 14,
  },

  retryButton: {
    backgroundColor: DARK,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 14,
    marginTop: 6,
  },

  retryText: {
    color: '#ffffff',
    fontWeight: '700',
  },
});
