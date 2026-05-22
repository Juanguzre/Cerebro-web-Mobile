@startuml
title CEREBRO - Interaccion entre Modulos

skinparam componentStyle rectangle
skinparam shadowing false
left to right direction

package "Frontend Principal" {
  component "Auth UI" as AuthUI
  component "Perfil y Sudoku" as GameUI
  component "Torneos UI" as TorneosUI
  component "PvP UI" as PvpUI
}

package "Contenedor1 - Core" {
  component "AuthModule" as AuthC1
  component "PersonalTrackingModule" as PT
  component "TorneosModule" as Torneos
  component "RobleModule" as RobleC1

  component "Profiles / Titles" as Profiles
  component "Sessions / Stats / Progress" as Stats
  component "Streaks / Achievements" as Rewards
  component "PvP History" as PvpHistory
}

package "Contenedor2 - PvP" {
  component "AuthModule PvP" as AuthC2
  component "MatchModule" as Match
  component "SudokuModule" as Sudoku
  component "RankingModule" as Ranking
  component "PvpEventsGateway" as Realtime
  component "CerebroPvpSyncService" as Sync
  component "RobleModule PvP" as RobleC2
}

package "ContenedorAdmin" {
  component "Admin API" as AdminApi
  component "Live API" as LiveApi
  component "Health API" as HealthApi
}

database "ROBLE DB API" as RobleDB
component "ROBLE Auth API" as RobleAuth

AuthUI --> AuthC1 : login/signup/refresh
GameUI --> PT : perfil, sesiones, stats
TorneosUI --> Torneos : listar, crear, unirse, jugar
PvpUI --> AuthC2 : sesion PvP
PvpUI --> Match : crear/unirse/movimientos
PvpUI --> Realtime : eventos Socket.IO

PT --> Profiles
PT --> Stats
PT --> Rewards
PT --> PvpHistory
Profiles --> RobleC1
Stats --> RobleC1
Rewards --> RobleC1
PvpHistory --> Torneos : sync bracket PvP
Torneos --> RobleC1
Torneos --> Match : abrir match de torneo

Match --> Sudoku
Match --> Ranking
Match --> Realtime
Match --> Sync
Match --> RobleC2
Match --> Torneos : validar torneo/participante
Sync --> PvpHistory : /pvp-history/sync

AdminApi --> Torneos
AdminApi --> PT
AdminApi --> Ranking
AdminApi --> RobleDB : metricas
LiveApi --> AdminApi : actividad en vivo

AuthC1 --> RobleC1
AuthC2 --> RobleC2
RobleC1 --> RobleAuth
RobleC1 --> RobleDB
RobleC2 --> RobleAuth
RobleC2 --> RobleDB

@enduml
