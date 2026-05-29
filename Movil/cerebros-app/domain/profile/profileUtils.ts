// domain/profile/profileUtils.ts

import { type ProfileBadgeKey, type ProfileFrameKey } from '@/components/profile/profileCustomization';
import {
    type BestTimeRow,
    type RemoteProfileStats,
    type RemoteSudokuStats,
} from '@/domain/profile/types';
import { difficultyLevels } from '@/services';

// ─── Número y XP ─────────────────────────────────────────────────────────────

export function toNumber(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function xpParaSiguienteNivel(nivel: number) {
  const lvl = Number(nivel) || 1;
  if (lvl >= 1 && lvl <= 10) return lvl * 100;
  if (lvl >= 11 && lvl <= 30) return lvl * 150;
  return lvl * 250;
}

// ─── ELO y Liga ──────────────────────────────────────────────────────────────

export function getLeagueByElo(elo = 0) {
  if (elo >= 301) return 'Platino';
  if (elo >= 201) return 'Oro';
  if (elo >= 101) return 'Plata';
  if (elo >= 0) return 'Bronce';
  return '-';
}

export function getFrameByElo(elo = 0): ProfileFrameKey {
  if (elo >= 301) return 'frame-platinum';
  if (elo >= 201) return 'frame-gold';
  if (elo >= 101) return 'frame-silver';
  if (elo >= 1) return 'frame-bronze';
  return 'frame-royal';
}

// ─── Frame ───────────────────────────────────────────────────────────────────

export function isProfileFrame(value: unknown): value is ProfileFrameKey {
  return (
    value === 'frame-royal' ||
    value === 'frame-arcane' ||
    value === 'frame-neon' ||
    value === 'frame-ember' ||
    value === 'frame-ice' ||
    value === 'frame-inferno' ||
    value === 'frame-bronze' ||
    value === 'frame-silver' ||
    value === 'frame-gold' ||
    value === 'frame-platinum'
  );
}

export function getProfileFrame(
  profile: RemoteProfileStats | null,
  sudokuStats: RemoteSudokuStats | null,
): ProfileFrameKey {
  const nestedUser =
    profile?.user && typeof profile.user === 'object'
      ? (profile.user as Record<string, unknown>)
      : null;

  const candidates = [
    profile?.frame,
    profile?.marco,
    profile?.selectedFrame,
    profile?.avatarFrame,
    nestedUser?.frame,
    nestedUser?.marco,
    nestedUser?.selectedFrame,
    nestedUser?.avatarFrame,
    sudokuStats?.frame,
    sudokuStats?.marco,
  ];

  for (const candidate of candidates) {
    if (isProfileFrame(candidate)) return candidate;
  }

  return getFrameByElo(Math.floor(toNumber(sudokuStats?.elo, 0)));
}

// ─── Nombre ──────────────────────────────────────────────────────────────────

export function getStringCandidate(
  source: Record<string, unknown> | null,
  keys: string[],
) {
  if (!source) return '';
  for (const key of keys) {
    const value = source[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function getJoinedName(
  source: Record<string, unknown> | null,
  firstNameKeys: string[],
  lastNameKeys: string[],
) {
  if (!source) return '';
  const firstName = getStringCandidate(source, firstNameKeys);
  const lastName = getStringCandidate(source, lastNameKeys);
  return `${firstName} ${lastName}`.trim();
}

function normalizeComparableName(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function namesMatch(a: string, b: string) {
  return (
    Boolean(a && b) &&
    normalizeComparableName(a) === normalizeComparableName(b)
  );
}

export function getProfileDisplayName(
  profile: Record<string, unknown> | null,
  sessionUser: Record<string, unknown> | null,
) {
  const nestedUser =
    profile?.user && typeof profile.user === 'object'
      ? (profile.user as Record<string, unknown>)
      : null;

  const nameKeys = [
    'name',
    'nombre',
    'displayName',
    'username',
    'userName',
    'nombreUsuario',
    'usuarioNombre',
    'fullName',
    'nombreCompleto',
  ];
  const firstNameKeys = ['firstName', 'nombre', 'givenName', 'nombres'];
  const lastNameKeys = ['lastName', 'apellido', 'familyName', 'apellidos'];

  const name =
    getStringCandidate(profile, nameKeys) ||
    getJoinedName(profile, firstNameKeys, lastNameKeys) ||
    getStringCandidate(nestedUser, nameKeys) ||
    getJoinedName(nestedUser, firstNameKeys, lastNameKeys) ||
    getStringCandidate(sessionUser, nameKeys) ||
    getJoinedName(sessionUser, firstNameKeys, lastNameKeys);

  if (name) return name;

  const email =
    getStringCandidate(profile, ['email']) ||
    getStringCandidate(nestedUser, ['email']) ||
    getStringCandidate(sessionUser, ['email']);

  if (email) return email.split('@')[0];

  const rawId =
    profile?.id ||
    profile?.sub ||
    nestedUser?.id ||
    nestedUser?.sub ||
    sessionUser?.id ||
    sessionUser?.sub;

  if (typeof rawId === 'string' || typeof rawId === 'number') {
    return `Jugador#${String(rawId).slice(-4)}`;
  }

  return 'Jugador';
}

export function getPreferredProfileDisplayName(
  profile: Record<string, unknown> | null,
  sessionUser: Record<string, unknown> | null,
) {
  const backendDisplayName = getProfileDisplayName(profile, null);
  const temporaryAppDisplayName = getStringCandidate(sessionUser, [
    'temporaryProfileName',
  ]);

  if (
    temporaryAppDisplayName &&
    (!backendDisplayName ||
      !namesMatch(backendDisplayName, temporaryAppDisplayName))
  ) {
    return temporaryAppDisplayName;
  }

  return backendDisplayName || getProfileDisplayName(null, sessionUser);
}

// ─── Badges ──────────────────────────────────────────────────────────────────

export function getUnlockedKeysByRules(
  partidasJugadas = 0,
  elo = 0,
): ProfileBadgeKey[] {
  const unlocked: ProfileBadgeKey[] = [];
  if (partidasJugadas >= 1) unlocked.push('first-game');
  if (partidasJugadas >= 5) unlocked.push('five-games');
  if (partidasJugadas >= 10) unlocked.push('ten-games');
  if (elo > 500) unlocked.push('score-over-500');
  return unlocked;
}

// ─── Tiempo ──────────────────────────────────────────────────────────────────

export function formatElapsedSeconds(value: number) {
  const total = Number(value);
  if (!Number.isFinite(total) || total < 0) return 'Sin registro';
  const minutes = Math.floor(total / 60);
  const seconds = Math.floor(total % 60);
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

export function buildBestSudokuTimeStats(
  bestTimes: BestTimeRow[] | null,
): string[] {
  const rows = bestTimes ?? [];

  const timeByDifficulty = new Map<string, number | null | undefined>(
    rows
      .map(
        (item) =>
          [
            String(item?.dificultad || '')
              .trim()
              .toLowerCase(),
            item?.tiempo,
          ] as const,
      )
      .filter(([difficulty]) => Boolean(difficulty)),
  );

  return difficultyLevels.map((difficulty) => {
    const time = timeByDifficulty.get(difficulty.label.toLowerCase());
    return `Mejor tiempo ${difficulty.label}: ${
      time == null ? '-' : formatElapsedSeconds(time)
    }`;
  });
}

// ─── Stats de torneos ────────────────────────────────────────────────────────

export function buildTournamentStats(
  results: { torneoId?: string; puntaje?: number }[],
) {
  const uniqueTournamentCount = new Set(
    results
      .map((item) => String(item?.torneoId || '').trim())
      .filter(Boolean),
  ).size;

  const participaciones = results.length;

  const scores = results
    .map((item) => Number(item?.puntaje))
    .filter((value) => Number.isFinite(value));

  const bestScore = scores.length ? Math.max(...scores) : null;
  const averageScore = scores.length
    ? Math.round(scores.reduce((total, value) => total + value, 0) / scores.length)
    : null;

  return { uniqueTournamentCount, participaciones, bestScore, averageScore };
}

// ─── Stats de PvP ────────────────────────────────────────────────────────────

export function buildPvpStats(ranking: {
  elo?: number;
  victorias?: number;
  derrotas?: number;
} | null) {
  const elo = Number(ranking?.elo);
  const victories = Number(ranking?.victorias);
  const defeats = Number(ranking?.derrotas);
  const valid =
    Number.isFinite(elo) &&
    Number.isFinite(victories) &&
    Number.isFinite(defeats);

  if (!valid) return null;

  const total = Math.max(0, victories + defeats);
  const winRate =
    total > 0 ? `${((victories / total) * 100).toFixed(1)}%` : '-';

  return { elo, victories, defeats, total, winRate };
}

export function parseBestTimesFromStats(
  sudokuStats: string[],
): Record<string, number | null> {
  const result: Record<string, number | null> = {};

  for (const level of difficultyLevels) {
    const key = level.label.toLowerCase();
    const line = sudokuStats.find((stat) =>
      stat.toLowerCase().startsWith(`mejor tiempo ${key}:`),
    );

    if (!line) {
      result[key] = null;
      continue;
    }

    const rawValue = line.split(':').slice(1).join(':').trim();

    if (rawValue === '-' || !rawValue) {
      result[key] = null;
      continue;
    }

    const match = rawValue.match(/^(\d+)m\s+(\d+)s$/);
    if (match) {
      result[key] = parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
      continue;
    }

    result[key] = null;
  }

  return result;
}

export function normalizeLocalBestTimes(
  raw: Record<string, number>,
): Record<string, number | null> {
  const result: Record<string, number | null> = {};

  for (const level of difficultyLevels) {
    const key = level.label.toLowerCase();
    result[key] = raw[key] ?? null;
  }

  return result;
}


