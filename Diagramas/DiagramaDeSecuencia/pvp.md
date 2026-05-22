@startuml
title CEREBRO - Secuencia PvP

actor "Jugador 1" as J1
actor "Jugador 2" as J2
participant "Frontend Principal\nPvP UI" as FE
participant "TorneosModule\nContenedor1" as Torneos
participant "MatchModule\nContenedor2" as Match
participant "SudokuModule" as Sudoku
participant "RankingModule" as Ranking
participant "PvpEventsGateway" as Realtime
participant "CerebroPvpSyncService" as Sync
database "ROBLE DB API" as DB

== Crear match ==
alt PvP independiente
  J1 -> FE : elegir dificultad y maxErrores
  FE -> Match : POST /api/pvp/match
else torneo PvP
  FE -> Torneos : abrir cruce PvP
  Torneos -> Match : POST /pvp/match\ntorneoId, tokenC1, maxErrores
  Match -> Torneos : validar torneo y participante
end

Match -> Sudoku : generar tablero por dificultad
Match -> DB : guardar match
Match -> DB : guardar config maxErrores\ncomo evento de match
Match --> FE : matchId / codigo

== Unirse ==
J2 -> FE : ingresar codigo o abrir cruce
FE -> Match : join-by-code o join
Match -> DB : activar match
Match -> Realtime : match.started
Realtime --> FE : evento en vivo

== Movimientos ==
loop hasta finalizar
  J1 -> FE : movimiento
  FE -> Match : POST /match/{id}/move
  Match -> Sudoku : validar celda
  Match -> DB : guardar movimiento

  alt errores > maxErrores
    Match -> DB : finalizar con derrota inmediata
    Match -> Ranking : actualizar ELO
    Match -> Sync : sincronizar historial PvP en C1
    Match -> Realtime : match.finished\nendedReason=mistake_limit
  else tablero completado
    Match -> DB : finalizar por tiempo/puntaje
    Match -> Ranking : actualizar ELO
    Match -> Sync : sincronizar historial PvP en C1
    Match -> Realtime : match.finished
  else continua
    Match -> Realtime : estado actualizado
  end
end

@enduml
