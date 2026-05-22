# Instalación y despliegue

## 1. Descripción general de la solución

CEREBRO es una plataforma web modular orientada a juegos de desafio mental, centrada inicialmente en Sudoku, que integra autenticacion, juego individual, seguimiento del progreso del usuario, competencia PvP, torneos y herramientas administrativas. Desde la perspectiva de instalacion y despliegue, la solucion no se reduce a una sola aplicacion, sino que esta compuesta por varios servicios que colaboran entre si: un frontend principal para el usuario final, un backend central para autenticacion, personal tracking y torneos, un backend especializado en PvP, un backend administrativo para observabilidad y un dashboard operativo para administradores. Adicionalmente, el proyecto incluye un cliente movil y una libreria de Sudoku como componentes complementarios.

La instalacion del proyecto debe entenderse como la preparacion coordinada de estos componentes y de sus variables de entorno, especialmente porque varios flujos dependen de integraciones externas con ROBLE para autenticacion y persistencia. Por ello, este documento cubre tanto escenarios de desarrollo local sin contenedores como ejecucion integrada mediante Docker Compose, ademas de consideraciones para despliegue y verificacion del sistema.

### 1.1 Lenguajes y tecnologías utilizadas

- **Lenguaje principal:** TypeScript en los backends y en el frontend principal; JavaScript en el dashboard administrativo; HTML y CSS para interfaces web; y apoyo puntual de Python en scripts auxiliares.
- **Frontend principal:** React 18 con Vite.
- **Backend:** NestJS sobre Node.js para `AuthPersonalTrackingTorneos`, `PvP` y `ContenedorAdmin`.
- **Frontend administrativo:** HTML, CSS y JavaScript para el dashboard admin.
- **Cliente movil:** Expo / React Native.
- **Tiempo real:** Socket.IO / WebSockets para eventos de PvP.
- **Persistencia y autenticacion externa:** ROBLE.
- **Contenedores:** Docker y Docker Compose.
- **Documentacion y pruebas:** Swagger, Jest, Supertest, Vitest y React Testing Library.

### 1.2 Componentes de la solución

- **Frontend principal:** interfaz web del usuario final, desde donde se accede a autenticacion, juego individual, perfil, torneos y PvP.
- **Backend AuthPersonalTrackingTorneos:** servicio central para autenticacion, perfiles, estadisticas, progreso del usuario y gestion de torneos.
- **Backend PvP:** servicio especializado en partidas uno contra uno, validacion de jugadas, ranking competitivo y sincronizacion de historial PvP.
- **Backend administrativo:** servicio orientado a observabilidad, snapshots, datos agregados y soporte operativo.
- **Dashboard administrativo:** interfaz web para administradores, utilizada para consultar datos y actividad en vivo.
- **Cliente movil:** aplicacion Expo/React Native que extiende la plataforma a entorno movil.
- **Libreria de Sudoku:** componente reutilizable para generacion, resolucion y validacion de tableros.
- **ROBLE:** servicio externo que concentra autenticacion y persistencia de datos.

## 2. Requisitos previos

Antes de intentar instalar o ejecutar el proyecto, es importante contar con un entorno base preparado tanto para desarrollo local como para ejecucion con contenedores. Debido a que la solucion combina frontend, varios backends, cliente movil, Docker y dependencias externas, no basta con instalar una sola herramienta: el equipo debe verificar compatibilidad minima de runtime, gestor de paquetes, contenedores y configuracion de variables.

### 2.1 Software requerido

Para trabajar con el proyecto se recomienda tener disponible como minimo el siguiente software:

- **Git:** para clonar el repositorio y trabajar con ramas.
- **Node.js:** requerido para frontend, backends y cliente movil. Dado que `Backend/ContenedorAdmin` declara `node >= 22`, la recomendacion practica es usar Node.js 22 o superior en desarrollo local.
- **npm:** gestor de paquetes usado en los distintos subproyectos.
- **Docker Desktop o Docker Engine + Docker Compose:** necesarios para ejecutar el entorno integrado por contenedores.
- **Navegador moderno:** necesario para probar el frontend principal y el dashboard administrativo.
- **Expo CLI / entorno Expo:** requerido solo si se va a trabajar sobre `Movil/cerebros-app`.
- **Python:** opcional, util para scripts auxiliares como `Backend/PvP/test_pvp.py`.

Adicionalmente, para una experiencia de desarrollo mas comoda se recomienda usar un editor con soporte para TypeScript, React y NestJS, como Visual Studio Code.

### 2.2 Variables de entorno

El proyecto requiere variables de entorno para que los servicios puedan integrarse correctamente entre si y con ROBLE. Antes de ejecutar cualquier backend o levantar el entorno con Docker, deben revisarse y configurarse al menos los siguientes grupos de variables:

- **Backend AuthPersonalTrackingTorneos:** `ROBLE_AUTH_BASE`, `ROBLE_DB_BASE`, `ROBLE_DBNAME`, `ROBLE_AUTH_USERS_PATHS`, `PORT`, `FRONTEND_ORIGIN` y, cuando aplique, `CONTENEDOR2_BASE_URL`.
- **Backend PvP:** `ROBLE_AUTH_BASE`, `ROBLE_DB_BASE`, `ROBLE_DBNAME`, `PORT` y `CONTENEDOR1_BASE_URL`.
- **Backend administrativo:** `PORT`, `CONTENEDOR1_BASE_URL`, `CONTENEDOR2_BASE_URL`, `ROBLE_AUTH_BASE`, `ROBLE_DB_BASE`, `ROBLE_DBNAME` y credenciales administrativas como `ADMIN_API_TOKEN`, `ADMIN_REFRESH_TOKEN`, `ADMIN_EMAIL` y `ADMIN_PASSWORD`.
- **Frontend principal:** `VITE_AUTH_API_BASE_URL`, `VITE_PVP_API_BASE_URL`, `VITE_PVP_WEBHOOK_RECEIVER_URL` y, cuando se use entorno integrado o sockets, `VITE_PVP_WEBSOCKET_URL` y `VITE_APP_BASE_PATH`.
- **Cliente movil:** `EXPO_PUBLIC_CEREBRO_BASE_URL` y `EXPO_PUBLIC_AUTH_API_BASE_URL`, si se va a trabajar en la app Expo.

Archivos de entorno presentes en el repositorio que sirven como referencia o base:

- `Backend/AuthPersonalTrackingTorneos/api/.env`
- `Backend/PvP/.env`
- `Backend/ContenedorAdmin/.env.example`
- `Backend/ContenedorAdmin/.env` cuando exista en el entorno local
- `Frontend/Principal/.env`

Como recomendacion general, antes de iniciar la instalacion conviene revisar estos archivos y confirmar que los valores correspondan al entorno que se va a usar: desarrollo local, Docker local integrado o despliegue.

## 3. Instalación para ambiente de desarrollo

### 3.1 Desarrollo sin contenedores

#### 3.1.1 Clonar el repositorio

Para comenzar el trabajo en entorno local, el primer paso consiste en clonar el repositorio y ubicarse en la carpeta raiz del proyecto. Un flujo tipico es el siguiente:

```bash
git clone <url-del-repositorio>
cd Cerebro
```

Una vez clonado el repositorio, se recomienda revisar la estructura general y confirmar la presencia de los subproyectos principales (`Frontend/Principal`, `Backend/AuthPersonalTrackingTorneos/api`, `Backend/PvP`, `Backend/ContenedorAdmin`, `Frontend/AdminDashboard` y `Movil/cerebros-app`).

#### 3.1.2 Instalar dependencias

Cada componente mantiene sus propias dependencias, por lo que la instalacion se realiza por subproyecto. Los modulos que normalmente se requieren para el desarrollo web completo son:

```bash
cd Frontend/Principal
npm install

cd ../../Backend/AuthPersonalTrackingTorneos/api
npm install

cd ../../PvP
npm install

cd ../ContenedorAdmin
npm install

cd ../../Frontend/AdminDashboard
npm install
```

Si tambien se va a trabajar sobre el cliente movil, debe instalarse adicionalmente:

```bash
cd ../../Movil/cerebros-app
npm install
```

Como recomendacion practica, conviene completar primero la instalacion de los modulos centrales del entorno web y dejar el cliente movil para cuando efectivamente vaya a modificarse.

#### 3.1.3 Configurar variables de entorno

Antes de ejecutar cualquier servicio deben revisarse los archivos de entorno que ya existen en el repositorio y completarse los valores faltantes segun el contexto local. Los principales son:

- `Backend/AuthPersonalTrackingTorneos/api/.env`
- `Backend/PvP/.env`
- `Backend/ContenedorAdmin/.env.example`
- `Backend/ContenedorAdmin/.env`, cuando se use un archivo local propio
- `Frontend/Principal/.env`

En particular, se deben validar las credenciales y rutas hacia ROBLE, los nombres de base de datos y las URL de integracion entre servicios. En desarrollo sin contenedores, estas URL suelen apuntar a `localhost`, mientras que en Docker se resuelven mediante los nombres internos de los servicios.

Tambien es importante notar que el frontend principal consume por defecto rutas relativas como `/api` y `/api/pvp`. Si se levanta el frontend fuera del entorno integrado, puede ser necesario ajustar el proxy de desarrollo o las variables `VITE_AUTH_API_BASE_URL`, `VITE_PVP_API_BASE_URL` y `VITE_PVP_WEBSOCKET_URL` para que apunten correctamente a los backends en ejecucion local.

#### 3.1.4 Ejecutar servicios requeridos

En desarrollo sin contenedores, los servicios se levantan manualmente en terminales separadas. El orden recomendado es:

1. Backend central `AuthPersonalTrackingTorneos`
2. Backend `PvP`
3. Backend administrativo, si se necesita observabilidad
4. Frontend principal
5. Dashboard administrativo, si se va a usar

Comandos habituales:

```bash
cd Backend/AuthPersonalTrackingTorneos/api
npm run start:dev
```

```bash
cd Backend/PvP
npm run start:dev
```

```bash
cd Backend/ContenedorAdmin
npm run start:dev
```

```bash
cd Frontend/Principal
npm run dev
```

Debe tenerse en cuenta una limitacion practica del entorno local: `Backend/PvP` y `Backend/ContenedorAdmin` usan por defecto el puerto `3001`. Por ello, si se desea ejecutar ambos manualmente en la misma maquina, es necesario ajustar el puerto de uno de los dos mediante su configuracion de entorno. Esta es una de las razones por las que, para trabajo integrado, suele resultar mas conveniente usar Docker Compose.

El dashboard administrativo es un frontend estatico y normalmente se consume mas facilmente a traves del entorno con contenedores. Si se requiere levantarlo aparte, debe servirse desde un servidor web local o desde el flujo definido por su contenedor.

#### 3.1.5 Iniciar la aplicación

Una vez que los servicios requeridos estan activos, puede abrirse la aplicacion desde el navegador. En el caso del frontend principal ejecutado con Vite, el script `npm run dev` lo expone por defecto en el puerto `3003`.

Con ello es posible validar los flujos principales de autenticacion, Sudoku, perfil y, dependiendo de la configuracion del entorno, interaccion con PvP y torneos. Si tambien se habilita el backend administrativo y el dashboard, puede verificarse adicionalmente la parte operativa del sistema.

### 3.2 Desarrollo con contenedores

#### 3.2.1 Construcción de contenedores

La forma mas estable de preparar el entorno integrado de desarrollo consiste en utilizar Docker Compose desde la raiz del repositorio. Esto permite construir de manera coordinada las imagenes de frontend y backends:

```bash
docker compose build
```

Si se desea reconstruir sin reutilizar cache, puede emplearse:

```bash
docker compose build --no-cache
```

Antes de construir, es recomendable confirmar que los archivos `.env` requeridos por los servicios existan y contengan valores validos, especialmente aquellos relacionados con ROBLE y con las credenciales administrativas.

#### 3.2.2 Ejecución del entorno

Una vez construidas las imagenes, el entorno puede iniciarse con:

```bash
docker compose up -d
```

Este comando levanta los servicios definidos en `docker-compose.yml`, incluyendo el frontend principal, el backend central, el backend PvP, el backend administrativo, el dashboard admin y el contenedor auxiliar del simulador. Si se desea observar logs en tiempo real, puede usarse:

```bash
docker compose logs -f
```

Cuando se realizan cambios en codigo y se requiere forzar la actualizacion de una imagen o un servicio puntual, es posible reconstruir y recrear solo ese componente:

```bash
docker compose up -d --build --force-recreate <servicio>
```

#### 3.2.3 Servicios disponibles

Con el entorno levantado, los puntos de acceso principales son los siguientes:

- **Frontend principal:** `http://localhost:5051`
- **Dashboard administrativo:** `http://127.0.0.1:5052`
- **Simulador / frontend en puerto de desarrollo auxiliar:** `http://localhost:3003`

Los backends se comunican entre si principalmente dentro de la red interna de Docker, por lo que no todos necesitan exponerse directamente al host. Esta configuracion reduce friccion de puertos y hace que la integracion entre servicios sea mas cercana al entorno real del sistema.

Para el trabajo cotidiano del equipo, esta modalidad suele ser la mas recomendable cuando se necesita validar la interaccion entre frontend, autenticacion, personal tracking, torneos, PvP y observabilidad administrativa en un mismo entorno.

#### 3.2.4 Apagado del entorno

Para detener los servicios sin eliminar contenedores puede utilizarse:

```bash
docker compose stop
```

Si se desea apagar y desmontar completamente el entorno, el comando habitual es:

```bash
docker compose down
```

En escenarios de mantenimiento o depuracion mas profunda, tambien puede resultar util eliminar imagenes intermedias y volver a construir el stack, especialmente cuando se han realizado cambios en dependencias, Dockerfiles o configuracion de entorno.

## 4. Despliegue (en caso de ser aplicable)

### 4.1 Arquitectura de despliegue

El proyecto fue estructurado para desplegarse principalmente mediante contenedores. En este esquema, el servidor hospeda varias imagenes coordinadas con Docker Compose: el frontend principal, el backend central, el backend PvP, el backend administrativo, el dashboard admin y el contenedor auxiliar del simulador. A su vez, los servicios backend mantienen comunicacion saliente con ROBLE para autenticacion y persistencia.

Desde el punto de vista operativo, esta arquitectura ofrece varias ventajas: aislamiento de dependencias, menor conflicto de puertos, facilidad para reconstruir servicios de forma independiente y mayor cercania entre el entorno local integrado y el entorno de despliegue. El frontend principal y el dashboard administrativo son los componentes que normalmente se exponen al exterior, mientras que varios backends pueden permanecer resueltos dentro de la red interna de Docker segun la configuracion del servidor.

El cliente movil no forma parte del despliegue del servidor principal, ya que su ciclo de ejecucion depende del entorno Expo o del empaquetado movil correspondiente.

### 4.2 Proceso de actualización

El repositorio incluye un flujo automatizado de despliegue en `.github/workflows/main.yml`. Actualmente, este flujo se activa cuando se realiza un `push` sobre la rama `release`. En ese momento, GitHub Actions abre una sesion SSH hacia el servidor configurado, actualiza el repositorio remoto y reconstruye los servicios principales mediante Docker Compose.

En terminos generales, el proceso de actualizacion actual sigue esta secuencia:

1. Se integran y validan los cambios en el repositorio.
2. Los cambios listos para despliegue se publican en la rama `release`.
3. El workflow se ejecuta automaticamente en GitHub Actions.
4. El servidor remoto hace `git pull origin release`.
5. Se reconstruyen los contenedores relevantes.
6. Se levanta nuevamente el stack con `docker compose up -d --remove-orphans`.

Este flujo reduce el riesgo de diferencias manuales entre despliegues y facilita la continuidad operativa del proyecto. No obstante, sigue dependiendo de que el servidor tenga acceso a Docker, al repositorio y a las variables de entorno necesarias para comunicarse con ROBLE y con los servicios internos.

### 4.3 Despliegue sin contenedores

#### 4.3.1 Preparación del servidor

Aunque la estrategia principal del proyecto esta basada en contenedores, es posible plantear un despliegue sin Docker para entornos controlados o con restricciones particulares. En ese caso, el servidor debe contar como minimo con:

- Node.js 22 o superior
- npm
- Git
- acceso saliente a ROBLE
- un servidor web o proxy inverso para exponer frontend y rutas backend
- un mecanismo de gestion de procesos como `pm2`, `systemd` o equivalente

Adicionalmente, conviene definir desde el inicio la estrategia de puertos y dominios, ya que varios servicios del proyecto requieren coexistir en el mismo host y algunos comparten puertos por defecto en desarrollo.

#### 4.3.2 Instalación de dependencias

En un despliegue sin contenedores, el servidor debe clonar el repositorio e instalar dependencias por subproyecto, de forma similar al entorno de desarrollo:

```bash
git clone <url-del-repositorio>
cd Cerebro

cd Frontend/Principal && npm install
cd ../../Backend/AuthPersonalTrackingTorneos/api && npm install
cd ../../PvP && npm install
cd ../ContenedorAdmin && npm install
cd ../../Frontend/AdminDashboard && npm install
```

Si se va a ejecutar en modo produccion, tambien deben compilarse los modulos que lo requieran, especialmente los backends NestJS y el frontend React:

```bash
cd Backend/AuthPersonalTrackingTorneos/api && npm run build
cd ../../PvP && npm run build
cd ../ContenedorAdmin && npm run build
cd ../../Frontend/Principal && npm run build
```

#### 4.3.3 Configuración de la aplicación

El paso siguiente consiste en definir correctamente los archivos de entorno del servidor. Deben configurarse los valores de ROBLE, los nombres de base de datos, las credenciales administrativas, los origenes permitidos del frontend y las URL de integracion entre backends.

En esta modalidad es especialmente importante revisar:

- `Backend/AuthPersonalTrackingTorneos/api/.env`
- `Backend/PvP/.env`
- `Backend/ContenedorAdmin/.env`
- variables del frontend si se recompila para produccion

Tambien debe preverse una estrategia de publicacion del frontend compilado, por ejemplo mediante Nginx o un servidor equivalente, asi como una definicion clara de los endpoints que consumira desde el navegador.

#### 4.3.4 Ejecución de la aplicación

Una vez instalada y configurada la solucion, los backends pueden ejecutarse en modo produccion a partir de los artefactos generados con `npm run build`. Un ejemplo general seria:

```bash
cd Backend/AuthPersonalTrackingTorneos/api
npm run start:prod
```

```bash
cd Backend/PvP
npm run start:prod
```

```bash
cd Backend/ContenedorAdmin
npm run start:prod
```

El frontend principal puede servirse desde los archivos generados en `dist`, mientras que el dashboard administrativo puede exponerse como sitio estatico mediante un servidor web. En produccion, se recomienda colocar un proxy inverso delante de los servicios para centralizar rutas, TLS y politicas de acceso.

#### 4.3.5 Actualización de versiones

Para actualizar una instalacion sin contenedores, el proceso general consiste en detener los servicios, obtener la nueva version del codigo, reinstalar dependencias si hubo cambios, recompilar y volver a iniciar los procesos:

```bash
git pull origin <rama>
npm install
npm run build
```

Sin embargo, debido a que el proyecto real ya dispone de una estrategia mas madura basada en Docker Compose y despliegue automatizado desde `release`, el enfoque sin contenedores debe considerarse secundario y mas propenso a variaciones entre entornos.

### 4.4 Despliegue con contenedores

#### 4.4.1 Construcción de imágenes

El despliegue principal del proyecto utiliza Docker Compose. En el servidor, la construccion de imagenes se realiza desde la raiz del repositorio:

```bash
docker compose build
```

Tambien es posible reconstruir servicios puntuales cuando el cambio afecta solo a una parte del sistema:

```bash
docker compose build cerebro-api
docker compose build backend-pvp
docker compose build backend-admin
docker compose build frontend
docker compose build admin-dashboard
docker compose build pvp-simulador
```

Este patron coincide con el flujo automatizado configurado en GitHub Actions para la rama `release`.

#### 4.4.2 Ejecución en servidor

Despues de construir las imagenes, el stack puede iniciarse o actualizarse mediante:

```bash
docker compose up -d --remove-orphans
```

Este comando permite levantar los servicios definidos actualmente en `docker-compose.yml` y limpiar contenedores obsoletos del despliegue anterior. En el contexto del proyecto, esta es la forma estandar de publicar una nueva version en el servidor.

Para inspeccionar el estado del despliegue, pueden utilizarse comandos como:

```bash
docker compose ps
docker compose logs -f
```

#### 4.4.3 Variables de entorno y secretos

En despliegue con contenedores, las variables de entorno se suministran mediante los archivos `.env` y los bloques `env_file` y `environment` declarados en `docker-compose.yml`. Esto incluye configuracion para ROBLE, credenciales administrativas y URL internas entre servicios.

Los secretos operativos del pipeline de despliegue no deben almacenarse en el repositorio. En el flujo actual, el acceso remoto del workflow depende de secretos configurados en GitHub, como `HOST`, `USERNAME` y `SSH_PRIVATE_KEY`. De forma similar, cualquier credencial sensible adicional debe mantenerse fuera del codigo fuente y gestionarse en el entorno de ejecucion correspondiente.

#### 4.4.4 Persistencia y redes

La comunicacion entre servicios del stack se apoya en la red interna creada por Docker Compose. Gracias a ello, los contenedores pueden resolverse por nombre y trabajar con URL internas como `http://cerebro-api:3000/api` o `http://backend-pvp:3001`, evitando exponer innecesariamente todos los servicios al exterior.

En cuanto a persistencia, el `docker-compose.yml` actual no define volumenes propios para bases de datos, ya que la persistencia principal del proyecto se apoya en ROBLE. Por esta razon, la continuidad de datos depende sobre todo de la disponibilidad de ese servicio externo y de la correcta configuracion de sus credenciales y nombres de base de datos.

#### 4.4.5 Actualización del despliegue

La actualizacion de un despliegue con contenedores puede hacerse manual o automaticamente. Manualmente, el flujo tipico en servidor es:

```bash
git pull origin release
docker compose build
docker compose up -d --remove-orphans
```

De forma automatica, ese mismo principio ya esta implementado en el workflow del repositorio para la rama `release`. Por tanto, la recomendacion general del proyecto es concentrar los despliegues formales en esta modalidad, ya que ofrece mejor reproducibilidad, menor riesgo de desviaciones entre ambientes y una operacion mas simple para futuros mantenedores.

## 5. Verificación de funcionamiento

Una vez completada la instalacion o el despliegue, es importante realizar una verificacion basica del sistema para confirmar que los servicios quedaron disponibles y que la integracion entre componentes funciona de manera aceptable. Esta verificacion no reemplaza las pruebas formales del proyecto, pero si permite detectar rapidamente errores de configuracion, problemas de red, contenedores caidos o variables de entorno incompletas.

En un entorno levantado con contenedores, la primera comprobacion consiste en validar que los servicios se encuentren arriba:

```bash
docker compose ps
```

Si se requiere inspeccionar errores durante el arranque, puede utilizarse:

```bash
docker compose logs -f
```

Posteriormente, deben verificarse los puntos de acceso visibles del sistema:

- `http://localhost:5051` para el frontend principal.
- `http://127.0.0.1:5052` para el dashboard administrativo.
- `http://localhost:3003`, cuando se use el contenedor auxiliar del simulador.

Desde el frontend principal se recomienda ejecutar una validacion funcional minima que incluya, al menos, los siguientes flujos:

- apertura correcta de la aplicacion en navegador;
- navegacion entre las vistas principales;
- carga del modulo de Sudoku;
- inicio de sesion o registro, cuando las credenciales y el acceso a ROBLE lo permitan;
- consulta del perfil y de las estadisticas del usuario;
- acceso a las secciones de torneos y PvP.

Para el entorno administrativo, la verificacion minima debe incluir:

- carga del dashboard;
- acceso al apartado `Datos`;
- acceso al apartado `En vivo`;
- respuesta del backend administrativo a las consultas necesarias para poblar el panel.

Cuando la instalacion se ejecuta sin contenedores, la comprobacion debe extenderse a los procesos levantados manualmente, confirmando que los puertos esperados esten ocupados y que no existan conflictos entre servicios. En este escenario, tambien es importante validar que el frontend este resolviendo correctamente las rutas hacia los backends configurados en local.

Si el proyecto se encuentra en un entorno con acceso valido a ROBLE, una verificacion mas completa puede incluir la creacion de una cuenta nueva, el registro de estadisticas en juego individual, la participacion en torneos y la ejecucion de partidas PvP. Estos pasos permiten confirmar no solo que las aplicaciones levantan, sino que la persistencia externa y la comunicacion entre modulos estan operando de forma integrada.

Como criterio general, una instalacion puede considerarse funcional cuando:

- los servicios principales levantan sin errores criticos;
- el frontend y el dashboard son accesibles desde el navegador;
- las rutas principales responden de forma coherente;
- y los flujos esenciales del sistema pueden recorrerse sin bloqueos estructurales atribuibles a la instalacion.

## 6. Solución de problemas frecuentes

Durante todo el desarrollo priorizamos la estabilidad del entorno con contenedores, por lo que la mayoria de los problemas comunes suelen estar relacionados con variables de entorno faltantes o mal configuradas, conflictos de puertos en desarrollo local, errores de red entre servicios o problemas de acceso a ROBLE. Para cada uno de estos casos, el primer paso recomendado es revisar los logs de los servicios afectados y confirmar que las variables de entorno necesarias estan presentes y contienen valores validos. En particular, los errores de autenticacion o persistencia suelen estar vinculados a problemas con las variables.
La recomendacion general para el desarrollo es el uso de contenedores, ya que esto reduce significativamente los problemas de configuracion y dependencia. Sin embargo, en caso de optar por desarrollo sin contenedores, es importante revisar cuidadosamente los puertos utilizados por cada servicio para evitar conflictos, especialmente entre `Backend/PvP` y `Backend/ContenedorAdmin`, que por defecto usan el mismo puerto `3001`.

## 7. Mantenimiento y actualización

El mantenimiento del proyecto debe entenderse como una actividad continua que no solo implica corregir errores, sino tambien conservar la estabilidad de la integracion entre frontend, backends, servicios administrativos y dependencias externas. Debido a que CEREBRO se apoya en una arquitectura modular y en servicios conectados entre si, cualquier cambio en un componente puede afectar el comportamiento general del sistema si no se valida adecuadamente.

Una recomendacion central para el mantenimiento es trabajar con cambios pequeños y verificables. Antes de modificar configuraciones globales, variables de entorno, Dockerfiles o contratos entre frontend y backend, conviene identificar con claridad el impacto esperado y ejecutar pruebas sobre los flujos relacionados. Esto es especialmente importante en modulos como autenticacion, personal tracking, torneos y PvP, donde varios servicios interactuan de manera encadenada.

En terminos practicos, las actividades de mantenimiento mas comunes del proyecto incluyen:

- actualizacion de dependencias en frontend y backends;
- ajuste de variables de entorno o credenciales;
- reconstruccion de imagenes Docker despues de cambios de codigo o configuracion;
- revision de logs cuando un servicio deja de responder correctamente;
- ampliacion o correccion de pruebas automatizadas;
- y documentacion de cambios tecnicos relevantes para futuros mantenedores.

Cuando el proyecto se ejecuta con contenedores, una buena practica consiste en reconstruir y recrear solo los servicios afectados cuando el cambio es acotado:

```bash
docker compose up -d --build --force-recreate <servicio>
```

Si los cambios afectan a varios componentes o a la configuracion base, puede ser preferible reconstruir todo el stack:

```bash
docker compose build
docker compose up -d --remove-orphans
```

En mantenimiento sin contenedores, el flujo habitual consiste en actualizar el codigo, reinstalar dependencias si es necesario, recompilar y reiniciar procesos:

```bash
git pull origin <rama>
npm install
npm run build
```

Ademas del mantenimiento tecnico, resulta importante conservar la coherencia documental del proyecto. Cada vez que se introducen cambios estructurales, nuevas variables de entorno, nuevas rutas o ajustes significativos en el despliegue, deben actualizarse documentos como `README.md`, `Instalacion.md`, `Desarrollo.md` y, cuando aplique, los informes de pruebas. Esto reduce la friccion para otros integrantes del equipo y evita que el conocimiento operativo quede solo en la experiencia de quien realizo el cambio.

Finalmente, se recomienda que cualquier actualizacion relevante pase por una validacion minima posterior al cambio. En la practica, esto significa comprobar que los servicios levantan, que el frontend carga correctamente, que el dashboard administrativo sigue respondiendo y que los flujos esenciales del sistema no quedaron afectados por la intervencion realizada. De esta manera, el mantenimiento deja de ser una tarea reactiva y se convierte en un proceso controlado de evolucion del proyecto.

## 8. Referencias relacionadas
Para complementar la instalacion, el despliegue y el mantenimiento del proyecto, resulta conveniente consultar otros documentos y artefactos del repositorio que amplian la informacion tecnica y operativa de la solucion.

Entre las referencias mas relevantes se encuentran:

- `README.md`, como punto de entrada general al proyecto y resumen ejecutivo de la solucion.
- `Desarrollo.md`, donde se documenta la estructura interna del repositorio, la organizacion del codigo, los modulos, contenedores, scripts, variables de entorno y decisiones tecnicas relevantes.
- `Informe.md`, como documento central del proyecto y soporte para su contexto, alcance, validacion y resultados.
- `docker-compose.yml`, que define el stack principal de servicios utilizado para el entorno integrado y para el despliegue con contenedores.
- `.github/workflows/main.yml`, donde se encuentra el flujo automatizado de despliegue asociado a la rama `release`.
- `Pruebas/`, carpeta que contiene informes de pruebas por modulo y evidencia de validacion funcional, unitaria e integrada.
- `Arquitectura/` y `Diagramas/`, cuando se requiera apoyo visual adicional para comprender la relacion entre componentes, servicios y flujos del sistema.

Adicionalmente, para comprender o extender tecnologias especificas usadas en el proyecto, tambien pueden consultarse las fuentes oficiales de herramientas como React, Vite, NestJS, Docker, Expo, Jest, Vitest y ROBLE.
