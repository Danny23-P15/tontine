import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { styles } from '@/styles/inbox';
import { useAuth } from '../context/AuthContext';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '@/components/app-text';

import { getNotificationInbox } from '../services/notificationService';
import { getSecurityAlerts } from '../services/securityAlertService';
// StyleSheet.create

type NotificationItem = {
  id: number;
  title: string;
  message: string;
  created_at: string;
  source_type: string;
  action_type: string;
  awaiting_response: boolean;
  payload: {
    operation_reference?: string;
    temp_group_id?: number;
    group_id?: number;
  } | null;
};

type InboxResponse = {
  count: number;
  results: NotificationItem[];
};

const LIME = '#F6C300';
const DARK = '#111827';
const BG = '#f6f5f0';

// Couleurs des icônes, alternées d'une notification à l'autre
const ICON_COLORS = [
  { bg: '#e9defa', fg: '#6d4bc4' },
  { bg: '#e3f5b8', fg: '#4d7c0f' },
  { bg: '#fde3cf', fg: '#c2570c' },
  { bg: '#dbeafe', fg: '#1d4ed8' },
];

// L'icône dépend du type de source de la notification
const getSourceIcon = (source?: string): keyof typeof Ionicons.glyphMap => {
  const type = (source ?? '').toUpperCase();

  if (type.includes('TRANSACTION')) return 'receipt-outline';
  if (type.includes('VALIDATOR')) return 'person-outline';
  if (type.includes('GROUP')) return 'people-outline';
  if (type.includes('OPERATION')) return 'swap-horizontal-outline';

  return 'notifications-outline';
};

const formatRelativeDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date inconnue';

  const diffMinutes = Math.floor((Date.now() - date.getTime()) / 60000);

  if (diffMinutes < 1) return 'À l’instant';
  if (diffMinutes < 60) return `Il y a ${diffMinutes} min`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `Il y a ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Hier';
  if (diffDays < 7) return `Il y a ${diffDays} j`;

  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
};

export default function InboxScreen() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [unreadAlerts, setUnreadAlerts] = useState(0);
const [totalAlerts, setTotalAlerts] = useState(0);
const { user } = useAuth();

  const loadNotifications = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError('');

      const [data, alertsData]: [InboxResponse, Awaited<ReturnType<typeof getSecurityAlerts>> | null] =
  await Promise.all([
    getNotificationInbox(),
    // une erreur sur les alertes ne doit pas bloquer l'inbox
    getSecurityAlerts().catch(() => null),
  ]);

setUnreadAlerts(
  alertsData?.results.filter((a) => a.status === 'OPEN').length ?? 0
);
setTotalAlerts(alertsData?.count ?? 0);

      setNotifications(data.results ?? []);
      setCount(data.count ?? 0);
    } catch (err: any) {
      console.error('Erreur Inbox :', err);

      setError(
        err.response?.data?.detail ||
          'Impossible de charger les notifications.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

useFocusEffect(
  useCallback(() => {
    void loadNotifications(true);
  }, [loadNotifications])
);
//   const fetchNotifications = async () => {
//     if (!isMounted) return;
//     await loadNotifications();
//   };

//   void fetchNotifications();

//   return () => {
//     isMounted = false;
//   };
// }, [loadNotifications]);

const openNotification = (item: NotificationItem) => {
  if (!item.awaiting_response) return;

  const reference = item.payload?.operation_reference;

  if (item.action_type === 'VALIDATE_OPERATION' && reference) {
    router.push({
      pathname: '/pending-request/[reference]',
      params: { reference },
    });
    return;
  }

if (item.action_type === 'VALIDATE_GROUP_CREATION') {
  const tempGroupId = item.payload?.temp_group_id;

  if (tempGroupId && user) {
    router.push({
      pathname: '/pending-group-creation/[id]',
      params: { id: `temp-group-${tempGroupId}-to-${user.phone_number}` },
    });
  }
}
};

  const renderNotification = ({
    item,
    index,
  }: {
    item: NotificationItem;
    index: number;
  }) => {
    const color = ICON_COLORS[index % ICON_COLORS.length];
    const isFirst = index === 0;
    const isLast = index === notifications.length - 1;

return (
  <Pressable
    onPress={() => openNotification(item)}
    disabled={!item.awaiting_response}
    style={({ pressed }) => [
      styles.row,
      isFirst && styles.rowFirst,
      isLast && styles.rowLast,
      !isLast && styles.rowBorder,
      pressed && item.awaiting_response && { opacity: 0.75 },
    ]}
    accessibilityRole={item.awaiting_response ? 'button' : undefined}
  >
    <View style={[styles.iconBox, { backgroundColor: color.bg }]}>
      <Ionicons name={getSourceIcon(item.source_type)} size={22} color={color.fg} />
    </View>

    <View style={styles.rowBody}>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.message}>{item.message}</Text>
      {item.awaiting_response && (
        <Text style={styles.actionHint}>Réponse attendue</Text>
      )}
      <Text style={styles.date}>{formatRelativeDate(item.created_at)}</Text>
    </View>
  </Pressable>
);
  };

  const countLabel =
    count === 0
      ? 'Aucune notification'
      : `${count} notification${count > 1 ? 's' : ''}`;

  const Header = (
    <View>
      {/* Bandeau vert */}
      <View style={styles.hero}>
        <View style={styles.heroCircle} />
        <Text style={styles.heroEyebrow}>VOTRE ACTIVITÉ</Text>
        <Text style={styles.heroTitle}>Restez au courant.</Text>
        <Text style={styles.heroSubtitle}>
          Suivez les demandes, validations et activités de vos groupes.
        </Text>
      </View>

      {/* Compteur */}
      
      <View style={styles.countRow}>
        <Text style={styles.countText}>{countLabel}</Text>
        <Pressable
          onPress={() => loadNotifications(true)}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text style={styles.refreshText}>Actualiser</Text>
        </Pressable>
        
      </View>
      {totalAlerts > 0 && (
        <Pressable
          style={({ pressed }) => [styles.alertBanner, pressed && { opacity: 0.8 }]}
          onPress={() => router.push('/security-alerts')}
          accessibilityRole="button"
          accessibilityLabel="Voir les opérations inhabituelles"
        >
    <View style={styles.alertIconBox}>
      <Ionicons name="warning-outline" size={22} color="#c2570c" />
    </View>

    <View style={styles.alertBody}>
      <Text style={styles.alertTitle}>Opérations inhabituelles et anomalies</Text>
      <Text style={styles.alertSubtitle}>
        {unreadAlerts > 0
          ? `${unreadAlerts} alerte${unreadAlerts > 1 ? 's' : ''} non lue${unreadAlerts > 1 ? 's' : ''}`
          : `${totalAlerts} alerte${totalAlerts > 1 ? 's' : ''} consultée${totalAlerts > 1 ? 's' : ''}`}
      </Text>
    </View>

    <Ionicons name="chevron-forward" size={20} color="#111827" />
  </Pressable>
)}
      
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={DARK} />
        <Text style={styles.loadingText}>Chargement des notifications...</Text>
      </View>
    );
  }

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
        <Text style={styles.topBarTitle}>Notifications</Text>
        <View style={styles.topBarSide} />
      </View>

      <FlatList
        data={error ? [] : notifications}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderNotification}
        ListHeaderComponent={Header}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadNotifications(true)}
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
                onPress={() => loadNotifications()}
                accessibilityRole="button"
              >
                <Text style={styles.retryText}>Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.stateBox}>
              <Ionicons name="notifications-off-outline" size={30} color="#9ca3af" />
              <Text style={styles.emptyTitle}>Aucune notification</Text>
              <Text style={styles.emptyMessage}>
                Vos notifications apparaîtront ici.
              </Text>
            </View>
          )
        }
      />
    </View>
  );
}

// Notifications