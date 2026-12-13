
import { Ionicons } from '@expo/vector-icons';
import { isAxiosError } from 'axios';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/app-text';

import {
  getSecurityAlertDetail,
  type SecurityAlert,
} from '../services/securityAlertService';

const DARK = '#111827';
const BG = '#f6f5f0';
const LIME = '#c6f45a';

const getSeverity = (severity: string) => {
  switch (severity) {
    case 'HIGH':
      return { label: 'Élevée', color: '#b91c1c', bg: '#fee2e2' };

    case 'MEDIUM':
      return { label: 'Moyenne', color: '#c2410c', bg: '#ffedd5' };

    case 'LOW':
      return { label: 'Faible', color: '#15803d', bg: '#dcfce7' };

    default:
      return { label: severity, color: '#4b5563', bg: '#e5e7eb' };
  }
};

const getStatus = (status: string) => {
  switch (status) {
    case 'OPEN':
      return { label: 'À examiner', color: '#dc2626', icon: 'alert-circle-outline' as const };

    case 'REVIEWED':
      return { label: 'Examinée', color: '#d97706', icon: 'eye-outline' as const };

    case 'RESOLVED':
      return { label: 'Résolue', color: '#16a34a', icon: 'checkmark-circle-outline' as const };

    default:
      return { label: status, color: '#6b7280', icon: 'help-circle-outline' as const };
  }
};

const getAlertTypeLabel = (type: string) => {
  const labels: Record<string, string> = {
    HIGH_TRANSACTION_AMOUNT: 'Montant inhabituellement élevé',
    HIGH_BALANCE_USAGE: 'Utilisation importante du solde',
    REPEATED_REQUESTS: 'Demandes répétées',
    SYSTEMATIC_REFUSALS: 'Refus systématiques',
    REPEATED_ATTEMPTS: 'Tentatives répétées après un refus',
  };

  return labels[type] ?? type;
};

const formatDate = (value: string | null | undefined) => {
  if (!value) return 'Non disponible';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Date inconnue';

  return date.toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDetailKey = (key: string) => {
  const labels: Record<string, string> = {
    amount: 'Montant demandé',
    average_amount: 'Montant moyen',
    threshold: 'Seuil de détection',
    group_balance: 'Solde du groupe',
    percentage: 'Pourcentage du solde',
    transaction_count: 'Nombre de transactions',
  };

  return labels[key] ?? key.replace(/_/g, ' ');
};

const formatDetailValue = (value: unknown) => {
  if (value === null || value === undefined) return 'Non disponible';

  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';

  if (typeof value === 'object') return JSON.stringify(value, null, 2);

  return String(value);
};

export default function SecurityAlertDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const alertId = Number(id);
  const hasValidId = Number.isSafeInteger(alertId) && alertId > 0;

  const [alert, setAlert] = useState<SecurityAlert | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadAlert = async () => {
      try {
        setLoading(true);
        setError('');

        const data = await getSecurityAlertDetail(alertId);
        if (!data) {
          if (isMounted) setError('Alerte introuvable.');
          return;
        }

        if (isMounted) {
          setAlert(data);
        }
      } catch (err: unknown) {
        if (!isMounted) return;
        console.error('Erreur détail alerte :', err);

        setError(
          (isAxiosError<{ detail?: string }>(err) &&
            typeof err.response?.data?.detail === 'string' &&
            err.response.data.detail) ||
            'Impossible de charger les détails de l’alerte.'
        );
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    if (hasValidId) {
      void loadAlert();
    }

    return () => {
      isMounted = false;
    };
  }, [alertId, hasValidId]);

  if (!hasValidId) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />
        <Ionicons name="alert-circle-outline" size={42} color="#dc2626" />
        <Text style={styles.errorText}>Identifiant de l’alerte invalide.</Text>
        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Text style={styles.backText}>Retour</Text>
        </Pressable>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={DARK} />
        <Text style={styles.loadingText}>
          Chargement des détails...
        </Text>
      </View>
    );
  }

  if (error || !alert) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />

        <Ionicons
          name="alert-circle-outline"
          size={42}
          color="#dc2626"
        />

        <Text style={styles.errorText}>
          {error || 'Alerte introuvable.'}
        </Text>

        <Pressable onPress={() => router.back()} accessibilityRole="button">
          <Text style={styles.backText}>Retour</Text>
        </Pressable>
      </View>
    );
  }

  const severity = getSeverity(alert.severity);
  const status = getStatus(alert.status);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.topBar}>
        <View style={styles.topBarSide}>
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Retour aux alertes"
          >
            <Ionicons name="chevron-back" size={22} color={DARK} />
          </Pressable>
        </View>

        <Text style={styles.topBarTitle}>Détail de l’alerte</Text>

        <View style={styles.topBarSide} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.hero}>
          <View style={styles.heroCircle} />

          <Text style={styles.heroEyebrow}>
            ALERTE DE SÉCURITÉ
          </Text>

          <Text style={styles.heroTitle}>
            {alert.title}
          </Text>

          <Text style={styles.heroSubtitle}>
            Une activité inhabituelle a été détectée dans votre groupe.
          </Text>
        </View>

        <View style={styles.content}>
          <View style={styles.badgesRow}>
            <View
              style={[
                styles.badge,
                { backgroundColor: severity.bg },
              ]}
            >
              <Text style={{ color: severity.color, fontWeight: '700', fontSize: 12 }}>
                Gravité {severity.label.toLowerCase()}
              </Text>
            </View>

            <View style={styles.statusBadge}>
              <Ionicons name={status.icon} size={14} color={status.color} />
              <Text style={[styles.statusLabel, { color: status.color }]}>
                {status.label}
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Informations générales
            </Text>

            <InfoRow
              icon="alert-circle-outline"
              label="Type d’anomalie"
              value={getAlertTypeLabel(alert.alert_type)}
            />

            <InfoRow
              icon="people-outline"
              label="Groupe concerné"
              value={alert.group_name}
            />

            <InfoRow
              icon="calendar-outline"
              label="Date de détection"
              value={formatDate(alert.created_at)}
            />

            <InfoRow
              icon="time-outline"
              label="Date d’examen"
              value={formatDate(alert.reviewed_at)}
              last
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Description de l’anomalie
            </Text>

            <Text style={styles.description}>
              {alert.description}
            </Text>
          </View>

          {alert.operation_reference && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                Opération concernée
              </Text>

              <InfoRow
                icon="receipt-outline"
                label="Référence"
                value={alert.operation_reference}
                last
              />
            </View>
          )}

          {alert.details && Object.keys(alert.details).length > 0 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                Informations complémentaires
              </Text>

              {Object.entries(alert.details).map(([key, value]) => (
                <InfoRow
                  key={key}
                  icon="information-circle-outline"
                  label={formatDetailKey(key)}
                  value={formatDetailValue(value)}
                  last={false}
                />
              ))}
            </View>
          )}

          <View style={styles.notice}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color="#4b5563"
            />

            <Text style={styles.noticeText}>
              Cette alerte signale une activité inhabituelle.
              Elle ne signifie pas nécessairement qu’une fraude
              a été commise. L’opération suit son processus
              normal de validation.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function InfoRow({
  icon,
  label,
  value,
  last = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, !last && styles.infoBorder]}>
      <Ionicons name={icon} size={19} color="#6b7280" />

      <View style={styles.infoBody}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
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
    padding: 30,
    gap: 12,
  },

  loadingText: {
    marginTop: 8,
    color: '#6b7280',
    fontSize: 13,
  },

  errorText: {
    color: '#dc2626',
    fontSize: 14,
    textAlign: 'center',
  },

  backText: {
    color: DARK,
    fontWeight: '700',
    marginTop: 8,
  },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 54,
    paddingBottom: 12,
    paddingHorizontal: 18,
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

  scrollContent: {
    paddingBottom: 40,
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
    fontSize: 27,
    fontWeight: '800',
    color: DARK,
    marginBottom: 10,
  },

  heroSubtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: '#3f4a1f',
    maxWidth: 300,
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 16,
  },

  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },

  badge: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },

  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },

  statusLabel: {
    fontSize: 12,
    fontWeight: '700',
  },

  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#ece9df',
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: DARK,
    marginBottom: 14,
  },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
  },

  infoBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#f0eee6',
  },

  infoBody: {
    flex: 1,
  },

  infoLabel: {
    fontSize: 12,
    color: '#9ca3af',
    marginBottom: 4,
  },

  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: DARK,
    lineHeight: 20,
  },

  description: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 23,
  },

  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#e5e7eb',
    padding: 15,
    borderRadius: 16,
  },

  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 19,
    color: '#374151',
  },
});
