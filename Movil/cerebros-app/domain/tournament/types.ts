// domain/tournament/types.ts

export type TournamentRecord = Record<string, unknown>;

export type TournamentSection = {
  key: string;
  title: string;
  rows: TournamentRecord[];
};
