import { Ionicons } from '@expo/vector-icons';
import { isAxiosError } from 'axios';
import { Stack } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text, TextInput } from '@/components/app-text';
import { styles } from '@/styles/login';
import { useAuth } from '../context/AuthContext';

const LIME = '#c6f45a';
const DARK = '#111827';
const BG = '#f6f5f0';

type Field = 'phone' | 'password' | null;

export default function LoginScreen() {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState<Field>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login } = useAuth();

  const canSubmit =
    phoneNumber.trim().length > 0 && password.length > 0 && !loading;

  const handleLogin = async () => {
    if (!canSubmit) return;

    try {
      setLoading(true);
      setError('');

      await login(phoneNumber.trim(), password);

      console.log('Connexion réussie');
    } catch (err) {
      if (isAxiosError(err)) {
        console.log('Erreur de connexion :', {
          status: err.response?.status,
          message: err.message,
        });

        setError(
          err.response?.status === 401 || err.response?.status === 400
            ? 'Numéro ou mot de passe incorrect.'
            : 'Connexion impossible. Vérifie ta connexion et réessaie.'
        );
      } else {
        console.log('Erreur de connexion :', err);
        setError('Une erreur est survenue. Réessaie plus tard.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ===== Bandeau vert ===== */}
        <View style={styles.hero}>
          <View style={styles.heroCircleBig} />
          <View style={styles.heroCircleSmall} />

          <Text style={styles.heroTitle}>
            Finance partagée 
          </Text>

          <View style={styles.avatars}>
            <View style={[styles.avatar, styles.avatarDark]}>
              <Text style={[styles.avatarText, { color: LIME }]}>CL</Text>
            </View>
            <View style={[styles.avatar, styles.avatarCream, styles.avatarOverlap]}>
              <Text style={[styles.avatarText, { color: DARK }]}>AL</Text>
            </View>
            <View style={[styles.avatar, styles.avatarPurple, styles.avatarOverlap]}>
              <Text style={[styles.avatarText, { color: '#ffffff' }]}>JM</Text>
            </View>
          </View>
        </View>

        {/* ===== Formulaire ===== */}
        <View style={styles.form}>
          {/* <Text style={styles.eyebrow}>HEUREUX DE VOUS REVOIR</Text> */}
          <Text style={styles.title}>Connectez-vous à votre espace.</Text>
          <Text style={styles.subtitle}>
            Retrouvez vos groupes, vos dépenses et tous vos comptes partagés.
          </Text>

          {/* Téléphone */}
          <Text style={styles.label}>Numéro de téléphone</Text>
          <View style={[styles.inputBox, focused === 'phone' && styles.inputBoxFocused]}>
            <Ionicons name="call-outline" size={20} color="#6b7280" />
            <TextInput
              style={styles.input}
              placeholder="+261 34 00 000 00"
              placeholderTextColor="#9ca3af"
              keyboardType="phone-pad"
              autoCapitalize="none"
              autoCorrect={false}
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              onFocus={() => setFocused('phone')}
              onBlur={() => setFocused(null)}
              editable={!loading}
            />
          </View>

          {/* Mot de passe */}
          <View style={styles.passwordHeader}>
            <Text style={[styles.label, styles.labelInline]}>Mot de passe</Text>
            <Pressable
              hitSlop={8}
              onPress={() =>
                Alert.alert(
                  'Mot de passe oublié',
                  'Cette fonctionnalité sera bientôt disponible.'
                )
              }
              accessibilityRole="button"
            >
              <Text style={styles.link}>Mot de passe oublié ?</Text>
            </Pressable>
          </View>

          <View style={[styles.inputBox, focused === 'password' && styles.inputBoxFocused]}>
            <Ionicons name="lock-closed-outline" size={20} color="#6b7280" />
            <TextInput
              style={styles.input}
              placeholder="Votre mot de passe"
              placeholderTextColor="#9ca3af"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocused('password')}
              onBlur={() => setFocused(null)}
              onSubmitEditing={handleLogin}
              returnKeyType="go"
              editable={!loading}
            />
            <Pressable
              hitSlop={8}
              onPress={() => setShowPassword((visible) => !visible)}
              accessibilityRole="button"
              accessibilityLabel={
                showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
              }
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color="#6b7280"
              />
            </Pressable>
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}

          {/* Bouton */}
          <Pressable
            style={[styles.button, canSubmit && styles.buttonActive]}
            onPress={handleLogin}
            disabled={!canSubmit}
            accessibilityRole="button"
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Text style={styles.buttonText}>Se connecter</Text>
                <Ionicons name="chevron-forward" size={18} color="#ffffff" />
              </>
            )}
          </Pressable>

          {/* Création de compte */}
          <View style={styles.signupRow}>
            <Text style={styles.signupText}>Nouveau ? </Text>
            <Pressable
              hitSlop={8}
              onPress={() =>
                Alert.alert(
                  'Créer un compte',
                  'Cette fonctionnalité sera bientôt disponible.'
                )
              }
              accessibilityRole="button"
            >
              <Text style={styles.signupLink}>Créer un compte</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}