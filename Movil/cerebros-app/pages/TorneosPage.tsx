import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useHeaderHeight } from "@react-navigation/elements";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Text as NativeText,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Button, Dialog, Portal, Text, TextInput } from "react-native-paper";
import { SceneRendererProps, TabBar, TabView } from "react-native-tab-view";

import { TournamentCollectionPage } from "@/components/tournaments/TournamentCollectionPage";
import { useAppTheme } from "@/constants/theme";
import { useAuth } from "@/context";
import AuthRequiredPage from "@/pages/AuthRequiredPage";
import { appRoutes } from "@/routes";
import { apiClient } from "@/services";

type TournamentsTabKey = "owned" | "explore";

type TournamentRoute = {
  key: TournamentsTabKey;
  title: string;
};

const tournamentRoutes: TournamentRoute[] = [
  { key: "owned", title: "Mis torneos" },
  { key: "explore", title: "Explorar" },
];

function TournamentsTabScene({ route }: { route: TournamentRoute }) {
  return <TournamentCollectionPage kind={route.key} />;
}

export default function TorneosPage() {
  const router = useRouter();
  const theme = useAppTheme();
  const headerHeight = useHeaderHeight();
  const layout = useWindowDimensions();
  const { isAuthenticated, session } = useAuth();
  const [tabIndex, setTabIndex] = useState(0);
  const [fabOpen, setFabOpen] = useState(false);
  const [joinDialogVisible, setJoinDialogVisible] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joiningPrivateTournament, setJoiningPrivateTournament] =
    useState(false);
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

  function closeFab() {
    setFabOpen(false);
  }

  function handleOpenPrivateJoinDialog() {
    closeFab();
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

  function renderScene({ route }: { route: TournamentRoute }) {
    return <TournamentsTabScene route={route} />;
  }

  function renderTabBar(
    props: SceneRendererProps & {
      navigationState: {
        index: number;
        routes: TournamentRoute[];
      };
    },
  ) {
    return (
      <TabBar
        {...props}
        activeColor={theme.colors.onSurface}
        inactiveColor={theme.colors.onSurfaceVariant}
        style={[
          styles.tabsBar,
          {
            backgroundColor: theme.colors.background,
            borderBottomColor: theme.colors.outline + "88",
          },
        ]}
        indicatorStyle={[
          styles.tabsIndicator,
          { backgroundColor: theme.colors.primary },
        ]}
        pressColor={theme.colors.primary + "14"}
        renderLabel={({ route, focused }) => (
          <NativeText
            style={[
              styles.tabLabel,
              {
                color: focused
                  ? theme.colors.onSurface
                  : theme.colors.onSurfaceVariant,
              },
            ]}
          >
            {route.title}
          </NativeText>
        )}
      />
    );
  }

  const fabActions = [
    {
      key: "create",
      label: "Organiza",
      icon: "trophy-plus-outline" as const,
      onPress: () => {
        closeFab();
        router.push(appRoutes.tournamentCreate);
      },
    },
    {
      key: "join",
      label: "Unete",
      icon: "account-plus-outline" as const,
      onPress: handleOpenPrivateJoinDialog,
    },
    {
      key: "stats",
      label: "Stats de torneos",
      icon: "chart-box-outline" as const,
      onPress: () => {
        closeFab();
        router.push(appRoutes.tournamentStats);
      },
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <View
        style={[
          styles.content,
          {
            paddingTop: headerHeight + 12,
          },
        ]}
      >
        <TabView
          lazy
          navigationState={{ index: tabIndex, routes: tournamentRoutes }}
          renderScene={renderScene}
          renderTabBar={renderTabBar}
          onIndexChange={setTabIndex}
          initialLayout={{ width: layout.width }}
          style={styles.tabView}
        />
      </View>

      <Portal>
        {fabOpen ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar menu de acciones"
            onPress={closeFab}
            style={styles.fabBackdrop}
          />
        ) : null}

        <View pointerEvents="box-none" style={styles.fabLayer}>
          {fabOpen ? (
            <View style={styles.fabMenu}>
              {fabActions.map((action) => (
                <Pressable
                  key={action.key}
                  accessibilityRole="button"
                  accessibilityLabel={action.label}
                  onPress={action.onPress}
                  style={[
                    styles.fabAction,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.outline + "55",
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.fabActionIcon,
                      { backgroundColor: theme.colors.primary + "18" },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={action.icon}
                      size={18}
                      color={theme.colors.primary}
                    />
                  </View>
                  <Text
                    style={[
                      styles.fabActionLabel,
                      { color: theme.colors.onSurface },
                    ]}
                  >
                    {action.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={fabOpen ? "Cerrar acciones" : "Abrir acciones"}
            onPress={() => setFabOpen((current) => !current)}
            style={[
              styles.fabButton,
              { backgroundColor: theme.colors.primary },
            ]}
          >
            <MaterialCommunityIcons
              name={fabOpen ? "close" : "plus"}
              size={32}
              color="#ffffff"
            />
          </Pressable>
        </View>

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
  },
  tabView: {
    flex: 1,
  },
  tabsBar: {
    elevation: 0,
    shadowOpacity: 0,
    borderBottomWidth: 1,
  },
  tabsIndicator: {
    height: 3,
    borderRadius: 999,
  },
  tabLabel: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "800",
    textTransform: "none",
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
  fabBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(11, 17, 28, 0.28)",
  },
  fabLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "flex-end",
    justifyContent: "flex-end",
    paddingRight: 24,
    paddingBottom: 96,
  },
  fabMenu: {
    alignItems: "flex-end",
    gap: 12,
    marginBottom: 16,
  },
  fabAction: {
    minWidth: 196,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 22,
    borderWidth: 1,
    elevation: 5,
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.12,
    shadowRadius: 12,
  },
  fabActionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  fabActionLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "800",
  },
  fabButton: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    elevation: 8,
    shadowColor: "#000000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.18,
    shadowRadius: 14,
  },
});
