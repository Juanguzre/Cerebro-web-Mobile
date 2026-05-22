@startuml
!theme plain
title CEREBRO - Arquitectura logica

top to bottom direction
skinparam shadowing false
skinparam componentStyle rectangle
skinparam defaultTextAlignment center

actor "Usuario" as Usuario
actor "Administrador" as Admin

package "Clientes" {
  rectangle "App Web Principal\nSudoku, Perfil, Torneos y PvP" as WebApp
  rectangle "App Movil Expo\nSudoku, Perfil y APIs competitivas" as MobileApp
  rectangle "Admin Dashboard" as AdminUI
}

package "Backend CEREBRO" {
  rectangle "Contenedor1 - cerebro-api\nAuth + Personal Tracking + Torneos" as C1
  rectangle "Contenedor2 - backend-pvp\nAuth PvP + Match + Ranking + Realtime" as C2
  rectangle "ContenedorAdmin\nAdmin API + Live + Health" as AdminAPI
}

cloud "Servicios ROBLE" {
  rectangle "ROBLE Auth API" as RobleAuth
  database "ROBLE DB API" as RobleDB
}

Usuario --> WebApp
Usuario --> MobileApp
Admin --> AdminUI

WebApp --> C1 : /api
WebApp --> C2 : /api/pvp\n/api/pvp-auth\n/api/pvp-ws
MobileApp --> C1 : API principal
MobileApp --> C2 : API PvP
AdminUI --> AdminAPI : /api/admin

C1 --> C2 : abrir match PvP\ndesde torneos
C2 --> C1 : validar torneo/participante\nsincronizar historial PvP
AdminAPI --> C1 : torneos, usuarios, tracking
AdminAPI --> C2 : ranking PvP

C1 --> RobleAuth : autenticacion
C2 --> RobleAuth : autenticacion PvP
C1 --> RobleDB : datos core
C2 --> RobleDB : matches, movimientos, ranking
AdminAPI --> RobleDB : metricas agregadas

@enduml
