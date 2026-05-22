@startuml
title CEREBRO - Diagrama de Componentes

skinparam shadowing false
skinparam componentStyle rectangle
left to right direction

actor "Usuario" as Usuario
actor "Administrador" as Admin

package "Presentacion" {
  component "Frontend Principal\nSudoku / Perfil / Torneos / PvP" as Frontend
  component "App Movil Expo" as Mobile
  component "Admin Dashboard" as AdminDashboard
}

package "Contenedor1 - cerebro-api" {
  component "AuthModule" as AuthC1
  component "PersonalTrackingModule\nProfiles, Streaks, Achievements,\nTitles, Sessions, Stats,\nProgress, PvP History" as PT
  component "TorneosModule\nSeries, PvP brackets,\nprivados por codigo" as Torneos
  component "RobleModule" as RobleC1
}

package "Contenedor2 - backend-pvp" {
  component "AuthModule PvP" as AuthC2
  component "MatchModule" as Match
  component "PvpEventsGateway\nSocket.IO" as Realtime
  component "CerebroPvpSyncService" as PvpSync
  component "RankingModule" as Ranking
  component "SudokuModule" as Sudoku
  component "RobleModule PvP" as RobleC2
}

package "ContenedorAdmin" {
  component "AuthModule Admin" as AuthAdmin
  component "AdminController / AdminService" as AdminApi
  component "LiveController / LiveService" as Live
  component "HealthController" as Health
}

cloud "ROBLE" {
  component "ROBLE Auth API" as RobleAuth
  database "ROBLE DB API" as RobleDB
}

Usuario --> Frontend
Usuario --> Mobile
Admin --> AdminDashboard

Frontend --> AuthC1
Frontend --> PT
Frontend --> Torneos
Frontend --> Match
Frontend --> AuthC2
Frontend --> Realtime
Mobile --> AuthC1
Mobile --> PT
Mobile --> Torneos
Mobile --> Match
AdminDashboard --> AuthAdmin
AdminDashboard --> AdminApi
AdminDashboard --> Live
AdminDashboard --> Health

AuthC1 --> RobleC1
PT --> RobleC1
Torneos --> RobleC1
Torneos --> Match : crear match PvP

AuthC2 --> RobleC2
Match --> Sudoku : tablero y validacion
Match --> Ranking : ELO
Match --> Realtime : eventos en vivo
Match --> PvpSync : historial PvP
Match --> RobleC2 : matches y movimientos
Match --> Torneos : validar torneo/participante

AdminApi --> Torneos
AdminApi --> PT
AdminApi --> Ranking
AdminApi --> RobleDB : metricas

RobleC1 --> RobleAuth
RobleC1 --> RobleDB
RobleC2 --> RobleAuth
RobleC2 --> RobleDB
PvpSync --> PT : /pvp-history/sync

@enduml
