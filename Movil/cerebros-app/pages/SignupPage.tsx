import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import {
  Button,
  HelperText,
  Switch,
  Text,
  TextInput,
} from 'react-native-paper';

import { PasswordField } from '@/components/PasswordField';
import { useAppTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthProvider';
import { appRoutes } from '@/routes';

function normalizeApiError(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return 'No pudimos crear tu cuenta. Intenta de nuevo.';
}

export default function SignupPage() {
  const router = useRouter();
  const theme = useAppTheme();
  const { signup, isAuthenticated, isVerified, user } = useAuth();

  const emailRef = useRef<any>(null);
  const passwordRef = useRef<any>(null);
  const confirmPasswordRef = useRef<any>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const canSubmit = acceptedTerms && !submitting;

  useEffect(() => {
    if (isAuthenticated && isVerified === false) {
      router.replace({
        pathname: appRoutes.confirmEmail,
        params: {
          email: String(user?.email || email)
            .trim()
            .toLowerCase(),
        },
      });
      return;
    }

    if (isAuthenticated) {
      router.replace(appRoutes.profile);
    }
  }, [email, isAuthenticated, isVerified, router, user?.email]);

  async function handleSubmit() {
    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      setMessage('Completa nombre, correo y ambas contraseñas.');
      return;
    }

    if (password !== confirmPassword) {
      setMessage('Las contraseñas no coinciden.');
      return;
    }

    if (!acceptedTerms) {
      setMessage('Debes aceptar la Politica de Privacidad y los Terminos de Uso.');
      return;
    }

    try {
      setSubmitting(true);
      setMessage('');

      const normalizedEmail = email.trim().toLowerCase();

      await signup({
        name: name.trim(),
        email: normalizedEmail,
        password,
      });

      router.replace({
        pathname: appRoutes.confirmEmail,
        params: { email: normalizedEmail },
      });
    } catch (error) {
      setMessage(normalizeApiError(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.screen}
      >
        <View style={[styles.card, { backgroundColor: theme.colors.elevation.level2 }]}>
          <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>Registro</Text>
          <Text style={styles.title}>Crear cuenta</Text>
          <Text style={[styles.description, { color: theme.colors.onSurfaceVariant }]}>
            Crea tu cuenta para guardar tu progreso y acceder a tu perfil.
          </Text>

          <TextInput
            mode="outlined"
            label="Nombre"
            value={name}
            onChangeText={(value) => {
              setName(value);
              if (message) setMessage('');
            }}
            autoCapitalize="words"
            textContentType="name"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => emailRef.current?.focus()}
          />

          <TextInput
            ref={emailRef}
            mode="outlined"
            label="Correo"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              if (message) setMessage('');
            }}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => passwordRef.current?.focus()}
          />

          <PasswordField
            ref={passwordRef}
            mode="outlined"
            label="Contraseña"
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              if (message) setMessage('');
            }}
            textContentType="newPassword"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => confirmPasswordRef.current?.focus()}
          />

          <PasswordField
            ref={confirmPasswordRef}
            mode="outlined"
            label="Confirmar contraseña"
            value={confirmPassword}
            onChangeText={(value) => {
              setConfirmPassword(value);
              if (message) setMessage('');
            }}
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />

          <View style={styles.termsRow}>
            <View>
              <Switch
                value={acceptedTerms}
                onValueChange={(value) => {
                  setAcceptedTerms(value);
                  setMessage('');
                }}
                disabled={submitting}
              />
            </View>

            <View style={styles.termsCopy}>
              <Text style={[styles.termsText, { color: theme.colors.onSurfaceVariant }]}>
                Acepto la{' '}
                <Text
                  style={[styles.termsLink, { color: theme.colors.primary }]}
                  onPress={() =>
                    Linking.openURL(
                      'https://cerebro.uninorte.edu.co/politica-de-privacidad',
                    )
                  }
                >
                  Politica de Privacidad
                </Text>
                {' y los '}
                <Text
                  style={[styles.termsLink, { color: theme.colors.primary }]}
                  onPress={() =>
                    Linking.openURL(
                      'https://cerebro.uninorte.edu.co/terminos-de-uso',
                    )
                  }
                >
                  Terminos de Uso
                </Text>
              </Text>
            </View>
          </View>

          <HelperText type="error" visible={Boolean(message)}>
            {message || ' '}
          </HelperText>

          <Button
            mode="contained"
            onPress={handleSubmit}
            loading={submitting}
            disabled={!canSubmit}
            contentStyle={styles.primaryActionContent}
          >
            Crear cuenta
          </Button>

          <Button
            mode="text"
            onPress={() => router.replace(appRoutes.login)}
            disabled={submitting}
          >
            Ya tengo cuenta
          </Button>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  screen: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  card: {
    borderRadius: 28,
    padding: 20,
    gap: 14,
  },
  eyebrow: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 4,
  },
  primaryActionContent: {
    minHeight: 52,
  },
  termsCopy: {
    flex: 1,
    paddingLeft: 12,
  },
  termsLink: {
    fontWeight: '700',
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  termsText: {
    fontSize: 14,
    lineHeight: 20,
  },
});
