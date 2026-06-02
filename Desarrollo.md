# Manual de desarrollo

## 1. Propósito del documento

Este documento tiene como objetivo servir de guía técnica para comprender, mantener, extender y dar continuidad al desarrollo del proyecto. Está dirigido a futuros equipos de trabajo que necesiten familiarizarse rápidamente con la estructura del repositorio, la organización de la solución, los contenedores, los scripts, las variables de entorno y el flujo de trabajo del sistema.

## 2. Descripción general del proyecto desde la perspectiva de desarrollo

Cerebro es una plataforma web modular orientada a juegos de desafio mental, centrada inicialmente en Sudoku, que integra autenticacion, juego individual, seguimiento del progreso del usuario, competencia PvP, torneos y observabilidad administrativa. Desde la perspectiva de desarrollo, no se trata de una aplicacion monolitica, sino de una solucion distribuida en varios componentes que colaboran entre si: un frontend principal para la experiencia del jugador, un backend central para autenticacion, personal tracking y torneos, un backend especializado en PvP, un backend administrativo para metricas y monitoreo, y un dashboard administrativo como interfaz operativa. Ademas, el proyecto depende de ROBLE como servicio externo para autenticacion y persistencia.

El desarrollo del proyecto esta organizado alrededor de esta separacion de responsabilidades. Cada servicio mantiene un dominio funcional relativamente claro, lo que facilita trabajar de forma incremental sobre autenticacion, perfil, juego, competencia o administracion sin concentrar toda la logica en un unico punto. La comunicacion entre componentes se realiza principalmente mediante APIs REST, con apoyo adicional de sockets y webhooks en los flujos competitivos y mecanismos de observabilidad en los flujos administrativos. Esta organizacion tambien se refleja en el repositorio y en la orquestacion con contenedores, permitiendo levantar el entorno completo de manera reproducible y mantener una base adecuada para futuras extensiones, refactors o cambios de equipo.

### 2.1 Tecnologías principales

- **Lenguaje principal:** TypeScript, utilizado en los backends NestJS y en el frontend principal; JavaScript en el dashboard administrativo; HTML y CSS para interfaces web; y apoyo puntual de Python en scripts auxiliares de prueba.
- **Frontend principal:** React 18 con Vite en `Frontend/Principal`, utilizado para la interfaz del jugador, autenticacion, perfil, juego de Sudoku, torneos y flujo PvP.
- **Frontend administrativo:** HTML, CSS y JavaScript en `Frontend/AdminDashboard`, orientado a visualizacion operativa, autenticacion admin y monitoreo del sistema.
- **Backend:** NestJS sobre Node.js en `Backend/AuthPersonalTrackingTorneos/api`, `Backend/PvP` y `Backend/ContenedorAdmin`, con organizacion modular por controladores, servicios, DTOs y guards.
- **Tiempo real y comunicacion:** Socket.IO/WebSockets para eventos competitivos de PvP, ademas de APIs REST para la mayor parte de la integracion entre cliente y servicios.
- **Persistencia y autenticacion externa:** ROBLE como proveedor de autenticacion, validacion de tokens y operaciones de base de datos mediante sus endpoints de `auth` y `database`.
- **Documentacion y pruebas:** Swagger para documentar APIs; Jest y Supertest para pruebas backend unitarias e integracion; Vitest y React Testing Library para frontend; y scripts auxiliares de validacion para escenarios PvP.
- **Contenedores e infraestructura local:** Docker, Dockerfiles por servicio y `docker-compose.yml` para orquestar frontend, backends, dashboard administrativo y simulador PvP.
- **Cliente movil:** Expo/React Native en `Movil/Cerebros-app`, como canal complementario para la plataforma.

### 2.2 Componentes principales

- **Frontend principal:** aplicacion web del usuario final. Centraliza autenticacion, juego individual de Sudoku, perfil, estadisticas, torneos y acceso al modo PvP.
- **Backend AuthPersonalTrackingTorneos:** servicio central del dominio funcional. Gestiona autenticacion, bootstrap del perfil, experiencia, niveles, rachas, logros, estadisticas, sesiones y administracion de torneos.
- **Backend PvP:** servicio especializado en competencia uno contra uno. Implementa creacion de partidas, union por codigo, validacion de jugadas, abandono, cierre de match, ranking competitivo y sincronizacion de historial PvP.
- **Backend administrativo:** servicio de soporte operativo y observabilidad. Consolida snapshots, overview, datos de usuarios, actividad en vivo, heartbeats y consultas agregadas para administracion.
- **Dashboard administrativo:** interfaz web para administradores. Permite iniciar sesion, consultar metricas, revisar actividad en vivo y acceder a vistas de operacion del sistema.
- **Cliente movil:** aplicacion en Expo/React Native que extiende la plataforma a entorno movil y comparte logica de integracion con los servicios backend.
- **Libreria de Sudoku:** componente especializado en generacion, resolucion, verificacion de unicidad, evaluacion de dificultad y soporte de utilidades del juego.
- **ROBLE:** servicio externo del que dependen autenticacion, verificacion de tokens y persistencia de datos para los distintos modulos del sistema.
- **Orquestacion con contenedores:** capa transversal que integra los servicios anteriores para desarrollo y despliegue reproducible mediante Docker Compose.

## 3. Estructura del repositorio

El repositorio esta organizado por grandes dominios funcionales y de soporte: frontend, backend, cliente movil, libreria de juego, documentacion tecnica, diagramas y evidencia de pruebas. Esta organizacion busca reflejar la arquitectura modular del proyecto y facilitar que un equipo nuevo pueda ubicar rapidamente tanto el codigo de cada servicio como la documentacion necesaria para entenderlo, ejecutarlo y extenderlo.

### 3.1 Árbol general del repositorio

```text
/
|-- .github/
|-- Arquitectura/
|-- Backend/
|   |-- AuthPersonalTrackingTorneos/
|   |-- ContenedorAdmin/
|   |-- PvP/
|   `-- README.md
|-- Diagramas/
|-- Diseno/
|-- Frontend/
|   |-- AdminDashboard/
|   `-- Principal/
|-- Libreria/
|-- Movil/
|   `-- Cerebros-app/
|-- Pruebas/
|   |-- AuthPersonalTrackingTorneos/
|   |-- ContenedorAdmin/
|   `-- PvP/
|-- .gitignore
|-- Desarrollo.md
|-- docker-compose.yml
|-- Informe.md
|-- Instalacion.md
`-- README.md
```

### 3.2 Descripción de directorios y archivos relevantes

- **Frontend/Principal/**: contiene la aplicacion web principal del usuario final, incluyendo autenticacion, juego de Sudoku, perfil, torneos, integracion con PvP y consumo de APIs.
- **Frontend/AdminDashboard/**: contiene el panel web administrativo para monitoreo, datos agregados y actividad en vivo.
- **Backend/AuthPersonalTrackingTorneos/**: contiene el backend central del proyecto, responsable de autenticacion, perfiles, estadisticas, progreso del usuario y gestion de torneos.
- **Backend/ContenedorAdmin/**: contiene el backend administrativo que construye snapshots, overview, heartbeats y endpoints operativos para el dashboard.
- **Backend/PvP/**: contiene el backend especializado en partidas PvP, ranking competitivo, validacion de jugadas y eventos asociados al modo competitivo.
- **Movil/Cerebros-app/**: contiene el cliente movil del proyecto construido con Expo/React Native.
- **Libreria/**: contiene la libreria relacionada con la logica de Sudoku, usada como apoyo para generacion, resolucion y validacion del juego.
- **Pruebas/**: contiene informes de pruebas por contenedor, con evidencia consolidada de validacion backend, frontend e integracion.
- **Arquitectura/**: contiene documentacion de arquitectura y material explicativo de la solucion desde una perspectiva de alto nivel.
- **Diagramas/**: contiene diagramas del sistema, interaccion, arquitectura, componentes y secuencia usados como apoyo de documentacion tecnica.
- **Diseno/**: contiene recursos de diseño y material visual asociado a la interfaz o a la concepcion del proyecto.
- **.github/**: contiene automatizaciones del repositorio, incluyendo workflows de GitHub Actions para despliegue o integracion.
- **docker-compose.yml**: archivo principal de orquestacion de contenedores; define como se construyen y relacionan frontend, backends, dashboard y simulador.
- **README.md**: documento general de entrada al proyecto, util para una primera vision funcional del sistema.
- **Instalacion.md**: guia orientada a la preparacion del entorno y puesta en marcha del proyecto para nuevos equipos o desarrolladores.
- **Informe.md**: documento principal del proyecto desde la perspectiva academica o de entrega.
- **Desarrollo.md**: manual tecnico orientado a continuidad, mantenimiento y trabajo futuro sobre el repositorio.

## 4. Organización de la solución a nivel de código

La arquitectura del sistema se traduce en el codigo mediante una organizacion principalmente orientada por servicios y dominios funcionales. En lugar de concentrar toda la logica en una sola aplicacion, el repositorio separa frontend, backends especializados, cliente movil, libreria de juego y documentacion tecnica. Dentro de cada servicio, la estructura sigue convenciones propias de la tecnologia usada, pero en general mantiene una distribucion clara entre presentacion, logica de negocio, integracion con servicios externos y utilidades compartidas.

### 4.1 Organización por módulos o capas

El proyecto no esta organizado como una unica base de codigo por capas globales, sino como una composicion de servicios y aplicaciones que internamente combinan organizacion por dominios y por responsabilidades tecnicas.

- **Frontend principal:** en `Frontend/Principal/src` la organizacion gira alrededor de capas de interfaz y consumo de servicios. Se distinguen `pages` para pantallas principales, `components` para piezas reutilizables de UI, `routes` para navegacion, `context` para estado global compartido, `hooks` para logica reutilizable del lado cliente, `services` para integracion HTTP, `lib` para utilidades de apoyo y `styles` para estilos globales o compartidos.
- **Backend AuthPersonalTrackingTorneos:** en `Backend/AuthPersonalTrackingTorneos/api/src` la organizacion es modular por dominio. Existen modulos como `auth`, `personal-tracking`, `torneos`, `roble` y `common`. Cada modulo concentra controladores, servicios, DTOs, guards, utilidades y pruebas relacionadas con su propio contexto funcional.
- **Backend PvP:** en `Backend/PvP/src` la estructura tambien es modular por dominio. Los modulos principales son `match`, `ranking`, `auth`, `roble`, `sudoku`, `webhook` y `common`. Esto permite aislar la logica competitiva, el ranking, la validacion de jugadas, la integracion con ROBLE y las utilidades transversales.
- **Backend ContenedorAdmin:** en `Backend/ContenedorAdmin/src` la organizacion se centra en los modulos `admin`, `auth`, `live`, `health` y `common`. Aqui predomina la construccion de endpoints operativos, autenticacion administrativa, consolidacion de snapshots y soporte de observabilidad.
- **Cliente movil:** en `Movil/Cerebros-app` la organizacion responde a patrones de Expo/React Native, manteniendo separacion entre vistas, componentes e integraciones, aunque su nivel de madurez y cobertura puede diferir del frontend principal.
- **Libreria de Sudoku:** funciona como componente especializado y reutilizable, separado del codigo de los clientes y servicios para evitar duplicar logica de generacion, resolucion y validacion del juego.

En terminos practicos, la solucion combina tres criterios de organizacion: separacion por servicio, modularidad por dominio dentro de cada backend y separacion por responsabilidades dentro de las aplicaciones cliente. Este enfoque facilita mantenimiento, pruebas, despliegue independiente y evolucion incremental.

### 4.2 Relación entre componentes del sistema y código fuente

- **Interfaz web principal del usuario:** implementada principalmente en `Frontend/Principal/src`, con especial presencia en `pages`, `components`, `routes`, `context`, `hooks` y `services`.
- **Autenticacion y gestion de usuarios:** implementadas en `Backend/AuthPersonalTrackingTorneos/api/src/auth`, con apoyo del frontend principal en las vistas y servicios de autenticacion.
- **Seguimiento del usuario y progresion:** implementados en `Backend/AuthPersonalTrackingTorneos/api/src/personal-tracking`, mientras su consumo y visualizacion viven principalmente en `Frontend/Principal/src/pages`, `context` y `services`.
- **Torneos:** implementados en `Backend/AuthPersonalTrackingTorneos/api/src/torneos` y consumidos desde el frontend principal en paginas, formularios y servicios asociados a torneos.
- **PvP competitivo:** implementado en `Backend/PvP/src/match` y `Backend/PvP/src/ranking`, con soporte de `sudoku`, `webhook` y `common`; en el frontend principal se integra mediante paginas, hooks y servicios orientados al flujo PvP.
- **Observabilidad y administracion:** implementadas en `Backend/ContenedorAdmin/src/admin`, `live`, `auth` y `health`, mientras la interfaz operativa correspondiente se encuentra en `Frontend/AdminDashboard`.
- **Persistencia y autenticacion externa:** encapsuladas a traves de los modulos `roble` de los distintos backends, que abstraen la comunicacion con ROBLE y evitan distribuir directamente esa logica por todo el codigo.
- **Logica de Sudoku reutilizable:** centralizada en `Libreria/` y complementada, en el caso del backend PvP, por el modulo `Backend/PvP/src/sudoku` para necesidades del dominio competitivo.
- **Pruebas automatizadas:** distribuidas dentro de los propios servicios mediante archivos `*.spec.ts` y `test/*.e2e-spec.ts`, y complementadas por informes consolidados en `Pruebas/`.

Esta correspondencia entre arquitectura y codigo fuente es importante para la continuidad del proyecto, porque permite que un equipo nuevo no solo entienda que componentes existen, sino tambien exactamente en que zonas del repositorio debe intervenir cuando necesite modificar autenticacion, juego, estadisticas, torneos, PvP, administracion o despliegue.

## 5. Contenedores

El proyecto utiliza contenedores Docker como mecanismo principal para ejecutar de forma integrada los servicios web y backend. La orquestacion se define en `docker-compose.yml`, lo que permite construir y levantar el frontend principal, los backends especializados, el dashboard administrativo y el simulador PvP con una configuracion reproducible. Esta estrategia reduce diferencias entre ambientes de trabajo y facilita que nuevos integrantes del equipo puedan ejecutar el sistema sin tener que montar manualmente cada servicio por separado.

### 5.1 Contenedores utilizados

- **`frontend` / `Cerebro-frontend`:** sirve la aplicacion web principal del usuario final. Expone la interfaz de autenticacion, Sudoku, perfil, torneos y acceso al modo PvP.
- **`Cerebro-api`:** ejecuta el backend central `AuthPersonalTrackingTorneos`, responsable de autenticacion, seguimiento del usuario y gestion de torneos.
- **`backend-pvp` / `Cerebro-backend-pvp`:** ejecuta el backend especializado en PvP, ranking competitivo, validacion de jugadas y soporte de partidas uno contra uno.
- **`backend-admin` / `Cerebro-backend-admin`:** ejecuta el backend administrativo que consolida snapshots, datos agregados, heartbeats y endpoints de monitoreo.
- **`admin-dashboard` / `Cerebro-admin-dashboard`:** sirve la interfaz web administrativa consumida por operadores o administradores del sistema.
- **`pvp-simulador` / `Cerebro-pvp-simulador`:** levanta un entorno auxiliar para simulacion o validacion manual de flujos PvP.

Actualmente la solucion no define un contenedor propio de base de datos, ya que la autenticacion y persistencia dependen de ROBLE como servicio externo.

### 5.2 Archivos relacionados con contenedores

- **`docker-compose.yml`:** archivo principal de orquestacion. Define servicios, dependencias, puertos, variables de entorno y relaciones entre contenedores.
- **`Frontend/Principal/Dockerfile.frontend`:** Dockerfile usado para construir la imagen del frontend principal que se publica en el puerto `5051`.
- **`Frontend/Principal/Dockerfile`:** Dockerfile usado por el simulador PvP u otros flujos auxiliares basados en el frontend principal.
- **`Frontend/AdminDashboard/Dockerfile`:** Dockerfile para construir la imagen del dashboard administrativo.
- **`Backend/AuthPersonalTrackingTorneos/api/Dockerfile`:** Dockerfile del backend central.
- **`Backend/PvP/Dockerfile`:** Dockerfile del backend PvP.
- **`Backend/ContenedorAdmin/Dockerfile`:** Dockerfile del backend administrativo.
- **Archivos `.env` por servicio:** aunque no construyen contenedores por si solos, son parte esencial de la configuracion del entorno al inyectarse mediante `env_file` en varios servicios.

### 5.3 Construcción y ejecución de contenedores

La forma recomendada de trabajar con contenedores parte de la raiz del repositorio.

Construccion de imagenes:

```bash
docker compose build
```

Levantamiento del entorno:

```bash
docker compose up -d
```

Reconstruccion y recreacion forzada de servicios especificos cuando se modifica su codigo o Dockerfile:

```bash
docker compose up -d --build --force-recreate frontend backend-admin Cerebro-api backend-pvp admin-dashboard
```

Apagado del entorno:

```bash
docker compose down
```

En desarrollo tambien es comun reconstruir un unico servicio, por ejemplo `docker compose up -d --build backend-pvp`, cuando solo se trabaja sobre un backend especifico.

### 5.4 Redes, puertos y volúmenes

Los contenedores se comunican principalmente a traves de la red por defecto creada por Docker Compose. Esto permite que cada servicio resuelva a los demas por su nombre de servicio, por ejemplo `http://Cerebro-api:3000/api` o `http://backend-pvp:3001`, sin necesidad de configuraciones manuales de red adicionales.

Puertos expuestos o publicados mas relevantes:

- **`frontend`:** publica `5051:80`, por lo que la aplicacion principal queda accesible en `http://localhost:5051`.
- **`admin-dashboard`:** publica `127.0.0.1:5052:80`, por lo que el panel admin queda accesible en `http://127.0.0.1:5052`.
- **`pvp-simulador`:** publica `3003:3003`.
- **`backend-admin`:** expone internamente el puerto `3001` mediante `expose`, pensado para consumo entre contenedores.
- **`Cerebro-api` y `backend-pvp`:** no publican puertos al host en este compose; se consumen internamente desde los otros servicios por la red de Compose.

En cuanto a volumenes, el `docker-compose.yml` actual no declara volumenes persistentes personalizados. Esto significa que el stack depende sobre todo de imagenes reconstruibles, variables de entorno y servicios externos, mas que de almacenamiento persistente local dentro de Docker.

### 5.5 Recomendaciones para modificar contenedores

- Mantener la correspondencia entre el nombre del servicio en `docker-compose.yml`, su `container_name` y las URLs internas usadas por otros servicios.
- Si se cambia un puerto publicado, revisar referencias en documentacion, proxies frontend, variables `VITE_*` y pruebas manuales o automatizadas dependientes de ese acceso.
- Si se modifica un `Dockerfile`, reconstruir explicitamente el servicio afectado con `--build` y, cuando sea necesario, recrearlo con `--force-recreate` para evitar seguir usando capas antiguas.
- Antes de mover o renombrar un servicio, revisar `depends_on`, `env_file` y variables como `CONTENEDOR1_BASE_URL` y `CONTENEDOR2_BASE_URL`, porque varios servicios dependen de esos nombres para comunicarse.
- Evitar asumir persistencia local en contenedores, ya que el stack actual no define volumenes propios para datos de aplicacion.
- Mantener separados los cambios de infraestructura de los cambios funcionales cuando sea posible, para facilitar diagnostico si un servicio deja de construir o de comunicarse con los demas.
- Verificar siempre el impacto sobre ROBLE y sobre variables sensibles, ya que varios contenedores dependen de credenciales externas o archivos `.env` para iniciar correctamente.

## 6. Scripts y automatizaciones

Los scripts del proyecto se encuentran distribuidos principalmente en los `package.json` de cada subproyecto. No existe una unica capa central de automatizaciones para todo el repositorio; en cambio, cada aplicacion o servicio expone sus propios comandos de desarrollo, build, pruebas y ejecucion. Por esta razon, al trabajar sobre un modulo especifico es importante ejecutar los scripts desde la carpeta correspondiente y no asumir que todos los comandos existen en la raiz del proyecto.

### 6.1 Scripts principales

Los scripts mas relevantes por subproyecto son los siguientes:

- **`Frontend/Principal`**
  - `npm run dev`: inicia el frontend principal con Vite en modo desarrollo.
  - `npm run build`: genera la version de produccion del frontend principal.
  - `npm run preview`: sirve localmente la build generada por Vite.
  - `npm run test`: ejecuta pruebas con Vitest en modo interactivo.
  - `npm run test:run`: ejecuta las pruebas frontend una sola vez.
- **`Frontend/AdminDashboard`**
  - `npm test`: ejecuta las pruebas del dashboard administrativo con `node --test`.
- **`Backend/AuthPersonalTrackingTorneos/api`**
  - `npm run build`: compila el backend central con NestJS.
  - `npm run start`: inicia el servicio en modo normal.
  - `npm run start:dev`: inicia el backend en modo watch para desarrollo.
  - `npm run start:debug`: inicia el backend con soporte de depuracion.
  - `npm run start:prod`: ejecuta la salida compilada desde `dist/main`.
  - `npm run format`: aplica Prettier sobre codigo fuente y pruebas.
  - `npm run lint`: ejecuta ESLint con `--fix`.
  - `npm test`: ejecuta pruebas unitarias/backend por componentes.
  - `npm run test:watch`: ejecuta Jest en modo observacion.
  - `npm run test:cov`: ejecuta pruebas con cobertura.
  - `npm run test:debug`: ejecuta Jest con soporte de depuracion.
  - `npm run test:e2e`: ejecuta pruebas de integracion definidas en `test/jest-e2e.json`.
- **`Backend/PvP`**
  - usa esencialmente el mismo conjunto de scripts del backend central: `build`, `start`, `start:dev`, `start:debug`, `start:prod`, `format`, `lint`, `test`, `test:watch`, `test:cov`, `test:debug` y `test:e2e`.
- **`Backend/ContenedorAdmin`**
  - `npm run build`: compila el backend administrativo.
  - `npm run start`: inicia el servicio en modo normal.
  - `npm run start:dev`: inicia el servicio en modo watch.
  - `npm run start:prod`: ejecuta la salida compilada.
  - `npm run lint`: ejecuta ESLint sobre el codigo del contenedor admin.
  - `npm test`: ejecuta la suite de pruebas del contenedor admin.
- **`Movil/Cerebros-app`**
  - `npm start`: inicia Expo.
  - `npm run android`: abre el flujo de desarrollo para Android.
  - `npm run ios`: abre el flujo de desarrollo para iOS.
  - `npm run web`: levanta la app movil en modo web.
  - `npm run lint`: ejecuta el lint del proyecto Expo.
  - `npm run reset-project`: ejecuta el script de reseteo del proyecto Expo.

A nivel de infraestructura, tambien es comun complementar estos scripts con comandos de Docker Compose desde la raiz del repositorio, especialmente `docker compose build`, `docker compose up -d` y `docker compose down`.

### 6.2 Ubicación de scripts auxiliares

Los scripts auxiliares o no estrictamente ligados a un `package.json` se encuentran en ubicaciones puntuales del repositorio:

- **`Backend/PvP/test_pvp.py`**: script auxiliar en Python para validaciones o simulaciones relacionadas con el flujo PvP.
- **`Movil/Cerebros-app/scripts/reset-project.js`**: script usado por Expo para reiniciar o normalizar el proyecto movil.
- **`.github/workflows/`**: aunque no son scripts de ejecucion local tradicional, contienen automatizaciones relevantes para integracion y despliegue del proyecto.

En este repositorio no existe una carpeta raiz unica como `scripts/` o `tools/` que concentre todas las automatizaciones; por eso es recomendable inspeccionar el `package.json` y las carpetas internas del modulo sobre el que se va a trabajar.

### 6.3 Consideraciones para su uso

- Ejecutar cada script desde la carpeta correcta del subproyecto al que pertenece.
- Verificar previamente que las dependencias de Node esten instaladas en el modulo correspondiente antes de usar scripts de `npm`.
- En los backends NestJS, varios scripts requieren archivos `.env` validos para que el servicio pueda levantar correctamente o integrarse con ROBLE.
- Los scripts de pruebas backend pueden depender de configuracion adicional, mocks o resolucion correcta de imports; por eso conviene correrlos desde el entorno donde ya se hayan instalado dependencias y archivos de configuracion.
- Los scripts del cliente movil dependen de tener Expo y el entorno de desarrollo movil correctamente instalado.
- Los comandos de Docker Compose deben ejecutarse desde la raiz del repositorio, ya que dependen de `docker-compose.yml` y de rutas relativas hacia los distintos servicios.
- Antes de ejecutar scripts que reconstruyan contenedores o integren servicios, conviene revisar si hay cambios locales no comprometidos, especialmente en archivos de entorno o configuracion compartida.

## 7. Variables de entorno

Las variables de entorno son un elemento central del proyecto porque controlan integraciones externas, puertos, URLs internas entre contenedores, origenes permitidos y credenciales administrativas. La mayor parte de los servicios no puede operar correctamente sin una configuracion minima de entorno, especialmente los backends que dependen de ROBLE y de la comunicacion entre contenedores.

### 7.1 Variables requeridas

Las variables mas importantes o requeridas por servicio son las siguientes:

- **Backend AuthPersonalTrackingTorneos**
  - `ROBLE_AUTH_BASE`: base URL del servicio de autenticacion de ROBLE.
  - `ROBLE_DB_BASE`: base URL del servicio de base de datos de ROBLE.
  - `ROBLE_DBNAME`: nombre de la base de datos usada por el backend central.
  - `ROBLE_AUTH_USERS_PATHS`: ruta o plantilla para listado de usuarios desde ROBLE.
  - `PORT`: puerto del servicio.
  - `FRONTEND_ORIGIN`: origenes permitidos para CORS.
  - `CONTENEDOR2_BASE_URL`: URL interna del backend PvP para integraciones relacionadas con competencia.
  - `ROBLE_ALLOW_SELF_SIGNED`: habilita o deshabilita certificados self-signed cuando aplica.
- **Backend PvP**
  - `ROBLE_AUTH_BASE`: base URL de autenticacion ROBLE.
  - `ROBLE_DB_BASE`: base URL de base de datos ROBLE.
  - `ROBLE_DBNAME`: nombre de la base de datos del modulo PvP.
  - `PORT`: puerto del backend PvP.
  - `CONTENEDOR1_BASE_URL`: URL del backend central para validaciones e integraciones de torneo.
  - `CONTENEDOR1_REQUEST_TIMEOUT_MS`: timeout para llamadas al backend central.
  - `ROBLE_REQUEST_TIMEOUT_MS`: timeout para llamadas a ROBLE.
  - `CONTENEDOR1_SERVICE_EMAIL` y `CONTENEDOR1_SERVICE_PASSWORD`: credenciales de servicio para sincronizacion PvP hacia el backend central cuando se usan.
- **Backend ContenedorAdmin**
  - `PORT`: puerto del backend administrativo.
  - `CONTENEDOR1_BASE_URL`: URL del backend central.
  - `CONTENEDOR2_BASE_URL`: URL del backend PvP.
  - `ROBLE_AUTH_BASE`: base URL de autenticacion ROBLE.
  - `ROBLE_DB_BASE`: base URL de base de datos ROBLE.
  - `ROBLE_DBNAME`: base de datos objetivo para ciertas consultas administrativas.
  - `ADMIN_API_TOKEN`, `ADMIN_REFRESH_TOKEN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`: mecanismos posibles de autenticacion administrativa.
  - `ADMIN_CACHE_TTL_MS`: tiempo de cache para snapshots o datos agregados.
  - `ADMIN_LIVE_TTL_MS`, `ADMIN_LIVE_CLEANUP_INTERVAL_MS`, `ADMIN_LIVE_MAX_EVENTS`: variables de comportamiento del modulo live.
  - `ROBLE_ALLOW_SELF_SIGNED`: configuracion opcional para certificados self-signed.
- **Frontend Principal**
  - `VITE_AUTH_API_BASE_URL`: base URL del backend central.
  - `VITE_PVP_API_BASE_URL`: base URL del backend PvP.
  - `VITE_PVP_WEBHOOK_RECEIVER_URL`: endpoint receptor de webhooks o integracion relacionada.
  - `VITE_PVP_WEBSOCKET_URL`: URL del websocket de PvP.
  - `VITE_APP_BASE_PATH`: base path de la aplicacion en Vite.
- **Cliente movil**
  - `EXPO_PUBLIC_Cerebro_BASE_URL`: base URL general del ecosistema Cerebro.
  - `EXPO_PUBLIC_AUTH_API_BASE_URL`: base URL del backend de autenticacion/central consumido por la app movil.

Algunas variables pueden tener valores por defecto en codigo o en `docker-compose.yml`, pero aun asi deben ser revisadas al cambiar de entorno.

### 7.2 Variables por ambiente

Las variables cambian segun el entorno de ejecucion, especialmente en estos aspectos:

- **Desarrollo local:** suelen apuntar a `localhost`, a puertos publicados por Docker o a servicios levantados manualmente. Ejemplos: `FRONTEND_ORIGIN` con origenes locales, `CONTENEDOR1_BASE_URL=http://localhost:3002` en algunos escenarios, o `VITE_AUTH_API_BASE_URL=/api` cuando se usa proxy.
- **Entorno Docker local integrado:** varias variables dejan de apuntar a `localhost` y pasan a resolverse por nombre de servicio dentro de la red de Compose, como `http://Cerebro-api:3000/api` o `http://backend-pvp:3001`.
- **Despliegue/OpenLab o produccion:** cambian los dominios publicos, los origenes permitidos, las credenciales administrativas y, potencialmente, las bases de datos ROBLE asociadas a cada servicio.
- **Pruebas:** algunas variables pueden ser sustituidas por mocks, valores de timeout mas bajos o archivos `.env` especificos del servicio, dependiendo de si la prueba es unitaria, de integracion o de contenedores.

En terminos practicos, las variables mas sensibles al ambiente son las URLs de integracion, credenciales administrativas, nombre de base de datos ROBLE, puertos, origenes CORS y configuraciones de tiempo de espera.

### 7.3 Archivos de configuración

Los archivos de entorno localizados actualmente en el repositorio son:

- **`Backend/AuthPersonalTrackingTorneos/api/.env`**: configuracion principal del backend central.
- **`Backend/PvP/.env`**: configuracion principal del backend PvP.
- **`Backend/ContenedorAdmin/.env.example`**: plantilla de referencia para variables del backend administrativo.
- **`Backend/ContenedorAdmin/.env`**: configuracion local del backend administrativo, cuando existe en el entorno de desarrollo.
- **`Frontend/Principal/.env`**: configuracion del frontend principal con variables `VITE_*`.

Ademas de estos archivos, `docker-compose.yml` inyecta variables mediante `env_file` y mediante bloques `environment`, por lo que la configuracion efectiva de un contenedor puede resultar de la combinacion de ambos mecanismos.

La recomendacion para nuevos equipos es partir de los `.env` existentes o de `.env.example` cuando aplique, revisar cada valor segun el entorno objetivo y evitar asumir que los valores de desarrollo local coinciden con los del despliegue integrado o productivo.

### 7.4 Manejo seguro de secretos

- Tratar como sensibles todas las credenciales administrativas y de servicio, especialmente `ADMIN_API_TOKEN`, `ADMIN_REFRESH_TOKEN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CONTENEDOR1_SERVICE_EMAIL` y `CONTENEDOR1_SERVICE_PASSWORD`.
- Considerar tambien sensibles los nombres de base de datos y endpoints de integracion cuando esten asociados a entornos reales de ROBLE.
- No subir al repositorio valores reales de tokens, contrase�as o credenciales de administracion; para compartir configuracion base, preferir archivos tipo `.env.example`.
- Mantener separados los valores de desarrollo, pruebas y despliegue productivo, evitando reutilizar secretos de produccion en ambientes locales.
- Si se modifica una variable sensible en un contenedor o servicio, revisar el impacto en `docker-compose.yml`, en los `.env` relacionados y en cualquier automatizacion de despliegue o GitHub Actions.
- Documentar el nombre y el proposito de la variable en el repositorio, pero gestionar sus valores reales por canales seguros externos al control de versiones.

## 8. Flujo de trabajo de desarrollo

El flujo de trabajo recomendado busca reducir friccion al incorporar cambios en un proyecto con varios servicios y dependencias externas. Dado que la solucion esta dividida entre frontend, backends especializados, cliente movil y contenedores, la forma de trabajar mas segura consiste en preparar primero el entorno, delimitar el modulo que se va a modificar, validar localmente el impacto del cambio y solo despues integrar los ajustes al repositorio principal.

### 8.1 Preparación del entorno

Para empezar a desarrollar se recomienda seguir, en orden, estos pasos:

- Clonar el repositorio en la maquina de trabajo.
- Revisar `README.md`, `Instalacion.md` y este `Desarrollo.md` para entender arquitectura, requisitos y forma de ejecucion.
- Instalar las dependencias del modulo sobre el que se va a trabajar; por ejemplo, `npm install` dentro de `Frontend/Principal`, `Backend/AuthPersonalTrackingTorneos/api`, `Backend/PvP`, `Backend/ContenedorAdmin` o `Movil/Cerebros-app`, segun corresponda.
- Configurar los archivos `.env` necesarios para los servicios involucrados, verificando especialmente variables ROBLE, URLs internas y credenciales administrativas.
- Decidir si el trabajo se realizara sin contenedores o con el entorno integrado por Docker Compose. Para cambios transversales entre frontend y varios backends, suele ser mas practico usar contenedores.
- Levantar los servicios requeridos. En entorno integrado, esto normalmente implica `docker compose up -d`; en desarrollo por modulo, puede bastar con iniciar solo el servicio afectado con su script `start:dev`, `dev` o equivalente.
- Verificar que el servicio o la interfaz queden accesibles antes de comenzar a modificar codigo.

### 8.2 Desarrollo de nuevas funcionalidades

La recomendacion general es trabajar cada cambio a partir de un alcance claro y de un modulo bien identificado. Dado que el proyecto tiene varios backends y clientes, conviene evitar cambios simultaneos sin una razon tecnica clara.

- Crear una rama de trabajo para la funcionalidad, ajuste o correccion que se vaya a implementar.
- Identificar primero el dominio afectado: autenticacion, personal tracking, torneos, PvP, administracion, frontend principal o cliente movil.
- Realizar los cambios manteniendo la organizacion existente del codigo: modulos por dominio en los backends, capas de interfaz y servicios en el frontend, y separacion de responsabilidades entre servicios.
- Si el cambio afecta contratos HTTP, actualizar tambien DTOs, validaciones, clientes API y cualquier prueba relacionada.
- Si el cambio modifica un flujo visible para el usuario, revisar el impacto tanto en frontend como en backend y no asumir que un cambio en una sola capa es suficiente.
- Siempre que sea posible, acompañar la funcionalidad con pruebas nuevas o con actualizacion de pruebas existentes, especialmente en los modulos que ya tienen cobertura automatizada.
- Si el cambio impacta contenedores, variables de entorno o integraciones entre servicios, documentar el ajuste de inmediato para no dejar conocimiento oculto en el codigo.

En este proyecto es especialmente importante distinguir entre cambios locales de UI y cambios de contrato entre servicios, porque varios errores suelen aparecer no por la implementacion aislada, sino por desalineacion entre frontend, backends y entorno.

### 8.3 Ejecución de pruebas y validaciones

Antes de integrar cambios se recomienda ejecutar validaciones acordes al modulo afectado. No siempre es necesario correr todo el stack de pruebas, pero si debe validarse al menos el area impactada.

- En `Frontend/Principal`: ejecutar `npm run test:run` y, cuando el cambio lo justifique, `npm run build`.
- En `Frontend/AdminDashboard`: ejecutar `npm test`.
- En `Backend/AuthPersonalTrackingTorneos/api`: ejecutar `npm test`, `npm run test:e2e` cuando aplique, y `npm run build`.
- En `Backend/PvP`: ejecutar `npm test`, `npm run test:e2e` cuando aplique, y `npm run build`.
- En `Backend/ContenedorAdmin`: ejecutar `npm test` y `npm run build`.
- En `Movil/Cerebros-app`: ejecutar al menos `npm run lint` y probar el flujo correspondiente en Expo si el cambio afecta la app movil.
- Si el cambio impacta infraestructura o integracion entre servicios, reconstruir y levantar contenedores con `docker compose build` y `docker compose up -d` o con un rebuild dirigido al servicio afectado.

Adicionalmente, para cambios sensibles en autenticacion, torneos, PvP o administracion, conviene realizar una validacion manual minima del flujo completo, ya que parte del comportamiento depende de integraciones con ROBLE y de comunicacion entre contenedores.

### 8.4 Integración de cambios

La incorporacion de cambios al repositorio principal debe hacerse de forma controlada. La practica recomendada es integrar cambios pequenos, con alcance claro y acompanados por validacion minima demostrable.

- Mantener el trabajo en ramas separadas mientras el cambio esta en desarrollo.
- Antes de integrar, revisar que el codigo compile, que las pruebas del modulo afectado pasen y que no se hayan introducido cambios accidentales en archivos de entorno o configuracion compartida.
- Preparar commits con mensajes claros que reflejen la funcionalidad o correccion realizada.
- Cuando el equipo utilice revisiones, someter el cambio a revision tecnica antes de fusionarlo.
- Tener presente que el flujo de despliegue automatizado definido en `.github/workflows/main.yml` se activa por `push` a la rama `release`; por ello, no conviene promover a esa rama cambios no verificados localmente o en entorno integrado.
- Si el cambio requiere despliegue, verificar ademas que no rompe construccion de contenedores ni dependencias entre servicios antes de incorporarlo a `release`.

En resumen, el criterio minimo para integrar cambios deberia incluir: comprension clara del modulo afectado, validacion local del comportamiento esperado, pruebas o builds relevantes en estado satisfactorio y documentacion actualizada cuando el cambio altere infraestructura, variables, scripts o flujos del sistema.

## 9. Dependencias y servicios externos

La solucion depende de varios servicios externos y de integraciones tecnicas que condicionan autenticacion, persistencia, despliegue y parte del comportamiento competitivo. Para continuidad del desarrollo es importante entender que no todo el sistema vive dentro del repositorio: varios flujos clave requieren endpoints, credenciales y configuraciones que provienen de infraestructura externa o de servicios de terceros.

### 9.1 Servicios externos integrados

- **ROBLE Auth:** servicio externo utilizado para autenticacion, login, refresh, verificacion de token y, en algunos flujos, consulta de usuarios.
- **ROBLE Database:** servicio externo utilizado para lectura, insercion y actualizacion de informacion persistente de los distintos modulos.
- **OpenLab / servidor de despliegue:** entorno donde se publica la aplicacion y hacia el cual se orienta el workflow automatizado de despliegue en la rama `release`.
- **GitHub Actions:** servicio de automatizacion usado para ejecutar el flujo de despliegue definido en `.github/workflows/main.yml`.
- **Socket.IO/WebSockets:** aunque la implementacion vive en el propio backend PvP, el flujo de tiempo real depende de conectividad de red estable entre cliente y servicio websocket.
- **Expo ecosystem:** en el cliente movil, el flujo de desarrollo depende de las herramientas y servicios asociados a Expo para ejecutar la app en web o dispositivos.

Entre estas dependencias, ROBLE es la mas critica, porque concentra autenticacion y persistencia para varios contenedores del sistema.

### 9.2 Requisitos de acceso

Un equipo nuevo necesita como minimo los siguientes accesos o configuraciones para trabajar de manera completa sobre el proyecto:

- Credenciales o configuracion valida para los endpoints de ROBLE (`ROBLE_AUTH_BASE`, `ROBLE_DB_BASE`, `ROBLE_DBNAME` y variables relacionadas).
- Archivos `.env` correctamente configurados para `Backend/AuthPersonalTrackingTorneos/api`, `Backend/PvP`, `Backend/ContenedorAdmin` y `Frontend/Principal`.
- Credenciales administrativas o tokens de servicio cuando se requiera operar el backend admin o la sincronizacion entre servicios, por ejemplo `ADMIN_API_TOKEN`, `ADMIN_REFRESH_TOKEN`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CONTENEDOR1_SERVICE_EMAIL` y `CONTENEDOR1_SERVICE_PASSWORD`.
- Acceso al servidor o a los secretos configurados en GitHub Actions si el equipo tambien va a intervenir el despliegue hacia OpenLab.
- En caso de trabajar sobre la app movil, un entorno Expo funcional y, segun la prueba, acceso a emuladores, dispositivo fisico o navegador.

En la practica, sin configuracion valida de ROBLE el equipo puede avanzar en parte del desarrollo local, pero no podra validar completamente flujos de autenticacion, persistencia real, torneos o interacciones administrativas dependientes de datos oficiales.

### 9.3 Consideraciones de desarrollo y pruebas

- Se debe tener en cuenta que la base de datos de el modulo de PVP es diferente a la del modulo central, por lo que las consultas, credenciales y configuraciones de entorno deben ser revisadas cuidadosamente para cada servicio.
- No todos los flujos del sistema tienen un sandbox externo independiente; varias pruebas dependen del entorno ROBLE real o de configuraciones equivalentes.
- Existen pruebas automatizadas que mockean servicios y permiten validar bastante logica sin depender siempre del entorno externo, especialmente en backends y frontend.
- Para integraciones reales, conviene asumir que pueden aparecer limitaciones asociadas a credenciales faltantes, permisos insuficientes, nombres de base de datos incorrectos o endpoints no disponibles.
- El proyecto ya ha requerido ajustes por restricciones reales del entorno externo, por ejemplo al eliminar supuestos de lectura publica cuando ROBLE no ofrecía ese soporte.
- En cambios sobre PvP, torneos o administracion, es recomendable complementar la prueba automatizada con una validacion manual del flujo integrado, porque parte del comportamiento solo se observa cuando varios servicios interactuan entre si.
- Si no se cuenta con acceso completo al entorno externo, una estrategia razonable es desarrollar con mocks, pruebas unitarias, e2e controladas y reconstruccion local de contenedores, dejando las verificaciones dependientes de ROBLE para una etapa posterior de integracion.

### 9.4 Estructura de tablas en ROBLE

La persistencia del proyecto se organiza en dos bases de datos ROBLE separadas: una base central asociada a `AuthPersonalTrackingTorneos` y una base especializada asociada al backend `PvP`. Esta separacion mantiene aislados los datos generales de usuario, progreso y torneos frente al estado operativo de las partidas competitivas.

Las estructuras descritas a continuacion se derivan de los endpoints, DTOs, interfaces y operaciones `read`, `insert` y `update` implementadas en el repositorio. ROBLE administra la creacion fisica de las tablas por fuera del codigo fuente, por lo que esta seccion documenta el contrato que consume la aplicacion y no reemplaza una exportacion oficial del esquema configurado en ROBLE.

Convenciones generales:

- ROBLE suele exponer `_id` como identificador de fila autogenerado. Algunas tablas sincronizadas tambien aceptan `id` por compatibilidad.
- Los sufijos `?` indican campos opcionales y `| null` indica campos que pueden almacenarse sin valor.
- El identificador del usuario proviene de ROBLE Auth. No existe una tabla local `Usuarios`: las tablas de negocio referencian el `sub` o identificador externo mediante variantes como `usuarioId`, `usuarioID` o `user_id`.
- Algunos campos complejos se persisten como objetos o JSON serializado, por ejemplo `configuracion`, `snapshot`, `serieProgress` y `eventos`.
- Existen variantes historicas de nombres de columna. Deben conservarse al modificar servicios existentes para no romper registros previos.

#### 9.4.1 Base de datos central: usuarios, progreso y catalogos

| Tabla | Campos observados | Uso principal |
| --- | --- | --- |
| `Perfil` | `_id`, `usuarioId`, `nombre?`, `correo?`, `nivel`, `experiencia`, `rachaActual`, `rachaMaxima`, `salvadoresRacha`, `tituloActivo?`, `marco?`, `activa?` | Perfil y progresion general del usuario. |
| `Juego` | `_id`, `nombre`, `descripcion?`, `esRankeado?` | Catalogo de juegos disponible para inicializar estadisticas. |
| `EstadisticasJuegoUsuario` | `_id`, `usuarioId`, `juegoId`, `elo`, `partidasJugadas`, `victorias`, `derrotas`, `empates`, `ligaId?` | Estadisticas acumuladas por usuario y juego. |
| `SesionJuego` | `_id`, `usuarioID`, `juegoId`, `puntaje`, `resultado`, `cambioElo`, `tiempo?`, `idseed?`, `seed?`, `dificultad?`, `jugadoEn` | Historial de partidas individuales y datos importados desde invitado. |
| `seedsSudoku` | `id?`, `_id?`, `seed`, `dificultad`, `huecos` | Catalogo de semillas reproducibles clasificadas por dificultad. |
| `PartidaSudokuActiva` | `_id`, `usuarioID`, `juegoId`, `estado`, `snapshot`, campos de fecha | Persistencia temporal para reanudar una partida individual de Sudoku. |
| `Logro` | `_id`, `nombre`, `descripcion`, `xpRequerido`, `icono?`, `esSecreto` | Catalogo de logros disponibles. |
| `LogroUsuario` | `_id`, `usuarioId`, `logroId`, `desbloqueadoEn` | Relacion de logros desbloqueados por usuario. |
| `Titulo` | `_id`, `nombre`, `descripcion`, `rareza`, `iconoUrl?`, `creadoEn?` | Catalogo de titulos que pueden mostrarse en el perfil. |

El campo `snapshot` de `PartidaSudokuActiva` guarda el estado necesario para continuar un tablero:

```text
snapshot = {
  difficultyKey, difficultyLabel,
  board, puzzle, solution, notes,
  selectedCell?, noteMode, highlightEnabled,
  paused, completed, seconds,
  errorCount, hintsUsed, hintsRemaining, hintLimit,
  seed?, seedId?, statusMessage?
}
```

En `PartidaSudokuActiva`, `estado` toma los valores `activa`, `completada` o `descartada`. Para fechas existen columnas de compatibilidad como `creadaEn`, `ultimaActividadEn`, `ultimaActi`, `cerradoEn`, `createdAt`, `updatedAt`, `lastActivityAt` y `closedAt`. El servicio intenta usar `ultimaActividadEn` y recurre a `ultimaActi` cuando la configuracion existente de ROBLE no admite la primera columna.

#### 9.4.2 Base de datos central: torneos

| Tabla | Campos observados | Uso principal |
| --- | --- | --- |
| `Torneos` | `_id`, `nombre`, `descripcion`, `creadorId`, `creadorNombre?`, `codigoAcceso`, `esPublico`, `estado`, `tipo`, `fechaInicio`, `fechaFin`, `recurrencia`, `configuracion`, `fechaCreacion` | Definicion y estado general de cada torneo. |
| `Participantes` | `_id`, `torneoId`, `usuarioId`, `usuarioNombre?`, `fechaUnion` | Inscripciones de usuarios a torneos. |
| `SesionesTorneo` | `_id`, `torneoId`, `usuarioId`, `usuarioNombre?`, `juegoId`, `estado`, `seed`, `seedId`, `intentoNumero`, `fechaInicio`, `fechaFin`, `tiempoTranscurrido`, `puntajeFinal`, `errores`, `pistasUsadas`, `serieProgress?` | Ejecucion oficial de una participacion en torneo. |
| `ResultadosTorneo` | `_id`, `torneoId`, `usuarioId`, `usuarioNombre?`, `puntaje`, `tiempo`, `fechaRegistro`, `puestoFinal?`, `victorias?`, `resultadoPvp?` | Resultado consolidado y ranking del torneo. |
| `BracketTorneoPvp` | `_id`, `torneoId`, `rondaNumero`, `rondaTitulo`, `matchNumero`, `estado`, `jugadorAId`, `jugadorANombre?`, `jugadorBId`, `jugadorBNombre?`, `ganadorId`, `ganadorNombre?`, `siguienteRondaNumero`, `siguienteMatchNumero`, `siguienteSlot`, `pvpMatchId`, `fechaCreacion`, `fechaActualizacion` | Llaves eliminatorias de los torneos PvP. |

`Torneos.configuracion` es un objeto flexible cuyo contenido depende del tipo de torneo:

```text
SERIE:
{
  serieVersion?,
  numeroTableros?,
  dificultad?,
  ...opciones de control temporal
}

PVP:
{
  bracketMode?,
  bracketSize?,
  difficultyKey?,
  maxErrores?,
  bracketSnapshot?
}
```

`SesionesTorneo.serieProgress` contiene el avance detallado cuando un torneo `SERIE` usa varios tableros. `BracketTorneoPvp.siguienteSlot` usa `A` o `B` para indicar en que posicion debe ubicarse el ganador dentro del siguiente cruce.

#### 9.4.3 Base de datos central: historial sincronizado de PvP

El backend `PvP` envia snapshots al endpoint `POST /pvp-history/sync` del backend central. Esto permite consultar tiempos y resultados competitivos desde el perfil, estadisticas agregadas y dashboard sin depender directamente del estado operativo del servicio PvP.

| Tabla | Campos observados | Uso principal |
| --- | --- | --- |
| `pvp_matches` | `id?`, `_id?`, `external_match_id`, `seed`, `difficulty_key`, `mode`, `torneo_id`, `status`, `winner_user_id`, `created_at`, `started_at`, `finished_at`, `duration_ms`, `ended_reason`, `forfeited_by_user_id` | Snapshot consolidado de cada match PvP. |
| `pvp_match_players` | `id?`, `_id?`, `match_id`, `user_id`, `slot`, `result`, `final_score`, `mistakes`, `correct_cells`, `finished`, `finished_at`, `duration_ms`, `elo_before`, `elo_after` | Resultado individual de cada jugador dentro de un match sincronizado. |

`pvp_matches.mode` usa `standalone` o `torneo`. `pvp_matches.status` usa `WAITING`, `ACTIVE`, `FINISHED` o `FORFEIT`. La relacion entre estas tablas se realiza mediante `pvp_match_players.match_id -> pvp_matches.id/_id`.

#### 9.4.4 Base de datos especializada del backend PvP

| Tabla | Campos observados | Uso principal |
| --- | --- | --- |
| `Matches` | `_id`, `torneoId`, `jugador1Id`, `jugador2Id`, `estado`, `seed`, `solution`, `puntaje1`, `puntaje2`, `ganadorId`, `fechaCreacion`, `fechaInicio`, `fechaFin`, `maxErrores?` | Estado operativo y solucion oficial de una partida PvP. |
| `MovimientosPvP` | `_id`, `matchId`, `usuarioId`, `row`, `col`, `value`, `esCorrecta`, `timestamp` | Registro auditable de intentos y eventos de compatibilidad de un match. |
| `RankingPvP` | `_id`, `usuarioId`, `elo`, `victorias`, `derrotas`, `fechaActualizacion` | Historial de variaciones ELO. El ranking vigente es el registro mas reciente por usuario. |
| `WebhookSuscripciones` | `_id`, `usuarioId`, `url`, `eventos`, `fechaCreacion` | Suscripciones para notificar eventos relevantes de PvP. |

En `Matches`, `torneoId` tambien se usa para distinguir partidas independientes mediante el prefijo `standalone:` seguido del codigo de invitacion y, cuando aplica, la dificultad. La respuesta expuesta al cliente elimina `solution`: la solucion se conserva unicamente en backend para validar cada jugada.

`MovimientosPvP` conserva jugadas normales con filas y columnas entre `0` y `8`, pero tambien utiliza valores especiales en `row` para compatibilidad con registros historicos:

| Valor de `row` | Significado |
| --- | --- |
| `-1` | Union del segundo jugador al match. |
| `-2` | Abandono o `forfeit`. |
| `-3` | Finalizacion de la partida. |
| `-4` | Configuracion del match; actualmente permite persistir `maxErrores`. |

`WebhookSuscripciones.eventos` se almacena como texto JSON y se interpreta como una lista de nombres de evento, por ejemplo `match.started`, `player.finished`, `match.finished`, `player.forfeit` y `match.forfeit`.

#### 9.4.5 Relaciones principales

```text
ROBLE Auth.sub
  -> Perfil.usuarioId
  -> EstadisticasJuegoUsuario.usuarioId
  -> SesionJuego.usuarioID
  -> Participantes.usuarioId
  -> SesionesTorneo.usuarioId
  -> ResultadosTorneo.usuarioId

Juego._id
  -> EstadisticasJuegoUsuario.juegoId
  -> SesionJuego.juegoId

Logro._id
  -> LogroUsuario.logroId

Titulo._id
  -> Perfil.tituloActivo

Torneos._id
  -> Participantes.torneoId
  -> SesionesTorneo.torneoId
  -> ResultadosTorneo.torneoId
  -> BracketTorneoPvp.torneoId

seedsSudoku.id/_id
  -> SesionJuego.idseed
  -> SesionesTorneo.seedId

Matches._id
  -> MovimientosPvP.matchId
  -> BracketTorneoPvp.pvpMatchId
  -> pvp_matches.external_match_id

pvp_matches.id/_id
  -> pvp_match_players.match_id
```

Las flechas representan referencias logicas consumidas por la aplicacion, no restricciones de clave foranea declaradas en ROBLE. En particular, `BracketTorneoPvp.pvpMatchId` y `pvp_matches.external_match_id` enlazan datos de la base central con el identificador generado por la base especializada de PvP.

El backend administrativo no define tablas persistentes propias. Consulta datos agregados desde los otros servicios y lee tablas como `SesionJuego`, `seedsSudoku`, `pvp_matches` y `pvp_match_players` para construir metricas. Los heartbeats y snapshots de actividad en vivo se mantienen en memoria dentro de `ContenedorAdmin`, por lo que no deben asumirse como persistencia historica.

## 10. Convenciones del proyecto

Las convenciones del proyecto buscan mantener consistencia entre varios servicios, clientes y documentos que evolucionan en paralelo. Dado que Cerebro no es una unica aplicacion sino un conjunto de modulos relacionados, seguir convenciones comunes reduce errores de integracion, facilita la lectura del codigo y hace mas simple que nuevos equipos entiendan la solucion sin depender demasiado del contexto oral del equipo anterior.

### 10.1 Convenciones de código

- **Organizacion por dominio:** en los backends NestJS se prioriza una estructura modular por dominio funcional, por ejemplo `auth`, `torneos`, `personal-tracking`, `match`, `ranking`, `admin` o `live`, en lugar de concentrar toda la logica por capas globales.
- **Separacion de responsabilidades:** controladores, servicios, DTOs, guards, utilidades y pruebas deben mantenerse en las ubicaciones que corresponden a su responsabilidad tecnica dentro de cada modulo.
- **Nombres descriptivos:** archivos, clases, servicios y controladores usan nombres explicitos ligados a su funcion, como `profiles.service.ts`, `pvp.controller.ts` o `admin.service.ts`.
- **Consistencia con la tecnologia base:** en frontend se sigue una separacion entre `pages`, `components`, `hooks`, `context`, `services` y `lib`; en backend se sigue la convencion habitual de NestJS con modulos y providers.
- **TypeScript como base principal:** los cambios nuevos en servicios principales deben respetar el uso predominante de TypeScript y aprovechar DTOs, tipos e interfaces cuando aplique.
- **Formato y estilo:** en los backends existen scripts de `format` con Prettier y scripts de `lint` con ESLint; cuando un modulo ya tiene estas herramientas, los cambios deben mantenerse compatibles con ellas.
- **Pruebas junto al codigo:** las pruebas unitarias se mantienen cercanas al modulo que validan mediante archivos `*.spec.ts`, mientras las e2e viven en carpetas `test/` cuando corresponde.
- **Cambios acotados por modulo:** se recomienda no mezclar en un mismo cambio ajustes funcionales no relacionados entre frontend, PvP, admin y backend central, salvo cuando el contrato entre servicios realmente lo requiera.

### 10.2 Convenciones de repositorio

- **Ramas de trabajo separadas:** el desarrollo debe realizarse en ramas independientes por funcionalidad, correccion o refactor, evitando trabajar directamente sobre la rama de despliegue.
- **Rama `release` como referencia sensible:** el workflow automatizado de despliegue se activa sobre `release`, por lo que esa rama debe tratarse con mayor cuidado que una rama de trabajo comun.
- **Commits claros y acotados:** los mensajes de commit deben reflejar el cambio realizado de forma comprensible y evitar mezclar en un solo commit modificaciones inconexas.
- **Agrupacion por contexto:** cuando sea posible, los cambios deben agruparse por subproyecto o por flujo funcional para que su revision sea mas sencilla.
- **Respeto por archivos de entorno y configuracion:** no deben subirse cambios accidentales a credenciales, tokens o valores sensibles; si un ajuste de infraestructura es intencional, debe quedar claramente identificado.
- **Integracion con validacion minima:** antes de fusionar cambios, se espera al menos build o pruebas relevantes en el modulo afectado y una comprobacion razonable del flujo modificado.
- **Documentacion acompañante:** si un cambio altera arquitectura, scripts, variables, contenedores o forma de despliegue, el repositorio debe actualizar tambien la documentacion correspondiente.

### 10.3 Convenciones de documentación

- **Documentos raiz con propositos claros:** `README.md` sirve como puerta de entrada general, `Instalacion.md` cubre preparacion y despliegue, `Desarrollo.md` documenta continuidad tecnica e `Informe.md` concentra la documentacion principal del proyecto.
- **Actualizacion paralela al cambio tecnico:** cuando un cambio modifica comportamiento operativo, dependencias, variables, contenedores o flujos principales, la documentacion asociada debe actualizarse en la misma iteracion de trabajo.
- **Descripcion basada en el estado real del repo:** la documentacion debe reflejar archivos, servicios y comandos que existan realmente, evitando dejar plantillas o ejemplos genericos como texto final.
- **Consistencia en nombres y rutas:** al mencionar carpetas, servicios, scripts o archivos, debe usarse el mismo nombre que aparece en el repositorio para evitar ambiguedades.
- **Enfoque en continuidad:** la documentacion tecnica debe escribirse pensando en que otro equipo pueda usarla para instalar, ejecutar, mantener y extender el sistema sin rehacer el analisis desde cero.
- **Complemento con evidencia cuando aplique:** en temas de validacion, pruebas o decisiones relevantes, conviene enlazar o referenciar carpetas como `Pruebas/`, diagramas o archivos de configuracion que respalden lo documentado.

## 11. Problemas frecuentes y recomendaciones

En la continuidad del proyecto existen problemas que no siempre dependen del codigo, sino del entorno tecnico desde el que se desarrolla. En Cerebro esto es especialmente importante porque una parte relevante del sistema depende de ROBLE y del entorno de OpenLab, tanto para autenticacion y persistencia como para validaciones integradas y despliegue. Por esa razon, varios inconvenientes de desarrollo no se originan en errores de implementacion, sino en restricciones de red, configuraciones de acceso o limitaciones del entorno externo.

### 11.1 Problemas frecuentes

Uno de los problemas mas relevantes observados durante el desarrollo es que ciertos proveedores de internet, redes institucionales o firewalls intermedios pueden bloquear parcial o totalmente el acceso a ROBLE y a OpenLab. Cuando esto ocurre, algunos miembros del equipo pueden tener dificultades para autenticarse, consultar datos persistentes, validar integraciones reales o acceder al entorno desplegado. En la practica, esto significa que un desarrollador puede tener el codigo correcto y aun asi no poder avanzar con normalidad porque su red no le permite alcanzar los servicios externos necesarios.

Este problema impacta de varias formas:

- imposibilidad de probar login, refresh, verificacion de token o consultas reales contra ROBLE;
- dificultades para ejecutar validaciones integradas que dependen de persistencia oficial;
- diferencias de productividad entre miembros del equipo segun la red desde la que trabajen;
- retrasos en tareas que requieren comprobacion en entorno real y no solo en mocks o pruebas unitarias.

Ademas de este problema de conectividad externa, tambien pueden aparecer inconvenientes secundarios como variables de entorno incompletas, servicios de Docker desactualizados o builds locales que no reflejan cambios recientes por uso de cache.

### 11.2 Deuda técnica conocida

La principal limitacion actual conocida es un tema de manejo de cuentas, ya que ROBLE no ofrece un mecanismo de borrado de cuentas propio, es decir que una vez creada una cuenta en ROBLE, esta permanece en el sistema aunque se borre localmente o se deje de usar. esto es importante para el tema de el aplicativo movil, ya que si un usuario desea ELIMINAR su cuenta, el sistema no puede cumplir con esa solicitud de forma completa, lo que puede generar problemas de privacidad o de gestion de usuarios a largo plazo. Esto es importante ya que este aspecto es relevante para las tiendas de aplicaciones móviles, donde los usuarios esperan poder eliminar su cuenta y sus datos asociados de forma completa. La falta de esta funcionalidad puede afectar la confianza de los usuarios en la aplicación y generar problemas legales relacionados con la privacidad de datos.
Por otro lado, en el tema de la carga de semillas en ROBLE, se ha identificado que el proceso actual es manual y propenso a errores, ya que requiere ejecutar scripts específicos para insertar datos de prueba en la base de datos de ROBLE.

### 11.3 Recomendaciones para continuidad

Para futuros equipos se recomienda abordar la continuidad del proyecto con una estrategia que combine organizacion tecnica, validacion frecuente y documentacion actualizada. Algunas recomendaciones concretas son las siguientes:

- mantener la separacion actual por servicios y dominios, evitando concentrar nueva logica en puntos unicos que aumenten el acoplamiento entre frontend, backend central, PvP y administracion;
- priorizar cambios pequeños y verificables, de modo que cada ajuste pueda probarse y aislarse con facilidad si introduce regresiones;
- ampliar progresivamente la cobertura automatizada en los modulos mas sensibles, especialmente donde existan flujos entre servicios o reglas competitivas;
- documentar en la misma iteracion cualquier cambio que afecte variables de entorno, contenedores, scripts, endpoints o flujos funcionales principales;
- evitar depender exclusivamente de validaciones manuales tardias; es preferible ejecutar pruebas y builds del modulo afectado desde etapas tempranas del desarrollo;
- mantener actualizado el entorno Docker y revisar periodicamente que los servicios sigan construyendo y comunicandose correctamente entre si;
- cuando un cambio afecte contratos entre frontend y backend, validar ambas capas en conjunto y no asumir que una modificacion local aislada es suficiente;
- identificar desde temprano las tareas que dependen de servicios externos o del entorno desplegado, para no dejar esas verificaciones para el final del ciclo;
- conservar trazabilidad sobre decisiones tecnicas provisionales, deuda tecnica y ajustes derivados de feedback de usuarios, de forma que por la magnitud del proyecto, estas decisiones no se vean perdidas en el tiempo o queden ocultas para futuros equipos.

En conjunto, la recomendacion principal para continuidad es tratar Cerebro como una solucion modular en consolidacion: suficientemente funcional para evolucionar sobre ella, pero todavia sensible a cambios de integracion, configuracion y entorno. Por eso, la mejor estrategia para futuros equipos es avanzar con disciplina en pruebas, documentacion, desacoplamiento y validacion incremental.

## 12. Historial de decisiones técnicas relevantes

Durante el desarrollo del proyecto se tomaron varias decisiones tecnicas que afectaron de forma directa la arquitectura, la mantenibilidad y la evolucion futura de la solucion. Entre las mas importantes se encuentran las siguientes:

- **Separacion de bases de datos entre backend principal y modulo PvP:** se decidio trabajar con dos bases de datos diferenciadas en ROBLE, una asociada al backend principal (`AuthPersonalTrackingTorneos`) y otra asociada al backend `PvP`. La justificacion principal fue aislar el dominio competitivo del dominio central de usuarios, progreso y torneos. Esta separacion reduce el acoplamiento entre contextos funcionales, permite que el backend PvP maneje su propia persistencia de partidas, movimientos y ranking sin sobrecargar ni mezclar estructuras con el backend principal, y facilita evolucionar o ajustar el modulo competitivo con menor riesgo sobre los datos generales de la plataforma. Ademas, esta decision hace mas clara la responsabilidad de cada servicio y ayuda a mantener una frontera tecnica coherente entre juego competitivo y gestion global del sistema.

- **Migracion del frontend principal desde JavaScript, HTML y CSS plano hacia React:** en etapas iniciales del proyecto existian flujos construidos con un enfoque mas tradicional de frontend, pero se tomo la decision de llevar la aplicacion principal a React para responder mejor a la complejidad creciente del sistema. La justificacion fue que Cerebro dejo de ser una interfaz simple y paso a requerir manejo de estado compartido, navegacion entre vistas, composicion reutilizable de componentes, integracion con multiples APIs, actualizacion frecuente de UI y mantenimiento a mediano plazo. React permitio estructurar mejor la aplicacion, separar paginas, componentes, hooks, contexto y servicios, reutilizar logica de interfaz y facilitar la evolucion de modulos como autenticacion, perfil, torneos y PvP. En otras palabras, el cambio no fue solo tecnologico, sino una respuesta a la necesidad de sostener una interfaz mas escalable, mantenible y consistente con la complejidad real del proyecto.

- **Adopcion de una arquitectura modular por servicios:** se opto por separar frontend principal, backend central, backend PvP y backend administrativo en lugar de concentrar toda la logica en un unico servicio. Esta decision se justifica por la necesidad de mantener responsabilidades claras, soportar crecimiento incremental y evitar que cambios en observabilidad o PvP impacten innecesariamente la logica de autenticacion, personal tracking o torneos.

- **Uso de validacion server-side en los modos competitivos:** se privilegio que el backend actuara como fuente de verdad en PvP y en flujos relacionados con competencia. La justificacion fue proteger integridad competitiva, reducir manipulacion desde cliente y hacer mas confiable el registro de resultados, ranking y cierre de partidas.

## 13. Referencias relacionadas

Las siguientes referencias resultan utiles para comprender, instalar, mantener y extender el proyecto:

- **`README.md`**: documento de entrada general al repositorio y resumen del proyecto.
- **`Instalacion.md`**: guia de preparacion del entorno, instalacion y despliegue.
- **`Desarrollo.md`**: manual tecnico de continuidad y mantenimiento del proyecto.
- **`Informe.md`**: documento principal del proyecto desde la perspectiva academica y de entregables.
- **Carpeta `Arquitectura/`**: material de apoyo sobre la estructura general de la solucion.
- **Carpeta `Diagramas/`**: diagramas de arquitectura, componentes, interaccion y secuencia que complementan la comprension tecnica del sistema.
- **Carpeta `Pruebas/`**: informes de evidencia y validacion para `AuthPersonalTrackingTorneos`, `ContenedorAdmin` y `PvP`.
- **`docker-compose.yml`**: referencia principal para la ejecucion integrada del sistema por contenedores.
- **Documentacion oficial de React y Vite**: referencia para mantenimiento del frontend principal.
- **Documentacion oficial de NestJS**: referencia para estructura modular, controladores, servicios, DTOs, guards y configuracion de los backends.
- **Documentacion oficial de Expo**: referencia para continuidad del cliente movil.
- **Documentacion oficial de Docker y Docker Compose**: referencia para construccion, orquestacion y despliegue local de servicios.
- **Documentacion oficial de Jest, Supertest y Vitest**: referencia para ampliar o mantener la cobertura automatizada del proyecto.
- **ROBLE**: referencia funcional clave para entender autenticacion, persistencia y restricciones del entorno externo con el que se integra la solucion.
