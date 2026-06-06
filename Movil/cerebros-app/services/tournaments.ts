export type TournamentFormType =
  | "SERIE_ASCENDENTE"
  | "SERIE_TIEMPO"
  | "PVP";

export type TournamentState = "BORRADOR" | "PROGRAMADO" | "ACTIVO";

type TournamentPayloadType = "SERIE" | "PVP";

type DateParseKind = "schedule" | "system";

type TournamentDateOptions = {
  kind?: DateParseKind;
};

export const tournamentFormTypeOptions = [
  { value: "SERIE_ASCENDENTE", label: "Serie de retos con dificultad ascendente" },
  { value: "SERIE_TIEMPO", label: "Serie por tiempo" },
  { value: "PVP", label: "PvP por brackets" },
] as const;

export const tournamentRecurrenceOptions = [
  { value: "NINGUNA", label: "Sin recurrencia" },
  { value: "DIARIA", label: "Diaria" },
  { value: "SEMANAL", label: "Semanal" },
  { value: "MENSUAL", label: "Mensual" },
] as const;

export const tournamentStateOptions = [
  { value: "BORRADOR", label: "Borrador" },
  { value: "PROGRAMADO", label: "Programado" },
  { value: "ACTIVO", label: "Activo" },
] as const;

export const sudokuDifficultyOptions = [
  { value: "", label: "Sin definir" },
  { value: "Principiante", label: "Principiante" },
  { value: "Iniciado", label: "Iniciado" },
  { value: "Intermedio", label: "Intermedio" },
  { value: "Avanzado", label: "Avanzado" },
  { value: "Experto", label: "Experto" },
  { value: "Profesional", label: "Profesional" },
] as const;

export const serieBoardCountOptions = [
  { value: "1", label: "1 tablero" },
  { value: "6", label: "6 tableros" },
  { value: "12", label: "12 tableros" },
  { value: "18", label: "18 tableros" },
] as const;

export const pvpDifficultyOptions = [
  { value: "muy-facil", label: "Principiante" },
  { value: "facil", label: "Iniciado" },
  { value: "medio", label: "Intermedio" },
  { value: "dificil", label: "Avanzado" },
  { value: "experto", label: "Experto" },
  { value: "maestro", label: "Profesional" },
] as const;

export const pvpBracketSizeOptions = [
  { value: "4", label: "4 jugadores" },
  { value: "8", label: "8 jugadores" },
  { value: "16", label: "16 jugadores" },
] as const;

export type TournamentFormValues = {
  nombre: string;
  descripcion: string;
  esPublico: boolean;
  estado: TournamentState;
  tipo: TournamentFormType;
  fechaInicioLocal: string;
  fechaFinLocal: string;
  recurrencia: string;
  serieVersion: string;
  numeroTableros: string;
  dificultad: string;
  duracionMaximaMin: string;
  bracketMode: string;
  bracketSize: string;
  difficultyKey: string;
};

const TOURNAMENT_TIME_ZONE = "America/Bogota";
const TOURNAMENT_UTC_OFFSET = "-05:00";

const tournamentDateTimePartsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TOURNAMENT_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function normalizeTournamentDateInput(value: string) {
  const raw = String(value || "").trim();
  if (!raw) return "";

  const withTimeSeparator = raw.includes(" ") ? raw.replace(" ", "T") : raw;
  const withExpandedTimezone = withTimeSeparator.replace(
    /([+-]\d{2})(\d{2})$/,
    "$1:$2",
  );

  return withExpandedTimezone.replace(/\.(\d{3})\d+/, ".$1");
}

function resolveTournamentDateCandidate(
  normalizedValue: string,
  kind: DateParseKind,
) {
  const hasExplicitTimezone = /(?:[zZ]|[+-]\d{2}:\d{2})$/.test(normalizedValue);
  const isoWithoutZonePattern =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/;

  if (hasExplicitTimezone || !isoWithoutZonePattern.test(normalizedValue)) {
    return normalizedValue;
  }

  return kind === "schedule"
    ? `${normalizedValue}${TOURNAMENT_UTC_OFFSET}`
    : `${normalizedValue}Z`;
}

function formatBogotaDateTimeLocal(date: Date) {
  const parts = tournamentDateTimePartsFormatter.formatToParts(date).reduce(
    (accumulator, part) => {
      if (part.type !== "literal") {
        accumulator[part.type] = part.value;
      }
      return accumulator;
    },
    {} as Record<string, string>,
  );

  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function normalizeTournamentFormType(value: string) {
  const normalized = String(value || "").trim().toUpperCase();
  if (normalized === "PVP") return "PVP";
  if (normalized === "SERIE_TIEMPO") return "SERIE_TIEMPO";
  return "SERIE_ASCENDENTE";
}

export function resolveTournamentPayloadType(
  formType: string,
): TournamentPayloadType {
  return normalizeTournamentFormType(formType) === "PVP" ? "PVP" : "SERIE";
}

export function resolveSerieVersionFromFormType(
  formType: string,
  fallbackSerieVersion = "2",
) {
  const normalized = normalizeTournamentFormType(formType);
  if (normalized === "SERIE_TIEMPO") return "1";
  if (normalized === "SERIE_ASCENDENTE") return "2";
  return String(fallbackSerieVersion || "2");
}

export function getTournamentFormDefaults(): TournamentFormValues {
  const now = new Date();
  const start = new Date(now.getTime() + 60 * 60 * 1000);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  return {
    nombre: "",
    descripcion: "",
    esPublico: true,
    estado: "ACTIVO",
    tipo: "SERIE_ASCENDENTE",
    fechaInicioLocal: toDateTimeLocal(start.toISOString()),
    fechaFinLocal: toDateTimeLocal(end.toISOString()),
    recurrencia: "NINGUNA",
    serieVersion: "2",
    numeroTableros: "6",
    dificultad: "Intermedio",
    duracionMaximaMin: "15",
    bracketMode: "ELIMINACION_SIMPLE",
    bracketSize: "8",
    difficultyKey: "medio",
  };
}

export function parseTournamentDateValue(
  value: string,
  options: TournamentDateOptions = {},
) {
  const normalized = normalizeTournamentDateInput(value);
  if (!normalized) return null;

  const kind = options.kind === "schedule" ? "schedule" : "system";
  const candidate = resolveTournamentDateCandidate(normalized, kind);
  const parsed = new Date(candidate);

  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export function toDateTimeLocal(value: string) {
  const date = parseTournamentDateValue(value, { kind: "schedule" });
  if (!date) return "";
  return formatBogotaDateTimeLocal(date);
}

export function fromDateTimeLocal(value: string) {
  const raw = String(value || "").trim();
  if (!raw) return undefined;

  const localIsoNoZone =
    raw.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/);

  if (localIsoNoZone) {
    return localIsoNoZone[0].slice(0, 16);
  }

  const date = parseTournamentDateValue(raw, { kind: "schedule" });
  if (!date) return undefined;
  return formatBogotaDateTimeLocal(date);
}

export function buildTournamentConfig(
  tournamentType: string,
  common: Partial<TournamentFormValues>,
) {
  const normalizedType = resolveTournamentPayloadType(tournamentType);
  const config: Record<string, string | number> = {};

  if (normalizedType === "PVP") {
    const bracketSize = Number(common.bracketSize);
    const difficultyKey = String(common.difficultyKey || "").trim();
    const bracketMode = String(common.bracketMode || "ELIMINACION_SIMPLE")
      .trim()
      .toUpperCase();

    config.bracketMode = bracketMode || "ELIMINACION_SIMPLE";

    if (String(common.bracketSize || "").trim() && Number.isFinite(bracketSize)) {
      config.bracketSize = bracketSize;
    }

    if (difficultyKey) {
      config.difficultyKey = difficultyKey;
    }

    return config;
  }

  const numeroTableros = Number(common.numeroTableros);
  const hasExplicitLegacySerie =
    Number(common.serieVersion) === 1 ||
    String(common.duracionMaximaMin || "").trim().length > 0;
  const looksLikeAscendingSerie = [1, 6, 12, 18].includes(numeroTableros);
  const serieVersion =
    Number(common.serieVersion) === 2 ||
    (!hasExplicitLegacySerie && looksLikeAscendingSerie)
      ? 2
      : 1;

  config.serieVersion = serieVersion;

  if (String(common.numeroTableros || "").trim() && Number.isFinite(numeroTableros)) {
    config.numeroTableros = numeroTableros;
  }

  if (serieVersion === 2) {
    if (numeroTableros === 1 && String(common.dificultad || "").trim()) {
      config.dificultad = String(common.dificultad).trim();
    }
    return config;
  }

  const duracionMaximaMin = Number(common.duracionMaximaMin);

  if (String(common.dificultad || "").trim()) {
    config.dificultad = String(common.dificultad).trim();
  }

  if (
    String(common.duracionMaximaMin || "").trim() &&
    Number.isFinite(duracionMaximaMin)
  ) {
    config.duracionMaximaMin = duracionMaximaMin;
  }

  return config;
}
