// domain/tournament/tournamentRepository.ts

import { type TournamentApi } from "@/services/api/tournamentApi";
import { type TournamentRecord } from "./types";

export type TournamentRepository = ReturnType<
  typeof createTournamentRepository
>;

export function createTournamentRepository(api: TournamentApi) {
  async function getTournaments(
    accessToken: string,
  ): Promise<TournamentRecord[]> {
    try {
      const payload = await api.getTournaments(accessToken);
      return Array.isArray(payload) ? (payload as TournamentRecord[]) : [];
    } catch {
      return [];
    }
  }

  async function joinTournament(
    tournamentId: string,
    accessToken: string,
    payload: Record<string, unknown> = {},
  ): Promise<void> {
    await api.joinTournament(tournamentId, payload, accessToken);
  }

  async function resolveByAccessCode(
    code: string,
    accessToken: string,
  ): Promise<TournamentRecord> {
    const result = await api.resolveTournamentByAccessCode(
      { codigoAcceso: code },
      accessToken,
    );
    return (result ?? {}) as TournamentRecord;
  }

  return {
    getTournaments,
    joinTournament,
    resolveByAccessCode,
  };
}
