
import { Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/app-text';
import { styles } from '@/styles/creationResponse';
import {
  getPendingGroupCreations,
  PendingGroupCreation,
  respondToGroupCreation,
} from '../services/groupCreationResponseService';

export default function GroupCreationResponsesScreen() {
  const [requests, setRequests] = useState<PendingGroupCreation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [referenceTime] = useState<number>(() => Date.now());

  const [refusalModalVisible, setRefusalModalVisible] = useState(false);
  const [selectedRequest, setSelectedRequest] =
    useState<PendingGroupCreation | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const loadRequests = useCallback(async (refresh = false) => {
    if (refresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const data = await getPendingGroupCreations();
      setRequests(data);
    } catch (error: any) {
      const message =
        error?.response?.data?.message ??
        'Impossible de charger les demandes. Vérifie ta connexion.';
      Alert.alert('Erreur', message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // useEffect(() => {
  //   loadRequests();
  // }, [loadRequests]);

  useEffect(() => {
  let isMounted = true;

const fetchRequests = async () => {
    if (!isMounted) return;
    await loadRequests();
  };

  void fetchRequests();

  return () => {
    isMounted = false;
  };
}, [loadRequests]);

  const isExpired = (request: PendingGroupCreation) =>
    new Date(request.expires_at).getTime() <= referenceTime;

  const formatDate = (date: string) =>
    new Date(date).toLocaleString();

  const handleAccept = (request: PendingGroupCreation) => {
    if (isExpired(request)) {
      Alert.alert('Demande expirée', 'Cette demande a dépassé sa date limite.');
      return;
    }

    Alert.alert(
      'Confirmer l’acceptation',
      `Acceptes-tu de rejoindre le groupe « ${request.group_name} » ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Accepter',
          onPress: () => {
            void submitResponse(request, true);
          },
        },
      ],
    );
  };

  const openRefusalModal = (request: PendingGroupCreation) => {
    if (isExpired(request)) {
      Alert.alert('Demande expirée', 'Cette demande a dépassé sa date limite.');
      return;
    }

    setSelectedRequest(request);
    setRejectionReason('');
    setRefusalModalVisible(true);
  };

  const submitResponse = async (
    request: PendingGroupCreation,
    accept: boolean,
    reason?: string,
  ) => {
    if (!accept && !reason?.trim()) {
      Alert.alert('Motif obligatoire', 'Explique pourquoi tu refuses cette demande.');
      return;
    }

    setProcessingId(request.id);

    try {
      const result = await respondToGroupCreation(
        request.id,
        accept,
        reason?.trim(),
      );

      setRefusalModalVisible(false);
      setSelectedRequest(null);
      setRejectionReason('');

      Alert.alert(
        accept ? 'Réponse enregistrée' : 'Demande refusée',
        result?.message ??
          (accept
            ? 'Ton acceptation a été enregistrée.'
            : 'Ton refus a été enregistré.'),
      );

      await loadRequests(true);
    } catch (error: any) {
      const data = error?.response?.data;
      const message =
        data?.message ??
        data?.rejection_reason?.[0] ??
        (typeof data === 'string' ? data : null) ??
        'Une erreur est survenue lors de l’envoi de ta réponse.';

      Alert.alert('Erreur', message);
    } finally {
      setProcessingId(null);
    }
  };

  const renderRequest = ({ item }: { item: PendingGroupCreation }) => {
    const expired = isExpired(item);
    const isProcessing = processingId === item.id;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.titleContainer}>
            <Text style={styles.groupName}>{item.group_name}</Text>
            <Text style={styles.subtitle}>
              Demande de création de groupe
            </Text>
          </View>

          <View
            style={[
              styles.statusBadge,
              expired ? styles.expiredBadge : styles.pendingBadge,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                expired ? styles.expiredText : styles.pendingText,
              ]}
            >
              {expired ? 'Expirée' : 'En attente'}
            </Text>
          </View>
        </View>

        <View style={styles.separator} />

        <Text style={styles.info}>
          Initiateur : {item.initiator_phone_number}
        </Text>
        <Text style={styles.info}>
          Validations reçues : {item.approved_count} / {item.total_validators}
        </Text>
        <Text style={styles.info}>
          Quorum du groupe : {item.quorum}
        </Text>
        <Text style={styles.info}>
          Créée le : {formatDate(item.created_at)}
        </Text>
        <Text style={styles.info}>
          Expire le : {formatDate(item.expires_at)}
        </Text>

        <View style={styles.progressBackground}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${
                  item.total_validators > 0
                    ? Math.min(
                        100,
                        (item.approved_count / item.total_validators) * 100,
                      )
                    : 0
                }%`,
              },
            ]}
          />
        </View>

        {expired ? (
          <Text style={styles.expiredMessage}>
            Cette demande a expiré. Tu ne peux plus y répondre.
          </Text>
        ) : (
          <View style={styles.actions}>
            <TouchableOpacity
              style={[
                styles.acceptButton,
                isProcessing && styles.disabledButton,
              ]}
              disabled={isProcessing}
              onPress={() => handleAccept(item)}
            >
              <Text style={styles.buttonText}>
                {isProcessing ? 'Envoi...' : 'Accepter'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.rejectButton,
                isProcessing && styles.disabledButton,
              ]}
              disabled={isProcessing}
              onPress={() => openRefusalModal(item)}
            >
              <Text style={styles.buttonText}>Refuser</Text>
            </TouchableOpacity>
          </View>
        )}

        {isProcessing && (
          <ActivityIndicator style={styles.spinner} />
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Demandes de création',
          headerShown: true,
        }}
      />

      <View style={styles.header}>
        <Text style={styles.heading}>Demandes reçues</Text>
        <Text style={styles.description}>
          Accepte ou refuse les demandes de création de groupe qui te sont
          adressées.
        </Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" />
          <Text style={styles.loadingText}>Chargement des demandes...</Text>
        </View>
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderRequest}
          contentContainerStyle={
            requests.length === 0 ? styles.emptyList : styles.listContent
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadRequests(true)}
            />
          }
          ListEmptyComponent={
            <View style={styles.centered}>
              <Text style={styles.emptyTitle}>Aucune demande en attente</Text>
              <Text style={styles.emptyDescription}>
                Les nouvelles demandes apparaîtront ici.
              </Text>
            </View>
          }
        />
      )}

      <Modal
        visible={refusalModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRefusalModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <ScrollView
            contentContainerStyle={styles.modalScroll}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Refuser la demande</Text>

              <Text style={styles.modalDescription}>
                Groupe : {selectedRequest?.group_name}
              </Text>
              <Text style={styles.modalDescription}>
                Merci d’indiquer le motif du refus.
              </Text>

              <TextInput
                style={styles.reasonInput}
                placeholder="Motif du refus..."
                value={rejectionReason}
                onChangeText={setRejectionReason}
                multiline
                textAlignVertical="top"
                maxLength={500}
              />

              <Text style={styles.characterCount}>
                {rejectionReason.length}/500
              </Text>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setRefusalModalVisible(false)}
                >
                  <Text style={styles.cancelButtonText}>Annuler</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.rejectButton,
                    (!rejectionReason.trim() ||
                      processingId !== null) &&
                      styles.disabledButton,
                  ]}
                  disabled={
                    !rejectionReason.trim() || processingId !== null
                  }
                  onPress={() => {
                    if (selectedRequest) {
                      submitResponse(
                        selectedRequest,
                        false,
                        rejectionReason,
                      );
                    }
                  }}
                >
                  <Text style={styles.buttonText}>
                    Confirmer le refus
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}


