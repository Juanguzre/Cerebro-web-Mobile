# Informe De Estrategia Y Evidencia De Pruebas

## Modulos Evaluados

- `Auth`
- `Torneos`

## Fecha De Ejecucion

- `14 de mayo de 2026`

## 1. Estrategia De Verificacion

Con el fin de verificar que el sistema funciona correctamente y cumple los requerimientos funcionales definidos para los modulos de `Auth` y `Torneos`, se establecio una estrategia de validacion en tres niveles: pruebas por componentes, pruebas de integracion y pruebas de usabilidad. En esta fase del proyecto se ejecutaron y documentaron las pruebas correspondientes a los dos primeros niveles. Las pruebas de usabilidad quedan planificadas para una etapa posterior, ya que requieren la participacion de usuarios reales y observacion directa de su interaccion con la aplicacion.

La estrategia aplicada busca comprobar tanto el funcionamiento aislado de cada componente como la correcta colaboracion entre controladores, rutas, guards, validaciones, servicios y vistas del frontend.

## 2. Pruebas Por Componentes

### 2.1 Objetivo

Las pruebas por componentes tienen como objetivo validar el comportamiento aislado de unidades funcionales del sistema, tanto en backend como en frontend. Estas pruebas permiten confirmar que cada componente procesa correctamente entradas validas, rechaza entradas invalidas, delega las operaciones al servicio correspondiente y muestra mensajes coherentes al usuario.

### 2.2 Metodologia

- En backend se utilizaron pruebas unitarias con `Jest`.
- En frontend se utilizaron pruebas de componentes con `Vitest` y `React Testing Library`.
- Se evaluaron controladores, servicios, guards, utilidades, paginas y componentes clave de los flujos de autenticacion y torneos.

### 2.3 Criterios De Exito

- El componente acepta entradas validas y produce la respuesta esperada.
- El componente rechaza entradas invalidas antes de ejecutar la logica principal.
- La accion se delega correctamente al servicio o API correspondiente.
- Los mensajes de error o exito son visibles y coherentes.
- La interfaz representa correctamente el estado esperado segun el contexto del usuario.

### 2.4 Casos Representativos Evaluados

#### Auth

- Inicio de sesion con credenciales validas e invalidas.
- Registro de usuario.
- Verificacion de correo.
- Solicitud de recuperacion de contrasena.
- Restablecimiento de contrasena.
- Cierre de sesion.
- Verificacion de token.
- Consulta de usuarios autenticados.
- Delegacion completa de `AuthService` hacia `RobleService`.
- Rechazo de encabezados `Authorization` invalidos en `RobleAuthGuard`.
- Normalizacion de `sub`, `userId`, `id` o `usuarioId` en el payload autenticado.

#### Torneos

- Listado de torneos publicos y autenticados.
- Detalle publico y autenticado del torneo.
- Participantes publicos y autenticados.
- Bracket PvP publico y autenticado.
- Creacion de torneo `SERIE`.
- Edicion y cancelacion de torneos.
- Union a torneo mediante codigo.
- Resolucion de torneos privados por codigo.
- Cambio de estado del torneo.
- Visualizacion de ranking publico.
- Visualizacion de ranking autenticado.
- Inicio, finalizacion y avance de sesiones de torneo `SERIE`.
- Registro de resultados.
- Apertura de cruce PvP actual.
- Historial de participacion y resultados por usuario.
- Generacion, scoring y progreso de series Sudoku.
- Render de paginas de listado, formulario y detalle del torneo.

### 2.5 Evidencia De Ejecucion

Backend por componentes:

- Comando ejecutado: `npm test -- --runInBand`
- Resultado: `7 suites`, `65 pruebas`, `0 fallos`
- Cobertura ejecutada: `npm run test:cov -- --runInBand`
- Resultado de cobertura general del backend: `38.99% statements`, `30.22% branches`, `46.96% functions`, `39.58% lines`
- Cobertura especifica relevante:
  - `src/auth`: `89.41% statements`, `70.37% branches`, `100% functions`, `91.13% lines`
  - `src/torneos/utils`: `91.04% statements`, `72.56% branches`, `95.45% functions`, `92.57% lines`
  - `src/torneos/dto`: `92.85% statements`, `58.33% branches`, `100% functions`, `92.85% lines`

![Figura 1. Pruebas por componentes en backend](./capturas/backend-componentes.png)

**Figura 1.** Ejecucion exitosa de pruebas por componentes en backend para los modulos `Auth` y `Torneos`. Los resultados textuales de esta seccion fueron actualizados con la ejecucion del 14 de mayo de 2026.

Frontend por componentes:

- Comando ejecutado: `npm run test:run`
- Resultado: `10 archivos`, `36 pruebas`, `0 fallos`

![Figura 2. Pruebas por componentes en frontend](./capturas/frontend-componentes.png)

**Figura 2.** Ejecucion exitosa de pruebas por componentes en frontend para los modulos `Auth` y `Torneos`. Los resultados textuales de esta seccion fueron actualizados con la ejecucion del 14 de mayo de 2026.

## 3. Pruebas De Integracion

### 3.1 Objetivo

Las pruebas de integracion tienen como proposito verificar la interaccion entre componentes y servicios del sistema. En particular, se busco validar la colaboracion entre rutas HTTP, validaciones, guards de autenticacion, controladores y servicios del backend, comprobando que los flujos completos funcionen de forma consistente.

### 3.2 Metodologia

- Se utilizaron pruebas `e2e` con `Jest` y `Supertest`.
- Se evaluaron endpoints reales de los modulos `Auth` y `Torneos`.
- Se verificaron tanto flujos exitosos como manejo de errores ante entradas invalidas o intentos de acceso no permitidos.

### 3.3 Criterios De Exito

- Cada endpoint responde con el codigo HTTP esperado.
- Las validaciones bloquean payloads invalidos antes de llegar al servicio.
- Las rutas protegidas exigen autenticacion.
- Los flujos exitosos recorren correctamente controlador, validacion y servicio.
- Los errores son manejados de forma controlada, sin comprometer la estabilidad del sistema.

### 3.4 Flujos Completos Evaluados

#### Auth

- `login`
- `refresh`
- `signup`
- `signup-direct`
- `verify-email`
- `forgot-password`
- `reset-password`
- `verify-token`
- `users`
- `logout`

#### Torneos

- Listado publico.
- Detalle publico.
- Participantes publicos.
- Ranking publico.
- Bracket PvP publico.
- Listado autenticado.
- Detalle autenticado.
- Creacion autenticada de torneo.
- Edicion y cancelacion autenticada de torneo.
- Resolucion de torneo privado mediante codigo.
- Union a torneo mediante codigo.
- Cambio de estado del torneo.
- Inicio de sesion de torneo.
- Finalizacion de sesion de torneo.
- Avance de tablero de serie.
- Registro de resultado.
- Participantes, ranking y bracket autenticados.
- Apertura de match PvP actual.
- Historial de participacion.
- Resultados por usuario.
- Diagnostico de sesiones.
- Rechazo de solicitudes invalidas.

### 3.5 Evidencia De Ejecucion

Backend integracion:

- Comando ejecutado: `npm run test:e2e -- --runInBand`
- Resultado: `3 suites`, `41 pruebas`, `0 fallos`
- Compilacion backend: `npm run build`
- Resultado de compilacion: `OK`, sin errores de TypeScript/Nest.

![Figura 3. Pruebas de integracion en backend](./capturas/backend-integracion.png)

**Figura 3.** Ejecucion exitosa de pruebas de integracion en backend para los modulos `Auth` y `Torneos`. Los resultados textuales de esta seccion fueron actualizados con la ejecucion del 14 de mayo de 2026.

## 4. Pruebas De Usabilidad

Las pruebas de usabilidad no se presentan en este documento como evidencia ejecutada, ya que requieren sesiones controladas con usuarios reales o participantes externos. Esta fase se desarrollara posteriormente para evaluar facilidad de uso, claridad de flujos, tiempos de completitud de tareas y nivel de satisfaccion del usuario.

## 5. Conclusion

Con base en la evidencia obtenida, se concluye que los modulos `Auth` y `Torneos` cuentan con una cobertura funcional suficiente para los flujos principales de autenticacion, autorizacion por guard, gestion de torneos, sesiones `SERIE`, bracket PvP, rankings y consultas publicas/autenticadas. Las pruebas por componentes confirmaron el funcionamiento correcto de controladores, servicios, guardias y utilidades de manera aislada, mientras que las pruebas de integracion validaron la correcta interaccion entre rutas, validaciones, guards y servicios del backend. En consecuencia, el sistema presenta un comportamiento consistente y estable en los casos cubiertos por esta estrategia de pruebas.

