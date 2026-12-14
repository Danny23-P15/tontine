import { styles } from '@/styles/groupId';
import { Ionicons } from '@expo/vector-icons';
import { BlurView, BlurTargetView  } from 'expo-blur';
import { useRef, type ComponentRef } from 'react';

import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/app-text';
import { getGroupOperationStatistics } from '../../services/operationStatisticsService';

import { requestGroupDistribution } from '../../services/distributionService';
import { getGroupDetail } from '../../services/groupDetailService';
import {
  getGroupBalance,
  requestAddValidator,
  requestDeleteGroup,
  requestRemoveValidator,
} from '../../services/groupService';
import {  
  searchValidators,
  type ValidatorSuggestion,
} from '../../services/validatorService';

type Member = {
  full_name: string;
  phone_number: string;
  cin: string;
  role: string;
  joined_at: string;
};

type GroupDetail = {
  id: number;
  group_name: string;
  quorum: number;
  is_active: boolean;
  created_at: string;
  me: {
    role: string;
  };
  members: Member[];
  pending_deletion: boolean;
  has_pending_operations: boolean;
};

type GroupBalance = {
  balance: string;
  group_name: string;
};

type ManageTab = 'add' | 'remove' | 'group';

const LIME = '#F6C300';
const DARK = '#111827';
const BG = '#f6f5f0';


// Couleurs des avatars, alternées d'un membre à l'autre
const AVATAR_COLORS = [
  { bg: '#e3f5b8', fg: '#4d7c0f' },
  { bg: '#e9defa', fg: '#6d4bc4' },
  { bg: '#fde3cf', fg: '#c2570c' },
  { bg: '#dbeafe', fg: '#1d4ed8' },
];

const getInitials = (fullName?: string) => {
  const parts = (fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
};

export default function GroupDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const blurTargetRef = useRef<ComponentRef<typeof BlurTargetView> | null>(null);
  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [distributionLoading, setDistributionLoading] = useState(false);
  const [distributionConfirmVisible, setDistributionConfirmVisible] =
    useState(false);

  // Solde
  const [balanceVisible, setBalanceVisible] = useState(false);
  const [groupBalance, setGroupBalance] =
    useState<GroupBalance | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [balanceError, setBalanceError] = useState('');

// Suppression du groupe
const [deletingGroup, setDeletingGroup] = useState(false);
const [deleteReason, setDeleteReason] = useState('');
const [reasonFocused, setReasonFocused] = useState(false);
const [deleteGroupConfirmVisible, setDeleteGroupConfirmVisible] =
  useState(false);

  // Feuille "Gérer le groupe"
  const [manageVisible, setManageVisible] = useState(false);
  const [manageTab, setManageTab] = useState<ManageTab>('add');
  const [validatorPhone, setValidatorPhone] = useState('');
  const [selectedValidator, setSelectedValidator] =
    useState<ValidatorSuggestion | null>(null);
  const [validatorSuggestions, setValidatorSuggestions] = useState<
    ValidatorSuggestion[]
  >([]);
  const [searchingValidators, setSearchingValidators] = useState(false);
  const [validatorSearchError, setValidatorSearchError] = useState('');
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [addingValidator, setAddingValidator] = useState(false);
  const [addValidatorConfirmVisible, setAddValidatorConfirmVisible] =
    useState(false);
  const [memberToRemove, setMemberToRemove] = useState<Member | null>(null);
  const [removeValidatorConfirmVisible, setRemoveValidatorConfirmVisible] =
    useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [removingPhone, setRemovingPhone] = useState<string | null>(null);

  const loadGroupBalance = async () => {
    if (!id) {
      setBalanceError('Identifiant du groupe introuvable.');
      return;
    }

    try {
      setBalanceLoading(true);
      setBalanceError('');
      setGroupBalance(await getGroupBalance(Number(id)));
    } catch (err) {
      console.error('Erreur de chargement du solde du groupe :', err);
      setBalanceError('Impossible de charger le solde. Vérifie ta connexion.');
    } finally {
      setBalanceLoading(false);
    }
  };

  const loadGroup = async () => {
    if (!id) {
      setError('Identifiant du groupe introuvable.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError('');

      const groupId = Number(id);
      console.log("Group ID:", id);
      console.log("Route ID:", groupId);
      const data = await getGroupDetail(groupId);
      setGroup(data);

      const balanceData = await getGroupBalance(groupId);
      setGroupBalance(balanceData);
    } catch (err) {
      console.error('Erreur de chargement du groupe :', err);
      setError(
        'Impossible de charger les détails du groupe. Vérifie ta connexion.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRequestDistribution = () => {
    setDistributionConfirmVisible(true);
  };

  const confirmDistribution = async () => {
    try {
      setDistributionLoading(true);

      const response = await requestGroupDistribution(Number(id));

      setDistributionConfirmVisible(false);
      Alert.alert(
        'Demande envoyée',
        response.message ||
          'La demande de distribution a été créée avec succès.'
      );

      await loadGroup();
    } catch (error: any) {
      console.error('Erreur de demande de distribution :', error);

      setDistributionConfirmVisible(false);
      Alert.alert(
        'Erreur',
        error.response?.data?.error ||
          error.response?.data?.detail ||
          'Impossible de demander la distribution du solde.'
      );
    } finally {
      setDistributionLoading(false);
    }
  };

const openManage = () => {
  setManageTab('add');
  setValidatorPhone('');
  setSelectedValidator(null);
  setValidatorSuggestions([]);
  setValidatorSearchError('');
  setMemberToRemove(null);
  setDeleteReason('');
  setDropdownOpen(false);
  setManageVisible(true);
};

const closeManage = () => {
  if (addingValidator || removingPhone || deletingGroup) return;
  setManageVisible(false);
  setDropdownOpen(false);
};

  const switchTab = (tab: ManageTab) => {
    setManageTab(tab);
    setDropdownOpen(false);
  };

  const handleAddValidator = async () => {
    const phone = validatorPhone.trim();

    if (!phone) {
      setAddValidatorConfirmVisible(false);
      Alert.alert('Champ obligatoire', 'Saisis le numéro du validateur.');
      return;
    }

    if (!id || !group) {
      setAddValidatorConfirmVisible(false);
      Alert.alert('Erreur', 'Le groupe est introuvable.');
      return;
    }

    try {
      setAddingValidator(true);

      const result = await requestAddValidator(Number(id), phone);

      setValidatorPhone('');
      setSelectedValidator(null);
      setValidatorSuggestions([]);
      setAddValidatorConfirmVisible(false);
      Alert.alert(
        'Demande envoyée',
        result.detail ?? 'La demande d’ajout a été envoyée.',
        [{ text: 'OK', onPress: () => setManageVisible(false) }]
      );
    } catch (err: any) {
      console.error(
        'Erreur lors de la demande d’ajout :',
        err.response?.data ?? err.message
      );

      const data = err.response?.data;
      const message =
        data?.detail ??
        data?.validator_phone_number?.[0] ??
        'Impossible d’envoyer la demande.';

      setAddValidatorConfirmVisible(false);
      Alert.alert('Erreur', message);
    } finally {
      setAddingValidator(false);
    }
  };

  const openAddValidatorConfirmation = () => {
    const phone = validatorPhone.trim();

    if (!phone) {
      Alert.alert('Champ obligatoire', 'Saisis le numéro du validateur.');
      return;
    }

    setAddValidatorConfirmVisible(true);
  };

  const handleRemoveValidator = async () => {
    if (!memberToRemove) {
      setRemoveValidatorConfirmVisible(false);
      Alert.alert('Champ obligatoire', 'Sélectionne un membre à supprimer.');
      return;
    }

    try {
      setRemovingPhone(memberToRemove.phone_number);

      const result = await requestRemoveValidator(
        Number(id),
        memberToRemove.phone_number
      );

      setMemberToRemove(null);
      setRemoveValidatorConfirmVisible(false);
      Alert.alert(
        'Demande envoyée',
        result.detail ?? 'La demande de suppression a été envoyée.',
        [{ text: 'OK', onPress: () => setManageVisible(false) }]
      );
    } catch (err: any) {
      console.error(
        'Erreur de demande de suppression :',
        err.response?.data ?? err.message
      );

      setRemoveValidatorConfirmVisible(false);
      Alert.alert(
        'Erreur',
        err.response?.data?.detail ??
          'Impossible d’envoyer la demande de suppression.'
      );
    } finally {
      setRemovingPhone(null);
    }
  };

  const openRemoveValidatorConfirmation = () => {
    if (!memberToRemove) {
      Alert.alert('Champ obligatoire', 'Sélectionne un membre à supprimer.');
      return;
    }

    setRemoveValidatorConfirmVisible(true);
  };

const handleDeleteGroup = () => {
  const reason = deleteReason.trim();

  if (!reason) {
    Alert.alert('Champ obligatoire', 'Explique pourquoi ce groupe doit être supprimé.');
    return;
  }

  if (!group || deletingGroup) return;

  setDeleteGroupConfirmVisible(true);
};

const confirmDeleteGroup = async () => {
  if (!group || deletingGroup) return;

  try {
    setDeletingGroup(true);

    const result = await requestDeleteGroup(group.id, deleteReason.trim());

    setDeleteReason('');
    setDeleteGroupConfirmVisible(false);
    Alert.alert(
      'Demande envoyée',
      result?.message ??
        'La demande de suppression a été envoyée aux validateurs.',
      [{ text: 'OK', onPress: () => setManageVisible(false) }]
    );

    const updatedGroup = await getGroupDetail(group.id);
    setGroup(updatedGroup);
  } catch (error: any) {
    console.error(
      'Erreur de demande de suppression :',
      error.response?.data ?? error.message
    );

    setDeleteGroupConfirmVisible(false);
    Alert.alert(
      'Erreur',
      error.response?.data?.message ??
        error.response?.data?.detail ??
        'Impossible d’envoyer la demande de suppression.'
    );
  } finally {
    setDeletingGroup(false);
  }
};

useEffect(() => {
    let active = true;

    const loadInitialGroup = async () => {
      if (!id) {
        if (!active) return;
        setError('Identifiant du groupe introuvable.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');

        const groupId = Number(id);
        console.log("Group ID:", id);
        console.log("Route ID:", groupId);
        const data = await getGroupDetail(groupId);
        if (!active) return;
        setGroup(data);

        const balanceData = await getGroupBalance(groupId);
        if (!active) return;
        setGroupBalance(balanceData);
      } catch (err) {
        if (!active) return;
        console.error('Erreur de chargement du groupe :', err);
        setError(
          'Impossible de charger les détails du groupe. Vérifie ta connexion.'
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadInitialGroup();

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    let active = true;
    const query = validatorPhone.trim();
    const shouldSearch =
      manageVisible &&
      manageTab === 'add' &&
      query.length >= 3 &&
      !addingValidator &&
      selectedValidator?.phone_number !== query;

    const resetTimer = setTimeout(() => {
      if (!shouldSearch) {
        setValidatorSuggestions([]);
        setValidatorSearchError('');
        setSearchingValidators(false);
      } else {
        setValidatorSuggestions([]);
        setValidatorSearchError('');
        setSearchingValidators(true);
      }
    }, 0);

    const timer = setTimeout(async () => {
      if (!shouldSearch) return;

      try {
        const results = await searchValidators(query);
        if (active) {
          setValidatorSuggestions(
            results.filter(
              (suggestion) =>
                !group?.members.some(
                  (member) => member.phone_number === suggestion.phone_number
                )
            )
          );
        }
      } catch (err) {
        console.error('Erreur de recherche des validateurs :', err);
        if (active) {
          setValidatorSuggestions([]);
          setValidatorSearchError(
            'Impossible de rechercher des utilisateurs. Réessaie.'
          );
        }
      } finally {
        if (active) {
          setSearchingValidators(false);
        }
      }
    }, shouldSearch ? 300 : 0);

    return () => {
      active = false;
      clearTimeout(resetTimer);
      clearTimeout(timer);
    };
  }, [
    addingValidator,
    group?.members,
    manageTab,
    manageVisible,
    selectedValidator,
    validatorPhone,
  ]);

  const formatDate = (date: string) => {
    if (!date) return 'Non disponible';

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return 'Non disponible';
    }

    return parsedDate.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator size="large" color={DARK} />
        <Text style={styles.helper}>Chargement du groupe...</Text>
      </View>
    );
  }

  if (error || !group) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ headerShown: false }} />
        <Text style={styles.error}>{error || 'Groupe introuvable.'}</Text>

        <Pressable style={styles.darkButton} onPress={() => router.back()}>
          <Text style={styles.darkButtonText}>Retour</Text>
        </Pressable>
      </View>
    );
  }

  const isInitiator = group.me.role === 'INITIATOR';
  const removableMembers = group.members.filter((m) => m.role !== 'INITIATOR');
  const canSubmitAdd = validatorPhone.trim().length > 0 && !addingValidator;
  const canSubmitRemove = !!memberToRemove && !removingPhone;
  const canSubmitDelete =
  deleteReason.trim().length > 0 &&
  !deletingGroup &&
  !group.pending_deletion;

  const balanceValue = groupBalance ? Number(groupBalance.balance) : NaN;
const formattedBalance = Number.isFinite(balanceValue)
  ? balanceValue.toLocaleString('fr-FR')
  : null;
const canDistribute =
  isInitiator && group.is_active && Number.isFinite(balanceValue) && balanceValue > 0;

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
    <BlurTargetView ref={blurTargetRef} style={{ flex: 1 }}>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ===== Bandeau vert ===== */}
        <View style={styles.hero}>
          <View style={styles.heroCircle} />

          {/* Barre du haut : retour / titre / Gérer */}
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

            <Text style={styles.topBarTitle}>Détails du groupe</Text>

            <View style={[styles.topBarSide, styles.topBarSideRight]}>
              {isInitiator && (
                <Pressable
                  onPress={openManage}
                  style={styles.manageButton}
                  accessibilityRole="button"
                  accessibilityLabel="Gérer le groupe"
                >
                  <Text style={styles.manageButtonText}>Gérer</Text>
                </Pressable>
              )}
            </View>
          </View>

          <View style={styles.heroIcon}>
            <Ionicons name="people-outline" size={34} color="#000000" />
          </View>

          <Text style={styles.heroEyebrow}>
            {group.is_active ? 'GROUPE ACTIF' : 'GROUPE INACTIF'}
          </Text>
          <Text style={styles.heroTitle}>{group.group_name}</Text>
          <Text style={styles.heroDate}>
            Créé le {formatDate(group.created_at)}
          </Text>
        </View>

        {/* ===== Statistiques ===== */}
        <View style={styles.statsCard}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{group.members.length}</Text>
            <Text style={styles.statLabel}>Membres</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{group.quorum}</Text>
            <Text style={styles.statLabel}>Quorum</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValueSmall}>
              {group.has_pending_operations ? 'En cours' : 'Aucune'}
            </Text>
            <Text style={styles.statLabel}>Opérations</Text>
          </View>
        </View>

        {/* ===== Nouvelle transaction ===== */}
{isInitiator && group.is_active && (
  <View style={styles.transactionCard}>
    <View style={styles.transactionIcon}>
      <Ionicons name="receipt-outline" size={20} color={LIME} />
    </View>

    <View style={styles.transactionInfo}>
      <Text style={styles.transactionTitle}>Nouvelle transaction</Text>
      <Text style={styles.transactionSubtitle}>
        Soumettre une demande au quorum
      </Text>
    </View>

    <Pressable
      style={styles.transactionButton}
      onPress={() => router.push(`/groupe/transaction/${group.id}`)}
      accessibilityRole="button"
    >
      <Text style={styles.transactionButtonText}>Demander</Text>
    </Pressable>
  </View>
)}

        {/* ===== Solde ===== */}
        <View style={styles.balanceCard}>
          <View style={styles.balanceCardHeader}>
            <View style={styles.balanceCardInfo}>
              <Text style={styles.balanceCardEyebrow}>Solde disponible</Text>
            </View>
            <Pressable
              style={styles.balanceEyeButton}
              onPress={() => setBalanceVisible((visible) => !visible)}
              accessibilityRole="button"
              accessibilityLabel={balanceVisible ? 'Masquer le solde' : 'Afficher le solde'}
            >
              <Ionicons
                name={balanceVisible ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={LIME}
              />
            </Pressable>
          </View>

          {balanceVisible && (
            <View style={styles.balanceReveal}>
              {balanceLoading ? (
                <View style={styles.balanceInlineStatus}>
                  <ActivityIndicator size="small" color={LIME} />
                  <Text style={styles.balanceInlineMessage}>Chargement du solde...</Text>
                </View>
              ) : balanceError ? (
                <View style={styles.balanceInlineStatus}>
                  <Text style={styles.error}>{balanceError}</Text>
                  <Pressable onPress={loadGroupBalance} accessibilityRole="button">
                    <Text style={styles.balanceCardActionText}>Réessayer</Text>
                  </Pressable>
                </View>
              ) : formattedBalance === null ? (
                <Text style={styles.balanceInlineMessage}>
                  Aucune donnée de solde disponible.
                </Text>
              ) : (
                <>
                  <View style={styles.balanceValueRow}>
                    <Text
                      style={styles.balanceAmount}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {formattedBalance}
                    </Text>
                    <Text style={styles.balanceCurrency}>ariary</Text>
                  </View>
                  <Text style={styles.balanceHint}>
                    Ce solde tient compte des transactions validées par le quorum.
                  </Text>
                  {canDistribute && (
                    <Pressable
                      style={[styles.distributeButton, distributionLoading && styles.disabled]}
                      onPress={handleRequestDistribution}
                      disabled={distributionLoading}
                    >
                      {distributionLoading ? (
                        <ActivityIndicator color={DARK} />
                      ) : (
                        <Text style={styles.distributeButtonText}>Distribuer le solde</Text>
                      )}
                    </Pressable>
                  )}
                </>
              )}
            </View>
          )}
        </View>

{/* ===== Statistiques financières ===== */}
<Pressable
  style={styles.statsLinkCard}
  onPress={() => router.push(`/statistics/${group.id}`)}
  accessibilityRole="button"
>
  <View style={styles.statsLinkIcon}>
    <Ionicons name="stats-chart" size={20} color="#ffffff" />
  </View>
  <View style={styles.statsLinkInfo}>
    <Text style={styles.statsLinkTitle}>Statistiques financières</Text>
    <Text style={styles.statsLinkSubtitle}>
      Analysez les transactions de ce groupe
    </Text>
  </View>
  <Ionicons name="chevron-forward" size={18} color="#6b7280" />
</Pressable>

<Pressable
  style={styles.statsLinkCard}
  onPress={() => router.push(`/groupe/transactions/${group.id}`)}
  accessibilityRole="button"
>
  <View style={styles.statsLinkIcon}>
    <Ionicons name="receipt-outline" size={20} color="#ffffff" />
  </View>
  <View style={styles.statsLinkInfo}>
    <Text style={styles.statsLinkTitle}>Historique des transactions</Text>
    <Text style={styles.statsLinkSubtitle}>
      Consultez les transactions de ce groupe
    </Text>
  </View>
  <Ionicons name="chevron-forward" size={18} color="#6b7280" />
</Pressable>

<Pressable
  style={styles.statsLinkCard}
  onPress={() => router.push(`/operations-statistics/${group.id}`)}
  accessibilityRole="button"
>
  <View style={styles.statsLinkIcon}>
    <Ionicons name="git-compare-outline" size={20} color="#ffffff" />
  </View>
  <View style={styles.statsLinkInfo}>
    <Text style={styles.statsLinkTitle}>Statistiques des opérations</Text>
    <Text style={styles.statsLinkSubtitle}>
      Validateurs et gestion du groupe
    </Text>
  </View>
  <Ionicons name="chevron-forward" size={18} color="#6b7280" />
</Pressable>

        {/* ===== Membres ===== */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionLabel}>PARTICIPANTS</Text>
            <Text style={styles.sectionTitle}>Les membres</Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{group.members.length}</Text>
          </View>
        </View>

        {group.members.length === 0 ? (
          <Text style={styles.helper}>Aucun membre dans ce groupe.</Text>
        ) : (
          <View style={styles.membersCard}>
            {group.members.map((item, index) => {
              const color = AVATAR_COLORS[index % AVATAR_COLORS.length];
              const isLast = index === group.members.length - 1;

              return (
                <View
                  key={item.phone_number}
                  style={[styles.memberRow, !isLast && styles.memberRowBorder]}
                >
                  <View style={[styles.avatar, { backgroundColor: color.bg }]}>
                    <Text style={[styles.avatarText, { color: color.fg }]}>
                      {getInitials(item.full_name)}
                    </Text>
                  </View>

                  <View style={styles.memberInfo}>
  <View style={styles.nameRow}>
    <Text style={styles.memberName} numberOfLines={1}>
      {item.full_name}
    </Text>
    {isInitiator && item.role === 'INITIATOR' && (
      <View style={styles.youTag}>
        <Text style={styles.youTagText}>Vous</Text>
      </View>
    )}
  </View>
  <Text style={styles.memberRole}>
    {item.role === 'INITIATOR' ? 'Administrateur' : 'Validateur'}
  </Text>
  <Text style={styles.memberRole}>{item.phone_number}</Text>
</View>
                </View>
              );
            })}
          </View>
        )}



{/* ===== État des opérations ===== */}
<View style={styles.sectionHeader}>
  <View>
    <Text style={styles.sectionLabel}>SUIVI</Text>
    <Text style={styles.sectionTitle}>État des opérations</Text>
  </View>
  <Pressable
    style={styles.historyButton}
    onPress={() => router.push(`/groupe/operations/${group.id}`)}
    accessibilityRole="button"
  >
    <Ionicons name="time-outline" size={16} color={DARK} />
    <Text style={styles.historyButtonText}>Historique</Text>
  </Pressable>
</View>
        <View style={styles.formCard}>
          <InfoRow
            label="Demande de suppression"
            value={group.pending_deletion ? 'En attente' : 'Aucune'}
          />
          <InfoRow
            label="Autres opérations en attente"
            value={group.has_pending_operations ? 'Oui' : 'Non'}
            last
          />
        </View>

        {/* ===== Suppression du groupe ===== */}
        
        
      </ScrollView>
          </BlurTargetView>


      {/* ===== Feuille "Gérer le groupe" ===== */}
{manageVisible && (
  <View style={[StyleSheet.absoluteFill, styles.sheetRoot]}>
    {/* Fond flouté : toucher pour fermer */}
    <BlurView
      blurTarget={blurTargetRef}
      blurMethod="dimezisBlurView"
      intensity={40}
      tint="dark"
      style={StyleSheet.absoluteFill}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={closeManage} />
    </BlurView>

    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.sheetWrapper}
      pointerEvents="box-none"
    >

            <View style={styles.sheet}>
              <View style={styles.handle} />

              <ScrollView
                contentContainerStyle={styles.sheetContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {/* En-tête */}
                <View style={styles.sheetHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sheetEyebrow}>ADMINISTRATION</Text>
                    <Text style={styles.sheetTitle}>Gérer le groupe</Text>
                  </View>
                  <Pressable
                    style={styles.sheetClose}
                    onPress={closeManage}
                    accessibilityRole="button"
                    accessibilityLabel="Fermer"
                  >
                    <Ionicons name="close" size={20} color={DARK} />
                  </Pressable>
                </View>

                <Text style={styles.sheetSubtitle}>
                  Gérez les membres ou demandez la suppression de{' '}
                  <Text style={styles.sheetSubtitleBold}>{group.group_name}</Text>.
                </Text>

                {/* Onglets Ajouter / Retirer / Groupe */}
                <View style={styles.segmented}>
                  <Pressable
                    style={[styles.segment, manageTab === 'add' && styles.segmentActive]}
                    onPress={() => switchTab('add')}
                  >
                    <Ionicons name="add" size={18} color={manageTab === 'add' ? DARK : '#6b7280'} />
                    <Text style={[styles.segmentText, manageTab === 'add' && styles.segmentTextActive]}>
                      Ajouter
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[styles.segment, manageTab === 'remove' && styles.segmentActive]}
                    onPress={() => switchTab('remove')}
                  >
                    <Ionicons name="close" size={16} color={manageTab === 'remove' ? '#dc2626' : '#6b7280'} />
                    <Text style={[styles.segmentText, manageTab === 'remove' && styles.segmentTextDanger]}>
                      Retirer
                    </Text>
                  </Pressable>

                  {group.is_active && (
                    <Pressable
                      style={[styles.segment, manageTab === 'group' && styles.segmentActive]}
                      onPress={() => switchTab('group')}
                    >
                      <Ionicons
                        name="clipboard-outline"
                        size={16}
                        color={manageTab === 'group' ? '#a8402f' : '#6b7280'}
                      />
                      <Text style={[styles.segmentText, manageTab === 'group' && styles.segmentTextGroup]}>
                        Groupe
                      </Text>
                    </Pressable>
                  )}
                </View>

                {manageTab === 'add' ? (
                  <>
                    <Text style={styles.fieldLabel}>Nouveau membre</Text>
                    <TextInput
                      style={[styles.sheetInput, phoneFocused && styles.sheetInputFocused]}
                      placeholder="Numéro de téléphone"
                      placeholderTextColor="#9ca3af"
                      value={validatorPhone}
                      onChangeText={(value) => {
                        setValidatorPhone(value);
                        setSelectedValidator(null);
                      }}
                      onFocus={() => setPhoneFocused(true)}
                      onBlur={() => setPhoneFocused(false)}
                      keyboardType="phone-pad"
                      autoCapitalize="none"
                      editable={!addingValidator}
                    />
                    {validatorPhone.trim().length >= 3 &&
                      !selectedValidator && (
                        <View style={styles.validatorSuggestions}>
                          {searchingValidators ? (
                            <View style={styles.validatorSuggestionMessage}>
                              <ActivityIndicator size="small" color={DARK} />
                              <Text style={styles.validatorSuggestionMessageText}>
                                Recherche des utilisateurs...
                              </Text>
                            </View>
                          ) : validatorSuggestions.length > 0 ? (
                            validatorSuggestions.map((suggestion) => (
                              <Pressable
                                key={suggestion.id}
                                style={styles.validatorSuggestionItem}
                                onPress={() => {
                                  setValidatorPhone(suggestion.phone_number);
                                  setSelectedValidator(suggestion);
                                  setValidatorSuggestions([]);
                                }}
                              >
                                <Text style={styles.validatorSuggestionName}>
                                  {suggestion.full_name}
                                </Text>
                                <Text style={styles.validatorSuggestionPhone}>
                                  {suggestion.phone_number}
                                </Text>
                              </Pressable>
                            ))
                          ) : validatorSearchError ? (
                            <Text style={styles.validatorSuggestionEmpty}>
                              {validatorSearchError}
                            </Text>
                          ) : (
                            <Text style={styles.validatorSuggestionEmpty}>
                              Aucun nouveau membre trouvé.
                            </Text>
                          )}
                        </View>
                      )}
                    <Text style={styles.fieldHint}>
                      Une demande sera envoyée aux {group.quorum} validateur
                      {group.quorum > 1 ? 's' : ''} requis.
                    </Text>

                    <Pressable
                      style={[styles.submitButton, canSubmitAdd && styles.submitButtonActive]}
                      onPress={openAddValidatorConfirmation}
                      disabled={!canSubmitAdd}
                    >
                      {addingValidator ? (
                        <ActivityIndicator color="#ffffff" />
                      ) : (
                        <Text style={styles.submitButtonText}>Demander</Text>
                      )}
                    </Pressable>
                  </>
                ) : manageTab === 'remove' ? (
                  <>
                    <Text style={styles.fieldLabel}>Membre à supprimer</Text>

                    <Pressable
                      style={[styles.dropdown, dropdownOpen && styles.sheetInputFocused]}
                      onPress={() => setDropdownOpen((open) => !open)}
                      disabled={!!removingPhone}
                    >
                      <Text
                        style={[
                          styles.dropdownText,
                          !memberToRemove && styles.dropdownPlaceholder,
                        ]}
                        numberOfLines={1}
                      >
                        {memberToRemove
                          ? memberToRemove.full_name
                          : 'Sélectionner un membre'}
                      </Text>
                      <Ionicons
                        name={dropdownOpen ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color="#6b7280"
                      />
                    </Pressable>

                    {dropdownOpen && (
                      <View style={styles.dropdownList}>
                        {removableMembers.length === 0 ? (
                          <Text style={styles.dropdownEmpty}>
                            Aucun membre à supprimer.
                          </Text>
                        ) : (
                          removableMembers.map((member, index) => (
                            <Pressable
                              key={member.phone_number}
                              style={[
                                styles.dropdownItem,
                                index < removableMembers.length - 1 &&
                                  styles.dropdownItemBorder,
                              ]}
                              onPress={() => {
                                setMemberToRemove(member);
                                setDropdownOpen(false);
                              }}
                            >
                              <Text style={styles.dropdownItemName}>
                                {member.full_name}
                              </Text>
                              <Text style={styles.dropdownItemPhone}>
                                {member.phone_number}
                              </Text>
                            </Pressable>
                          ))
                        )}
                      </View>
                    )}

                    <Text style={styles.fieldHint}>
                      Le membre restera dans le groupe jusqu’à validation de la
                      demande.
                    </Text>

                    <Pressable
                      style={[
                        styles.submitButton,
                        styles.submitButtonDangerOff,
                        canSubmitRemove && styles.submitButtonDanger,
                      ]}
                      onPress={openRemoveValidatorConfirmation}
                      disabled={!canSubmitRemove}
                    >
                      {removingPhone ? (
                        <ActivityIndicator color="#ffffff" />
                      ) : (
                        <Text style={styles.submitButtonText}>Demander</Text>
                      )}
                    </Pressable>
                  </>
                ) : (
                  <>
                    {/* Encadré d'avertissement */}
                    <View style={styles.warningCard}>
                      <View style={styles.warningIcon}>
                        <Ionicons name="people-outline" size={20} color="#ffffff" />
                      </View>
                      <View style={styles.warningBody}>
                        <Text style={styles.warningTitle}>
                          Suppression définitive après validation
                        </Text>
                        <Text style={styles.warningText}>
                          Le groupe, son historique et ses membres restent
                          accessibles jusqu’à l’accord de tous les validateurs.
                        </Text>
                      </View>
                    </View>

                    {group.pending_deletion ? (
                      <Text style={styles.pendingNotice}>
                        Une demande de suppression est déjà en attente de
                        validation.
                      </Text>
                    ) : (
                      <>
                        <Text style={styles.fieldLabel}>Motif de la suppression</Text>
                        <TextInput
                          style={[
                            styles.reasonInput,
                            reasonFocused && styles.reasonInputFocused,
                          ]}
                          placeholder="Expliquez pourquoi ce groupe doit être supprimé..."
                          placeholderTextColor="#9ca3af"
                          value={deleteReason}
                          onChangeText={setDeleteReason}
                          onFocus={() => setReasonFocused(true)}
                          onBlur={() => setReasonFocused(false)}
                          multiline
                          textAlignVertical="top"
                          maxLength={500}
                          editable={!deletingGroup}
                        />
                        <Text style={styles.fieldHint}>
                          Ce motif sera visible par tous les validateurs du groupe.
                        </Text>
                      </>
                    )}

                    <Pressable
                      style={[
                        styles.submitButton,
                        styles.submitButtonDangerOff,
                        canSubmitDelete && styles.submitButtonDelete,
                      ]}
                      onPress={handleDeleteGroup}
                      disabled={!canSubmitDelete}
                    >
                      {deletingGroup ? (
                        <ActivityIndicator color="#ffffff" />
                      ) : (
                        <Text style={styles.submitButtonText}>
                          Demander la suppression
                        </Text>
                      )}
                    </Pressable>
                  </>
                )}
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      )}

      <Modal
        visible={distributionConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!distributionLoading) setDistributionConfirmVisible(false);
        }}
      >
        <View style={styles.confirmOverlay}>
          <BlurView
            intensity={24}
            tint="dark"
            style={StyleSheet.absoluteFill}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                if (!distributionLoading) setDistributionConfirmVisible(false);
              }}
            />
          </BlurView>

          <View style={styles.confirmCard}>
            <View style={styles.confirmIcon}>
              <Ionicons name="git-compare-outline" size={28} color={DARK} />
            </View>

            <Text style={styles.confirmEyebrow}>CONFIRMATION</Text>
            <Text style={styles.confirmTitle}>Distribuer le solde</Text>
            <Text style={styles.confirmMessage}>
              Voulez-vous vraiment demander la distribution du solde entre les
              membres du groupe ? Cette opération nécessitera l’approbation du
              quorum.
            </Text>

            <View style={styles.confirmActions}>
              <Pressable
                style={[styles.confirmCancelButton, distributionLoading && styles.disabled]}
                onPress={() => setDistributionConfirmVisible(false)}
                disabled={distributionLoading}
                accessibilityRole="button"
              >
                <Text style={styles.confirmCancelText}>Annuler</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.confirmPrimaryButton,
                  distributionLoading && styles.disabled,
                ]}
                onPress={confirmDistribution}
                disabled={distributionLoading}
                accessibilityRole="button"
              >
                {distributionLoading ? (
                  <ActivityIndicator size="small" color={DARK} />
                ) : (
                  <Text style={styles.confirmPrimaryText}>Confirmer</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={addValidatorConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!addingValidator) setAddValidatorConfirmVisible(false);
        }}
      >
        <View style={styles.confirmOverlay}>
          <BlurView
            intensity={24}
            tint="dark"
            style={StyleSheet.absoluteFill}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                if (!addingValidator) setAddValidatorConfirmVisible(false);
              }}
            />
          </BlurView>

          <View style={styles.confirmCard}>
            <View style={styles.confirmIcon}>
              <Ionicons name="person-add-outline" size={28} color={DARK} />
            </View>

            <Text style={styles.confirmEyebrow}>CONFIRMATION</Text>
            <Text style={styles.confirmTitle}>Confirmer votre demande</Text>
            <Text style={styles.confirmMessage}>
              Voulez-vous vraiment envoyer une demande d’ajout pour{' '}
              <Text style={styles.confirmPhone}>
                {selectedValidator?.full_name
                  ? `${selectedValidator.full_name} (${validatorPhone.trim()})`
                  : validatorPhone.trim()}
              </Text>{' '}
              au groupe ?
            </Text>

            <View style={styles.confirmActions}>
              <Pressable
                style={[
                  styles.confirmCancelButton,
                  addingValidator && styles.disabled,
                ]}
                onPress={() => setAddValidatorConfirmVisible(false)}
                disabled={addingValidator}
                accessibilityRole="button"
              >
                <Text style={styles.confirmCancelText}>Annuler</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.confirmPrimaryButton,
                  addingValidator && styles.disabled,
                ]}
                onPress={handleAddValidator}
                disabled={addingValidator}
                accessibilityRole="button"
              >
                {addingValidator ? (
                  <ActivityIndicator size="small" color={DARK} />
                ) : (
                  <Text style={styles.confirmPrimaryText}>
                    Confirmer l’envoi
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={removeValidatorConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!removingPhone) setRemoveValidatorConfirmVisible(false);
        }}
      >
        <View style={styles.confirmOverlay}>
          <BlurView
            intensity={24}
            tint="dark"
            style={StyleSheet.absoluteFill}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                if (!removingPhone) setRemoveValidatorConfirmVisible(false);
              }}
            />
          </BlurView>

          <View style={styles.confirmCard}>
            <View style={styles.confirmIconDanger}>
              <Ionicons name="person-remove-outline" size={28} color="#ffffff" />
            </View>

            <Text style={styles.confirmEyebrow}>CONFIRMATION</Text>
            <Text style={styles.confirmTitle}>Confirmer votre demande</Text>
            <Text style={styles.confirmMessage}>
              Voulez-vous vraiment envoyer une demande de suppression pour{' '}
              <Text style={styles.confirmPhone}>
                {memberToRemove
                  ? `${memberToRemove.full_name} (${memberToRemove.phone_number})`
                  : 'ce membre'}
              </Text>{' '}
              du groupe ?
            </Text>

            <View style={styles.confirmActions}>
              <Pressable
                style={[
                  styles.confirmCancelButton,
                  !!removingPhone && styles.disabled,
                ]}
                onPress={() => setRemoveValidatorConfirmVisible(false)}
                disabled={!!removingPhone}
                accessibilityRole="button"
              >
                <Text style={styles.confirmCancelText}>Annuler</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.confirmPrimaryDangerButton,
                  !!removingPhone && styles.disabled,
                ]}
                onPress={handleRemoveValidator}
                disabled={!!removingPhone}
                accessibilityRole="button"
              >
                {removingPhone ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.confirmPrimaryDangerText}>
                    Confirmer l’envoi
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={deleteGroupConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deletingGroup) setDeleteGroupConfirmVisible(false);
        }}
      >
        <View style={styles.confirmOverlay}>
          <BlurView
            intensity={24}
            tint="dark"
            style={StyleSheet.absoluteFill}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                if (!deletingGroup) setDeleteGroupConfirmVisible(false);
              }}
            />
          </BlurView>

          <View style={styles.confirmCard}>
            <View style={styles.confirmIconDanger}>
              <Ionicons name="trash-outline" size={28} color="#ffffff" />
            </View>

            <Text style={styles.confirmEyebrow}>SUPPRESSION DU GROUPE</Text>
            <Text style={styles.confirmTitle}>Confirmer votre demande</Text>
            <Text style={styles.confirmMessage}>
              Voulez-vous vraiment demander la suppression du groupe{' '}
              <Text style={styles.confirmPhone}>{group.group_name}</Text> ?
              Cette action devra être approuvée par les validateurs.
            </Text>

            <View style={styles.confirmReasonBox}>
              <Text style={styles.confirmReasonLabel}>Motif</Text>
              <Text style={styles.confirmReasonText}>
                {deleteReason.trim()}
              </Text>
            </View>

            <View style={styles.confirmActions}>
              <Pressable
                style={[
                  styles.confirmCancelButton,
                  deletingGroup && styles.disabled,
                ]}
                onPress={() => setDeleteGroupConfirmVisible(false)}
                disabled={deletingGroup}
                accessibilityRole="button"
              >
                <Text style={styles.confirmCancelText}>Annuler</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.confirmPrimaryDangerButton,
                  deletingGroup && styles.disabled,
                ]}
                onPress={confirmDeleteGroup}
                disabled={deletingGroup}
                accessibilityRole="button"
              >
                {deletingGroup ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.confirmPrimaryDangerText}>
                    Confirmer l’envoi
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

    </View>
  );
}

function InfoRow({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}


//Statistiques financières