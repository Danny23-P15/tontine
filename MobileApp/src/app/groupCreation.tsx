import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { router, Stack } from 'expo-router';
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

import { createGroupRequest } from '../services/groupCreationService';
import {
  searchValidators,
  type ValidatorSuggestion,
} from '../services/validatorService';

const LIME = '#F6C300';
const DARK = '#111827';
const MAX_VALIDATORS = 5;

type AddedValidator = { phone_number: string; label: string };

export default function CreerGroupeScreen() {
  const [groupName, setGroupName] = useState('');
  const [nameFocused, setNameFocused] = useState(false);
  const [quorum, setQuorum] = useState(1);
  const [quorumInput, setQuorumInput] = useState('1');
  const [validators, setValidators] = useState<AddedValidator[]>([]);
  const [validatorInput, setValidatorInput] = useState('');
  const [suggestions, setSuggestions] = useState<ValidatorSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmationVisible, setConfirmationVisible] = useState(false);
  const [successReference, setSuccessReference] = useState<string | null>(null);

  // Recherche de validateurs (debounce 300 ms)
  useEffect(() => {
    const query = validatorInput.trim();
    const isInvalid = query.length < 3 || loading;
    let isActive = true;

    const timer = setTimeout(async () => {
      if (isInvalid) {
        setSuggestions([]);
        setSearchError('');
        setSearching(false);
        return;
      }

      setSearching(true);
      setSearchError('');

      try {
        const results = await searchValidators(query);
        if (isActive) {
          setSuggestions(results);
        }
      } catch (error) {
        console.error('Erreur de recherche des validateurs :', error);
        if (isActive) {
          setSuggestions([]);
          setSearchError('Impossible de rechercher des utilisateurs. Réessaie.');
        }
      } finally {
        if (isActive) {
          setSearching(false);
        }
      }
    }, isInvalid ? 0 : 300);

    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [validatorInput, loading]);

  const close = () => router.back();

  const addValidator = (phone: string, label?: string) => {
    const cleaned = phone.trim();
    if (!cleaned) return;

    if (validators.length >= MAX_VALIDATORS) {
      Alert.alert('Limite atteinte', 'Tu peux ajouter au maximum 5 validateurs.');
      return;
    }
    if (validators.some((v) => v.phone_number === cleaned)) {
      Alert.alert('Déjà ajouté', 'Cette personne figure déjà dans la liste.');
      return;
    }

    setValidators((current) => [
      ...current,
      { phone_number: cleaned, label: label || cleaned },
    ]);
    setValidatorInput('');
    setSuggestions([]);
  };

  const removeValidator = (phone: string) => {
    const remaining = validators.filter((v) => v.phone_number !== phone);
    setValidators(remaining);
    const nextQuorum = Math.min(quorum, Math.max(1, remaining.length));
    setQuorum(nextQuorum);
    setQuorumInput(String(nextQuorum));
  };

  const canSubmit = groupName.trim().length > 0 && validators.length > 0 && !loading;
  const maxQuorum = Math.max(1, validators.length);
  const effectiveQuorum = quorum;

  const adjustQuorum = (delta: number) => {
    if (validators.length < 1 || loading) return;
    const nextQuorum = Math.max(1, Math.min(effectiveQuorum + delta, maxQuorum));
    setQuorum(nextQuorum);
    setQuorumInput(String(nextQuorum));
  };

  const normalizeQuorumInput = () => {
    const parsed = Number.parseInt(quorumInput, 10);
    const nextQuorum = Number.isFinite(parsed)
      ? Math.max(1, Math.min(parsed, maxQuorum))
      : 1;
    setQuorum(nextQuorum);
    setQuorumInput(String(nextQuorum));
  };

  const handleSubmit = async () => {
    const trimmedName = groupName.trim();

    if (!trimmedName) {
      Alert.alert('Champ obligatoire', 'Entre le nom du groupe.');
      return;
    }
    if (trimmedName.length > 100) {
      Alert.alert('Nom trop long', 'Le nom du groupe ne doit pas dépasser 100 caractères.');
      return;
    }
    if (validators.length === 0) {
      Alert.alert('Validateurs manquants', 'Ajoute au moins un validateur.');
      return;
    }
    if (effectiveQuorum > validators.length) {
      Alert.alert('Quorum invalide', 'Le quorum ne peut pas dépasser le nombre de validateurs.');
      return;
    }

    setConfirmationVisible(true);
  };

  const confirmSubmit = async () => {
    const trimmedName = groupName.trim();
    setConfirmationVisible(false);
    setLoading(true);
    try {
      const result = await createGroupRequest({
        group_name: trimmedName,
        quorum: effectiveQuorum,
        validators: validators.map(({ phone_number }) => ({ phone_number })),
      });

      setSuccessReference(String(result.temp_group_id));
    } catch (error: any) {
      console.error('Erreur de création du groupe :', error);
      const data = error?.response?.data;
      const message =
        data?.message ||
        (typeof data === 'string' ? data : null) ||
        'Impossible d’envoyer la demande. Vérifie les informations et réessaie.';
      Alert.alert('Création impossible', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          presentation: 'transparentModal',
          animation: 'slide_from_bottom',
          contentStyle: { backgroundColor: 'transparent' },
        }}
      />

      {/* Arrière-plan flouté : toucher pour fermer */}
      <BlurView
        // blurTarget={groupListBlurTargetRef}
        blurMethod="dimezisBlurView"
        intensity={40}
        tint="dark"
        style={StyleSheet.absoluteFill}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={close} />
      </BlurView>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.sheetWrapper}
        pointerEvents="box-none"
      >
        <View style={styles.sheet}>
          <View style={styles.handle} />

          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* En-tête */}
            <View style={styles.headerRow}>
              <View style={styles.headerText}>
                <Text style={styles.title}>Créer un groupe</Text>
              </View>
              <Pressable
                style={styles.closeButton}
                onPress={close}
                accessibilityRole="button"
                accessibilityLabel="Fermer"
              >
                <Ionicons name="close" size={20} color={DARK} />
              </Pressable>
            </View>

            <Text style={styles.subtitle}>
              Configurez le groupe et choisissez les personnes qui valideront
              les demandes.
            </Text>

            {/* Nom du groupe */}
            <Text style={styles.label}>Nom du groupe</Text>
            <TextInput
              style={[styles.input, nameFocused && styles.inputFocused]}
              placeholder="Ex. Groupe"
              placeholderTextColor="#9ca3af"
              value={groupName}
              onChangeText={setGroupName}
              onFocus={() => setNameFocused(true)}
              onBlur={() => setNameFocused(false)}
              maxLength={100}
              editable={!loading}
            />

            {/* Validateurs */}
            <Text style={[styles.label, { marginTop: 22 }]}>Validateurs à ajouter</Text>
            <View style={styles.addRow}>
              <TextInput
                style={[styles.input, styles.addInput]}
                placeholder="Numéro de téléphone"
                placeholderTextColor="#9ca3af"
                value={validatorInput}
                onChangeText={setValidatorInput}
                keyboardType="phone-pad"
                editable={!loading}
              />
              <Pressable
                style={[
                  styles.addButton,
                  validatorInput.trim().length > 0 && styles.addButtonActive,
                ]}
                onPress={() => addValidator(validatorInput)}
                disabled={validatorInput.trim().length === 0 || loading}
              >
                <Text style={styles.addButtonText}>Ajouter</Text>
              </Pressable>
            </View>

            {/* Suggestions */}
            {validatorInput.trim().length >= 3 && (
              <View style={styles.suggestions}>
                {searching ? (
                  <View style={styles.suggestionMessage}>
                    <ActivityIndicator size="small" color={DARK} />
                    <Text style={styles.suggestionMessageText}>
                      Recherche des utilisateurs...
                    </Text>
                  </View>
                ) : suggestions.length > 0 ? (
                  suggestions.map((user) => (
                    <Pressable
                      key={user.id}
                      style={styles.suggestionItem}
                      onPress={() => addValidator(user.phone_number, user.full_name)}
                    >
                      <Text style={styles.suggestionName}>{user.full_name}</Text>
                      <Text style={styles.suggestionPhone}>{user.phone_number}</Text>
                    </Pressable>
                  ))
                ) : searchError ? (
                  <Text style={styles.noSuggestions}>{searchError}</Text>
                ) : (
                  <Text style={styles.noSuggestions}>Aucun utilisateur trouvé.</Text>
                )}
              </View>
            )}

            {/* Validateurs ajoutés */}
            {validators.length > 0 && (
              <View style={styles.chips}>
                {validators.map((v) => (
                  <View key={v.phone_number} style={styles.chip}>
                    <Text style={styles.chipText} numberOfLines={1}>
                      {v.label}
                    </Text>
                    <Pressable
                      onPress={() => removeValidator(v.phone_number)}
                      hitSlop={8}
                      disabled={loading}
                    >
                      <Ionicons name="close-circle" size={18} color="#6b7280" />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            {validators.length === 0 && (
              <Text style={styles.hint}>
                Ajoutez au moins un validateur pour continuer.
              </Text>
            )}

                        {/* Quorum */}
            <View style={styles.quorumHeader}>
              <Text style={styles.label}>Quorum</Text>
              <View style={styles.quorumEntry}>
                <View style={styles.quorumStepper}>
                  <Pressable
                    style={[
                      styles.quorumStepButton,
                      (effectiveQuorum <= 1 || validators.length < 1 || loading) &&
                        styles.quorumStepButtonDisabled,
                    ]}
                    onPress={() => adjustQuorum(-1)}
                    disabled={effectiveQuorum <= 1 || validators.length < 1 || loading}
                    accessibilityRole="button"
                    accessibilityLabel="Diminuer le quorum"
                  >
                    <Ionicons name="remove" size={18} color={DARK} />
                  </Pressable>
                  <TextInput
                    style={styles.quorumInput}
                    value={quorumInput}
                    onChangeText={(value) => {
                      if (value === '' || /^\d+$/.test(value)) {
                        setQuorumInput(value);
                        if (value !== '') {
                          const nextQuorum = Math.max(
                            1,
                            Math.min(Number(value), maxQuorum)
                          );
                          setQuorum(nextQuorum);
                          setQuorumInput(String(nextQuorum));
                        }
                      }
                    }}
                    onBlur={normalizeQuorumInput}
                    keyboardType="number-pad"
                    maxLength={String(maxQuorum).length}
                    selectTextOnFocus
                    editable={validators.length > 0 && !loading}
                    accessibilityLabel="Nombre de validations requises"
                  />
                  <Pressable
                    style={[
                      styles.quorumStepButton,
                      (effectiveQuorum >= maxQuorum || validators.length < 1 || loading) &&
                        styles.quorumStepButtonDisabled,
                    ]}
                    onPress={() => adjustQuorum(1)}
                    disabled={
                      effectiveQuorum >= maxQuorum ||
                      validators.length < 1 ||
                      loading
                    }
                    accessibilityRole="button"
                    accessibilityLabel="Augmenter le quorum"
                  >
                    <Ionicons name="add" size={18} color={DARK} />
                  </Pressable>
                </View>
                <Text style={styles.quorumValue}>
                  validation{effectiveQuorum > 1 ? 's' : ''} requise{effectiveQuorum > 1 ? 's' : ''}
                </Text>
              </View>
            </View>

            {/* Bouton principal */}
            <Pressable
              style={[styles.submitButton, canSubmit && styles.submitButtonActive]}
              onPress={handleSubmit}
              disabled={!canSubmit}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.submitButtonText}>Demander</Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={confirmationVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!loading) setConfirmationVisible(false);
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
                if (!loading) setConfirmationVisible(false);
              }}
              accessibilityRole="button"
              accessibilityLabel="Fermer la confirmation"
            />
          </BlurView>

          <ScrollView
            style={styles.confirmCard}
            contentContainerStyle={styles.confirmCardContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.confirmIcon}>
              <Ionicons name="people-outline" size={28} color={DARK} />
            </View>
            <Text style={styles.confirmEyebrow}>CONFIRMATION</Text>
            <Text style={styles.confirmTitle}>Confirmer la création</Text>
            <Text style={styles.confirmMessage}>
              Vérifiez les informations avant d’envoyer votre demande.
            </Text>

            <View style={styles.confirmSummary}>
              <Text style={styles.confirmSummaryLabel}>Nom du groupe</Text>
              <Text style={styles.confirmSummaryValue}>{groupName.trim()}</Text>

              <Text style={styles.confirmSummaryLabel}>Quorum</Text>
              <Text style={styles.confirmSummaryValue}>
                {effectiveQuorum} validation{effectiveQuorum > 1 ? 's' : ''}
              </Text>

              <Text style={styles.confirmSummaryLabel}>Validateurs</Text>
              {validators.map((validator) => (
                <Text
                  key={validator.phone_number}
                  style={styles.confirmValidator}
                  numberOfLines={1}
                >
                  {validator.label}
                </Text>
              ))}
            </View>

            <View style={styles.confirmActions}>
              <Pressable
                style={[
                  styles.confirmCancelButton,
                  loading && styles.confirmDisabled,
                ]}
                onPress={() => setConfirmationVisible(false)}
                disabled={loading}
                accessibilityRole="button"
              >
                <Text style={styles.confirmCancelText}>Modifier</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.confirmPrimaryButton,
                  loading && styles.confirmDisabled,
                ]}
                onPress={confirmSubmit}
                disabled={loading}
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator size="small" color={DARK} />
                ) : (
                  <Text style={styles.confirmPrimaryText}>Confirmer l’envoi</Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={successReference !== null}
        transparent
        animationType="fade"
        onRequestClose={() => router.back()}
      >
        <View style={styles.successOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Fermer la confirmation"
          />
          <View style={styles.successCard} accessibilityViewIsModal>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark-circle" size={36} color="#15803d" />
            </View>
            <Text style={styles.successEyebrow}>CRÉATION DE GROUPE</Text>
            <Text style={styles.successTitle}>Demande envoyée</Text>
            <Text style={styles.successMessage}>
              Votre demande de création a été enregistrée et transmise aux
              validateurs.
            </Text>
            <Pressable
              style={styles.successButton}
              onPress={() => router.back()}
              accessibilityRole="button"
            >
              <Text style={styles.successButtonText}>Retour</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>   
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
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
  content: { paddingHorizontal: 22, paddingBottom: 34 },

  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: 8,
  },
  headerText: { flex: 1 },
  eyebrow: { fontSize: 12, fontWeight: '700', letterSpacing: 1.2, color: '#6b7280' },
  title: { fontSize: 28, fontWeight: '800', color: DARK, marginTop: 6 },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: '#6b7280',
    marginTop: 8,
    marginBottom: 22,
  },

  label: { fontSize: 14, fontWeight: '700', color: DARK, marginBottom: 8 },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: DARK,
  },
  inputFocused: { borderColor: LIME },

  quorumHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 22,
  },
  quorumEntry: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  quorumStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quorumStepButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quorumStepButtonDisabled: {
    opacity: 0.35,
  },
  quorumInput: {
    width: 46,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 10,
    color: DARK,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  quorumValue: { fontSize: 12, color: '#6b7280' },
  slider: { width: '100%', height: 32 },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  sliderLabel: { fontSize: 12, color: '#6b7280' },

  addRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  addInput: { flex: 1 },
  addButton: {
    backgroundColor: '#eef7d6',
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderRadius: 14,
  },
  addButtonActive: { backgroundColor: LIME },
  addButtonText: { fontSize: 14, fontWeight: '700', color: '#4d6b12' },

  suggestions: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 14,
    marginTop: 10,
    overflow: 'hidden',
  },
  suggestionItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  suggestionName: { fontSize: 15, fontWeight: '600', color: DARK },
  suggestionPhone: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  suggestionMessage: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14 },
  suggestionMessageText: { color: '#6b7280', fontSize: 13 },
  noSuggestions: { color: '#6b7280', padding: 14, fontSize: 13 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f3f4f6',
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 8,
    borderRadius: 20,
    maxWidth: '100%',
  },
  chipText: { fontSize: 14, color: DARK, fontWeight: '500', flexShrink: 1 },

  hint: { fontSize: 12, color: '#6b7280', marginTop: 10 },

  submitButton: {
    backgroundColor: '#d1d5db',
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 22,
  },
  submitButtonActive: { backgroundColor: '#000000' },
  submitButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },

  confirmOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  confirmCardContent: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 18,
    alignItems: 'center',
  },
  confirmIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: LIME,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  confirmEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: '#6b7280',
  },
  confirmTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: DARK,
    textAlign: 'center',
    marginTop: 5,
  },
  confirmMessage: {
    fontSize: 15,
    lineHeight: 22,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 10,
  },
  confirmSummary: {
    width: '100%',
    maxHeight: 220,
    marginTop: 18,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#f9fafb',
  },
  confirmSummaryLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6b7280',
    marginTop: 8,
  },
  confirmSummaryValue: {
    fontSize: 15,
    fontWeight: '700',
    color: DARK,
    marginTop: 3,
  },
  confirmValidator: {
    fontSize: 14,
    color: DARK,
    marginTop: 4,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 22,
  },
  confirmCancelButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#ffffff',
  },
  confirmCancelText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4b5563',
  },
  confirmPrimaryButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: LIME,
  },
  confirmPrimaryText: {
    fontSize: 15,
    fontWeight: '800',
    color: DARK,
    textAlign: 'center',
  },
  confirmDisabled: { opacity: 0.6 },
  successOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(17, 24, 39, 0.62)',
  },
  successCard: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 24,
    elevation: 10,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
  successIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#dcfce7',
    marginBottom: 16,
  },
  successEyebrow: {
    color: '#15803d',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  successTitle: {
    color: DARK,
    fontSize: 23,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 6,
  },
  successMessage: {
    color: '#6b7280',
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 8,
  },
  successReferenceBox: {
    alignSelf: 'stretch',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    marginTop: 20,
  },
  successReferenceLabel: {
    color: '#6b7280',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  successReferenceValue: {
    color: DARK,
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 5,
  },
  successButton: {
    alignSelf: 'stretch',
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: DARK,
    borderRadius: 15,
    marginTop: 22,
  },
  successButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});

// results