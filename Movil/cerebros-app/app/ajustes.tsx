import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Alert, Linking, ScrollView, StyleSheet, View } from "react-native";
import { List, Surface, Switch, Text } from "react-native-paper";

import { useAppTheme, useThemeMode } from "@/constants/theme";
import { useAppPreferences, useAuth } from "@/context";
import { appRoutes } from "@/routes";
import { apiClient } from "@/services";

const PRIVACY_URL = "https://cerebro.uninorte.edu.co/politica-de-privacidad";
const INSTAGRAM_URL = "http://instagram.com/cerebro.uninorte";

type SettingsSectionProps = {
  title: string;
  children: ReactNode;
};

function SettingsSection({ title, children }: SettingsSectionProps) {
  const theme = useAppTheme();

  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}>
        {title}
      </Text>
      <Surface
        elevation={0}
        style={[
          styles.sectionCard,
          {
            backgroundColor: theme.dark
              ? theme.colors.elevation.level2
              : theme.colors.surface,
            borderColor: theme.colors.outline,
          },
        ]}
      >
        {children}
      </Surface>
    </View>
  );
}

export default function SettingsRoute() {
  const router = useRouter();
  const theme = useAppTheme();
  const { isDark, setMode } = useThemeMode();
  const { highlightEnabled, setHighlightEnabled } = useAppPreferences();
  const { accessToken, isAuthenticated, logout } = useAuth();

  async function openExternalLink(url: string) {
    await Linking.openURL(url);
  }

  function handleLogout() {
    Alert.alert("Cerrar sesion", "Se cerrara tu sesion en este dispositivo.", [
      {
        text: "Cancelar",
        style: "cancel",
      },
      {
        text: "Cerrar sesion",
        onPress: () => {
          void logout();
        },
      },
    ]);
  }

  function handleDeleteAccount() {
    if (!accessToken) {
      return;
    }

    Alert.alert(
      "Borrar cuenta",
      "Esta accion deshabilitara tu usuario. Tendras que contactar soporte si quieres recuperarlo.",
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
                await apiClient.deactivateProfile(accessToken);
                await logout();
                router.replace(appRoutes.home);
              } catch (error) {
                Alert.alert(
                  "No se pudo borrar la cuenta",
                  error instanceof Error && error.message.trim()
                    ? error.message
                    : "Intenta de nuevo en unos minutos.",
                );
              }
            })();
          },
        },
      ],
    );
  }

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <SettingsSection title="Usuario">
        {isAuthenticated ? (
          <>
            <List.Item
              title="Cerrar sesion"
              left={(props) => <List.Icon {...props} icon="logout" />}
              onPress={handleLogout}
            />
            <List.Item
              title="Borrar cuenta"
              description="Deshabilita tu usuario"
              left={(props) => <List.Icon {...props} icon="delete-outline" />}
              titleStyle={{ color: theme.colors.error }}
              onPress={handleDeleteAccount}
              disabled={!accessToken}
            />
          </>
        ) : (
          <>
            <List.Item
              title="Iniciar sesion"
              left={(props) => <List.Icon {...props} icon="login" />}
              onPress={() => router.push(appRoutes.login)}
            />
            <List.Item
              title="Crear cuenta"
              left={(props) => <List.Icon {...props} icon="account-plus-outline" />}
              onPress={() => router.push(appRoutes.signup)}
            />
          </>
        )}
      </SettingsSection>

      <SettingsSection title="Juego">
        <List.Item
          title="Tema oscuro"
          description="Cambia entre tema claro y oscuro"
          left={(props) => <List.Icon {...props} icon="theme-light-dark" />}
          right={() => (
            <Switch
              value={isDark}
              onValueChange={(value) => setMode(value ? "dark" : "light")}
            />
          )}
        />
        <List.Item
          title="Resaltado"
          description="Activa o desactiva el resaltado de celdas"
          left={(props) => <List.Icon {...props} icon="marker" />}
          right={() => (
            <Switch
              value={highlightEnabled}
              onValueChange={setHighlightEnabled}
            />
          )}
        />
      </SettingsSection>

      <SettingsSection title="Acerca de">
        <List.Item
          title="Terminos y privacidad"
          left={(props) => <List.Icon {...props} icon="file-document-outline" />}
          onPress={() => {
            void openExternalLink(PRIVACY_URL);
          }}
        />
        <List.Item
          title="Siguenos en Instagram"
          description="@cerebro.uninorte"
          left={(props) => <List.Icon {...props} icon="instagram" />}
          onPress={() => {
            void openExternalLink(INSTAGRAM_URL);
          }}
        />
      </SettingsSection>

      <View style={styles.footer}>
        <Text style={[styles.footerText, { color: theme.colors.onSurfaceVariant }]}>
          Cerebro
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    gap: 18,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  sectionCard: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: "hidden",
  },
  footer: {
    alignItems: "center",
    paddingVertical: 8,
  },
  footerText: {
    fontSize: 13,
    lineHeight: 18,
  },
});
