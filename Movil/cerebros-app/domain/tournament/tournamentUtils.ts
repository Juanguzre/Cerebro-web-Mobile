// domain/tournament/tournamentUtils.ts

import { type SessionUser } from "@/services/apiServices";
import { type TournamentRecord } from "./types";

const TOURNAMENT_TIME_ZONE = "America/Bogota";
const TOURNAMENT_UTC_OFFSET = "-05:00";

export function toText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

export function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const normalized = toText(value);
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function getTournamentId(tournament: TournamentRecord): string {
  return toText(tournament._id) || toText(tournament.id);
}

export function normalizeTournamentType(value: unknown): "PVP" | "SERIE" {
  return toText(value).toUpperCase() === "PVP" ? "PVP" : "SERIE";
}

export function resolveSerieVersion(configuracion: unknown): 1 | 2 {
  const config = isPlainObject(configuracion) ? configuracion : {};
  return Number(config.serieVersion) === 2 ? 2 : 1;
}

export function formatTournamentModeLabel(
  tournament: TournamentRecord,
): string {
  const normalizedType = normalizeTournamentType(tournament.tipo);
  if (normalizedType === "PVP") return "PvP por brackets";
  return resolveSerieVersion(tournament.configuracion) === 2
    ? "Serie de retos con dificultad ascendente"
    : "Serie por tiempo";
}

export function isOfficialTournament(tournament: TournamentRecord): boolean {
  const config = isPlainObject(tournament.configuracion)
    ? tournament.configuracion
    : {};
  return tournament.esOficial === true || config.esOficial === true;
}

export function canManageTournament(
  tournament: TournamentRecord,
  user: SessionUser | null,
): boolean {
  const ownerId = toText(tournament.creadorId);
  if (!ownerId) return false;
  return [user?.id, user?.sub]
    .map((v) => toText(v))
    .filter(Boolean)
    .includes(ownerId);
}

export function hasVisibleTournamentState(
  tournament: TournamentRecord,
): boolean {
  const normalized = toText(tournament.estado).toUpperCase();
  return (
    normalized === "PROGRAMADO" ||
    normalized === "ACTIVO" ||
    normalized === "BORRADOR"
  );
}

export function getTournamentTimestamp(value: unknown): number {
  return parseTournamentDateValue(value)?.getTime() ?? 0;
}

export function getTournamentTimestampForSort(
  tournament: TournamentRecord,
): number {
  return toText(tournament.fechaInicio)
    ? getTournamentTimestamp(tournament.fechaInicio)
    : getTournamentTimestamp(tournament.fechaCreacion);
}

function normalizeTournamentDateInput(value: unknown): string {
  const raw = toText(value);
  if (!raw) return "";
  const withTimeSeparator = raw.includes(" ") ? raw.replace(" ", "T") : raw;
  const withExpandedTimezone = withTimeSeparator.replace(
    /([+-]\d{2})(\d{2})$/,
    "$1:$2",
  );
  return withExpandedTimezone.replace(/\.(\d{3})\d+/, ".$1");
}

export function parseTournamentDateValue(value: unknown): Date | null {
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

export function formatTournamentDate(value: unknown): string {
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

export function formatTournamentState(value: unknown): string {
  const normalized = toText(value).toUpperCase();
  if (normalized === "BORRADOR") return "Borrador";
  if (normalized === "PROGRAMADO") return "Programado";
  if (normalized === "ACTIVO") return "Activo";
  if (normalized === "PAUSADO") return "Pausado";
  if (normalized === "FINALIZADO") return "Finalizado";
  if (normalized === "CANCELADO") return "Cancelado";
  return normalized || "Sin estado";
}

export function getTournamentVisibilityLabel(
  tournament: TournamentRecord,
): string {
  return tournament.esPublico === false ? "Privado" : "Publico";
}

export function getTournamentOwnerLabel(
  tournament: TournamentRecord,
  user: SessionUser | null,
): string {
  const ownerName = toText(tournament.creadorNombre);
  if (ownerName) return ownerName;
  if (canManageTournament(tournament, user)) return toText(user?.name) || "Tu";
  return toText(tournament.creadorId) || "Sin creador";
}

export function getTournamentDescription(tournament: TournamentRecord): string {
  return toText(tournament.descripcion) || "Sin descripcion.";
}

export function formatBoardCountLabel(
  totalBoards: unknown,
  serieVersion: number,
): string {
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

export function getTournamentConfigSummary(
  tournament: TournamentRecord,
): string[] {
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
        `Bracket: ${bracketMode === "ELIMINACION_SIMPLE" ? "Eliminacion simple" : bracketMode}`,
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
  if (dificultad) chips.push(`Dificultad: ${dificultad}`);
  const duracionMaximaMin = toText(config.duracionMaximaMin);
  if (serieVersion !== 2 && duracionMaximaMin) {
    chips.push(`Tiempo maximo: ${duracionMaximaMin} min`);
  }
  return chips.slice(0, 4);
}

export function buildTournamentInviteMessage(
  tournament: TournamentRecord,
): string {
  const tournamentName = toText(tournament.nombre) || "tu torneo";
  const accessCode = toText(tournament.codigoAcceso);
  if (!accessCode) return tournamentName;
  return `Unete a ${tournamentName} con el codigo ${accessCode}.`;
}

export function deriveTournamentSections(
  tournaments: TournamentRecord[],
  user: SessionUser | null,
) {
  const visible = tournaments.filter(hasVisibleTournamentState);
  const byDateDesc = (a: TournamentRecord, b: TournamentRecord) =>
    getTournamentTimestampForSort(b) - getTournamentTimestampForSort(a);

  const official = visible.filter(isOfficialTournament).sort(byDateDesc);

  const owned = visible
    .filter((t) => !isOfficialTournament(t) && canManageTournament(t, user))
    .sort(byDateDesc);

  const joined = visible
    .filter(
      (t) =>
        !isOfficialTournament(t) &&
        !canManageTournament(t, user) &&
        t.inscrito === true,
    )
    .sort(byDateDesc);

  const explore = visible
    .filter(
      (t) =>
        !isOfficialTournament(t) &&
        !canManageTournament(t, user) &&
        t.inscrito !== true,
    )
    .sort(byDateDesc);

  return { official, owned, joined, explore };
}
