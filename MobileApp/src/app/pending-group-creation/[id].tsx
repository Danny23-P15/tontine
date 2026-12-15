import { Text, TextInput } from '@/components/app-text';
import { styles } from '@/styles/pendingrequest';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { respondToGroupCreation } from '../../services/groupService';
import {
  getPendingRequestDetail,
  type PendingRequestDetail,
} from '../../services/notificationService';
import { useAuth } from '../../context/AuthContext';
import type { InvitedValidator } from '../../services/notificationService';

const AVATAR_COLORS = [
  { bg: '#DCFCE7', fg: '#15803D' },
  { bg: '#E0E7FF', fg: '#4338CA' },
  { bg: '#FFEDD5', fg: '#C2410C' },
  { bg: '#FCE7F3', fg: '#BE185D' },
  { bg: '#CFFAFE', fg: '#0E7490' },
];

const STATUS_UI = {
  ACCEPTED: { label: 'A accepté', fg: '#16A34A', bg: '#DCFCE7', icon: 'checkmark-circle' },
  REJECTED: { label: 'A refusé', fg: '#DC2626', bg: '#FEE2E2', icon: 'close-circle' },
  PENDING: { label: 'En attente', fg: '#B45309', bg: '#FEF3C7', icon: 'time' },
} as const;

const getInitials = (v: InvitedValidator) => {
  const parts = (v.full_name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return v.phone_number.slice(-2);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};

const INK = '#111827';
const WHITE = '#FFFFFF';
const MUTED = '#94A3B8';
const GREEN = '#16A34A';
const GREEN_BG = '#DCFCE7';
const RED = '#DC2626';
const RED_BG = '#FEE2E2';

const formatDate = (value: string | null) => {
  if (!value) return 'Non disponible';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date inconnue';
  return `${date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })} à ${date.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};

export default function PendingGroupCreationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [detail, setDetail] = useState<PendingRequestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [responding, setResponding] = useState(false);
  const [rejectVisible, setRejectVisible] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [answered, setAnswered] = useState(false);
  const [sendConfirmation, setSendConfirmation] = useState<{
    accepted: boolean;
    reason?: string;
  } | null>(null);
  const [responseConfirmation, setResponseConfirmation] = useState<{
    accepted: boolean;
    title: string;
    message: string;
  } | null>(null);

  const load = useCallback(
    async (refresh = false) => {
      if (!id) return;
      try {
        if (refresh) setRefreshing(true);
        else setLoading(true);
        setError('');
        setDetail(await getPendingRequestDetail(id));
      } catch (err: any) {
        setDetail(null);
        setError(
          err?.response?.status === 404
            ? 'Cette demande n’existe plus : elle a déjà reçu une réponse, a été annulée ou a expiré.'
            : 'Impossible de charger les détails de la demande.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id]
  );

  useEffect(() => {
    void load();
  }, [load]);

  // L'identifiant du groupe temporaire : fourni par l'API, sinon extrait de l'id "temp-group-12-to-034..."
  const tempGroupId =
    detail?.details.temp_group_id ??
    Number(/^temp-group-(\d+)-to-/.exec(id ?? '')?.[1]);

  const isExpired = detail
    ? new Date(detail.expires_at).getTime() <= Date.now()
    : false;

  const submit = async (accept: boolean, reason?: string) => {
    if (responding) return;

    if (!Number.isFinite(tempGroupId)) {
      Alert.alert('Erreur', 'Identifiant de la demande introuvable.');
      return;
    }

    if (!accept && !reason?.trim()) {
      setRejectionReason('');
      setRejectVisible(true);
      return;
    }

    try {
      setResponding(true);
      const result = await respondToGroupCreation(
        tempGroupId,
        accept,
        reason?.trim()
      );
      setRejectVisible(false);
      setRejectionReason('');
      setSendConfirmation(null);
      setResponseConfirmation({
        accepted: accept,
        title: accept ? 'Réponse envoyée' : 'Demande refusée',
        message:
          result?.message ??
          (accept
            ? 'Ton acceptation a été enregistrée.'
            : 'Ton refus a été enregistré.'),
      });
      setAnswered(true);
    } catch (err: any) {
      const data = err?.response?.data;
      Alert.alert(
        'Erreur',
        data?.message ??
          data?.detail ??
          data?.rejection_reason?.[0] ??
          'Impossible d’envoyer ta réponse.'
      );
    } finally {
      setResponding(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={INK} />
        <Text style={styles.loadingText}>Chargement des détails...</Text>
      </View>
    );
  }

  if (error || !detail) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={styles.errorText}>{error || 'Demande introuvable.'}</Text>
        <Text style={styles.retryText} onPress={() => load()}>
          Réessayer
        </Text>
        <Text style={styles.backText} onPress={() => router.back()}>
          Retour
        </Text>
      </View>
    );
  }

  const { details } = detail;
  const invited = details.validators ?? [];
  const initiatorLabel = detail.initiator.full_name
    ? `${detail.initiator.full_name}\n${detail.initiator.phone_number}`
    : detail.initiator.phone_number;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.navBar}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={22} color={INK} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>Création de groupe</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} />
        }
      >
        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <Ionicons name="people-outline" size={26} color={WHITE} />
          </View>
          <View style={styles.heroTexts}>
            <Text style={styles.heroSubtitle}>Demande de création de groupe</Text>
            <Text style={styles.heroTitle} numberOfLines={2}>
              {detail.group.name}
            </Text>
            <View
              style={[
                styles.heroBadge,
                { backgroundColor: isExpired ? '#E2E8F0' : '#FEF3C7' },
              ]}
            >
              <Text
                style={[
                  styles.heroBadgeText,
                  { color: isExpired ? '#64748B' : '#B45309' },
                ]}
              >
                {answered ? null : isExpired ? 'Expirée' : 'En attente de ta réponse'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          <Text style={styles.eyebrow}>Informations</Text>
          <Text style={styles.sectionTitle}>À propos de la demande</Text>

          <View style={styles.card}>
            <InfoRow label="Nom du groupe" value={detail.group.name} />
            <InfoRow label="Initiateur" value={initiatorLabel} />
            <InfoRow label="Quorum" value={String(details.quorum ?? '-')} />
            <InfoRow
              label="Validations reçues"
              value={`${details.validators_accepted ?? 0} / ${
                details.validators_required ?? '-'
              }`}
            />
            <InfoRow label="Initiée le" value={formatDate(detail.initiated_at)} />
            <InfoRow label="Expire le" value={formatDate(detail.expires_at)} last />
          </View>

          <Text style={styles.footnote}>
            En acceptant, tu deviens validateur de ce groupe. Le groupe n’est créé
            que si tous les validateurs acceptent ; un seul refus annule la demande.
          </Text>

          {invited.length > 0 && (
            <>
              <View style={styles.sectionHeaderRow}>
                <View>
                  <Text style={styles.eyebrow}>Décisions</Text>
                  <Text style={styles.sectionTitle}>Utilisateurs invités</Text>
                </View>
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{invited.length}</Text>
                </View>
              </View>

              <View style={styles.card}>
                {invited.map((v, index) => {
                  const ui = STATUS_UI[v.status];
                  const avatar = AVATAR_COLORS[index % AVATAR_COLORS.length];
                  const isLast = index === invited.length - 1;
                  const isMe = v.phone_number === user?.phone_number;

                  return (
                    <View
                      key={v.phone_number}
                      style={[styles.validatorRow, isLast && styles.noBorder]}
                    >
                      <View style={[styles.avatar, { backgroundColor: avatar.bg }]}>
                        <Text style={[styles.avatarText, { color: avatar.fg }]}>
                          {getInitials(v)}
                        </Text>
                      </View>

                      <View style={styles.validatorInfo}>
                        <Text style={styles.validatorName} numberOfLines={1}>
                          {(v.full_name ?? v.phone_number) + (isMe ? ' (vous)' : '')}
                        </Text>
                        {v.full_name && (
                          <Text style={styles.validatorDate}>{v.phone_number}</Text>
                        )}
                        {v.rejection_reason ? (
                          <Text style={styles.rejectionReason} numberOfLines={2}>
                            Motif : {v.rejection_reason}
                          </Text>
                        ) : v.responded_at ? (
                          <Text style={styles.validatorDate}>
                            {formatDate(v.responded_at)}
                          </Text>
                        ) : null}
                      </View>

                      <View style={[styles.pill, { backgroundColor: ui.bg }]}>
                        <Ionicons name={ui.icon} size={13} color={ui.fg} />
                        <Text style={[styles.pillText, { color: ui.fg }]}>
                          {ui.label}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </>
          )}

          {answered ? null : isExpired ? (
            <View style={[styles.card, styles.noticeCard]}>
              <View style={[styles.noticeIcon, { backgroundColor: '#64748B' }]}>
                <Ionicons name="lock-closed-outline" size={18} color={WHITE} />
              </View>
              <View style={styles.noticeTexts}>
                <Text style={styles.noticeTitle}>Demande expirée</Text>
                <Text style={styles.noticeText}>
                  Tu ne peux plus répondre à cette demande.
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.responseActions}>
              <Pressable
                style={[
                  styles.responseButton,
                  styles.acceptResponseButton,
                  responding && styles.responseButtonDisabled,
                ]}
                onPress={() => setSendConfirmation({ accepted: true })}
                disabled={responding}
                accessibilityRole="button"
                accessibilityLabel="Accepter la demande"
              >
                {responding ? (
                  <ActivityIndicator size="small" color={WHITE} />
                ) : (
                  <Text style={styles.acceptResponseText}>Accepter</Text>
                )}
              </Pressable>

              <Pressable
                style={[
                  styles.responseButton,
                  styles.rejectResponseButton,
                  responding && styles.responseButtonDisabled,
                ]}
                onPress={() => submit(false)}
                disabled={responding}
                accessibilityRole="button"
                accessibilityLabel="Refuser la demande"
              >
                <Text style={styles.rejectResponseText}>Refuser</Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Motif du refus */}
      <Modal
        visible={
          rejectVisible || sendConfirmation !== null || responseConfirmation !== null
        }
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (responding) return;
          if (responseConfirmation) setResponseConfirmation(null);
          else if (sendConfirmation) setSendConfirmation(null);
          else setRejectVisible(false);
        }}
      >
        {responseConfirmation || sendConfirmation ? (
          <View
            style={[
              styles.modalBackdrop,
              styles.responseConfirmationOverlay,
            ]}
          >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (responding) return;
              if (responseConfirmation) setResponseConfirmation(null);
              else setSendConfirmation(null);
            }}
          />
          {responseConfirmation ? (
            <View
              style={styles.responseConfirmationCard}
              accessibilityViewIsModal
            >
              <View
                style={[
                  styles.responseConfirmationIcon,
                  {
                    backgroundColor: responseConfirmation.accepted
                      ? GREEN_BG
                      : RED_BG,
                  },
                ]}
              >
                <Ionicons
                  name={responseConfirmation.accepted ? 'checkmark-circle' : 'close-circle'}
                  size={34}
                  color={responseConfirmation.accepted ? GREEN : RED}
                />
              </View>
              <Text style={styles.responseConfirmationTitle}>
                {responseConfirmation.title}
              </Text>
              <Text style={styles.responseConfirmationMessage}>
                {responseConfirmation.message}
              </Text>
              <Pressable
                style={[
                  styles.responseConfirmationButton,
                  {
                    backgroundColor: responseConfirmation.accepted
                      ? INK
                      : RED,
                  },
                ]}
                onPress={() => router.back()}
                accessibilityRole="button"
              >
                <Text style={styles.responseConfirmationButtonText}>Fermer</Text>
              </Pressable>
            </View>
          ) : (
            <View
              style={styles.responseConfirmationCard}
              accessibilityViewIsModal
            >
              <View
                style={[
                  styles.responseConfirmationIcon,
                  {
                    backgroundColor: sendConfirmation?.accepted
                      ? GREEN_BG
                      : RED_BG,
                  },
                ]}
              >
                <Ionicons
                  name={sendConfirmation?.accepted ? 'checkmark-circle' : 'close-circle'}
                  size={34}
                  color={sendConfirmation?.accepted ? GREEN : RED}
                />
              </View>
              <Text style={styles.responseConfirmationTitle}>
                {sendConfirmation?.accepted
                  ? 'Confirmer l’acceptation'
                  : 'Confirmer le refus'}
              </Text>
              <Text style={styles.responseConfirmationMessage}>
                {sendConfirmation?.accepted
                  ? `Veux-tu accepter de rejoindre le groupe « ${detail.group.name} » ?`
                  : `Veux-tu vraiment refuser ta participation au groupe « ${detail.group.name} » ?`}
              </Text>
              {!sendConfirmation?.accepted && sendConfirmation?.reason ? (
                <View style={styles.confirmReasonBox}>
                  <Text style={styles.confirmReasonLabel}>Motif</Text>
                  <Text style={styles.confirmReasonText}>
                    {sendConfirmation.reason}
                  </Text>
                </View>
              ) : null}
              <View style={styles.confirmModalActions}>
                <Pressable
                  style={[styles.confirmModalCancel, responding && styles.responseButtonDisabled]}
                  onPress={() => setSendConfirmation(null)}
                  disabled={responding}
                  accessibilityRole="button"
                >
                  <Text style={styles.confirmModalCancelText}>Annuler</Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.confirmModalPrimary,
                    sendConfirmation?.accepted
                      ? styles.confirmModalAccept
                      : styles.confirmModalReject,
                    responding && styles.responseButtonDisabled,
                  ]}
                  onPress={() =>
                    sendConfirmation &&
                    submit(sendConfirmation.accepted, sendConfirmation.reason)
                  }
                  disabled={responding}
                  accessibilityRole="button"
                >
                  {responding ? (
                    <ActivityIndicator size="small" color={WHITE} />
                  ) : (
                    <Text style={styles.confirmModalPrimaryText}>
                      {sendConfirmation?.accepted ? 'Confirmer l’acceptation' : 'Confirmer le refus'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </View>
          )}
        </View>
        ) : (
          <KeyboardAvoidingView
            style={styles.modalBackdrop}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
              <Pressable
                style={StyleSheet.absoluteFill}
                onPress={() => {
                  if (!responding) setRejectVisible(false);
                }}
              />
              <View style={styles.rejectSheet}>
                <Text style={styles.rejectSheetTitle}>Motif du refus</Text>
                <TextInput
                  style={styles.rejectInput}
                  value={rejectionReason}
                  onChangeText={setRejectionReason}
                  placeholder="Explique brièvement ton refus..."
                  placeholderTextColor={MUTED}
                  multiline
                  textAlignVertical="top"
                  maxLength={500}
                  editable={!responding}
                />
                <Text style={styles.characterCount}>
                  {rejectionReason.length}/500
                </Text>
                <View style={styles.rejectActions}>
                  <Pressable
                    style={[styles.rejectAction, styles.cancelAction]}
                    onPress={() => setRejectVisible(false)}
                    disabled={responding}
                  >
                    <Text style={styles.cancelActionText}>Annuler</Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.rejectAction,
                      styles.confirmAction,
                      (!rejectionReason.trim() || responding) &&
                        styles.responseButtonDisabled,
                    ]}
                    onPress={() => {
                      if (rejectionReason.trim()) {
                        setRejectVisible(false);
                        setSendConfirmation({
                          accepted: false,
                          reason: rejectionReason.trim(),
                        });
                      }
                    }}
                    disabled={!rejectionReason.trim() || responding}
                  >
                    {responding ? (
                      <ActivityIndicator size="small" color={WHITE} />
                    ) : (
                      <Text style={styles.confirmActionText}>
                        Continuer
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
          </KeyboardAvoidingView>
        )}
      </Modal>
    </SafeAreaView>
  );
}

function InfoRow({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, last && styles.noBorder]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}