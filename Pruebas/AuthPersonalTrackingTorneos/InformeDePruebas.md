# Informe De Estrategia Y Evidencia De Pruebas

## Contenedor Evaluado

- `Backend/AuthPersonalTrackingTorneos`

## Modulos Incluidos

- `Auth`
- `PersonalTracking`
- `Torneos`

## Fecha De Ejecucion

- `14 de mayo de 2026`

## 1. Estrategia De Verificacion

Como `Auth`, `PersonalTracking` y `Torneos` hacen parte del mismo contenedor funcional, la evidencia se consolida en un solo informe. Para que la trazabilidad sea clara, las evidencias se organizan por modulo y por capa:

- `Auth Backend`
- `Auth Frontend`
- `PersonalTracking Backend`
- `PersonalTracking Frontend`
- `Torneos Backend`
- `Torneos Frontend`

La estrategia valida pruebas unitarias, pruebas de integracion backend y pruebas frontend asociadas a los flujos que consumen este contenedor.

## 2. Evidencias Por Modulo Y Capa

### 2.1 Auth Backend

Flujos cubiertos:

- Controlador y servicio de autenticacion.
- Guard `RobleAuthGuard`.
- `login`, `refresh`, `signup`, `signup-direct`, `verify-email`, `forgot-password`, `reset-password`, `verify-token`, `users` y `logout`.

Resultados:

- Unitarias: `3 suites`, `21 pruebas`, `0 fallos`.
- Integracion: `1 suite`, `13 pruebas`, `0 fallos`.

![Figura 1. Auth Backend](./capturas/auth-backend.png)

**Figura 1.** Evidencia de pruebas backend para `Auth`.

### 2.2 Auth Frontend

Flujos cubiertos:

- Inicio de sesion.
- Registro.
- Verificacion de correo.
- Solicitud de recuperacion de contrasena.
- Restablecimiento de contrasena.

Resultados:

- Frontend: `5 archivos`, `11 pruebas`, `0 fallos`.

![Figura 2. Auth Frontend](./capturas/auth-frontend.png)

**Figura 2.** Evidencia de pruebas frontend para `Auth`.

### 2.3 PersonalTracking Backend

Flujos cubiertos:

- Bootstrap de perfil y estadisticas iniciales.
- Perfiles, experiencia, niveles, rachas, logros y titulos.
- Progreso activo de Sudoku, sesiones de juego, estadisticas e historial PvP.
- Sincronizacion con torneos.

Resultados:

- Unitarias: `9 suites`, `32 pruebas`, `0 fallos`.
- Integracion: `1 suite`, `12 pruebas`, `0 fallos`.

![Figura 3. PersonalTracking Backend](./capturas/personaltracking-backend.png)

**Figura 3.** Evidencia de pruebas backend para `PersonalTracking`.

### 2.4 PersonalTracking Frontend

Flujos cubiertos:

- Pantalla de perfil.
- Carga de datos remotos de perfil.
- Estadisticas, logros, marco, racha e historial de torneos.
- Construccion HTTP de `apiClient` para endpoints del modulo.

Resultados:

- Frontend: `2 archivos`, `5 pruebas`, `0 fallos`.

![Figura 4. PersonalTracking Frontend](./capturas/personaltracking-frontend.png)

**Figura 4.** Evidencia de pruebas frontend para `PersonalTracking`.

### 2.5 Torneos Backend

Flujos cubiertos:

- Listado, detalle, participantes, ranking y bracket publico/autenticado.
- Creacion, edicion, cancelacion, union por codigo y resolucion de torneos privados.
- Cambio de estado, sesiones `SERIE`, avance de tableros y registro de resultados.
- Historial de participacion, resultados por usuario y flujos PvP asociados.

Resultados:

- Unitarias: `3 suites`, `43 pruebas`, `0 fallos`.
- Integracion: `1 suite`, `27 pruebas`, `0 fallos`.

![Figura 5. Torneos Backend](./capturas/torneos-backend.png)

**Figura 5.** Evidencia de pruebas backend para `Torneos`.

### 2.6 Torneos Frontend

Flujos cubiertos:

- Formulario de torneos.
- Listado de torneos.
- Vista de administracion/detalle de torneo.

Resultados:

- Frontend: `3 archivos`, `13 pruebas`, `0 fallos`.

![Figura 6. Torneos Frontend](./capturas/torneos-frontend.png)

**Figura 6.** Evidencia de pruebas frontend para `Torneos`.

## 3. Resultados Consolidados

Backend unitario completo:

- Comando ejecutado: `npm test -- --runInBand`
- Resultado: `16 suites`, `97 pruebas`, `0 fallos`.

Backend integracion completo:

- Comando ejecutado: `npm run test:e2e -- --runInBand`
- Resultado: `4 suites`, `53 pruebas`, `0 fallos`.

Frontend completo:

- Comando ejecutado: `npm run test:run`
- Resultado: `12 archivos`, `41 pruebas`, `0 fallos`.

Compilaciones:

- Backend: `npm run build`, resultado `OK`.
- Frontend: `npm run build`, resultado `OK`.

## 4. Observaciones Tecnicas

Durante la construccion de pruebas se reforzaron DTOs de `PersonalTracking` que podian perder campos con `ValidationPipe` y `whitelist`.

Tambien se ajusto la generacion de torneos en modo `SERIE` ascendente para agrupar tableros por dificultad de forma esperada: dos tableros por dificultad cuando la serie es de 12 y tres tableros por dificultad cuando la serie es de 18.

## 5. Conclusion

Con base en la evidencia consolidada, el contenedor `AuthPersonalTrackingTorneos` cuenta con cobertura automatizada para los flujos principales de autenticacion, seguimiento personal y gestion de torneos. La evidencia queda organizada por modulo y capa, cubriendo backend y frontend para `Auth`, `PersonalTracking` y `Torneos`.
