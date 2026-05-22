# Informe De Estrategia Y Evidencia De Pruebas

## Contenedor Evaluado

- `Backend/PvP`

## Modulos Incluidos

- `Auth`
- `PvP Match`
- `Ranking PvP`
- `Roble`

## Fecha De Ejecucion

- `21 de mayo de 2026`

## 1. Estrategia De Verificacion

Para `PvP` se aplicaron dos capas de prueba: backend por componentes y backend de integracion. El contenedor expone endpoints HTTP protegidos por autenticacion, reglas de validacion por DTO y logica de negocio asociada a creacion de partidas, union por codigo, movimientos, abandono y ranking competitivo.

La estrategia se enfoco en cubrir las piezas con mayor impacto funcional y menor acoplamiento externo:

- Servicios con logica deterministica, como `RankingService`.
- Controladores que dependen del usuario autenticado, como `PvpController` y `RankingController`.
- Wiring minimo del contenedor, como `AppController` y `RobleService`.
- Validacion HTTP real con `ValidationPipe`, rutas protegidas y delegacion correcta hacia servicios mockeados.

## 2. Evidencias Por Modulo Y Capa

### 2.1 PvP Backend Por Componentes

Flujos cubiertos:

- `RankingService`: recuperacion del ranking mas reciente por usuario, creacion por defecto, actualizacion de ELO, top 20 y ranking propio.
- `PvpController`: extraccion del `userId` desde JWT, delegacion de `createMatch`, `joinMatch`, `joinMatchByCode`, `makeMove`, `getMatch` y `forfeit`.
- `RobleService`: inicializacion correcta del servicio con dependencias mockeadas.
- `AppController`: respuesta base del contenedor.

Resultados:

- Comando ejecutado: `npm test -- --runInBand`
- Resultado: `4 suites`, `11 pruebas`, `0 fallos`.

### 2.2 PvP Backend De Integracion

Flujos cubiertos:

- Validacion HTTP de `POST /api/pvp/match`.
- Rechazo de payloads invalidos en creacion de match, union por codigo y movimientos.
- Delegacion correcta de `POST /api/pvp/match/join-by-code`.
- Delegacion correcta de `POST /api/pvp/match/:id/join`.
- Delegacion correcta de `POST /api/pvp/match/:id/move`.
- Delegacion correcta de `GET /api/pvp/match/:id`.
- Delegacion correcta de `POST /api/pvp/match/:id/forfeit`.
- Consulta autenticada de `GET /api/pvp/ranking`.
- Consulta autenticada de `GET /api/pvp/ranking/me`.
- Verificacion de la ruta base del contenedor en `GET /`.

Resultados:

- Comando ejecutado: `npm run test:e2e -- --runInBand`
- Resultado: `2 suites`, `12 pruebas`, `0 fallos`.

## 3. Resultados Consolidados

Backend por componentes:

- Comando ejecutado: `npm test -- --runInBand`
- Resultado: `4 suites`, `11 pruebas`, `0 fallos`.

Backend integracion:

- Comando ejecutado: `npm run test:e2e -- --runInBand`
- Resultado: `2 suites`, `12 pruebas`, `0 fallos`.

Compilacion backend:

- Comando ejecutado: `npm run build`
- Resultado: `OK`.

## 4. Pruebas Implementadas

- `Backend/PvP/src/app.controller.spec.ts`
- `Backend/PvP/src/roble/roble.service.spec.ts`
- `Backend/PvP/src/ranking/ranking.service.spec.ts`
- `Backend/PvP/src/match/pvp.controller.spec.ts`
- `Backend/PvP/test/app.e2e-spec.ts`
- `Backend/PvP/test/pvp.e2e-spec.ts`
- `Backend/PvP/test/jest-e2e.json`

## 5. Observaciones Tecnicas

El contenedor tenia cobertura automatizada muy limitada al inicio. Para estabilizar la suite se completo el mocking de dependencias en `RobleService`, se incorporaron pruebas unitarias para `RankingService` y `PvpController`, y se agrego una suite e2e especifica para los endpoints de `PvP` y `Ranking`.

Tambien se ajusto la configuracion de `jest-e2e` para resolver imports absolutos `src/...`, ya que `app.e2e-spec.ts` dependia de esa resolucion y sin ese mapeo la suite de integracion no podia ejecutarse de forma consistente.

## 6. Conclusion

Con base en la evidencia obtenida, el contenedor `PvP` queda cubierto en backend por componentes y por integracion para los flujos principales del modulo competitivo. La suite valida autenticacion aplicada sobre rutas protegidas, validacion de DTOs, delegacion de endpoints de partidas y consulta de ranking, ademas de verificar el calculo historico de ELO en el servicio de ranking.
