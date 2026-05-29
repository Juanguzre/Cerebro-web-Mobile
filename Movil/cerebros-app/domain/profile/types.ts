// domain/profile/types.ts

import { type ProfileBadgeKey, type ProfileFrameKey } from '@/components/profile/profileCustomization';

export type ProfileData = {
  displayName: string;
  level: number;
  experience: number;
  xpGoal: number;
  streak: number;
  frame: ProfileFrameKey;
};

export type ProfileModeStats = {
  sudoku: string[];
  torneos: string[];
  pvp: string[];
};

export type ProfileBadgesState = {
  unlocked: Set<ProfileBadgeKey>;
  selected: (ProfileBadgeKey | null)[];
};

export type BestTimeRow = {
  dificultad?: string;
  tiempo?: number | null;
};

export type RemotePvpStats = {
  elo?: number;
  victorias?: number;
  derrotas?: number;
  [key: string]: unknown;
};

export type RemoteProfileStats = {
  nivel?: number;
  experiencia?: number;
  rachaActual?: number;
  frame?: string;
  marco?: string;
  user?: Record<string, unknown>;
  [key: string]: unknown;
};

export type RemoteSudokuStats = {
  elo?: number;
  partidasJugadas?: number;
  frame?: string;
  marco?: string;
  [key: string]: unknown;
};

export type RemoteTournamentResultItem = {
  torneoId?: string;
  puntaje?: number;
  [key: string]: unknown;
};

export type ProfileState = {
  profile: ProfileData;
  modeStats: ProfileModeStats;
  badges: ProfileBadgesState;
  loading: boolean;
  hasSavedGame: boolean;
};

export const DEFAULT_PROFILE_DATA: ProfileData = {
  displayName: '',
  level: 1,
  experience: 0,
  xpGoal: 100,
  streak: 0,
  frame: 'frame-royal',
};

export const DEFAULT_PROFILE_MODE_STATS: ProfileModeStats = {
  sudoku: ['Partidas jugadas: -', 'Elo: -', 'Liga: -'],
  torneos: [
    'Torneos jugados: -',
    'Participaciones: -',
    'Mejor puntaje: -',
    'Puntaje promedio: -',
  ],
  pvp: [
    'Partidas PvP: -',
    'Victorias: - | Derrotas: -',
    'ELO PvP: -',
    'Win rate: -',
  ],
};

export const DEFAULT_BADGES_STATE: ProfileBadgesState = {
  unlocked: new Set(),
  selected: Array(6).fill(null),
};

