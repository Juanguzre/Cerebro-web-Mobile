import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  ActivityIndicator,
  Button,
  Dialog,
  Portal,
  Text,
  TextInput,
} from "react-native-paper";

import { useAppTheme } from "@/constants/theme";
import { useAuth } from "@/context/AuthProvider";
import AuthRequiredPage from "@/pages/AuthRequiredPage";
import { appRoutes, buildTournamentDetailRoute } from "@/routes";
import { apiClient, type SessionUser } from "@/services";

type TournamentCollectionKind = "joined" | "owned" | "explore";
type TournamentRecord = Record<string, unknown>;

type TournamentCollectionPageProps = {
  kind: TournamentCollectionKind;
};

type SectionCopy = {
  emptyTitle: string;
  emptyText: string;
};

const TOURNAMENT_TIME_ZONE = "America/Bogota";
const TOURNAMENT_UTC_OFFSET = "-05:00";

const SECTION_COPY: Record<TournamentCollectionKind, SectionCopy> = {
  joined: {
    emptyTitle: "Aun no tienes inscripciones",
    emptyText:
      "Cuando te unas a un torneo activo o programado, aparecera aqui.",
  },
  owned: {
    emptyTitle: "No tienes torneos visibles",
    emptyText:
      "Crea uno nuevo o programa uno para que aparezca en tu panel.",
  },
  explore: {
    emptyTitle: "No hay mas torneos con este filtro",
    emptyText:
      "Prueba quitando filtros o espera nuevos torneos activos o programados.",
  },
};

function toText(value: unknown) {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

function toNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const normalized = toText(value);
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function getTournamentId(tournament: TournamentRecord) {
  return toText(tournament._id) || toText(tournament.id);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeTournamentType(value: unknown) {
  return toText(value).toUpperCase() === "PVP" ? "PVP" : "SERIE";
}

function resolveSerieVersion(configuracion: unknown) {
  const config = isPlainObject(configuracion) ? configuracion : {};
  return Number(config.serieVersion) === 2 ? 2 : 1;
}

function formatTournamentModeLabel(tournament: TournamentRecord) {
  const normalizedType = normalizeTournamentType(tournament.tipo);
  if (normalizedType === "PVP") return "PvP por brackets";

  return resolveSerieVersion(tournament.configuracion) === 2
    ? "Serie de retos con dificultad ascendente"
    : "Serie por tiempo";
}

function normalizeTournamentDateInput(value: unknown) {
  const raw = toText(value);
  if (!raw) return "";

  const withTimeSeparator = raw.includes(" ") ? raw.replace(" ", "T") : raw;
  const withExpandedTimezone = withTimeSeparator.replace(
    /([+-]\d{2})(\d{2})$/,
    "$1:$2",
  );

  return withExpandedTimezone.replace(/\.(\d{3})\d+/, ".$1");
}

function parseTournamentDateValue(value: unknown) {
  const normalized = normalizeTournamentDateInput(value);
  if (!normalized) return null;

  const hasExplicitTimezone = /(?:[zZ]|[+-]\d{2}:\d{2})$/.test(normalized);
  const isoWithoutZonePattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/;
  const candidate =
    hasExplicitTimezone || !isoWithoutZonePattern.test(normalized)
      ? normalized
      : `${normalized}${TOURNAMENT_UTC_OFFSET}`;
  const parsed = new Date(candidate);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatTournamentDate(value: unknown) {
  const raw = toText(value);
  if (!raw) return "Sin definir";

  const parsed = parseTournamentDateValue(raw);
  if (!parsed) return raw.replace("T", " ");

  return new Intl.DateTimeFormat("es-CO", {
    timeZone: TOURNAMENT_TIME_ZONE,
    dateStyle: "short",
    timeStyle: "short",
  }).format(parsed);
}

function getTournamentTimestamp(value: unknown) {
  return parseTournamentDateValue(value)?.getTime() ?? 0;
}

function canManageTournament(
  tournament: TournamentRecord,
  user: SessionUser | null,
) {
  const ownerId = toText(tournament.creadorId);
  if (!ownerId) return false;

  return [user?.id, user?.sub]
    .map((value) => toText(value))
    .filter(Boolean)
    .includes(ownerId);
}

function isOfficialTournament(tournament: TournamentRecord) {
  const config = isPlainObject(tournament.configuracion)
    ? tournament.configuracion
    : {};

  return tournament.esOficial === true || config.esOficial === true;
}

function hasVisibleTournamentState(tournament: TournamentRecord, kind: TournamentCollectionKind) {
  const normalized = toText(tournament.estado).toUpperCase();
  if (normalized === "PROGRAMADO" || normalized === "ACTIVO") return true;
  if (kind === "owned" && normalized === "BORRADOR") return true;
  return false;
}

function sortTournaments(rows: TournamentRecord[], user: SessionUser | null, kind: TournamentCollectionKind) {
  return [...rows]
    .filter((row) => hasVisibleTournamentState(row, kind))
    .sort((left, right) => {
      const leftOfficial = isOfficialTournament(left) ? 1 : 0;
      const rightOfficial = isOfficialTournament(right) ? 1 : 0;
      if (leftOfficial !== rightOfficial) return rightOfficial - leftOfficial;

      const leftOwned = canManageTournament(left, user) ? 1 : 0;
      const rightOwned = canManageTournament(right, user) ? 1 : 0;
      if (leftOwned !== rightOwned) return rightOwned - leftOwned;

      const leftDate = toText(left.fechaInicio)
        ? getTournamentTimestamp(left.fechaInicio)
        : getTournamentTimestamp(left.fechaCreacion);
      const rightDate = toText(right.fechaInicio)
        ? getTournamentTimestamp(right.fechaInicio)
        : getTournamentTimestamp(right.fechaCreacion);

      return rightDate - leftDate;
    });
}

function formatTournamentState(value: unknown) {
  const normalized = toText(value).toUpperCase();
  if (normalized === "BORRADOR") return "Borrador";
  if (normalized === "PROGRAMADO") return "Programado";
  if (normalized === "ACTIVO") return "Activo";
  if (normalized === "PAUSADO") return "Pausado";
  if (normalized === "FINALIZADO") return "Finalizado";
  if (normalized === "CANCELADO") return "Cancelado";
  return normalized || "Sin estado";
}

function getTournamentVisibilityLabel(tournament: TournamentRecord) {
  return tournament.esPublico === false ? "Privado" : "Publico";
}

function getTournamentOwnerLabel(
  tournament: TournamentRecord,
  user: SessionUser | null,
) {
  const ownerName = toText(tournament.creadorNombre);
  if (ownerName) return ownerName;
  if (canManageTournament(tournament, user)) return toText(user?.name) || "Tu";
  return toText(tournament.creadorId) || "Sin creador";
}

function getTournamentDescription(tournament: TournamentRecord) {
  return toText(tournament.descripcion) || "Sin descripcion.";
}

function formatBoardCountLabel(totalBoards: unknown, serieVersion: number) {
  const normalizedBoards = toNumber(totalBoards);
  if (serieVersion === 2) {
    if (normalizedBoards === 1) return "1 tablero";
    if (normalizedBoards === 6) return "6 tableros";
    if (normalizedBoards === 12) return "12 tableros";
    if (normalizedBoards === 18) return "18 tableros";
  }

  if (normalizedBoards === 1) return "1 tablero";
  return `${normalizedBoards || totalBoards} tableros`;
}

function getTournamentConfigSummary(tournament: TournamentRecord) {
  const config = isPlainObject(tournament.configuracion)
    ? tournament.configuracion
    : {};
  const normalizedType = normalizeTournamentType(tournament.tipo);

  if (normalizedType === "PVP") {
    const chips: string[] = ["Modo: PvP por brackets"];
    const bracketSize = toText(config.bracketSize);
    const bracketMode = toText(config.bracketMode);
    const difficultyKey = toText(config.difficultyKey).toLowerCase();
    const difficultyLabelByKey: Record<string, string> = {
      "muy-facil": "Principiante",
      facil: "Iniciado",
      medio: "Intermedio",
      dificil: "Avanzado",
      experto: "Experto",
      maestro: "Profesional",
    };

    if (bracketSize) chips.push(`Cupos: ${bracketSize} jugadores`);
    if (bracketMode) {
      chips.push(
        `Bracket: ${bracketMode === "ELIMINACION_SIMPLE"
          ? "Eliminacion simple"
          : bracketMode
        }`,
      );
    }
    if (difficultyLabelByKey[difficultyKey]) {
      chips.push(`Dificultad: ${difficultyLabelByKey[difficultyKey]}`);
    }

    return chips.slice(0, 4);
  }

  const serieVersion = resolveSerieVersion(config);
  const chips = [
    `Modo: ${serieVersion === 2
      ? "Serie de retos con dificultad ascendente"
      : "Serie por tiempo"
    }`,
  ];

  if (config.numeroTableros !== undefined && config.numeroTableros !== null) {
    chips.push(
      `Serie: ${formatBoardCountLabel(config.numeroTableros, serieVersion)}`,
    );
  }

  const dificultad = toText(config.dificultad);
  if (dificultad) {
    chips.push(`Dificultad: ${dificultad}`);
  }

  const duracionMaximaMin = toText(config.duracionMaximaMin);
  if (serieVersion !== 2 && duracionMaximaMin) {
    chips.push(`Tiempo maximo: ${duracionMaximaMin} min`);
  }

  return chips.slice(0, 4);
}

function buildTournamentInviteMessage(tournament: TournamentRecord) {
  const tournamentName = toText(tournament.nombre) || "tu torneo";
  const accessCode = toText(tournament.codigoAcceso);

  if (!accessCode) return tournamentName;

  return `Unete a ${tournamentName} con el codigo ${accessCode}.`;
}

export function TournamentCollectionPage({
  kind,
}: TournamentCollectionPageProps) {
  const router = useRouter();
  const theme = useAppTheme();
  const { isAuthenticated, accessToken, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [tournaments, setTournaments] = useState<TournamentRecord[]>([]);
  const [joinDialogVisible, setJoinDialogVisible] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joiningPrivateTournament, setJoiningPrivateTournament] =
    useState(false);
  const sectionCopy = SECTION_COPY[kind];
  const normalizedJoinCode = String(joinCode || "").trim().toUpperCase();

  const loadTournaments = useCallback(async (options: { silent?: boolean; shouldApply?: () => boolean } = {}) => {
    const canApply = options.shouldApply ?? (() => true);

    if (!isAuthenticated || !accessToken) {
      if (!canApply()) return;
      setTournaments([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (!options.silent) {
      setLoading(true);
    }
    setErrorMessage("");

    try {
      const payload = await apiClient.getTournaments(accessToken);
      if (!canApply()) {
        console.warn("Se recibieron los torneos, pero no se aplicaron por que la vista ya no estaba activa.");
        return;
      }
      const rows = Array.isArray(payload)
        ? (payload as TournamentRecord[])
        : [];

      console.log("Torneos cargados:", rows.length);
      setTournaments(sortTournaments(rows, user, kind));
    } catch (error) {
      if (!canApply()) return;

      setErrorMessage(
        error instanceof Error && error.message.trim()
          ? error.message
          : "No se pudieron cargar los torneos.",
      );
    } finally {
      if (!canApply()) return;

      setLoading(false);
      setRefreshing(false);
    }
  }, [accessToken, isAuthenticated, user]);

  useEffect(() => {
    let active = true;

    async function loadInitialTournaments() {
      await loadTournaments({ shouldApply: () => active });
    }

    void loadInitialTournaments();

    return () => {
      active = false;
    };
  }, [loadTournaments]);

  if (!isAuthenticated) {
    return (
      <AuthRequiredPage
        title="Debes iniciar sesion para ver esta seccion."
        subtitle="Crea tu cuenta o inicia sesion para administrar tus torneos."
      />
    );
  }

  const regularTournaments = tournaments.filter(
    (row) => !isOfficialTournament(row),
  );
  const visibleRows =
    kind === "joined"
      ? regularTournaments.filter(
        (row) => row.inscrito === true && !canManageTournament(row, user),
      )
      : kind === "owned"
        ? regularTournaments.filter((row) => canManageTournament(row, user))
        : regularTournaments.filter(
          (row) => !canManageTournament(row, user) && row.inscrito !== true,
        );

  async function handleCopyValue(value: string, successMessage: string) {
    if (!value.trim()) {
      Alert.alert("Sin contenido", "No habia informacion para copiar.");
      return;
    }

    await Clipboard.setStringAsync(value);
    Alert.alert("Copiado", successMessage);
  }

  function handleOpenPrivateJoinDialog() {
    setJoinCode("");
    setJoinDialogVisible(true);
  }

  function handleRefresh() {
    setRefreshing(true);
    void loadTournaments({ silent: true });
  }

  function handleOpenTournament(tournament: TournamentRecord) {
    const tournamentId = getTournamentId(tournament);

    if (!tournamentId) {
      Alert.alert(
        "Torneo no disponible",
        "No encontramos el identificador de este torneo.",
      );
      return;
    }

    router.push(buildTournamentDetailRoute(tournamentId));
  }

  function handleClosePrivateJoinDialog() {
    if (joiningPrivateTournament) return;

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

  function renderTournamentCard(tournament: TournamentRecord, index: number) {
    const cardKey =
      toText(tournament._id) ||
      `${toText(tournament.nombre) || "torneo"}-${index}`;

    if (kind === "owned") {
      return (
        <Pressable
          key={cardKey}
          accessibilityRole="button"
          accessibilityLabel={`Ver informacion de ${toText(tournament.nombre) || "torneo"}`}
          onPress={() => handleOpenTournament(tournament)}
          style={({ pressed }) => [
            styles.ownedTournamentRow,
            { borderBottomColor: theme.colors.outline + "55" },
            pressed && styles.ownedTournamentRowPressed,
          ]}
        >
          <View style={styles.ownedTournamentCopy}>
            <Text
              style={[
                styles.ownedTournamentTitle,
                { color: theme.colors.onSurface },
              ]}
              numberOfLines={1}
            >
              {toText(tournament.nombre) || "Torneo sin nombre"}
            </Text>
            <Text
              style={[
                styles.ownedTournamentDescription,
                { color: theme.colors.onSurfaceVariant },
              ]}
              numberOfLines={2}
            >
              {getTournamentDescription(tournament)}
            </Text>
          </View>
          <MaterialCommunityIcons
            name="chevron-right"
            size={30}
            color={theme.colors.onSurfaceVariant}
          />
        </Pressable>
      );
    }

    const configSummary = getTournamentConfigSummary(tournament);
    const isOwner = canManageTournament(tournament, user);
    const accessCode = toText(tournament.codigoAcceso);

    return (
      <Pressable
        key={cardKey}
        accessibilityRole="button"
        accessibilityLabel={`Ver informacion de ${toText(tournament.nombre) || "torneo"}`}
        onPress={() => handleOpenTournament(tournament)}
        style={({ pressed }) => [
          styles.tournamentCard,
          { borderBottomColor: theme.colors.outline + "55" },
          pressed && styles.genericTournamentPressed,
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderCopy}>
            <Text style={[styles.cardEyebrow, { color: theme.colors.primary }]}>
              {formatTournamentModeLabel(tournament)}
            </Text>
            <Text style={[styles.cardTitle, { color: theme.colors.onSurface }]}>
              {toText(tournament.nombre) || "Torneo sin nombre"}
            </Text>
          </View>

          <View style={styles.badgeColumn}>
            {isOwner ? (
              <View
                style={[
                  styles.badge,
                  { backgroundColor: theme.colors.primary + "33" },
                ]}
              >
                <Text
                  style={[styles.badgeLabel, { color: theme.colors.onSurface }]}
                >
                  Propio
                </Text>
              </View>
            ) : null}

            <View
              style={[
                styles.badge,
                { backgroundColor: theme.colors.surfaceVariant },
              ]}
            >
              <Text
                style={[
                  styles.badgeLabel,
                  { color: theme.colors.onSurfaceVariant },
                ]}
              >
                {formatTournamentState(tournament.estado)}
              </Text>
            </View>
          </View>
        </View>

        <Text
          style={[
            styles.cardDescription,
            { color: theme.colors.onSurfaceVariant },
          ]}
        >
          {getTournamentDescription(tournament)}
        </Text>

        <View style={styles.metaGrid}>
          <View
            style={[
              styles.metaCard,
              styles.metaCardLeft,
            ]}
          >
            <Text
              style={[styles.metaLabel, { color: theme.colors.onSurfaceVariant }]}
            >
              Inicio
            </Text>
            <Text style={[styles.metaValue, { color: theme.colors.onSurface }]}>
              {formatTournamentDate(tournament.fechaInicio)}
            </Text>
          </View>

          <View
            style={[
              styles.metaCard,
              styles.metaCardRight,
            ]}
          >
            <Text
              style={[styles.metaLabel, { color: theme.colors.onSurfaceVariant }]}
            >
              Fin
            </Text>
            <Text style={[styles.metaValue, { color: theme.colors.onSurface }]}>
              {formatTournamentDate(tournament.fechaFin)}
            </Text>
          </View>

          <View
            style={[
              styles.metaCard,
              styles.metaCardLeft,
            ]}
          >
            <Text
              style={[styles.metaLabel, { color: theme.colors.onSurfaceVariant }]}
            >
              Visibilidad
            </Text>
            <Text style={[styles.metaValue, { color: theme.colors.onSurface }]}>
              {getTournamentVisibilityLabel(tournament)}
            </Text>
          </View>

          <View
            style={[
              styles.metaCard,
              styles.metaCardRight,
            ]}
          >
            <Text
              style={[styles.metaLabel, { color: theme.colors.onSurfaceVariant }]}
            >
              Creador
            </Text>
            <Text style={[styles.metaValue, { color: theme.colors.onSurface }]}>
              {getTournamentOwnerLabel(tournament, user)}
            </Text>
          </View>
        </View>

        <View style={styles.chipRow}>
          {configSummary.length ? (
            configSummary.map((item) => (
              <View
                key={`${cardKey}-${item}`}
                style={[
                  styles.chip,
                  { backgroundColor: theme.colors.primary + "20" },
                ]}
              >
                <Text style={[styles.chipLabel, { color: theme.colors.onSurface }]}>
                  {item}
                </Text>
              </View>
            ))
          ) : (
            <View
              style={[
                styles.chip,
                { backgroundColor: theme.colors.primary + "20" },
              ]}
            >
              <Text style={[styles.chipLabel, { color: theme.colors.onSurface }]}>
                Sin reglas resumidas
              </Text>
            </View>
          )}
        </View>

        {isOwner && tournament.esPublico === false && accessCode ? (
          <View
            style={[
              styles.secretBox,
              { borderTopColor: theme.colors.outline + "66" },
            ]}
          >
            <Text
              style={[
                styles.secretLabel,
                { color: theme.colors.onSurfaceVariant },
              ]}
            >
              Codigo privado
            </Text>
            <Text
              style={[styles.secretCode, { color: theme.colors.onSurface }]}
            >
              {accessCode}
            </Text>

            <View style={styles.secretActions}>
              <Button
                mode="outlined"
                onPress={() => {
                  void handleCopyValue(
                    accessCode,
                    "Codigo de acceso copiado.",
                  );
                }}
                style={styles.secretActionButton}
              >
                Copiar codigo
              </Button>
              <Button
                mode="outlined"
                onPress={() => {
                  void handleCopyValue(
                    buildTournamentInviteMessage(tournament),
                    "Invitacion copiada.",
                  );
                }}
                style={styles.secretActionButton}
              >
                Copiar invitacion
              </Button>
            </View>
          </View>
        ) : null}
      </Pressable>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
            progressBackgroundColor={theme.colors.surface}
          />
        }
      >
        {kind === "owned" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Crear y organizar torneos"
            onPress={() => router.push(appRoutes.tournamentCreate)}
            style={({ pressed }) => [
              styles.organizeCard,
              { opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <View style={styles.organizeCopy}>
              <Text style={styles.organizeTitle}>Organiza</Text>
              <Text style={styles.organizeSubtitle}>
                Crea y organiza torneos
              </Text>
            </View>
            <MaterialCommunityIcons name="plus" size={42} color="#ffffff" />
          </Pressable>
        ) : null}
        {kind === "explore" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Entrar con codigo de acceso"
            onPress={handleOpenPrivateJoinDialog}
            style={({ pressed }) => [
              styles.joinCard,
              { backgroundColor: theme.colors.surfaceVariant },
              { opacity: pressed ? 0.88 : 1 },
            ]}
          >
            <View style={styles.joinCardCopy}>
              <Text style={[styles.joinCardTitle, { color: theme.colors.primary }]}>
                Unete
              </Text>
              <Text
                style={[
                  styles.joinCardSubtitle,
                  { color: theme.colors.primary },
                ]}
              >
                Entra con un codigo de acceso aqui.
              </Text>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={42}
              color={theme.colors.primary}
            />
          </Pressable>
        ) : null}
        <View style={styles.panel}>
          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
          ) : errorMessage ? (
            <View style={styles.emptyBox}>
              <Text
                style={[styles.emptyTitle, { color: theme.colors.onSurface }]}
              >
                No pudimos cargar los torneos
              </Text>
              <Text
                style={[
                  styles.emptyText,
                  { color: theme.colors.onSurfaceVariant },
                ]}
              >
                {errorMessage}
              </Text>
            </View>
          ) : visibleRows.length ? (
            <View style={styles.cardList}>
              {visibleRows.map((tournament, index) =>
                renderTournamentCard(tournament, index),
              )}
            </View>
          ) : (
            <View style={styles.emptyBox}>
              <Text
                style={[styles.emptyTitle, { color: theme.colors.onSurface }]}
              >
                {sectionCopy.emptyTitle}
              </Text>
              <Text
                style={[
                  styles.emptyText,
                  { color: theme.colors.onSurfaceVariant },
                ]}
              >
                {sectionCopy.emptyText}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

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
              Escribe el codigo de acceso del torneo privado para unirte.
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
    padding: 16,
    paddingBottom: 140,
  },
  organizeCard: {
    minHeight: 154,
    borderRadius: 28,
    backgroundColor: "#76abae",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 18,
    paddingHorizontal: 22,
    paddingVertical: 24,
    marginBottom: 16,
  },
  organizeCopy: {
    flex: 1,
    gap: 12,
  },
  organizeTitle: {
    color: "#ffffff",
    fontSize: 26,
    lineHeight: 32,
    fontWeight: "800",
  },
  organizeSubtitle: {
    color: "#ffffff",
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "500",
  },
  joinCard: {
    minHeight: 154,
    borderRadius: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 18,
    paddingHorizontal: 22,
    paddingVertical: 24,
    marginBottom: 16,
  },
  joinCardCopy: {
    flex: 1,
    gap: 12,
  },
  joinCardTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: "800",
  },
  joinCardSubtitle: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: "500",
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
  panel: {
    paddingVertical: 8,
    gap: 18,
  },
  loadingBox: {
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBox: {
    minHeight: 240,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    paddingHorizontal: 12,
  },
  emptyTitle: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "800",
    textAlign: "center",
  },
  emptyText: {
    fontSize: 15,
    lineHeight: 24,
    textAlign: "center",
  },
  cardList: {
    gap: 14,
  },
  ownedTournamentRow: {
    minHeight: 92,
    borderBottomWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 16,
  },
  ownedTournamentRowPressed: {
    opacity: 0.76,
  },
  ownedTournamentCopy: {
    flex: 1,
    gap: 6,
  },
  ownedTournamentTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "800",
  },
  ownedTournamentDescription: {
    fontSize: 15,
    lineHeight: 22,
  },
  tournamentCard: {
    paddingVertical: 14,
    gap: 14,
    borderBottomWidth: 1,
  },
  genericTournamentPressed: {
    opacity: 0.78,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  cardHeaderCopy: {
    flex: 1,
    gap: 8,
  },
  cardEyebrow: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  cardTitle: {
    fontSize: 18,
    lineHeight: 25,
    fontWeight: "800",
  },
  badgeColumn: {
    alignItems: "flex-end",
    gap: 8,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  badgeLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
  },
  cardDescription: {
    fontSize: 15,
    lineHeight: 22,
  },
  metaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  metaCard: {
    width: "48%",
    paddingVertical: 8,
    gap: 4,
  },
  metaCardLeft: {
    paddingRight: 8,
  },
  metaCardRight: {
    paddingLeft: 8,
  },
  metaLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  metaValue: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  secretBox: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 10,
  },
  secretLabel: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "700",
  },
  secretCode: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "800",
  },
  secretActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  secretActionButton: {
    borderRadius: 14,
  },
});
