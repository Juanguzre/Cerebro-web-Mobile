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
|   `-- cerebros-app/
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
- **Movil/cerebros-app/**: contiene el cliente movil del proyecto construido con Expo/React Native.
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
- **Cliente movil:** en `Movil/cerebros-app` la organizacion responde a patrones de Expo/React Native, manteniendo separacion entre vistas, componentes e integraciones, aunque su nivel de madurez y cobertura puede diferir del frontend principal.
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

Documente el uso de contenedores dentro del proyecto, si aplica.

### 5.1 Contenedores utilizados

Indique qué contenedores existen y qué función cumple cada uno.

Ejemplo:

- contenedor del frontend;
- contenedor del backend;
- contenedor de base de datos;
- contenedor de proxy o servicios auxiliares.

### 5.2 Archivos relacionados con contenedores

Liste y describa los archivos usados para construir y orquestar contenedores.

Ejemplo:

- `Dockerfile`
- `docker-compose.yml`
- `docker-compose.override.yml`

### 5.3 Construcción y ejecución de contenedores

Explique cómo construir y levantar los contenedores.

Ejemplo:

```bash
docker compose build
docker compose up -d
```

### 5.4 Redes, puertos y volúmenes

Explique cómo se comunican los contenedores, qué puertos exponen y qué volúmenes utilizan.

### 5.5 Recomendaciones para modificar contenedores

Documente advertencias o buenas prácticas para modificar imágenes, servicios, redes o volúmenes sin afectar el sistema.

## 6. Scripts y automatizaciones

Describa los scripts disponibles en el proyecto y su propósito.

### 6.1 Scripts principales

Liste los scripts relevantes y explique para qué sirve cada uno.

Ejemplo:

- `npm run dev`: inicia el ambiente de desarrollo
- `npm run build`: genera la versión de producción
- `npm run test`: ejecuta las pruebas
- `npm run lint`: ejecuta validaciones de estilo
- `npm run migrate`: ejecuta migraciones

### 6.2 Ubicación de scripts auxiliares

Indique dónde se encuentran scripts personalizados, por ejemplo en carpetas como `scripts/`, `tools/` o similares.

### 6.3 Consideraciones para su uso

Explique dependencias, permisos, variables requeridas o precauciones para ejecutar scripts.

## 7. Variables de entorno

Documente las variables de entorno necesarias para el funcionamiento del sistema.

### 7.1 Variables requeridas

Liste las variables obligatorias para ejecutar el proyecto.

Ejemplo:

- `PORT`
- `DATABASE_URL`
- `JWT_SECRET`
- `API_KEY`
- `FRONTEND_URL`

### 7.2 Variables por ambiente

Indique qué variables cambian según el ambiente.

Ejemplo:

- desarrollo;
- pruebas;
- producción.

### 7.3 Archivos de configuración

Explique qué archivos de entorno se usan y cómo deben configurarse.

Ejemplo:

- `.env`
- `.env.development`
- `.env.production`
- `.env.example`

### 7.4 Manejo seguro de secretos

Indique qué variables son sensibles, cómo deben gestionarse y cuáles no deben subirse al repositorio.

## 8. Flujo de trabajo de desarrollo

Describa el proceso recomendado para trabajar sobre el proyecto.

### 8.1 Preparación del entorno

Explique los pasos iniciales para empezar a desarrollar.

Ejemplo:

- clonar el repositorio;
- instalar dependencias;
- configurar variables de entorno;
- levantar servicios requeridos.

### 8.2 Desarrollo de nuevas funcionalidades

Explique cómo se recomienda implementar cambios o nuevas funcionalidades.

Puede incluir:

- creación de ramas;
- estructura sugerida de cambios;
- actualización de pruebas;
- validaciones previas a integrar.

### 8.3 Ejecución de pruebas y validaciones

Indique cómo ejecutar pruebas, linting, build u otras verificaciones antes de integrar cambios.

### 8.4 Integración de cambios

Explique cómo se incorporan cambios al repositorio principal.

Puede incluir:

- estrategia de ramas;
- pull requests;
- revisiones;
- criterios mínimos para integrar.

## 9. Dependencias y servicios externos

Documente las dependencias técnicas y servicios de terceros utilizados por el proyecto.

### 9.1 Servicios externos integrados

Liste servicios externos relevantes.

Ejemplo:

- autenticación;
- almacenamiento;
- envío de correos;
- analítica;
- APIs de terceros.

### 9.2 Requisitos de acceso

Indique qué accesos, cuentas, credenciales o configuraciones necesita un equipo nuevo para trabajar con estas integraciones.

### 9.3 Consideraciones de desarrollo y pruebas

Explique si existen entornos sandbox, mocks, datos de prueba o limitaciones de uso.

## 10. Convenciones del proyecto

Describa las convenciones usadas para mantener consistencia en el desarrollo.

### 10.1 Convenciones de código

Explique criterios de estilo, formato y organización.

Ejemplo:

- nomenclatura de archivos;
- convenciones de nombres;
- estructura de módulos;
- uso de linters y formateadores.

### 10.2 Convenciones de repositorio

Documente prácticas relacionadas con el trabajo colaborativo.

Ejemplo:

- nombres de ramas;
- mensajes de commit;
- manejo de issues;
- versionado.

### 10.3 Convenciones de documentación

Indique cómo debe mantenerse actualizada la documentación del proyecto.

## 11. Problemas frecuentes y recomendaciones

Documente errores comunes, limitaciones conocidas, deuda técnica o advertencias importantes para futuros equipos.

### 11.1 Problemas frecuentes

Ejemplo:

- errores de puertos;
- variables de entorno faltantes;
- problemas de conexión a la base de datos;
- conflictos entre versiones;
- errores de permisos.

### 11.2 Deuda técnica conocida

Liste componentes incompletos, decisiones provisionales, refactors pendientes o limitaciones actuales del sistema.

### 11.3 Recomendaciones para continuidad

Indique sugerencias concretas para futuros grupos que deban continuar el proyecto.

## 12. Historial de decisiones técnicas relevantes

Documente decisiones importantes tomadas durante el desarrollo y la razón detrás de ellas.

Ejemplo:

- elección de framework;
- cambio de base de datos;
- adopción o descarte de contenedores;
- reestructuración de módulos;
- cambio en estrategia de autenticación.

## 13. Referencias relacionadas

Incluya enlaces o referencias útiles para continuar el desarrollo.

Ejemplo:

- documentación oficial de tecnologías usadas;
- enlaces a servicios externos;
- documentación de arquitectura;
- instalación del proyecto;
- informe principal.
