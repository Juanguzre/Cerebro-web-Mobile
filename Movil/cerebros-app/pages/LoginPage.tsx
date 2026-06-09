import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Button, HelperText, Switch, Text, TextInput } from 'react-native-paper';

import { PasswordField } from '@/components/PasswordField';
import { useAppTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthProvider';
import { appRoutes } from '@/routes';
import { rememberMeStorage } from '@/services/storage/rememberMeStorage';

function normalizeApiError(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return 'No pudimos iniciar sesión. Intenta de nuevo.';
}

export default function LoginPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string | string[] }>();
  const theme = useAppTheme();
  const { login, isAuthenticated, isVerified } = useAuth();

  const initialEmail = Array.isArray(params.email) ? params.email[0] ?? '' : params.email ?? '';

  const passwordRef = useRef<any>(null);

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadRemembered() {
      const creds = await rememberMeStorage.getRememberedCredentials();
      if (creds) {
        setEmail(creds.email);
        setPassword(creds.password);
        setRememberMe(true);
      }
    }

    void loadRemembered();
  }, []);

  useEffect(() => {
    if (isAuthenticated && isVerified === false) {
      router.replace({
        pathname: appRoutes.confirmEmail,
        params: email.trim() ? { email: email.trim().toLowerCase() } : undefined,
      });
      return;
    }

    if (isAuthenticated) {
      router.replace(appRoutes.profile);
    }
  }, [email, isAuthenticated, isVerified, router]);

  useEffect(() => {
    const nextEmail = Array.isArray(params.email) ? params.email[0] ?? '' : params.email ?? '';
    setEmail(nextEmail);
  }, [params.email]);

  async function handleSubmit() {
    if (!email.trim() || !password) {
      setMessage('Ingresa tu correo y tu contraseña.');
      return;
    }

    try {
      setSubmitting(true);
      setMessage('');

      const normalizedEmail = email.trim().toLowerCase();

      const session = await login({
        email: normalizedEmail,
        password,
      });

      if (rememberMe) {
        await rememberMeStorage.setRememberedCredentials({
          email: normalizedEmail,
          password,
        });
      } else {
        await rememberMeStorage.clearRememberedCredentials();
      }

      if (session.user?.isVerified === false) {
        router.replace({
          pathname: appRoutes.confirmEmail,
          params: { email: normalizedEmail },
        });
        return;
      }

      router.replace(appRoutes.profile);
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
          <Text style={[styles.eyebrow, { color: theme.colors.primary }]}>Acceso</Text>
          <Text style={styles.title}>Iniciar sesión</Text>
          <Text style={[styles.description, { color: theme.colors.onSurfaceVariant }]}>
            Entra con tu cuenta para continuar en Cerebro.
          </Text>

          <TextInput
            mode="outlined"
            label="Correo"
            value={email}
            onChangeText={setEmail}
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
            onChangeText={setPassword}
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
          />

          <View style={styles.rememberRow}>
            <Switch
              value={rememberMe}
              onValueChange={setRememberMe}
            />
            <Text
              style={styles.rememberText}
              onPress={() => setRememberMe((prev) => !prev)}
            >
              Recordarme
            </Text>
          </View>

          <HelperText type="error" visible={Boolean(message)}>
            {message || ' '}
          </HelperText>

          <Button
            mode="contained"
            onPress={handleSubmit}
            loading={submitting}
            disabled={submitting}
            contentStyle={styles.primaryActionContent}
          >
            Iniciar sesión
          </Button>

          <Button
            mode="text"
            onPress={() => router.replace(appRoutes.signup)}
            disabled={submitting}
          >
            Crear cuenta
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
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rememberText: {
    fontSize: 15,
    lineHeight: 22,
  },
  eyebrow: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
});

