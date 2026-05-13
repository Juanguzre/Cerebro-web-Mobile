import { MaterialCommunityIcons, MaterialIcons } from "@expo/vector-icons";
import { useHeaderHeight } from "@react-navigation/elements";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Button, Dialog, Portal, Text, TextInput } from "react-native-paper";

import { useAppTheme } from "@/constants/theme";
import { useAuth } from "@/context";
import AuthRequiredPage from "@/pages/AuthRequiredPage";
import { appRoutes } from "@/routes";
import { apiClient } from "@/services";

export default function TorneosPage() {
  const router = useRouter();
  const theme = useAppTheme();
  const headerHeight = useHeaderHeight();
  const { isAuthenticated, session } = useAuth();
  const [joinDialogVisible, setJoinDialogVisible] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joiningPrivateTournament, setJoiningPrivateTournament] =
    useState(false);
  const secondaryCardBackground = theme.dark ? "#31363f" : "#ffffff";
  const accessToken = String(
    session?.c1AccessToken || session?.accessToken || "",
  ).trim();
  const normalizedJoinCode = String(joinCode || "")
    .trim()
    .toUpperCase();

  if (!isAuthenticated) {
    return (
      <AuthRequiredPage
        title="Debes iniciar sesion para ver torneos."
        subtitle="Crea tu cuenta o inicia sesion para acceder a esta seccion."
      />
    );
  }

  function handleOpenPrivateJoinDialog() {
    setJoinCode("");
    setJoinDialogVisible(true);
  }

  function handleClosePrivateJoinDialog() {
    if (joiningPrivateTournament) {
      return;
    }

    setJoinDialogVisible(false);
    setJoinCode("");
  }

  async function handleJoinPrivateTournament() {
    if (!accessToken) {
      Alert.alert(
        "Sesion requerida",
        "No hay una sesion activa para unirte a un torneo.",
      );
      return;
    }

    if (!normalizedJoinCode) {
      Alert.alert(
        "Codigo requerido",
        "Escribe un codigo de acceso para continuar.",
      );
      return;
    }

    try {
      setJoiningPrivateTournament(true);

      const tournament = await apiClient.resolveTournamentByAccessCode(
        { codigoAcceso: normalizedJoinCode },
        accessToken,
      );
      const tournamentId = String(
        (tournament as Record<string, unknown>)?._id || "",
      ).trim();

      if (!tournamentId) {
        throw new Error(
          "No encontramos un torneo privado disponible con ese codigo.",
        );
      }

      await apiClient.joinTournament(
        tournamentId,
        { codigoAcceso: normalizedJoinCode },
        accessToken,
      );

      const tournamentName = String(
        (tournament as Record<string, unknown>)?.nombre || "",
      ).trim();

      setJoinDialogVisible(false);
      setJoinCode("");

      Alert.alert(
        "Torneo encontrado",
        tournamentName
          ? `Te uniste correctamente a ${tournamentName}.`
          : "Te uniste correctamente al torneo.",
      );
    } catch (error) {
      Alert.alert(
        "No se pudo abrir el torneo privado",
        error instanceof Error && error.message.trim()
          ? error.message
          : "No encontramos un torneo privado disponible con ese codigo.",
      );
    } finally {
      setJoiningPrivateTournament(false);
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <View
        style={[
          styles.content,
          {
            paddingTop: headerHeight + 12,
            paddingBottom: headerHeight + 12,
          },
        ]}
      >
        <Pressable
          onPress={() => router.push(appRoutes.tournamentCreate)}
          style={[
            styles.card,
            {
              backgroundColor: theme.colors.primary,
              borderRadius: theme.roundness,
            },
          ]}
        >
          <View style={styles.copyBlock}>
            <Text style={styles.primaryCardTitle}>Organiza</Text>
            <Text style={styles.primaryCardDescription}>
              Crea y organiza torneos
            </Text>
          </View>
          <MaterialCommunityIcons name="plus" size={36} color="#ffffff" />
        </Pressable>

        <Pressable
          onPress={handleOpenPrivateJoinDialog}
          style={[
            styles.card,
            {
              backgroundColor: secondaryCardBackground,
              borderRadius: theme.roundness,
            },
          ]}
        >
          <View style={styles.copyBlock}>
            <Text
              style={[styles.primaryCardTitle, { color: theme.colors.primary }]}
            >
              Únete
            </Text>
            <Text
              style={[
                styles.primaryCardDescription,
                { color: theme.colors.primary },
              ]}
            >
              Entra con un código de acceso aquí.
            </Text>
          </View>
          <MaterialCommunityIcons
            name="chevron-right"
            size={36}
            color={theme.colors.primary}
          />
        </Pressable>

        <View style={styles.shortcutsRow}>
          <Pressable
            onPress={() => router.push(appRoutes.tournamentJoined)}
            style={[
              styles.shortcutButton,
              {
                backgroundColor: secondaryCardBackground,
                borderRadius: theme.roundness,
              },
            ]}
          >
            <MaterialIcons
              name="edit-document"
              size={28}
              color={theme.colors.primary}
            />
            <Text
              style={[styles.shortcutLabel, { color: theme.colors.primary }]}
            >
              Torneos Inscritos
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push(appRoutes.tournamentOwned)}
            style={[
              styles.shortcutButton,
              {
                backgroundColor: secondaryCardBackground,
                borderRadius: theme.roundness,
              },
            ]}
          >
            <MaterialIcons
              name="emoji-events"
              size={28}
              color={theme.colors.primary}
            />
            <Text
              style={[styles.shortcutLabel, { color: theme.colors.primary }]}
            >
              Mis Torneos
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push(appRoutes.tournamentExplore)}
            style={[
              styles.shortcutButton,
              {
                backgroundColor: secondaryCardBackground,
                borderRadius: theme.roundness,
              },
            ]}
          >
            <MaterialIcons
              name="explore"
              size={28}
              color={theme.colors.primary}
            />
            <Text
              style={[styles.shortcutLabel, { color: theme.colors.primary }]}
            >
              Explorar
            </Text>
          </Pressable>
        </View>

        <Button
          mode="contained"
          icon="arrow-right"
          onPress={() => router.push(appRoutes.tournamentStats)}
          labelStyle={styles.tournamentStatsButtonLabel}
          contentStyle={styles.tournamentStatsButtonContent}
          style={styles.tournamentStatsButton}
        >
          Stats de torneos
        </Button>
      </View>

      <Portal>
        <Dialog
          visible={joinDialogVisible}
          onDismiss={handleClosePrivateJoinDialog}
          style={[styles.joinDialog, { backgroundColor: theme.colors.surface }]}
        >
          <Dialog.Title>Entrar con codigo</Dialog.Title>
          <Dialog.Content style={styles.joinDialogContent}>
            <Text
              style={[
                styles.joinDialogDescription,
                { color: theme.colors.onSurfaceVariant },
              ]}
            >
              Si te compartieron solo el codigo de un torneo privado, escribelo
              aqui y te llevaremos directo al torneo.
            </Text>

            <TextInput
              mode="outlined"
              label="Codigo de acceso"
              value={normalizedJoinCode}
              onChangeText={(value) => setJoinCode(value.toUpperCase())}
              placeholder="Ej. ABC123"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
              editable={!joiningPrivateTournament}
              returnKeyType="done"
              style={styles.joinDialogInput}
              outlineStyle={styles.joinDialogInputOutline}
              onSubmitEditing={() => {
                void handleJoinPrivateTournament();
              }}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={handleClosePrivateJoinDialog}
              disabled={joiningPrivateTournament}
            >
              Cancelar
            </Button>
            <Button
              mode="contained"
              onPress={() => {
                void handleJoinPrivateTournament();
              }}
              loading={joiningPrivateTournament}
              disabled={joiningPrivateTournament}
            >
              Unirse
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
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
    paddingHorizontal: 24,
    gap: 18,
  },
  introText: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
  },
  card: {
    minHeight: 140,
    width: "100%",
    paddingHorizontal: 20,
    paddingVertical: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    elevation: 4,
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.12,
    shadowRadius: 12,
  },
  copyBlock: {
    flex: 1,
    gap: 10,
  },
  joinDialog: {
    borderRadius: 24,
  },
  joinDialogContent: {
    gap: 14,
  },
  joinDialogDescription: {
    fontSize: 15,
    lineHeight: 22,
  },
  joinDialogInput: {
    backgroundColor: "transparent",
  },
  joinDialogInputOutline: {
    borderRadius: 18,
  },
  shortcutsRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "stretch",
    gap: 10,
  },
  shortcutButton: {
    flex: 1,
    minHeight: 112,
    paddingHorizontal: 10,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    elevation: 2,
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  shortcutLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  tournamentStatsButton: {
    borderRadius: 28,
  },
  tournamentStatsButtonLabel: {
    fontWeight: "700",
    textTransform: "none",
  },
  tournamentStatsButtonContent: {
    minHeight: 54,
    flexDirection: "row-reverse",
  },
  primaryCardTitle: {
    color: "#ffffff",
    fontSize: 24,
    lineHeight: 32,
    fontWeight: "800",
  },
  primaryCardDescription: {
    color: "#ffffff",
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500",
  },
  description: {
    fontSize: 16,
    lineHeight: 24,
  },
});
