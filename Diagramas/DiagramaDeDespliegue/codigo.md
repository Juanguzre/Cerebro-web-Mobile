@startuml
title CEREBRO - Diagrama de Despliegue (Docker Compose)

skinparam shadowing false
skinparam componentStyle rectangle
left to right direction

node "Cliente Usuario" {
  artifact "Navegador Web" as UserBrowser
  artifact "App Movil Expo" as MobileClient
}

node "Cliente Administrador" {
  artifact "Navegador Web Admin" as AdminBrowser
}

node "Docker Host\nDocker Compose" {
  node "cerebro-frontend\n5051:80" as Frontend {
    component "Nginx + SPA\nFrontend/Principal"
  }

  node "cerebro-admin-dashboard\n127.0.0.1:5052:80" as AdminDashboard {
    component "Nginx + Admin UI"
  }

  node "cerebro-pvp-simulador\n3003:3003" as PvpSim {
    component "Vite dev/simulador"
  }

  node "cerebro-api\n3000 interno" as C1 {
    component "Contenedor1\nAuth, Tracking, Torneos"
  }

  node "cerebro-backend-pvp\n3001 interno\nservice: backend-pvp" as C2 {
    component "Contenedor2\nPvP, Ranking, WS"
  }

  node "cerebro-backend-admin\n3001 interno" as AdminAPI {
    component "ContenedorAdmin\nAdmin, Live, Health"
  }
}

cloud "Servicios ROBLE" {
  component "ROBLE Auth API" as RobleAuth
  database "ROBLE DB API" as RobleDB
}

UserBrowser --> Frontend : http://localhost:5051
MobileClient --> Frontend : API publica del despliegue
AdminBrowser --> AdminDashboard : http://127.0.0.1:5052
UserBrowser ..> PvpSim : opcional/dev\nhttp://localhost:3003

Frontend --> C1 : /api/*
Frontend --> C2 : /api/pvp/*\n/api/pvp-auth/*\n/api/pvp-ws/*
Frontend --> AdminAPI : /api/admin/*\n/api/admin/live/*
AdminDashboard --> AdminAPI : /api/admin/*

C1 --> C2 : CONTENEDOR2_BASE_URL\nabrir cruce PvP
C2 --> C1 : CONTENEDOR1_BASE_URL\nvalidar torneo y sync historial
AdminAPI --> C1 : torneos, usuarios, tracking
AdminAPI --> C2 : ranking PvP

C1 --> RobleAuth
C1 --> RobleDB
C2 --> RobleAuth
C2 --> RobleDB
AdminAPI --> RobleDB

note right of PvpSim
Servicio de simulacion/desarrollo.
No define proxy Vite a backends;
el flujo completo local pasa por
cerebro-frontend en el puerto 5051.
end note

@enduml
