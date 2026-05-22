@startuml
title CEREBRO - Secuencia Torneos

actor Usuario
participant "Frontend Principal\n/Torneos" as FE
participant "TorneosModule\nContenedor1" as Torneos
participant "MatchModule\nContenedor2" as Match
database "ROBLE DB API" as DB

== Listado ==
Usuario -> FE : abrir /torneos

alt sin sesion
  FE --> Usuario : mostrar acceso restringido
else con sesion
  FE -> Torneos : GET /api/torneos
  Torneos -> DB : leer torneos y participacion
  DB --> Torneos
  Torneos --> FE : lista
  FE -> FE : separar oficiales, inscritos,\npropios y demas activos
end

== Crear torneo ==
Usuario -> FE : crear torneo
FE -> Torneos : POST /api/torneos
Torneos -> Torneos : validar tipo y configuracion

alt tipo PvP
  Torneos -> Torneos : validar bracket, dificultad y maxErrores
else serie por tiempo / ascendente
  Torneos -> Torneos : validar tableros, dificultad y duracion
end

Torneos -> DB : guardar torneo
Torneos --> FE : torneo creado

== Unirse a torneo ==
alt torneo publico
  Usuario -> FE : unirse
  FE -> Torneos : POST /api/torneos/{id}/unirse
else torneo privado
  Usuario -> FE : ingresar codigo
  FE -> Torneos : POST /api/torneos/resolver-codigo
  Torneos -> DB : buscar torneo por codigo
  Torneos --> FE : torneo encontrado
  FE -> Torneos : POST /api/torneos/{id}/unirse\ncodigoAcceso
end

Torneos -> DB : registrar participante
Torneos --> FE : inscripcion confirmada

== Jugar ==
alt torneo de serie
  FE -> Torneos : POST /sesiones/iniciar
  Torneos -> DB : crear sesion
  FE -> Torneos : finalizar/avanzar tablero
  Torneos -> DB : resultado y ranking
else torneo PvP
  FE -> Torneos : POST /{id}/pvp/abrir-match
  Torneos -> Match : crear/consultar match PvP\nincluye maxErrores
  Match --> Torneos : matchPath y estado
  Torneos -> DB : guardar asignacion bracket
  Torneos --> FE : redirigir a /pvp/{matchId}
end

@enduml
