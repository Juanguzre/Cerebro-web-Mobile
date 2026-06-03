export const appRoutes = {
  accountDeletion: "/account-deletion" as const,
  settings: "/ajustes" as const,
  confirmEmail: "/confirm-email" as const,
  home: "/" as const,
  login: "/login" as const,
  pvp: "/pvp" as const,
  profile: "/profile" as const,
  pvpCreate: "/pvp-create" as const,
  pvpJoin: "/pvp-join" as const,
  signup: "/signup" as const,
  tos: "/tos" as const,
  tournamentCreate: "/tournament-create" as const,
  tournamentExplore: "/tournament-explore" as const,
  tournamentJoined: "/tournament-joined" as const,
  tournamentOwned: "/tournament-owned" as const,
  tournamentStats: "/tournament-stats" as const,
  sudokuBoard: '/sudoku-board' as const,
};


export function buildSudokuBoardRoute(difficultyKey?: string) {
  if (!difficultyKey) return '/sudoku-board' as const;
  return `/sudoku-board?difficultyKey=${difficultyKey}` as const;
}



export function buildPvpMatchRoute(matchId: string) {
  return `/pvp/${String(matchId || "").trim()}` as const;
}

export function buildTournamentDetailRoute(tournamentId: string) {
  const normalizedTournamentId = encodeURIComponent(
    String(tournamentId || "").trim(),
  );
  return `/tournament?tournamentId=${normalizedTournamentId}` as const;
}

export const rootStackScreens = [
  {
    name: "(tabs)" as const,
    options: { headerShown: false },
  },
  {
    name: "account-deletion" as const,
    options: { title: "Borrar cuenta" },
  },
  {
    name: "ajustes" as const,
    options: { title: "Ajustes" },
  },
  {
    name: "confirm-email" as const,
    options: { title: "Confirmar cuenta" },
  },
  {
    name: "login" as const,
    options: { title: "Iniciar sesion" },
  },
  {
    name: "pvp-create" as const,
    options: { title: "Crear sala" },
  },
  {
    name: "pvp-join" as const,
    options: { title: "Unirme por codigo" },
  },
  {
    name: "pvp/[matchId]" as const,
    options: { title: "Sala PvP" },
  },
  {
    name: "signup" as const,
    options: { title: "Crear cuenta" },
  },
  {
    name: "tos" as const,
    options: { title: "Politica de Privacidad y Terminos de Uso" },
  },
  {
    name: "tournament-create" as const,
    options: { title: "Crear torneo" },
  },
  {
    name: "tournament-explore" as const,
    options: { title: "Explorar torneos" },
  },
  {
    name: "tournament-joined" as const,
    options: { title: "Torneos inscritos" },
  },
  {
    name: "tournament-owned" as const,
    options: { title: "Mis torneos" },
  },
  {
    name: "tournament-stats" as const,
    options: { title: "Stats de torneos" },
  },
  {
    name: "tournament" as const,
    options: { title: "Torneo" },
  },
  {
    name: 'sudoku-board' as const,
    options: {
      headerShown: true,
      headerTransparent: true,
      headerTitle: '',
      headerShadowVisible: false,
    },
  },
];
