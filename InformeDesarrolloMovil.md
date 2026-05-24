# Informe de desarrollo movil - Cerebro

## Apartado movil de Cerebro desde el desarrollo movil

El apartado movil de Cerebro esta implementado como una aplicacion Expo/React Native ubicada en `Movil/cerebros-app`. Desde el punto de vista de desarrollo movil, ya funciona como un cliente complementario amplio de la plataforma: incluye juego local de Sudoku, autenticacion, confirmacion de correo, perfil, ajustes, torneos, PvP, borrado de cuenta y consumo de servicios backend. La aplicacion organiza su codigo por rutas, pantallas, componentes reutilizables, hooks, contextos y servicios, manteniendo separada la interfaz tactil de la logica de dominio y de las integraciones HTTP.

La arquitectura movil sigue un enfoque moderno de React Native basado en componentes funcionales, TypeScript, hooks, Context API, Expo Router, React Navigation y React Native Paper. En esta rama la app ya no es solamente una pantalla de Sudoku: utiliza navegacion por tabs para Jugar, PvP, Torneos y Perfil; usa stack routes para flujos secundarios como login, registro, confirmacion, creacion de torneos, salas PvP, ajustes y borrado de cuenta; y combina estado local, estado global, persistencia en `AsyncStorage`, comunicacion con APIs y componentes nativos de Expo para construir una experiencia movil completa.

## 1. Introduccion y arquitectura de React Native

### Fundamentos

Cerebro usa React Native porque permite construir una aplicacion movil con una base de codigo compartida para Android, iOS y salida web mediante Expo. En el proyecto esto se refleja en archivos `.tsx`, componentes como `View`, `Text`, `Pressable`, `Image`, `ScrollView`, `KeyboardAvoidingView`, `StyleSheet` y dependencias compatibles con el ecosistema Expo.

React Native tambien favorece un ciclo de desarrollo rapido. En `package.json` se definen scripts como:

- `npm start`: inicia Expo.
- `npm run android`: ejecuta `expo run:android`.
- `npm run ios`: ejecuta `expo run:ios`.
- `npm run web`: inicia Expo en modo web.
- `npm run lint`: ejecuta el lint del proyecto Expo.

### Expo

La app esta construida sobre Expo. Esto se evidencia en:

- `package.json`, con entrada principal `expo-router/entry`.
- `app.json`, con configuracion de nombre, slug, orientacion, esquema, icono, splash screen, Android, iOS, web y plugins.
- Dependencias como `expo`, `expo-router`, `expo-status-bar`, `expo-system-ui`, `expo-linear-gradient`, `expo-blur`, `expo-clipboard`, `expo-constants`, `expo-web-browser` y `expo-splash-screen`.

Expo ofrece un flujo gestionado y un ecosistema de modulos preconfigurados. Se usan modulos de Expo para interfaz y capacidades moviles concretas: `expo-blur` para la capa visual de pausa en Sudoku, `expo-clipboard` para copiar codigos de torneos, `expo-system-ui` para sincronizar el fondo del sistema, `expo-linear-gradient` para pantallas de acceso y `expo-web-browser` como plugin disponible.

### Arquitectura

En `app.json` aparece `"newArchEnabled": true`, por lo que el proyecto declara soporte para la Nueva Arquitectura de React Native. En la arquitectura antigua, JavaScript y codigo nativo se comunicaban mediante un puente asincrono serializado. En la arquitectura actual, JSI permite compartir objetos entre JavaScript y C++ de forma mas directa, reduciendo costos de serializacion y habilitando modulos nativos mas eficientes.

Aunque Cerebro no define modulos nativos propios, activar esta opcion prepara la app para librerias modernas de React Native y Expo que aprovechan el nuevo modelo.

## 2. Entorno de desarrollo y configuracion

### Herramientas

El entorno esperado es Node.js con las dependencias instaladas dentro de `Movil/cerebros-app`. Expo Go puede servir para previsualizaciones cuando el conjunto de dependencias sea compatible, pero en esta rama los scripts `expo run:android` y `expo run:ios` indican que tambien se contempla un flujo con build nativo de desarrollo.

El proyecto usa TypeScript, ESLint de Expo y alias de importacion `@/*`. Tambien incluye `babel-plugin-module-resolver` en `babel.config.js`, para que los imports como `@/context` o `@/services` funcionen de forma consistente.

### Creacion de proyectos

Una base equivalente podria iniciarse con Expo y luego incorporar Expo Router y TypeScript:

```bash
npx create-expo-app@latest cerebros-app
```

En Cerebro, la estructura esta consolidada con:

- `app/`: rutas de Expo Router, incluyendo tabs y rutas dinamicas.
- `pages/`: pantallas completas.
- `components/`: componentes reutilizables de Sudoku, perfil y torneos.
- `context/`: estado global de autenticacion, Sudoku y preferencias.
- `hooks/`: logica reutilizable de estilos y juego local.
- `services/`: cliente API, configuracion, torneos y motor de Sudoku.

## 3. Diseno de interfaz de usuario y maquetacion

### Componentes basicos

La app utiliza componentes basicos de React Native:

- `View` para contenedores, paneles y secciones.
- `Text` para contenido textual y etiquetas.
- `Image` para logos.
- `Pressable` para botones personalizados, celdas y acciones tactiles.
- `ScrollView` para pantallas con contenido vertical.
- `KeyboardAvoidingView` en formularios de login, registro, confirmacion y union PvP.
- `StyleSheet` para centralizar estilos por componente.

Tambien usa React Native Paper con `Button`, `TextInput`, `HelperText`, `Chip`, `Dialog`, `Portal`, `Menu`, `IconButton`, `ProgressBar`, `ActivityIndicator`, `Surface`, `Switch`, `List` y `Modal`.

### Flexbox

Flexbox es el sistema principal de layout. Se usa con:

- `flexDirection: 'row'` para tabs internos, filas de acciones, chips, metadatos, botones y filas del Sudoku.
- `justifyContent: 'space-between'` para distribuir controles superiores y tarjetas.
- `alignItems: 'center'` para centrar iconos, celdas y bloques de estado.
- `flex: 1` para ocupar el espacio de pantalla.
- `flexWrap: 'wrap'` en chips, notas de Sudoku y metadatos de torneos.

El tablero Sudoku calcula el ancho disponible y ajusta el tamano de cada celda, mientras que pantallas como Perfil y Torneos usan `useWindowDimensions` para adaptar el layout a pantallas compactas.

### Espaciado y posicionamiento

El proyecto usa `padding`, `gap`, `borderRadius`, `borderWidth`, `minHeight`, `maxWidth` y `overflow` para construir una UI tactil. Tambien usa `position: 'absolute'` para:

- Superponer lineas de subcuadricula en el Sudoku.
- Dibujar el borde de celda seleccionada.
- Mostrar badges sobre botones.
- Aplicar overlays de pausa con `BlurView`.

## 4. Componentes y comunicacion

### Tipos de componentes

La app usa componentes funcionales, que son el patron moderno en React Native. Algunos ejemplos son:

- `RootLayout`
- `TabsLayout`
- `HomePage`
- `LoginPage`
- `SignupPage`
- `ProfilePage`
- `PvpPage`
- `PvpMatchLobbyPage`
- `TorneosPage`
- `TournamentCollectionPage`
- `SudokuBoard`
- `SudokuControlsPanel`

El ciclo de vida y el estado se manejan con hooks como `useState`, `useEffect`, `useMemo`, `useRef`, `useContext`, `useCallback`, `useLocalSearchParams`, `useRouter`, `useIsFocused`, `useHeaderHeight` y `useWindowDimensions`.

### Props

La comunicacion entre componentes se realiza con props. Por ejemplo:

- `HomeSudokuSection` envia a `SudokuControlsPanel` `noteMode`, `highlightEnabled`, `onApplyValue`, `onClearCell`, `onHint`, `onUndo` y estados de bloqueo.
- `TorneosPage` envia a `TournamentCollectionPage` el tipo de coleccion (`owned` o `explore`).
- `AuthRequiredPage` recibe textos y acciones para reutilizarse en Perfil, Torneos, PvP y borrado de cuenta.
- Los componentes de perfil reciben datos de avatar, marcos, badges, racha, estadisticas y callbacks de apertura de modales.

Esto mantiene separada la logica de negocio de los componentes visuales.

## 5. Manejo de estado y hooks

### Hooks basicos

La app usa `useState` para manejar estado local como formularios, menus, carga, errores, pestañas activas, modales, partidas, tablero, pistas, puntaje, recompensas, codigos de torneo y PvP.

Usa `useEffect` para:

- Restaurar sesiones desde `AsyncStorage`.
- Verificar y refrescar tokens.
- Redirigir usuarios autenticados o no verificados.
- Consultar perfil, estadisticas, logros, torneos y partidas PvP.
- Iniciar temporizadores y polling.
- Guardar progreso activo de Sudoku al perder foco o cerrar la app.
- Sincronizar color de fondo del sistema.

Tambien usa `useMemo` para calculos derivados, `useRef` para mantener referencias de estado no visual como historial de deshacer, requests en vuelo y flags de inicializacion, y `useCallback` para memorizar cargas de torneos.

### Hooks personalizados

La app define hooks personalizados para encapsular logica:

- `useLocalSudokuGame`: reglas del Sudoku local, temporizador, pistas, errores, undo, guardado de progreso, seeds, recompensas, ELO, XP, rachas y logros.
- `useAppStyles`: estilos dependientes del tema.
- `useAuth`: sesion, usuario, token, login, signup, refresh y logout.
- `useSudokuGame`: estado compartido del tablero Sudoku.
- `useAppPreferences`: preferencias persistidas como resaltado de celdas.
- `useThemeMode` y `useAppTheme`: acceso al tema claro/oscuro y al tema de Paper.

## 6. Listas y desplazamiento

### ScrollView

Se usa `ScrollView` de forma amplia. Aparece en ajustes, perfil, creacion de torneos, colecciones de torneos, estadisticas de torneos, PvP create/join y terminos. Esto es adecuado para pantallas con formularios, paneles o colecciones moderadas de elementos.

Tambien se usa `RefreshControl` en `TournamentCollectionPage` para recargar torneos con gesto pull-to-refresh, un patron movil esperado en listados.

## 7. Gestion de estado a nivel de aplicacion

### Context API

Cerebro usa Context API para compartir estado global sin hacer prop drilling. Los contextos principales son:

- `AuthContext`: sesion, usuario, tokens, autenticacion, verificacion, login, signup, refresh y logout.
- `SudokuGameContext`: tablero, solucion, notas, celda seleccionada, errores, modo notas, resaltado y acciones de juego.
- `ThemeModeContext`: modo claro/oscuro y alternancia de tema.
- `AppPreferencesContext`: preferencias persistidas, especialmente resaltado de celdas.

### Implementacion

El patron sigue la implementacion clasica:

1. Crear el contexto con `createContext`.
2. Crear un proveedor con estado interno.
3. Envolver la aplicacion o secciones especificas con el `Provider`.
4. Consumir el contexto con `useContext` mediante hooks propios.

En `app/_layout.tsx`, la app se envuelve con `ThemeModeContext.Provider`, `AuthProvider`, `AppPreferencesProvider` y `PaperProvider`. En las pantallas de Sudoku y PvP se usa `SudokuGameProvider` para aislar el estado del tablero.

## 8. Navegacion

### React Navigation y Expo Router

La app usa Expo Router, construido sobre React Navigation. La navegacion se define por archivos en `app/` y se complementa con `routes/index.ts`, donde se centralizan rutas y opciones de pantallas.

La ruta principal es un grupo de tabs en `app/(tabs)/`, con:

- `index`: Jugar.
- `pvp`: PvP.
- `torneos`: Torneos.
- `profile`: Perfil.

### Tipos de navegadores

La app combina:

- Stack Navigator mediante `Stack` en `app/_layout.tsx`.
- Tab Navigator mediante `Tabs` en `app/(tabs)/_layout.tsx`.
- Tabs internas de torneos con `react-native-tab-view`.
- Tabs internas de perfil con `react-native-paper-tabs`.
- Ruta dinamica `app/pvp/[matchId].tsx` para salas PvP.

### Flujos de autenticacion

El flujo de autenticacion esta aplicado en la UI:

- `LoginPage` inicia sesion y redirige segun verificacion.
- `SignupPage` registra usuario y exige aceptacion de terminos.
- `ConfirmEmailPage` confirma el codigo recibido por correo y refresca la sesion.
- `AuthRequiredPage` protege secciones como Perfil, PvP, Torneos y borrado de cuenta.
- `AuthProvider` restaura sesion, verifica token, intenta refresh y limpia sesion si falla.

## 9. Bibliotecas de terceros y temas

### React Native Paper

React Native Paper se usa como biblioteca principal de UI Material Design. Aporta componentes productivos y consistentes para formularios, botones, menus, dialogos, indicadores, switches, listas, superficies y modales.

En Cerebro, Paper esta integrado con `PaperProvider` y temas MD3 personalizados, lo que permite mantener una apariencia coherente entre pantallas de juego, autenticacion, perfil, torneos y ajustes.

### Gestion de temas

La gestion de temas esta implementada con:

- `MD3LightTheme` y `MD3DarkTheme`.
- `PaperProvider`.
- `ThemeModeContext`.
- `useColorScheme` como valor inicial del sistema.
- `expo-system-ui` para sincronizar el fondo del sistema.
- Pantalla de ajustes con `Switch` para alternar tema oscuro.

Ademas, el proyecto define paletas locales para Sudoku y colores propios en `constants/theme.ts`.

## Otros conceptos de React Native presentes en la aplicacion

### TypeScript y alias de imports

El proyecto usa TypeScript en modo `strict`, tipos para sesiones, usuarios, tableros, notas, torneos y formularios. El alias `@/*` aparece en `tsconfig.json` y `babel.config.js`, mejorando legibilidad de imports.

### Persistencia local con AsyncStorage

`AsyncStorage` se usa para guardar la sesion (`cerebro_auth_session`) y preferencias como el resaltado de celdas. El progreso activo de Sudoku se sincroniza principalmente con backend, pero la app mantiene preferencias locales para continuidad de experiencia.

### Consumo de APIs con fetch

`services/apiServices.ts` implementa un cliente HTTP propio con `fetch`. Incluye:

- Construccion de URLs por servicio (`auth`, `pvp`, `pvp-auth`, `pvp-webhook`).
- Headers JSON y Authorization Bearer.
- Parseo de respuestas.
- Mensajes de error amigables para estados como 401, 403 y 5xx.
- Refresh de tokens al recibir `401`.
- Soporte de `AbortSignal`, `keepalive` y headers adicionales.

### Configuracion por entorno

`services/config.ts` resuelve URLs desde variables `EXPO_PUBLIC_*`, `Constants.expoConfig.extra` o valores por defecto. Esto permite apuntar la app a diferentes entornos sin cambiar los consumidores de API.

### Formularios moviles

La app usa `TextInput`, `HelperText`, `Switch`, `KeyboardAvoidingView`, `keyboardType`, `textContentType`, `autoCapitalize` y `autoCorrect` para formularios moviles de login, registro, confirmacion, PvP y torneos.

### DateTimePicker

La creacion de torneos usa `@react-native-community/datetimepicker`, incluyendo `DateTimePickerAndroid`, para seleccionar fechas y horas de inicio y fin. Tambien convierte fechas considerando la zona `America/Bogota`.

### Clipboard, Linking y Alert

La app usa:

- `expo-clipboard` para copiar codigos de torneo e invitaciones.
- `Linking` para abrir politicas, terminos e Instagram.
- `Alert.alert` para confirmar cierre de sesion, borrado de cuenta, abandono de partida y mensajes operativos.

### AppState y foco de pantalla

`useLocalSudokuGame` usa `AppState` y `useIsFocused` para pausar el juego, detener temporizador y guardar progreso cuando la app pasa a segundo plano o la pantalla deja de estar activa.

### Polling y sincronizacion PvP

`PvpMatchLobbyPage` consulta el estado de la partida con polling: cada segundo cuando el match esta activo y cada tres segundos cuando esta esperando. Tambien usa `AbortController` para cortar requests lentos y proteger la experiencia del usuario.

### Undo y snapshots

Sudoku local y PvP implementan historial de deshacer con snapshots en `useRef`. En local el limite es mayor y en PvP se limita a un numero menor para controlar memoria y consistencia con servidor.

### Accesibilidad basica

La app incluye `accessibilityRole` y `accessibilityLabel` en botones, celdas, acciones de ajustes, torneos y PvP. Esto mejora la compatibilidad con lectores de pantalla y navegacion asistida.

### SVG, iconografia y recursos visuales

Se usa `react-native-svg` para iconos personalizados del Sudoku y `@expo/vector-icons` para iconos de tabs, ajustes, PvP, torneos y acciones. El icono de app y splash ya apuntan a `assets/app_icon.png`.
