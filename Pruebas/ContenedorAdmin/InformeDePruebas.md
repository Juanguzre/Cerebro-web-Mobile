# Informe De Estrategia Y Evidencia De Pruebas

## Contenedor Evaluado

- `Backend/ContenedorAdmin`

## Frontend Asociado

- `Frontend/AdminDashboard`

## Fecha De Ejecucion

- `14 de mayo de 2026`

## 1. Estrategia De Verificacion

Para `Admin` aplican tres capas de prueba: backend por componentes, backend de integracion y frontend. El contenedor expone rutas HTTP protegidas por autenticacion y rol `admin`, y ademas tiene una interfaz propia en `Frontend/AdminDashboard`; por eso la evidencia no debe quedar limitada a unitarias.

La verificacion cubre autenticacion administrativa contra ROBLE, guards, proxy hacia el contenedor principal, dashboard, actividad en vivo, health check y scripts principales del panel web.

## 2. Evidencias Por Modulo Y Capa

### 2.1 Admin Backend

Flujos cubiertos:

- `AuthService`: login contra ROBLE, verificacion de token, normalizacion de usuario y rechazo de usuarios sin rol `admin`.
- `RobleAuthGuard`: lectura de `Bearer token`, rechazo de tokens faltantes/vacios y asignacion de `accessToken`/`robleUser`.
- `AdminRoleGuard`: autorizacion exclusiva para rol `admin`.
- `AdminService`: creacion de torneos oficiales, sanitizacion de configuracion `SERIE`, rechazo de tipo invalido, cambio de estado, consulta de participantes/ranking/diagnostico y snapshot de dashboard.
- `LiveService`: heartbeats, inferencia de modo por ruta, sesiones en vivo, eventos recientes y subscripciones.
- `HealthController`: estado del contenedor y URL de documentacion.

Resultados:

- Comando ejecutado: `npx jest src --runInBand`
- Resultado: `6 suites`, `15 pruebas`, `0 fallos`.

![Figura 1. Admin Backend Componentes](./capturas/admin-backend-componentes.png)

**Figura 1.** Evidencia de pruebas backend por componentes para `Admin`.

### 2.2 Admin Integracion

Flujos cubiertos:

- Validacion HTTP de `POST /api/admin/auth/login`.
- Proteccion de rutas admin con `Bearer token` y rol `admin`.
- Delegacion de `GET /api/admin/overview`.
- Paso correcto de query params en `GET /api/admin/snapshot`.
- Respuesta `404` cuando no existe usuario en `GET /api/admin/users/:userId/games`.
- Validacion y respuesta de `POST /api/admin/torneos`.
- `POST /api/admin/live/heartbeat` para usuarios autenticados.
- Proteccion admin en `GET /api/admin/live/snapshot`.

Resultados:

- Comando ejecutado: `npx jest test/admin.e2e-spec.ts --runInBand`
- Resultado: `1 suite`, `5 pruebas`, `0 fallos`.

![Figura 2. Admin Backend Integracion](./capturas/admin-backend-integracion.png)

**Figura 2.** Evidencia de pruebas de integracion backend para `Admin`.

### 2.3 Admin Frontend

Flujos cubiertos:

- Login desde `AdminAuth`, almacenamiento de tokens y envio de `Authorization`.
- Limpieza de sesion y redireccion cuando el backend responde `403`.
- Normalizacion segura de rutas `next`.
- Render de metricas live, eventos recientes y sesiones activas en la vista de graficas.

Resultados:

- Comando ejecutado: `npm test`
- Resultado: `4 pruebas`, `0 fallos`.

![Figura 3. Admin Frontend](./capturas/admin-frontend.png)

**Figura 3.** Evidencia de pruebas frontend para `AdminDashboard`.

## 3. Resultados Consolidados

Backend completo:

- Comando ejecutado: `npm test -- --runInBand`
- Resultado: `7 suites`, `20 pruebas`, `0 fallos`.

Frontend Admin:

- Comando ejecutado: `npm test`
- Resultado: `4 pruebas`, `0 fallos`.

Compilacion backend:

- Comando ejecutado: `npm run build`
- Resultado: `OK`, sin errores de TypeScript/Nest.

## 4. Pruebas Implementadas

- `Backend/ContenedorAdmin/src/auth/auth.service.spec.ts`
- `Backend/ContenedorAdmin/src/common/guards/roble-auth.guard.spec.ts`
- `Backend/ContenedorAdmin/src/common/guards/admin-role.guard.spec.ts`
- `Backend/ContenedorAdmin/src/admin/admin.service.spec.ts`
- `Backend/ContenedorAdmin/src/live/live.service.spec.ts`
- `Backend/ContenedorAdmin/src/health/health.controller.spec.ts`
- `Backend/ContenedorAdmin/test/admin.e2e-spec.ts`
- `Backend/ContenedorAdmin/jest.config.cjs`
- `Frontend/AdminDashboard/tests/admin-dashboard.test.js`
- `Frontend/AdminDashboard/package.json`

## 5. Observaciones Tecnicas

El contenedor no tenia pruebas configuradas ni specs existentes. Se agrego `jest.config.cjs` para ejecutar pruebas TypeScript con `ts-jest` y se ignoro unicamente el diagnostico `TS151002`, asociado al uso de `module: nodenext`.

Durante la ejecucion inicial se instalo el arbol de dependencias con `npm ci` porque Jest no estaba disponible localmente.

## 6. Conclusion

Con base en la evidencia obtenida, `Admin` queda cubierto en backend por componentes, backend de integracion y frontend. La suite valida los flujos principales de autenticacion administrativa, autorizacion por rol, proxy administrativo, dashboard, actividad en vivo, health check y scripts del panel web.
