import { useNavigation } from "@react-navigation/native";
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  ActivityIndicator,
  Button,
  Menu,
  Text,
  TextInput,
} from "react-native-paper";

import { useAppTheme } from "@/constants/theme";
import { useAuth } from "@/context/AuthProvider";
import AuthRequiredPage from "@/pages/AuthRequiredPage";
import { appRoutes, buildTournamentGameRoute } from "@/routes";
import { apiClient, type ApiError, type SessionUser } from "@/services";

function isUserEnrolled(
  tournament: TournamentRecord | null,
  participants: ParticipantRecord[],
  user: SessionUser | null,
) {
  if (tournament?.inscrito === true) return true;

  const currentUserId = toText(user?.sub || user?.id);
  if (!currentUserId) return false;

  return participants.some((participant) => {
    const participantId = toText(
      participant.usuarioId || participant.userId || participant.id || participant._id,
    );
    return participantId === currentUserId;
  });
}

type TournamentRecord = Record<string, unknown>;
type ParticipantRecord = Record<string, unknown>;
type RankingRecord = Record<string, unknown>;
type TournamentDetailTabKey = "players" | "results";

type TournamentDetailRoute = {
  key: TournamentDetailTabKey;
  title: string;
};

type BaseSceneProps = {
  loading: boolean;
  errorMessage: string;
};

const TOURNAMENT_TIME_ZONE = "America/Bogota";
const TOURNAMENT_UTC_OFFSET = "-05:00";
const detailRoutes: TournamentDetailRoute[] = [
  { key: "players", title: "Jugadores inscritos" },
  { key: "results", title: "Resultados del torneo" },
];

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

function toRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function getStringCandidate(
  source: Record<string, unknown> | null,
  keys: string[],
) {
  if (!source) return "";

  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }

  return "";
}

function getJoinedName(
  source: Record<string, unknown> | null,
  firstNameKeys: string[],
  lastNameKeys: string[],
) {
  if (!source) return "";

  const firstName = getStringCandidate(source, firstNameKeys);
  const lastName = getStringCandidate(source, lastNameKeys);
  return `${firstName} ${lastName}`.trim();
}

function getPersonDisplayName(record: Record<string, unknown> | null) {
  const nestedSources = [
    toRecord(record?.user),
    toRecord(record?.usuario),
    toRecord(record?.participant),
    toRecord(record?.participante),
    toRecord(record?.profile),
    toRecord(record?.perfil),
  ];

  const keys = [
    "name",
    "nombre",
    "displayName",
    "username",
    "userName",
    "nombreUsuario",
    "usuarioNombre",
    "fullName",
    "nombreCompleto",
  ];

  const firstNameKeys = ["firstName", "nombre", "givenName", "nombres"];
  const lastNameKeys = ["lastName", "apellido", "familyName", "apellidos"];

  for (const source of [record, ...nestedSources]) {
    const directName =
      getStringCandidate(source, keys) ||
      getJoinedName(source, firstNameKeys, lastNameKeys);

    if (directName) return directName;

    const email = getStringCandidate(source, ["email"]);
    if (email) {
      return email.split("@")[0] || email;
    }
  }

  const rawId =
    record?._id ??
    record?.id ??
    record?.usuarioId ??
    record?.userId ??
    nestedSources[0]?._id ??
    nestedSources[0]?.id;

  return rawId ? `Jugador#${String(rawId).slice(-4)}` : "Jugador";
}

function normalizeTournamentType(value: unknown) {
  return toText(value).toUpperCase() === "PVP" ? "PVP" : "SERIE";
}

function resolveSerieVersion(configuracion: unknown) {
  const config = toRecord(configuracion) ?? {};
  return Number(config.serieVersion) === 2 ? 2 : 1;
}

function formatTournamentModeLabel(tournament: TournamentRecord | null) {
  const normalizedType = normalizeTournamentType(tournament?.tipo);
  if (normalizedType === "PVP") return "PvP por brackets";

  return resolveSerieVersion(tournament?.configuracion) === 2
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

function canManageTournament(
  tournament: TournamentRecord | null,
  user: SessionUser | null,
) {
  const ownerId = toText(tournament?.creadorId);
  if (!ownerId) return false;

  return [user?.id, user?.sub]
    .map((value) => toText(value))
    .filter(Boolean)
    .includes(ownerId);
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

function getTournamentVisibilityLabel(tournament: TournamentRecord | null) {
  return tournament?.esPublico === false ? "Privado" : "Publico";
}

function getTournamentOwnerLabel(
  tournament: TournamentRecord | null,
  user: SessionUser | null,
) {
  const ownerName = toText(tournament?.creadorNombre);
  if (ownerName) return ownerName;
  if (canManageTournament(tournament, user)) return toText(user?.name) || "Tu";
  return toText(tournament?.creadorId) || "Sin creador";
}

function getTournamentDescription(tournament: TournamentRecord | null) {
  return toText(tournament?.descripcion) || "Sin descripcion.";
}

function capitalizeWords(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

function getTournamentRecurrenceLabel(value: unknown) {
  const normalized = toText(value).toUpperCase();
  if (!normalized || normalized === "NINGUNA" || normalized === "NONE") {
    return "Sin recurrencia";
  }
  if (normalized === "DIARIA" || normalized === "DAILY") return "Diaria";
  if (normalized === "SEMANAL" || normalized === "WEEKLY") return "Semanal";
  if (normalized === "MENSUAL" || normalized === "MONTHLY") return "Mensual";

  return capitalizeWords(normalized.replace(/_/g, " "));
}

function buildTournamentInviteMessage(tournament: TournamentRecord | null) {
  const tournamentName = toText(tournament?.nombre) || "tu torneo";
  const accessCode = toText(tournament?.codigoAcceso);

  if (!accessCode) return tournamentName;
  return `Unete a ${tournamentName} con el codigo ${accessCode}.`;
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

function shouldTryPublicFallback(error: unknown) {
  const status = (error as ApiError | null)?.status;
  return status === 401 || status === 403 || status === 404;
}

async function loadProtectedOrPublic<T>(
  privateLoader: () => Promise<T>,
  publicLoader?: () => Promise<T>,
) {
  try {
    return await privateLoader();
  } catch (error) {
    if (!publicLoader || !shouldTryPublicFallback(error)) {
      throw error;
    }

    return publicLoader();
  }
}

function extractTournamentRecord(
  payload: unknown,
  depth = 0,
): TournamentRecord | null {
  if (depth > 4) return null;

  const record = toRecord(payload);
  if (!record) return null;

  if (
    toText(record._id) ||
    toText(record.id) ||
    toText(record.nombre) ||
    toText(record.name)
  ) {
    return record;
  }

  const nestedKeys = ["tournament", "torneo", "data", "result", "payload"];
  for (const key of nestedKeys) {
    const nested = extractTournamentRecord(record[key], depth + 1);
    if (nested) return nested;
  }

  return record;
}

function extractRecordArray(
  payload: unknown,
  preferredKeys: string[] = [],
  depth = 0,
): Record<string, unknown>[] {
  if (depth > 4) return [];

  if (Array.isArray(payload)) {
    return payload.filter((item) => Boolean(toRecord(item))) as Record<
      string,
      unknown
    >[];
  }

  const record = toRecord(payload);
  if (!record) return [];

  const candidateKeys = [
    ...preferredKeys,
    "items",
    "rows",
    "data",
    "result",
    "payload",
    "participants",
    "participantes",
    "ranking",
    "results",
  ];

  for (const key of candidateKeys) {
    if (Array.isArray(record[key])) {
      return record[key].filter((item) => Boolean(toRecord(item))) as Record<
        string,
        unknown
      >[];
    }

    const rows = extractRecordArray(record[key], [], depth + 1);
    if (rows.length) return rows;
  }

  for (const value of Object.values(record)) {
    const rows = extractRecordArray(value, [], depth + 1);
    if (rows.length) return rows;
  }

  return [];
}

function getParticipantJoinedLabel(participant: ParticipantRecord) {
  const candidates = [
    participant.fechaUnion,
    participant.fechaInscripcion,
    participant.joinedAt,
    participant.createdAt,
    participant.fechaCreacion,
    toRecord(participant.usuario)?.createdAt,
    toRecord(participant.user)?.createdAt,
  ];

  for (const candidate of candidates) {
    const formatted = formatTournamentDate(candidate);
    if (formatted !== "Sin definir") {
      return formatted;
    }
  }

  return "Sin definir";
}

function getRankingPosition(item: RankingRecord) {
  const position =
    toNumber(item.posicion) ??
    toNumber(item.position) ??
    toNumber(item.rank) ??
    toNumber(item.puesto);

  return position === null || position <= 0 ? null : position;
}

function getRankingScore(item: RankingRecord) {
  return (
    toNumber(item.puntaje) ??
    toNumber(item.score) ??
    toNumber(item.totalScore) ??
    toNumber(item.miPuntaje)
  );
}

function sortRankingRows(rows: RankingRecord[]) {
  return [...rows].sort((left, right) => {
    const leftPosition = getRankingPosition(left);
    const rightPosition = getRankingPosition(right);

    if (leftPosition !== null && rightPosition !== null) {
      return leftPosition - rightPosition;
    }

    const leftScore = getRankingScore(left) ?? -1;
    const rightScore = getRankingScore(right) ?? -1;
    return rightScore - leftScore;
  });
}

function ResultsScene({
  rows,
  loading,
  errorMessage,
}: BaseSceneProps & { rows: RankingRecord[] }) {
  const theme = useAppTheme();

  return (
    <View
      style={[
        styles.sectionPanel,
        {
          backgroundColor: theme.dark
            ? theme.colors.elevation.level2
            : theme.colors.surface,
        },
      ]}
    >
      <View style={styles.sectionHeader}>
        <View style={styles.sectionHeaderCopy}>
          <Text style={[styles.sectionEyebrow, { color: theme.colors.primary }]}>
            Ranking
          </Text>
          <Text style={[styles.sectionTitle, { color: theme.colors.onSurface }]}>
            Resultados del torneo
          </Text>
        </View>
        <Text style={[styles.sectionCount, { color: theme.colors.onSurface }]}>
          {rows.length}
        </Text>
      </View>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
        </View>
      ) : errorMessage ? (
        <View style={styles.emptyBox}>
          <Text style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>
            No se pudo cargar el ranking
          </Text>
          <Text
            style={[styles.emptyBody, { color: theme.colors.onSurfaceVariant }]}
          >
            {errorMessage}
          </Text>
        </View>
      ) : rows.length ? (
        <View style={styles.resultsList}>
          {rows.map((item, index) => {
            const key =
              toText(item._id) ||
              toText(item.id) ||
              `${getPersonDisplayName(item)}-${index}`;
            const position = getRankingPosition(item);
            const score = getRankingScore(item);

            return (
              <View
                key={key}
                style={[
                  styles.resultRow,
                  { borderTopColor: theme.colors.outline + "44" },
                ]}
              >
                <View
                  style={[
                    styles.resultPosition,
                    { backgroundColor: theme.colors.primary + "22" },
                  ]}
                >
                  <Text
                    style={[
                      styles.resultPositionLabel,
                      { color: theme.colors.onSurface },
                    ]}
                  >
                    {position ? `#${position}` : "--"}
                  </Text>
                </View>
                <View style={styles.resultCopy}>
                  <Text
                    style={[styles.resultName, { color: theme.colors.onSurface }]}
                  >
                    {getPersonDisplayName(item)}
                  </Text>
                  <Text
                    style={[
                      styles.resultMeta,
                      { color: theme.colors.onSurfaceVariant },
                    ]}
                  >
                    {score === null ? "Sin puntaje registrado" : `Puntaje: ${score}`}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.emptyBox}>
          <Text style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>
            No hay resultados todavia
          </Text>
          <Text
            style={[styles.emptyBody, { color: theme.colors.onSurfaceVariant }]}
          >
            El ranking aparecera automaticamente cuando se registren puntajes.
          </Text>
        </View>
      )}
    </View>
  );
}

function PlayersScene({
  rows,
  loading,
  errorMessage,
}: BaseSceneProps & { rows: ParticipantRecord[] }) {
  const theme = useAppTheme();

  return (
    <View
      style={[
        styles.sectionPanel,
        {
          backgroundColor: theme.dark
            ? theme.colors.elevation.level2
            : theme.colors.surface,
        },
      ]}
    >
      <View style={styles.sectionHeader}>
        <View style={styles.sectionHeaderCopy}>
          <Text style={[styles.sectionEyebrow, { color: theme.colors.primary }]}>
            Participantes
          </Text>
          <Text style={[styles.sectionTitle, { color: theme.colors.onSurface }]}>
            Jugadores inscritos
          </Text>
        </View>
        <Text style={[styles.sectionCount, { color: theme.colors.onSurface }]}>
          {rows.length}
        </Text>
      </View>

      {loading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color={theme.colors.primary} />
        </View>
      ) : errorMessage ? (
        <View style={styles.emptyBox}>
          <Text style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>
            No se pudieron cargar los inscritos
          </Text>
          <Text
            style={[styles.emptyBody, { color: theme.colors.onSurfaceVariant }]}
          >
            {errorMessage}
          </Text>
        </View>
      ) : rows.length ? (
        <View style={styles.playersTable}>
          <View
            style={[
              styles.playersHeaderRow,
              { borderBottomColor: theme.colors.outline + "44" },
            ]}
          >
            <Text
              style={[
                styles.playersHeaderLabel,
                { color: theme.colors.onSurfaceVariant },
              ]}
            >
              Usuario
            </Text>
            <Text
              style={[
                styles.playersHeaderLabel,
                { color: theme.colors.onSurfaceVariant },
              ]}
            >
              Fecha de union
            </Text>
          </View>

          {rows.map((participant, index) => {
            const key =
              toText(participant._id) ||
              toText(participant.id) ||
              `${getPersonDisplayName(participant)}-${index}`;

            return (
              <View
                key={key}
                style={[
                  styles.playersRow,
                  { borderTopColor: theme.colors.outline + "30" },
                ]}
              >
                <Text
                  style={[styles.playersName, { color: theme.colors.onSurface }]}
                >
                  {getPersonDisplayName(participant)}
                </Text>
                <Text
                  style={[
                    styles.playersJoinedAt,
                    { color: theme.colors.onSurfaceVariant },
                  ]}
                >
                  {getParticipantJoinedLabel(participant)}
                </Text>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.emptyBox}>
          <Text style={[styles.emptyTitle, { color: theme.colors.onSurface }]}>
            No hay jugadores inscritos todavia
          </Text>
          <Text
            style={[styles.emptyBody, { color: theme.colors.onSurfaceVariant }]}
          >
            Cuando alguien se una al torneo, aparecera aqui.
          </Text>
        </View>
      )}
    </View>
  );
}

export default function TournamentDetailPage() {
  const router = useRouter();
  const navigation = useNavigation();
  const theme = useAppTheme();
  const { isAuthenticated, accessToken, user } = useAuth();
  const params = useLocalSearchParams<{ tournamentId?: string | string[] }>();
  const rawTournamentId = params.tournamentId;
  const tournamentId = Array.isArray(rawTournamentId)
    ? rawTournamentId[0] ?? ""
    : rawTournamentId ?? "";
  const normalizedTournamentId = String(tournamentId).trim();

  const [tabIndex, setTabIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionsMenuVisible, setActionsMenuVisible] = useState(false);
  const [joinBusy, setJoinBusy] = useState(false);
  const [playBusy, setPlayBusy] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [screenError, setScreenError] = useState("");
  const [participantsError, setParticipantsError] = useState("");
  const [rankingError, setRankingError] = useState("");
  const [tournament, setTournament] = useState<TournamentRecord | null>(null);
  const [participants, setParticipants] = useState<ParticipantRecord[]>([]);
  const [ranking, setRanking] = useState<RankingRecord[]>([]);

  const sortedRanking = useMemo(() => sortRankingRows(ranking), [ranking]);

  const isOwner = canManageTournament(tournament, user);
  const isParticipant = isUserEnrolled(tournament, participants, user);
  const currentState = toText(tournament?.estado).toUpperCase();
  const isClosedState = currentState === "FINALIZADO" || currentState === "CANCELADO";
  const isActiveState = currentState === "ACTIVO" || currentState === "PROGRAMADO";
  const canPlayTournament = isParticipant && isActiveState;

  useEffect(() => {
    navigation.setOptions({
      title: toText(tournament?.nombre) || "Torneo",
    });
  }, [navigation, tournament]);

  const loadTournamentData = useCallback(
    async (options: { silent?: boolean } = {}) => {
      if (!normalizedTournamentId) {
        setScreenError("No encontramos el identificador de este torneo.");
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (!accessToken) {
        setScreenError("No hay una sesion activa para abrir este torneo.");
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (!options.silent) {
        setLoading(true);
      }

      setScreenError("");

      try {
        const tournamentPayload = await loadProtectedOrPublic(
          () => apiClient.getTournament(normalizedTournamentId, accessToken),
          () => apiClient.getPublicTournament(normalizedTournamentId),
        );

        const nextTournament =
          extractTournamentRecord(tournamentPayload) ??
          ({
            _id: normalizedTournamentId,
          } as TournamentRecord);
        const canUsePublicCollections = nextTournament.esPublico !== false;

        setTournament(nextTournament);

        const [participantsResult, rankingResult] = await Promise.allSettled([
          loadProtectedOrPublic(
            () =>
              apiClient.getTournamentParticipants(
                normalizedTournamentId,
                accessToken,
              ),
            canUsePublicCollections
              ? () =>
                apiClient.getPublicTournamentParticipants(
                  normalizedTournamentId,
                )
              : undefined,
          ),
          loadProtectedOrPublic(
            () =>
              apiClient.getTournamentRanking(normalizedTournamentId, accessToken),
            canUsePublicCollections
              ? () => apiClient.getPublicTournamentRanking(normalizedTournamentId)
              : undefined,
          ),
        ]);

        if (participantsResult.status === "fulfilled") {
          setParticipants(
            extractRecordArray(participantsResult.value, [
              "participantes",
              "participants",
            ]),
          );
          setParticipantsError("");
        } else {
          setParticipantsError(
            getErrorMessage(
              participantsResult.reason,
              "No se pudieron cargar los participantes.",
            ),
          );
          setParticipants([]);
        }

        if (rankingResult.status === "fulfilled") {
          setRanking(
            extractRecordArray(rankingResult.value, ["ranking", "results"]),
          );
          setRankingError("");
        } else {
          setRankingError(
            getErrorMessage(
              rankingResult.reason,
              "No se pudieron cargar los resultados.",
            ),
          );
          setRanking([]);
        }
      } catch (error) {
        setScreenError(
          getErrorMessage(error, "No se pudo abrir la informacion del torneo."),
        );
        setTournament((current) => current);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, normalizedTournamentId],
  );

  useEffect(() => {
    void loadTournamentData();
  }, [loadTournamentData]);

  function handleRefresh() {
    setRefreshing(true);
    void loadTournamentData({ silent: true });
  }

  async function handleCopyValue(value: string, successMessage: string) {
    if (!value.trim()) {
      Alert.alert("Sin contenido", "No habia informacion para copiar.");
      return;
    }

    await Clipboard.setStringAsync(value);
    Alert.alert("Copiado", successMessage);
  }

  async function handleOpenTournamentInWeb() {
    const tournamentId =
      toText(tournament?._id) ||
      toText(tournament?.id) ||
      normalizedTournamentId;

    if (!tournamentId) {
      Alert.alert(
        "Torneo no disponible",
        "No encontramos el identificador de este torneo.",
      );
      return;
    }

    const url = `https://cerebro.uninorte.edu.co/torneos/${encodeURIComponent(tournamentId)}`;

    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        "No se pudo abrir el torneo",
        "Intenta de nuevo en unos segundos.",
      );
    }
  }

  async function handleJoinTournament() {
    if (!accessToken || !normalizedTournamentId) return;

    setJoinBusy(true);
    setScreenError("");

    try {
      const requiresCode =
        tournament?.esPublico === false && !joinCode.trim();
      const payload =
        requiresCode || joinCode.trim()
          ? { codigoAcceso: joinCode.trim() || toText(tournament?.codigoAcceso) }
          : {};

      await apiClient.joinTournament(normalizedTournamentId, payload, accessToken);
      Alert.alert("Inscrito", "Te uniste al torneo correctamente.");
      setJoinCode("");
      await loadTournamentData({ silent: true });
    } catch (error) {
      Alert.alert(
        "No fue posible inscribirse",
        getErrorMessage(error, "No se pudo completar la inscripcion."),
      );
    } finally {
      setJoinBusy(false);
    }
  }

  async function handlePlayTournament() {
    if (!accessToken || !normalizedTournamentId) return;

    setPlayBusy(true);
    setScreenError("");

    try {
      router.replace(buildTournamentGameRoute(normalizedTournamentId));
    } catch (error) {
      Alert.alert(
        "No fue posible iniciar",
        getErrorMessage(error, "No se pudo iniciar la sesion de juego."),
      );
    } finally {
      setPlayBusy(false);
    }
  }

  function renderActiveSection() {
    if (detailRoutes[tabIndex]?.key === "players") {
      return (
        <PlayersScene
          rows={participants}
          loading={loading}
          errorMessage={participantsError}
        />
      );
    }

    return (
      <ResultsScene
        rows={sortedRanking}
        loading={loading}
        errorMessage={rankingError}
      />
    );
  }

  if (!isAuthenticated) {
    return (
      <AuthRequiredPage
        title="Debes iniciar sesion para ver este torneo."
        subtitle="Crea tu cuenta o inicia sesion para acceder al detalle del torneo."
      />
    );
  }

  if (loading && !tournament) {
    return (
      <View
        style={[
          styles.loadingScreen,
          { backgroundColor: theme.colors.background },
        ]}
      >
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (!tournament) {
    return (
      <View style={[styles.errorScreen, { backgroundColor: theme.colors.background }]}>
        <View
          style={[
            styles.errorPanel,
            {
              backgroundColor: theme.dark
                ? theme.colors.elevation.level2
                : theme.colors.surface,
            },
          ]}
        >
          <Text style={[styles.errorTitle, { color: theme.colors.onSurface }]}>
            No pudimos abrir el torneo
          </Text>
          <Text
            style={[styles.errorBody, { color: theme.colors.onSurfaceVariant }]}
          >
            {screenError || "Este torneo no esta disponible en este momento."}
          </Text>
          <Button mode="contained" onPress={() => void loadTournamentData()}>
            Reintentar
          </Button>
          <Button mode="text" onPress={() => router.replace(appRoutes.home)}>
            Volver al inicio
          </Button>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.pageContent}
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
        <View style={styles.topSection}>
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: "transparent",
              },
            ]}
          >
            <View style={styles.heroMain}>
              <Text style={[styles.heroTitle, { color: theme.colors.onSurface }]}>
                {toText(tournament.nombre) || "Torneo sin nombre"}
              </Text>
              <Text
                style={[
                  styles.heroDescription,
                  { color: theme.colors.onSurfaceVariant },
                ]}
              >
                {getTournamentDescription(tournament)}
              </Text>
              <View
                style={[
                  styles.heroChip,
                  {
                    backgroundColor: theme.colors.surfaceVariant,
                    borderColor: theme.colors.outline + "55",
                  },
                ]}
              >
                <Text
                  style={[styles.heroChipLabel, { color: theme.colors.onSurface }]}
                >
                  {formatTournamentState(tournament.estado)}
                </Text>
              </View>

              <Text
                style={[styles.heroSummaryLabel, { color: theme.colors.primary }]}
              >
                Resumen
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.detailRail}
              >
                {[
                  {
                    key: "creador",
                    label: `Creador: ${getTournamentOwnerLabel(tournament, user)}`,
                    tone: "detail" as const,
                  },
                  {
                    key: "inicio",
                    label: `Inicio: ${formatTournamentDate(tournament.fechaInicio)}`,
                    tone: "detail" as const,
                  },
                  {
                    key: "fin",
                    label: `Fin: ${formatTournamentDate(tournament.fechaFin)}`,
                    tone: "detail" as const,
                  },
                  {
                    key: "recurrencia",
                    label: `Recurrencia: ${getTournamentRecurrenceLabel(tournament.recurrencia)}`,
                    tone: "detail" as const,
                  },
                  {
                    key: "visibilidad",
                    label: getTournamentVisibilityLabel(tournament),
                    tone: "summary" as const,
                  },
                  {
                    key: "modo",
                    label: formatTournamentModeLabel(tournament),
                    tone: "summary" as const,
                  },
                ].map((item) => (
                  <View
                    key={item.key}
                    style={[
                      item.tone === "summary"
                        ? styles.heroChip
                        : styles.detailRailChip,
                      {
                        backgroundColor:
                          item.tone === "summary"
                            ? theme.colors.surfaceVariant
                            : theme.colors.background,
                        borderColor: theme.colors.outline + "55",
                      },
                    ]}
                  >
                    <Text
                      style={[
                        item.tone === "summary"
                          ? styles.heroChipLabel
                          : styles.detailRailChipLabel,
                        { color: theme.colors.onSurface },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          </View>

          {screenError ? (
            <View
              style={[
                styles.warningBanner,
                { backgroundColor: theme.colors.primary + "15" },
              ]}
            >
              <Text style={[styles.warningBannerText, { color: theme.colors.onSurface }]}>
                {screenError}
              </Text>
            </View>
          ) : null}
        </View>

        {!isParticipant && !isClosedState && tournament?.esPublico === false && !isOwner ? (
          <View style={[styles.joinCodeBox, { backgroundColor: theme.dark ? theme.colors.elevation.level2 : theme.colors.surface }]}>
            <Text style={[styles.joinCodeLabel, { color: theme.colors.onSurfaceVariant }]}>
              Codigo de acceso
            </Text>
            <TextInput
              mode="outlined"
              value={joinCode}
              onChangeText={setJoinCode}
              placeholder="Ingresa el codigo"
              disabled={joinBusy}
              autoCapitalize="characters"
              style={styles.joinCodeInput}
            />
            <Text style={[styles.joinCodeHint, { color: theme.colors.onSurfaceVariant }]}>
              Pide al creador el codigo o el enlace de invitacion para poder unirte.
            </Text>
          </View>
        ) : null}

        <View style={styles.actionsRow}>
          {canPlayTournament ? (
            <Button
              mode="contained"
              onPress={() => void handlePlayTournament()}
              loading={playBusy}
              disabled={playBusy}
              contentStyle={styles.playButtonContent}
              style={[
                styles.playButton,
                { backgroundColor: theme.colors.primary },
              ]}
              labelStyle={[
                styles.playButtonLabel,
                { color: theme.colors.onPrimary },
              ]}
            >
              {playBusy ? "Iniciando..." : "Jugar"}
            </Button>
          ) : isParticipant ? (
            <Button
              mode="contained"
              onPress={undefined}
              contentStyle={styles.playButtonContent}
              style={[
                styles.playButton,
                { backgroundColor: theme.colors.surfaceVariant },
              ]}
              labelStyle={[
                styles.playButtonLabel,
                { color: theme.colors.onSurface },
              ]}
            >
              {isClosedState ? "Torneo finalizado" : "Ya estas inscrito"}
            </Button>
          ) : isClosedState ? (
            <Button
              mode="contained"
              onPress={undefined}
              contentStyle={styles.playButtonContent}
              style={[
                styles.playButton,
                { backgroundColor: theme.colors.surfaceVariant },
              ]}
              labelStyle={[
                styles.playButtonLabel,
                { color: theme.colors.onSurface },
              ]}
            >
              Inscripciones cerradas
            </Button>
          ) : (
            <Button
              mode="contained"
              onPress={() => void handleJoinTournament()}
              loading={joinBusy}
              disabled={joinBusy}
              contentStyle={styles.playButtonContent}
              style={[
                styles.playButton,
                { backgroundColor: theme.colors.primary },
              ]}
              labelStyle={[
                styles.playButtonLabel,
                { color: theme.colors.onPrimary },
              ]}
            >
              {joinBusy ? "Inscribiendo..." : "Inscribirse"}
            </Button>
          )}

          <Menu
            visible={actionsMenuVisible}
            onDismiss={() => setActionsMenuVisible(false)}
            anchor={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Abrir acciones del torneo"
                onPress={() => setActionsMenuVisible(true)}
                style={({ pressed }) => [
                  styles.actionsMenuTrigger,
                  {
                    backgroundColor: theme.colors.surfaceVariant,
                    borderColor: theme.colors.outline + "55",
                  },
                  pressed ? styles.actionsMenuTriggerPressed : null,
                ]}
              >
                <Text
                  style={[styles.actionsMenuTriggerLabel, { color: theme.colors.onSurface }]}
                >
                  ...
                </Text>
              </Pressable>
            }
            contentStyle={[
              styles.actionsMenuContent,
              { backgroundColor: theme.colors.surface },
            ]}
          >
            <Menu.Item
              onPress={() => {
                setActionsMenuVisible(false);
                void handleOpenTournamentInWeb();
              }}
              title="Gestionar torneo"
            />
            <Menu.Item
              onPress={() => {
                setActionsMenuVisible(false);
                void handleCopyValue(
                  toText(tournament?.codigoAcceso),
                  "Codigo de acceso copiado.",
                );
              }}
              title="Copiar codigo"
            />
            <Menu.Item
              onPress={() => {
                setActionsMenuVisible(false);
                void handleCopyValue(
                  buildTournamentInviteMessage(tournament),
                  "Invitacion copiada.",
                );
              }}
              title="Copiar invitacion"
            />
          </Menu>
        </View>

        <View style={styles.tabsWrap}>
          <View
            style={[
              styles.tabsBar,
              {
                backgroundColor: theme.colors.background,
                borderBottomColor: theme.colors.outline + "88",
              },
            ]}
          >
            {detailRoutes.map((route, index) => {
              const focused = index === tabIndex;

              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="button"
                  accessibilityLabel={route.title}
                  onPress={() => setTabIndex(index)}
                  style={[
                    styles.tabButton,
                    focused
                      ? {
                        borderBottomColor: theme.colors.primary,
                        borderBottomWidth: 3,
                      }
                      : null,
                  ]}
                >
                  <Text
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
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {renderActiveSection()}
        </View>
      </ScrollView>

    </View>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  errorScreen: {
    flex: 1,
    padding: 16,
    justifyContent: "center",
  },
  errorPanel: {
    borderRadius: 28,
    padding: 22,
    gap: 12,
  },
  errorTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "800",
  },
  errorBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  screen: {
    flex: 1,
  },
  pageContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 140,
    gap: 18,
  },
  topSection: {
    gap: 10,
  },
  joinCodeBox: {
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  joinCodeLabel: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "600",
  },
  joinCodeInput: {
    minHeight: 48,
  },
  joinCodeHint: {
    fontSize: 13,
    lineHeight: 18,
  },
  heroCard: {
    borderRadius: 30,
    padding: 0,
    gap: 18,
  },
  heroMain: {
    flex: 1,
    gap: 14,
  },
  heroTitle: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
  },
  heroDescription: {
    fontSize: 16,
    lineHeight: 24,
  },
  heroSummaryLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
    letterSpacing: 1.3,
    textTransform: "uppercase",
  },
  detailRail: {
    flexDirection: "row",
    gap: 10,
    paddingRight: 16,
  },
  heroChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  heroChip: {
    alignSelf: "flex-start",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  heroChipLabel: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "800",
  },
  detailRailChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  detailRailChipLabel: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "800",
  },
  warningBanner: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  warningBannerText: {
    fontSize: 14,
    lineHeight: 20,
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  playButton: {
    flex: 1,
    borderRadius: 18,
  },
  playButtonContent: {
    minHeight: 56,
  },
  playButtonLabel: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "700",
  },
  actionsMenuTrigger: {
    minWidth: 56,
    minHeight: 56,
    borderWidth: 1,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  actionsMenuTriggerLabel: {
    fontSize: 28,
    lineHeight: 28,
    fontWeight: "800",
    marginTop: -8,
  },
  actionsMenuTriggerPressed: {
    opacity: 0.72,
  },
  actionsMenuContent: {
    borderRadius: 18,
  },
  tabsWrap: {
    gap: 16,
  },
  tabsBar: {
    flexDirection: "row",
    elevation: 0,
    shadowOpacity: 0,
    borderBottomWidth: 1,
    overflow: "hidden",
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 14,
  },
  tabLabel: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "800",
    textTransform: "none",
    textAlign: "center",
  },
  sectionPanel: {
    borderRadius: 28,
    padding: 18,
    gap: 18,
    overflow: "hidden",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  sectionHeaderCopy: {
    flex: 1,
    gap: 6,
  },
  sectionEyebrow: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  sectionTitle: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: "800",
  },
  sectionCount: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
  },
  loadingBox: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyBox: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 10,
  },
  emptyTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "800",
    textAlign: "center",
  },
  emptyBody: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  playersTable: {
    gap: 2,
    width: "100%",
  },
  playersHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderBottomWidth: 1,
    paddingBottom: 10,
  },
  playersHeaderLabel: {
    width: "48%",
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "700",
  },
  playersRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 14,
    width: "100%",
  },
  playersName: {
    width: "48%",
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
    flexShrink: 1,
  },
  playersJoinedAt: {
    width: "48%",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "right",
    flexShrink: 1,
  },
  resultsList: {
    gap: 2,
    width: "100%",
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 14,
  },
  resultPosition: {
    minWidth: 60,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  resultPositionLabel: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "800",
  },
  resultCopy: {
    flex: 1,
    gap: 2,
  },
  resultName: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
  },
  resultMeta: {
    fontSize: 14,
    lineHeight: 20,
  },
});
