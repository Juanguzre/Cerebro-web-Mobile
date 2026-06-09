import * as Application from "expo-application";
import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Alert, Linking, ScrollView, StyleSheet, View } from "react-native";
import { List, Surface, Switch, Text } from "react-native-paper";

import { useAppTheme, useThemeMode } from "@/constants/theme";
import { useAppPreferences } from "@/context";
import { useAuth } from "@/context/AuthProvider";
import { appRoutes } from "@/routes";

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
      <Text
        style={[styles.sectionTitle, { color: theme.colors.onSurfaceVariant }]}
      >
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

  const appVersion = Application.nativeApplicationVersion ?? "—";
  const buildVersion = Application.nativeBuildVersion ?? "—";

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
              description="Elimina tu cuenta de forma permanente"
              left={(props) => <List.Icon {...props} icon="delete-outline" />}
              titleStyle={{ color: theme.colors.error }}
              onPress={() => router.push(appRoutes.accountDeletion)}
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
              left={(props) => (
                <List.Icon {...props} icon="account-plus-outline" />
              )}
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
          title="Terminos de uso"
          left={(props) => (
            <List.Icon {...props} icon="file-document-outline" />
          )}
          onPress={() => {
            void openExternalLink(
              "https://cerebro.uninorte.edu.co/terminos-de-uso",
            );
          }}
        />
        <List.Item
          title="Politica de privacidad"
          left={(props) => (
            <List.Icon {...props} icon="file-document-outline" />
          )}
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
        <Text
          style={[styles.footerText, { color: theme.colors.onSurfaceVariant }]}
        >
          Cerebro v{appVersion} ({buildVersion})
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
