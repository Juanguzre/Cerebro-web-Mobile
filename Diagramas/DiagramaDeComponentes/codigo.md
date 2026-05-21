@startuml
title CEREBRO - Diagrama de Componentes

skinparam shadowing false
skinparam componentStyle rectangle
left to right direction

' =========================
' Actores / Clientes
' =========================
actor "Usuario" as Usuario
actor "Administrador" as Admin

' =========================
' Frontends
' =========================
package "Capa de Presentación" {

    component "IyR Frontend\nJuego base Sudoku" as FrontendSudoku
    component "Admin Dashboard" as AdminDashboard
    component "PvP Simulador" as PvPSimulador

}

' =========================
' Backend Principal
' =========================
package "Backend Principal\ncerebro-api" {

    component "AuthModule" as Auth1
    component "PersonalTrackingModule" as Tracking
    component "TorneosModule" as Torneos
    component "RobleModule" as Roble1

    interface "API REST Principal" as ApiPrincipal

}

' =========================
' Backend PvP
' =========================
package "Backend PvP\ncerebro-contenedor2" {

    component "AuthModule PvP" as Auth2
    component "MatchModule\nPartidas PvP" as Match
    component "RankingModule" as Ranking
    component "WebhookModule" as Webhook
    component "SudokuModule" as Sudoku
    component "RobleModule PvP" as Roble2

    interface "API REST PvP" as ApiPvP

}

' =========================
' Backend Administrativo
' =========================
package "Backend Administrativo\ncerebro-backend-admin" {

    component "AdminController" as AdminController
    component "AdminService" as AdminService

    interface "API REST Admin" as ApiAdmin

}

' =========================
' Servicios externos
' =========================
package "Servicios Externos ROBLE" {

    component "ROBLE Auth API" as RobleAuth
    database "ROBLE DB API" as RobleDB

}

package "Servicios Externos" {

    component "Webhook Endpoint" as WebhookEndpoint

}

' =========================
' Relaciones Usuario → Frontend
' =========================
Usuario --> FrontendSudoku : usa juego base
Usuario --> PvPSimulador : usa partidas PvP

Admin --> AdminDashboard : gestiona plataforma

' =========================
' Frontend → APIs
' =========================
FrontendSudoku --> ApiPrincipal : consume servicios\nlogin / tracking / torneos

PvPSimulador --> ApiPrincipal : autenticación general\nconsulta torneos
PvPSimulador --> ApiPvP : partidas PvP\nmatchmaking / ranking

AdminDashboard --> ApiAdmin : gestión administrativa

' =========================
' API Principal
' =========================
ApiPrincipal --> Auth1
ApiPrincipal --> Tracking
ApiPrincipal --> Torneos
ApiPrincipal --> Roble1

Auth1 --> Roble1 : valida credenciales
Tracking --> Roble1 : guarda progreso
Torneos --> Roble1 : consulta/gestiona torneos

' =========================
' API PvP
' =========================
ApiPvP --> Auth2
ApiPvP --> Match
ApiPvP --> Ranking
ApiPvP --> Webhook
ApiPvP --> Sudoku
ApiPvP --> Roble2

Auth2 --> Roble2 : autenticación PvP
Match --> Sudoku : valida partidas\nmovimientos
Match --> Ranking : actualiza resultados
Match --> Webhook : emite eventos
Ranking --> Roble2 : consulta ranking
Sudoku --> Roble2 : guarda partidas

' =========================
' API Admin
' =========================
ApiAdmin --> AdminController
AdminController --> AdminService

AdminService --> ApiPrincipal : consulta usuarios\ntorneos / tracking
AdminService --> ApiPvP : consulta ranking PvP
AdminService --> RobleDB : métricas\nagregaciones

' =========================
' Backends entre sí
' =========================
Match --> ApiPrincipal : validar torneo\nvalidar inscripción

' =========================
' ROBLE
' =========================
Roble1 --> RobleAuth : autenticación
Roble1 --> RobleDB : persistencia

Roble2 --> RobleAuth : autenticación PvP
Roble2 --> RobleDB : partidas\nmovimientos\nranking

' =========================
' Webhooks
' =========================
Webhook ..> WebhookEndpoint : eventos de partida

@enduml
