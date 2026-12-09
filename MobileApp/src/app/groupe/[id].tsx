import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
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
  Text,
  TextInput,
  View,
} from 'react-native';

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

const LIME = '#c6f45a';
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

  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [distributionLoading, setDistributionLoading] = useState(false);

  // Solde
  const [balanceModalVisible, setBalanceModalVisible] = useState(false);
  const [groupBalance, setGroupBalance] =
    useState<GroupBalance | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [balanceError, setBalanceError] = useState('');

// Suppression du groupe
const [deletingGroup, setDeletingGroup] = useState(false);
const [deleteReason, setDeleteReason] = useState('');
const [reasonFocused, setReasonFocused] = useState(false);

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
  const [memberToRemove, setMemberToRemove] = useState<Member | null>(null);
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

  const openBalanceModal = () => {
    setBalanceModalVisible(true);
    loadGroupBalance();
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
    Alert.alert(
      'Confirmer la distribution',
      'Voulez-vous vraiment demander la distribution du solde entre les membres du groupe ? Cette opération nécessitera l’approbation du quorum.',
      [
        {
          text: 'Annuler',
          style: 'cancel',
        },
        {
          text: 'Confirmer',
          onPress: async () => {
            try {
              setDistributionLoading(true);

              const response = await requestGroupDistribution(Number(id));

              Alert.alert(
                'Demande envoyée',
                response.message ||
                  'La demande de distribution a été créée avec succès.'
              );

              setBalanceModalVisible(false);
              await loadGroup();
            } catch (error: any) {
              console.error('Erreur de demande de distribution :', error);

              Alert.alert(
                'Erreur',
                error.response?.data?.error ||
                  error.response?.data?.detail ||
                  'Impossible de demander la distribution du solde.'
              );
            } finally {
              setDistributionLoading(false);
            }
          },
        },
      ]
    );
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
      Alert.alert('Champ obligatoire', 'Saisis le numéro du validateur.');
      return;
    }

    if (!id || !group) {
      Alert.alert('Erreur', 'Le groupe est introuvable.');
      return;
    }

    try {
      setAddingValidator(true);

      const result = await requestAddValidator(Number(id), phone);

      setValidatorPhone('');
      setSelectedValidator(null);
      setValidatorSuggestions([]);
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

      Alert.alert('Erreur', message);
    } finally {
      setAddingValidator(false);
    }
  };

  const handleRemoveValidator = async () => {
    if (!memberToRemove) {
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

      Alert.alert(
        'Erreur',
        err.response?.data?.detail ??
          'Impossible d’envoyer la demande de suppression.'
      );
    } finally {
      setRemovingPhone(null);
    }
  };

const handleDeleteGroup = () => {
  const reason = deleteReason.trim();

  if (!reason) {
    Alert.alert('Champ obligatoire', 'Explique pourquoi ce groupe doit être supprimé.');
    return;
  }

  if (!group || deletingGroup) return;

  Alert.alert(
    'Demander la suppression',
    `Voulez-vous vraiment demander la suppression du groupe "${group.group_name}" ?`,
    [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Confirmer',
        style: 'destructive',
        onPress: async () => {
          try {
            setDeletingGroup(true);

            const result = await requestDeleteGroup(group.id, reason);

            setDeleteReason('');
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

            Alert.alert(
              'Erreur',
              error.response?.data?.message ??
                error.response?.data?.detail ??
                'Impossible d’envoyer la demande de suppression.'
            );
          } finally {
            setDeletingGroup(false);
          }
        },
      },
    ]
  );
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

const closeBalanceModal = () => {
  if (distributionLoading) return;
  setBalanceModalVisible(false);
};

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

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
            <Ionicons name="people-outline" size={34} color="#ffffff" />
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
        <Pressable
          style={styles.balanceCard}
          onPress={openBalanceModal}
          accessibilityRole="button"
        >
          <View style={styles.balanceCardInfo}>
            <Text style={styles.balanceCardEyebrow}>Solde disponible</Text>
            <Text style={styles.balanceCardTitle}>Voir le solde du groupe</Text>
          </View>
          <View style={styles.balanceCardAction}>
            <Text style={styles.balanceCardActionText}>Voir le solde</Text>
            <Ionicons name="chevron-forward" size={14} color={LIME} />
          </View>
        </Pressable>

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

      {/* ===== Feuille "Gérer le groupe" ===== */}
      <Modal
        visible={manageVisible}
        transparent
        animationType="slide"
        onRequestClose={closeManage}
      >
        <View style={styles.sheetRoot}>
          {/* Arrière-plan flouté : toucher pour fermer */}
          <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill}>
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
                      onPress={handleAddValidator}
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
                      onPress={handleRemoveValidator}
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
                          accessibles jusqu’à l’accord de {group.quorum}{' '}
                          validateur{group.quorum > 1 ? 's' : ''}.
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
      </Modal>

{/* ===== Modal du solde ===== */}
<Modal
  visible={balanceModalVisible}
  transparent
  animationType="fade"
  onRequestClose={closeBalanceModal}
>
  <View style={styles.balanceRoot}>
    {/* Arrière-plan flouté : toucher pour fermer */}
    <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill}>
      <Pressable style={StyleSheet.absoluteFill} onPress={closeBalanceModal} />
    </BlurView>

    <View style={styles.balanceModal}>
      {/* Icône + croix */}
      <View style={styles.balanceHeader}>
        <View style={styles.balanceIcon}>
          <Ionicons name="stats-chart-outline" size={24} color={DARK} />
        </View>
        <Pressable
          style={styles.sheetClose}
          onPress={closeBalanceModal}
          accessibilityRole="button"
          accessibilityLabel="Fermer"
        >
          <Ionicons name="close" size={20} color={DARK} />
        </Pressable>
      </View>

      <Text style={styles.modalEyebrow}>SOLDE DU GROUPE</Text>
      <Text style={styles.modalTitle}>{group.group_name}</Text>

      {balanceLoading ? (
        <View style={styles.balanceStatus}>
          <ActivityIndicator size="large" color={DARK} />
          <Text style={styles.helper}>Chargement du solde...</Text>
        </View>
      ) : balanceError ? (
        <View style={styles.balanceStatus}>
          <Text style={styles.error}>{balanceError}</Text>
          <Pressable style={styles.darkButton} onPress={loadGroupBalance}>
            <Text style={styles.darkButtonText}>Réessayer</Text>
          </Pressable>
        </View>
      ) : formattedBalance === null ? (
        <Text style={styles.helper}>Aucune donnée de solde disponible.</Text>
      ) : (
        <>
          <View style={styles.balanceAmountCard}>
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
        </>
      )}

      {/* Distribution (initiateur, groupe actif, solde positif) */}
      {!balanceLoading && !balanceError && canDistribute && (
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

      <Pressable style={styles.closeButton} onPress={closeBalanceModal}>
        <Text style={styles.closeButtonText}>Fermer</Text>
      </Pressable>
    </View>
  </View>
</Modal>
    </View>
  );
}

function BalanceDetails({ balance }: { balance: unknown }) {
  if (balance === null || balance === undefined) {
    return <Text style={styles.helper}>Aucune donnée de solde disponible.</Text>;
  }

  if (typeof balance !== 'object') {
    return (
      <View style={styles.balanceAmountCard}>
        <Text style={styles.balanceLabel}>Solde</Text>
        <Text style={styles.balanceAmount}>{formatBalanceValue(balance)}</Text>
      </View>
    );
  }

  const entries = Array.isArray(balance)
    ? balance.map((value, index) => [String(index + 1), value] as const)
    : Object.entries(balance);

  if (entries.length === 0) {
    return <Text style={styles.helper}>Aucune donnée de solde disponible.</Text>;
  }

  const primaryEntry = entries.find(([key]) => /balance|solde/i.test(key));
  const detailEntries = entries.filter(([key]) => key !== primaryEntry?.[0]);

  return (
    <ScrollView
      style={styles.balanceDetails}
      contentContainerStyle={styles.balanceDetailsContent}
      showsVerticalScrollIndicator={false}
    >
      {primaryEntry ? (
        <View style={styles.balanceAmountCard}>
          <Text style={styles.balanceLabel}>
            {formatBalanceLabel(primaryEntry[0])}
          </Text>
          <Text style={styles.balanceAmount}>
            {formatBalanceValue(primaryEntry[1])}
          </Text>
        </View>
      ) : null}
      {detailEntries.map(([key, value], index) => (
        <InfoRow
          key={key}
          label={formatBalanceLabel(key)}
          value={formatBalanceValue(value)}
          last={index === detailEntries.length - 1}
        />
      ))}
    </ScrollView>
  );
}

function formatBalanceLabel(label: string) {
  return label
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toLocaleUpperCase());
}

function formatBalanceValue(value: unknown): string {
  if (value === null || value === undefined) return 'Non disponible';
  if (typeof value === 'number') return value.toLocaleString('fr-FR');
  if (typeof value === 'string' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value) ?? String(value);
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BG },
  content: { paddingBottom: 40 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: BG,
  },

  // ----- Hero -----
  hero: {
    backgroundColor: LIME,
    alignItems: 'center',
    paddingTop: 54,
    paddingBottom: 56,
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  heroCircle: {
    position: 'absolute',
    right: -60,
    bottom: -60,
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 24,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    marginHorizontal: -20,
    paddingHorizontal: 20,
    paddingBottom: 14,
    marginBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.08)',
  },

  topBarSide: { width: 84, alignItems: 'flex-start' },
  topBarSideRight: { alignItems: 'flex-end' },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    color: DARK,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  manageButton: {
    backgroundColor: DARK,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  manageButtonText: { color: LIME, fontSize: 14, fontWeight: '700' },
  heroIcon: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: DARK,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  heroEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#3f4a1f',
    marginBottom: 6,
  },
  heroTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: DARK,
    textAlign: 'center',
  },
  heroDate: { fontSize: 13, color: '#3f4a1f', marginTop: 8 },

  // ----- Stats -----
  statsCard: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginTop: -32,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#ece9df',
    paddingVertical: 18,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  statItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  statDivider: { width: 1, backgroundColor: '#ece9df' },
  statValue: { fontSize: 22, fontWeight: '800', color: DARK },
  statValueSmall: { fontSize: 15, fontWeight: '800', color: DARK, marginVertical: 4 },
  statLabel: { fontSize: 11, color: '#6b7280', marginTop: 2 },

  // ----- Raccourcis -----
  shortcuts: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    marginTop: 16,
  },
  shortcut: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#ffffff',
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e8e6dc',
  },
  shortcutText: { fontSize: 14, fontWeight: '700', color: DARK },
  shortcutPrimary: { backgroundColor: DARK, borderColor: DARK },
  shortcutPrimaryText: { color: '#ffffff' },

  // ----- Sections -----
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 28,
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#6b7280',
  },
  sectionTitle: { fontSize: 22, fontWeight: '800', color: DARK, marginTop: 4 },
  countBadge: {
    minWidth: 30,
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 14,
    backgroundColor: '#e3f5b8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: { fontSize: 13, fontWeight: '700', color: '#4d7c0f' },

  // ----- Membres -----
  membersCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ece9df',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
  },
  memberRowBorder: { borderBottomWidth: 1, borderBottomColor: '#f0eee6' },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 14, fontWeight: '800' },
  memberInfo: { flex: 1 },
  memberName: { fontSize: 16, fontWeight: '700', color: DARK },
  memberRole: { fontSize: 12, color: '#6b7280', marginTop: 3 },

  // ----- Cartes d'informations -----
  formCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ece9df',
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  infoRow: { paddingVertical: 14 },
  infoRowBorder: { borderBottomWidth: 1, borderBottomColor: '#f0eee6' },
  infoLabel: { fontSize: 12, color: '#6b7280', marginBottom: 4 },
  infoValue: { fontSize: 16, color: DARK, fontWeight: '700' },

  deleteGroupButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fee2e2',
    marginHorizontal: 20,
    marginTop: 24,
    paddingVertical: 15,
    borderRadius: 14,
  },
  deleteGroupButtonText: { color: '#b91c1c', fontSize: 15, fontWeight: '700' },

  // ----- Feuille "Gérer" -----
  sheetRoot: { flex: 1, backgroundColor: 'transparent' },
  sheetWrapper: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '88%',
    paddingTop: 10,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#d1d5db',
    marginBottom: 8,
  },
  sheetContent: { paddingHorizontal: 22, paddingBottom: 34 },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: 8,
  },
  sheetEyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#6b7280',
  },
  sheetTitle: { fontSize: 28, fontWeight: '800', color: DARK, marginTop: 6 },
  sheetClose: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: '#6b7280',
    marginTop: 8,
    marginBottom: 20,
  },
  sheetSubtitleBold: { fontWeight: '700', color: DARK },

  // Onglets
  segmented: {
    flexDirection: 'row',
    backgroundColor: '#f3f4f6',
    borderRadius: 16,
    padding: 4,
    marginBottom: 22,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
  },
  segmentActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  segmentText: { fontSize: 14, fontWeight: '600', color: '#6b7280' },
  segmentTextActive: { color: DARK },
  segmentTextDanger: { color: '#dc2626' },

  // Champs
  fieldLabel: { fontSize: 14, fontWeight: '700', color: DARK, marginBottom: 8 },
  sheetInput: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize: 16,
    color: DARK,
  },
  sheetInputFocused: { borderColor: LIME },
  fieldHint: { fontSize: 12, color: '#6b7280', marginTop: 10 },
  validatorSuggestions: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    marginTop: 8,
    overflow: 'hidden',
  },
  validatorSuggestionItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  validatorSuggestionName: { fontSize: 15, fontWeight: '600', color: DARK },
  validatorSuggestionPhone: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  validatorSuggestionMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 14,
  },
  validatorSuggestionMessageText: { fontSize: 13, color: '#6b7280' },
  validatorSuggestionEmpty: { padding: 14, fontSize: 13, color: '#6b7280' },

  // Liste déroulante
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  dropdownText: { flex: 1, fontSize: 16, color: DARK, marginRight: 8 },
  dropdownPlaceholder: { color: '#6b7280' },
  dropdownList: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    marginTop: 8,
    overflow: 'hidden',
  },
  dropdownItem: { paddingHorizontal: 16, paddingVertical: 12 },
  dropdownItemBorder: { borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  dropdownItemName: { fontSize: 15, fontWeight: '600', color: DARK },
  dropdownItemPhone: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  dropdownEmpty: { padding: 14, fontSize: 13, color: '#6b7280' },

  // Boutons "Demander"
  submitButton: {
    backgroundColor: '#d1d5db',
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 22,
  },
  submitButtonActive: { backgroundColor: DARK },
  submitButtonDangerOff: { backgroundColor: '#f1c4c4' },
  submitButtonDanger: { backgroundColor: '#dc2626' },
  submitButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },

  // ----- États -----
  helper: { color: '#6b7280', marginTop: 10, textAlign: 'center' },
  error: { color: '#dc2626', textAlign: 'center', marginBottom: 16 },
  disabled: { opacity: 0.6 },
  darkButton: {
    backgroundColor: DARK,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 14,
    alignItems: 'center',
  },
  darkButtonText: { color: '#ffffff', fontWeight: '700' },

  // ----- Modal solde -----
  balanceRoot: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'transparent',
  },
  balanceModal: {
    backgroundColor: '#ffffff',
    borderRadius: 28,
    padding: 22,
  },
  balanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  balanceIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: LIME,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: '#6b7280',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: DARK,
    marginTop: 6,
    marginBottom: 18,
  },
  balanceStatus: { paddingVertical: 20, alignItems: 'center' },
  balanceAmountCard: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    backgroundColor: DARK,
    borderRadius: 20,
    paddingVertical: 26,
    paddingHorizontal: 20,
  },
  balanceAmount: {
    fontSize: 38,
    fontWeight: '800',
    color: '#ffffff',
    flexShrink: 1,
  },
  balanceCurrency: { fontSize: 12, fontWeight: '700', color: LIME },
  balanceHint: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 12,
    marginBottom: 18,
  },
  distributeButton: {
    backgroundColor: LIME,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 10,
  },
  distributeButtonText: { color: DARK, fontSize: 15, fontWeight: '700' },
  closeButton: {
    backgroundColor: DARK,
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 4,
  },
  closeButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
    // ----- Carte "Nouvelle transaction" -----
  transactionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#eef7d6',
    borderWidth: 1,
    borderColor: '#d9eda6',
    borderRadius: 18,
    marginHorizontal: 20,
    marginTop: 12,
    padding: 12,
  },
  transactionIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: DARK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transactionInfo: { flex: 1 },
  transactionTitle: { fontSize: 14, fontWeight: '800', color: DARK },
  transactionSubtitle: { fontSize: 11, color: '#6b7280', marginTop: 2 },
  transactionButton: {
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  transactionButtonText: { fontSize: 13, fontWeight: '700', color: DARK },

  // ----- Pastille "Vous" -----
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  youTag: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  youTagText: { fontSize: 10, fontWeight: '700', color: '#6b7280' },

  // ----- "Consulter" -----
  seeAllRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { fontSize: 13, fontWeight: '600', color: DARK },
  historyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e8e6dc',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  historyButtonText: { fontSize: 13, fontWeight: '700', color: DARK },

    segmentTextGroup: { color: '#a8402f' },

  // ----- Onglet "Groupe" -----
  warningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fdecea',
    borderWidth: 1,
    borderColor: '#f5c6c0',
    borderRadius: 16,
    padding: 12,
    marginBottom: 22,
  },
  warningIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#a8402f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningBody: { flex: 1 },
  warningTitle: { fontSize: 13, fontWeight: '800', color: '#a8402f' },
  warningText: { fontSize: 11, lineHeight: 16, color: '#b4584a', marginTop: 3 },
  pendingNotice: {
    fontSize: 14,
    lineHeight: 20,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 4,
  },
  reasonInput: {
    minHeight: 120,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    fontSize: 15,
    color: DARK,
  },
  reasonInputFocused: { borderColor: '#d9a21b' },
  submitButtonDelete: { backgroundColor: '#b4362a' },

    // ----- Carte "Solde" (sombre) -----
  balanceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: DARK,
    borderRadius: 18,
    marginHorizontal: 20,
    marginTop: 16,
    paddingVertical: 18,
    paddingHorizontal: 16,
  },
  balanceCardInfo: { flex: 1 },
  balanceCardEyebrow: { fontSize: 10, color: '#9ca3af', marginBottom: 4 },
  balanceCardTitle: { fontSize: 15, fontWeight: '800', color: '#ffffff' },
  balanceCardAction: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  balanceCardActionText: { fontSize: 12, fontWeight: '700', color: LIME },

  // ----- Carte "Statistiques financières" (bleutée) -----
  statsLinkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#e8f1fa',
    borderWidth: 1,
    borderColor: '#cfe0f0',
    borderRadius: 18,
    marginHorizontal: 20,
    marginTop: 12,
    padding: 12,
  },
  statsLinkIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#3f6f8f',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsLinkInfo: { flex: 1 },
  statsLinkTitle: { fontSize: 14, fontWeight: '800', color: DARK },
  statsLinkSubtitle: { fontSize: 11, color: '#6b7280', marginTop: 2 },

  

});

//Historique