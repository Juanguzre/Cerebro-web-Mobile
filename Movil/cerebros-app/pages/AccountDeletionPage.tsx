import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { Button, Text } from "react-native-paper";

import { useAppTheme } from "@/constants/theme";
import { useAuth } from "@/context/AuthProvider";
import { appRoutes } from "@/routes";
import { apiClient } from "@/services";

import AuthRequiredPage from "./AuthRequiredPage";

function normalizeDeleteError(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return "Intenta de nuevo en unos minutos.";
}

export default function AccountDeletionPage() {
  const router = useRouter();
  const theme = useAppTheme();
  const { accessToken, isAuthenticated, logout } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isAuthenticated) {
    return (
      <AuthRequiredPage
        title="Debes iniciar sesion para borrar tu cuenta."
        subtitle="Inicia sesion para continuar con el borrado permanente de tu cuenta."
      />
    );
  }

  async function handleDeleteAccount() {
    if (!accessToken || isDeleting) {
      return;
    }

    Alert.alert(
      "Borrar cuenta",
      "Tu cuenta se borrara de forma permanente y no podra recuperarse.",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Borrar cuenta",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                setIsDeleting(true);
                await apiClient.deactivateProfile(accessToken);
                await logout();
                Alert.alert(
                  "Cuenta borrada",
                  "Tu cuenta ha sido borrada permanentemente.",
                  [
                    {
                      text: "Entendido",
                      onPress: () => {
                        router.replace(appRoutes.home);
                      },
                    },
                  ],
                );
              } catch (error) {
                Alert.alert(
                  "No se pudo borrar la cuenta",
                  normalizeDeleteError(error),
                );
              } finally {
                setIsDeleting(false);
              }
            })();
          },
        },
      ],
    );
  }

  return (
    <View
      style={[styles.screen, { backgroundColor: theme.colors.background }]}
    >
      <View style={styles.content}>
        <MaterialCommunityIcons
          name="delete-outline"
          size={54}
          color={theme.colors.error}
          style={styles.icon}
        />
        <Text style={[styles.title, { color: theme.colors.onBackground }]}>
          Borrar cuenta
        </Text>
        <Text
          style={[styles.description, { color: theme.colors.onSurfaceVariant }]}
        >
          Si borras tu cuenta, perderas el acceso a tu perfil y a la
          informacion asociada a el dentro de la app.
        </Text>
        <Text
          style={[styles.description, { color: theme.colors.onSurfaceVariant }]}
        >
          Esta accion es permanente y la cuenta no podra recuperarse.
        </Text>

        <Button
          mode="outlined"
          textColor={theme.colors.error}
          onPress={handleDeleteAccount}
          loading={isDeleting}
          disabled={!accessToken || isDeleting}
          contentStyle={styles.deleteActionContent}
          style={[styles.deleteButton, { borderColor: theme.colors.error }]}
        >
          Borrar cuenta
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
    marginBottom: 14,
    textAlign: "center",
  },
  icon: {
    alignSelf: "center",
    marginBottom: 14,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 12,
    textAlign: "center",
  },
  deleteActionContent: {
    minHeight: 52,
    marginTop: 8,
  },
  deleteButton: {
    width: "100%",
    borderWidth: 1.5,
  },
});
