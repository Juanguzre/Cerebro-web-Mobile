import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';

import { PasswordField } from '@/components/PasswordField';
import { useAppTheme } from '@/constants/theme';
import { useAuth } from '@/context/AuthProvider';
import { useAppStyles } from '@/hooks/useAppStyles';
import { appRoutes } from '@/routes';

function normalizeApiError(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return 'No pudimos iniciar sesión. Intenta de nuevo.';
}

export default function LoginPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string | string[] }>();
  const ui = useAppStyles();
  const theme = useAppTheme();
  const { login, isAuthenticated, isVerified } = useAuth();
  const initialEmail = Array.isArray(params.email) ? params.email[0] ?? '' : params.email ?? '';
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
      const session = await login({
        email: email.trim().toLowerCase(),
        password,
      });

      if (session.user?.isVerified === false) {
        router.replace({
          pathname: appRoutes.confirmEmail,
          params: { email: email.trim().toLowerCase() },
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
    <LinearGradient
      colors={ui.gradientColors}
      locations={ui.gradientLocations}
      start={ui.gradientStart}
      end={ui.gradientEnd}
      style={ui.screenStyle}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.screen}
      >
        <View style={[styles.card, { backgroundColor: theme.colors.elevation.level2 }]}>
          <Text style={ui.eyebrowStyle}>Acceso</Text>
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
          />

          <PasswordField
            mode="outlined"
            label="Contraseña"
            value={password}
            onChangeText={setPassword}
            textContentType="password"
          />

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
            onPress={() => router.push(appRoutes.signup)}
            disabled={submitting}
          >
            Crear cuenta
          </Button>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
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
});
