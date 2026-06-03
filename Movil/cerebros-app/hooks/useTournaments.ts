// hooks/useTournaments.ts

import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";

import { useAuth } from "@/context/AuthProvider";
import {
  deriveTournamentSections,
  getTournamentId,
  toText,
} from "@/domain/tournament/tournamentUtils";
import { type TournamentRecord } from "@/domain/tournament/types";
import { tournamentRepository } from "@/services/instances";

export type UseTournamentsResult = {
  loading: boolean;
  refreshing: boolean;
  errorMessage: string;
  official: TournamentRecord[];
  owned: TournamentRecord[];
  joined: TournamentRecord[];
  explore: TournamentRecord[];
  refresh: () => void;
  joinWithCode: (code: string) => Promise<boolean>;
  joinDirect: (tournament: TournamentRecord) => Promise<boolean>;
};

export function useTournaments(): UseTournamentsResult {
  const { accessToken, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [tournaments, setTournaments] = useState<TournamentRecord[]>([]);

  const loadTournaments = useCallback(
    async (options: { silent?: boolean; shouldApply?: () => boolean } = {}) => {
      const canApply = options.shouldApply ?? (() => true);

      if (!accessToken) {
        if (!canApply()) return;
        setTournaments([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      if (!options.silent) setLoading(true);
      setErrorMessage("");

      try {
        const rows = await tournamentRepository.getTournaments(accessToken);
        if (!canApply()) return;
        setTournaments(rows);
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
    },
    [accessToken],
  );

  useEffect(() => {
    let active = true;
    void loadTournaments({ shouldApply: () => active });
    return () => {
      active = false;
    };
  }, [loadTournaments]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    void loadTournaments({ silent: true });
  }, [loadTournaments]);

  /**
   * Join a public tournament directly without a code.
   * Returns true if successful.
   */
  const joinDirect = useCallback(
    async (tournament: TournamentRecord): Promise<boolean> => {
      if (!accessToken) return false;

      const tournamentId = getTournamentId(tournament);
      if (!tournamentId) return false;

      try {
        await tournamentRepository.joinTournament(tournamentId, accessToken);
        const tournamentName = toText(tournament.nombre);
        Alert.alert(
          "Inscrito",
          tournamentName
            ? `Te uniste correctamente a ${tournamentName}.`
            : "Te uniste correctamente al torneo.",
        );
        void loadTournaments({ silent: true });
        return true;
      } catch (error) {
        Alert.alert(
          "No se pudo unir",
          error instanceof Error && error.message.trim()
            ? error.message
            : "No se pudo completar la inscripcion.",
        );
        return false;
      }
    },
    [accessToken, loadTournaments],
  );

  /**
   * Join a private tournament using an access code.
   * Returns true if successful.
   */
  const joinWithCode = useCallback(
    async (code: string): Promise<boolean> => {
      if (!accessToken) {
        Alert.alert(
          "Sesion requerida",
          "No hay una sesion activa para unirte a un torneo.",
        );
        return false;
      }

      const normalizedCode = code.trim().toUpperCase();
      if (!normalizedCode) {
        Alert.alert(
          "Codigo requerido",
          "Escribe un codigo de acceso para continuar.",
        );
        return false;
      }

      try {
        const tournament = await tournamentRepository.resolveByAccessCode(
          normalizedCode,
          accessToken,
        );

        const tournamentId = getTournamentId(tournament);
        if (!tournamentId) {
          throw new Error(
            "No encontramos un torneo disponible con ese codigo.",
          );
        }

        await tournamentRepository.joinTournament(tournamentId, accessToken, {
          codigoAcceso: normalizedCode,
        });

        const tournamentName = toText(tournament.nombre);
        Alert.alert(
          "Inscrito",
          tournamentName
            ? `Te uniste correctamente a ${tournamentName}.`
            : "Te uniste correctamente al torneo.",
        );

        void loadTournaments({ silent: true });
        return true;
      } catch (error) {
        Alert.alert(
          "No se pudo unir",
          error instanceof Error && error.message.trim()
            ? error.message
            : "No encontramos un torneo disponible con ese codigo.",
        );
        return false;
      }
    },
    [accessToken, loadTournaments],
  );

  const { official, owned, joined, explore } = deriveTournamentSections(
    tournaments,
    user,
  );

  return {
    loading,
    refreshing,
    errorMessage,
    official,
    owned,
    joined,
    explore,
    refresh,
    joinWithCode,
    joinDirect,
  };
}
