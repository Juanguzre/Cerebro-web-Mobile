import * as Clipboard from "expo-clipboard";
import { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { ActivityIndicator, Button, Text } from "react-native-paper";

import { useAppTheme } from "@/constants/theme";
import { useAuth } from "@/context";
import AuthRequiredPage from "@/pages/AuthRequiredPage";
import { apiClient, type SessionUser } from "@/services";

type TournamentCollectionKind = "joined" | "owned" | "explore";
type TournamentRecord = Record<string, unknown>;

type TournamentCollectionPageProps = {
  kind: TournamentCollectionKind;
};

type SectionCopy = {
  kicker: string;
  title: string;
  emptyTitle: string;
  emptyText: string;
};

const TOURNAMENT_TIME_ZONE = "America/Bogota";
const TOURNAMENT_UTC_OFFSET = "-05:00";

const SECTION_COPY: Record<TournamentCollectionKind, SectionCopy> = {
  joined: {
    kicker: "Inscripciones",
    title: "Torneos donde estas inscrito",
    emptyTitle: "Aun no tienes inscripciones",
    emptyText:
      "Cuando te unas a un torneo activo o programado, aparecera aqui.",
  },
  owned: {
    kicker: "Gestion",
    title: "Torneos propios",
    emptyTitle: "No tienes torneos visibles",
    emptyText:
      "Crea uno nuevo o programa uno para que aparezca en tu panel.",
  },
  explore: {
    kicker: "Explorar",
    title: "Demas torneos",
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

function sortTournaments(rows: TournamentRecord[], user: SessionUser | null) {
  return [...rows].sort((left, right) => {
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
        `Bracket: ${
          bracketMode === "ELIMINACION_SIMPLE"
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
    `Modo: ${
      serieVersion === 2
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
  const theme = useAppTheme();
  const { isAuthenticated, accessToken, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [tournaments, setTournaments] = useState<TournamentRecord[]>([]);
  const sectionCopy = SECTION_COPY[kind];

  useEffect(() => {
    let cancelled = false;

    async function loadTournaments() {
      if (!isAuthenticated || !accessToken) {
        if (!cancelled) {
          setTournaments([]);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setErrorMessage("");

      try {
        const payload = await apiClient.getTournaments(accessToken);
        if (cancelled) return;

        const rows = Array.isArray(payload)
          ? (payload as TournamentRecord[])
          : [];
        setTournaments(sortTournaments(rows, user));
      } catch (error) {
        if (cancelled) return;
        setErrorMessage(
          error instanceof Error && error.message.trim()
            ? error.message
            : "No se pudieron cargar los torneos.",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadTournaments();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, accessToken, user]);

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

  function renderTournamentCard(tournament: TournamentRecord, index: number) {
    const configSummary = getTournamentConfigSummary(tournament);
    const isOwner = canManageTournament(tournament, user);
    const accessCode = toText(tournament.codigoAcceso);
    const cardKey =
      toText(tournament._id) ||
      `${toText(tournament.nombre) || "torneo"}-${index}`;

    return (
      <View
        key={cardKey}
        style={[
          styles.tournamentCard,
          { borderBottomColor: theme.colors.outline + "55" },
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
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.panel}>
          <View style={styles.panelHeader}>
            <View style={styles.panelHeaderCopy}>
              <Text
                style={[styles.panelEyebrow, { color: theme.colors.primary }]}
              >
                {sectionCopy.kicker}
              </Text>
              <Text style={[styles.panelTitle, { color: theme.colors.onSurface }]}>
                {sectionCopy.title}
              </Text>
            </View>
            <Text
              style={[styles.panelCount, { color: theme.colors.primary }]}
            >
              {visibleRows.length}
            </Text>
          </View>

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
  panel: {
    paddingVertical: 8,
    gap: 18,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
  },
  panelHeaderCopy: {
    flex: 1,
    gap: 6,
  },
  panelEyebrow: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "800",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  panelTitle: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: "800",
  },
  panelCount: {
    fontSize: 22,
    lineHeight: 30,
    fontWeight: "800",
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
  tournamentCard: {
    paddingVertical: 14,
    gap: 14,
    borderBottomWidth: 1,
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
