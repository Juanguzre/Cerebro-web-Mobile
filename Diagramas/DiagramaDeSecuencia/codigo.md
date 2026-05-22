@startuml
title CEREBRO - Secuencia General Resumida

actor Usuario
actor Admin

participant "Frontend Principal" as FE
participant "Admin Dashboard" as AdminUI
participant "Contenedor1\nAuth/Tracking/Torneos" as C1
participant "Contenedor2\nPvP" as C2
participant "ContenedorAdmin" as AdminAPI
database "ROBLE DB API" as DB
participant "ROBLE Auth API" as Auth

== Acceso y sesion ==
Usuario -> FE : abrir app
FE -> FE : Sudoku local disponible

opt iniciar sesion
  Usuario -> FE : credenciales
  FE -> C1 : POST /api/auth/login
  C1 -> Auth : validar credenciales
  Auth --> C1 : tokens
  C1 --> FE : sesion C1

  FE -> C2 : login/verify PvP cuando se usa PvP
  C2 -> Auth : validar token/credenciales
  Auth --> C2 : sesion PvP
end

== Perfil y juego base ==
FE -> C1 : perfil, stats, progreso
C1 -> DB : leer/escribir tracking
DB --> C1
C1 --> FE : datos de perfil

opt partida Sudoku autenticada
  FE -> C1 : registrar sesion
  C1 -> DB : sesion, stats, racha, logros
end

== Torneos ==
alt usuario autenticado
  FE -> C1 : GET /api/torneos
  C1 -> DB : torneos y participacion
  C1 --> FE : oficiales, inscritos, propios y demas
else usuario invitado
  FE --> Usuario : pide iniciar sesion
end

ref over Usuario, FE, C1
Detalle de torneos publicos/privados,
creacion y series: ver torneos.md
end ref

== PvP ==
FE -> C2 : crear/unirse a match
C2 -> DB : match, movimientos, ranking
C2 --> FE : estado del match

ref over Usuario, FE, C1, C2
Detalle de PvP independiente,
torneos PvP, maxErrores y realtime:
ver pvp.md
end ref

== Administracion ==
Admin -> AdminUI : usa Admin Dashboard
AdminUI -> AdminAPI : snapshot/admin live
AdminAPI -> C1 : torneos, usuarios, tracking
AdminAPI -> C2 : ranking PvP
AdminAPI -> DB : metricas agregadas
AdminAPI --> AdminUI : tablero administrativo

@enduml
