## 1. Introducción

Cerebro surge en el contexto del crecimiento de las plataformas digitales orientadas al entretenimiento interactivo y al desarrollo de habilidades cognitivas. En este escenario, los juegos de desafío mental, y en particular el Sudoku, representan una oportunidad para construir experiencias que no solo entretengan, sino que también promuevan concentración, constancia, análisis y superación personal. A partir de esta base, el proyecto plantea una plataforma que combine juego, seguimiento del progreso y dinámicas competitivas dentro de un mismo ecosistema tecnológico.

En su situación actual, el proyecto se orienta a la construcción de una primera versión funcional, apoyada en una aplicación web principal, servicios backend especializados, un módulo competitivo PvP, gestión de torneos, seguimiento del usuario y un entorno administrativo para observabilidad y operación. Esta base técnica permite que la solución no se limite a un juego aislado, sino que evolucione hacia una plataforma organizada, modular y desplegable mediante contenedores.

La necesidad que motiva el desarrollo de Cerebro radica en que muchas soluciones existentes ofrecen experiencias fragmentadas: se enfocan solo en la resolución individual del juego, presentan poca gamificación, carecen de modos competitivos bien estructurados o no cuentan con una arquitectura preparada para crecer. Frente a ello, Cerebro busca responder con una propuesta integral que articule autenticación, progreso, logros, rankings, torneos y validación competitiva, creando una experiencia más completa, coherente y escalable para el usuario.

## 2. Marco conceptual

El marco conceptual de Cerebro se fundamenta en la idea de una plataforma de desafío mental que trasciende la resolución aislada de partidas; articulando juego, progreso y competencia dentro de un mismo ecosistema digital. En este contexto, el Sudoku se asume como juego base por su capacidad para desarrollar lógica, concentración y reconocimiento de patrones, pero también como un problema técnico que requiere generación de tableros válidos, control de dificultad, verificación de soluciones y reproducibilidad.

El Sudoku es un juego de lógica que se desarrolla sobre una cuadrícula de 9x9 casillas, subdividida en nueve subcuadrículas de 3x3. El objetivo consiste en completar las casillas vacías con números del 1 al 9, cumpliendo tres reglas fundamentales: cada fila debe contener todos los números sin repetirse, cada columna debe contener todos los números sin repetirse y cada subcuadrícula de 3x3 también debe contener los números del 1 al 9 exactamente una vez. La dificultad del juego no depende de operaciones matemáticas complejas, sino del nivel de razonamiento necesario para deducir los valores faltantes a partir de la información visible en el tablero.

Desde la perspectiva de uso dentro del proyecto, jugar Sudoku implica seleccionar o recibir un tablero inicial, analizar las restricciones de filas, columnas y subcuadrículas, registrar movimientos válidos y completar la solución sin violar las reglas establecidas. En Cerebro esta mecánica se complementa con validación de movimientos, registro de tiempos, estadísticas, pistas limitadas y almacenamiento del resultado de cada sesión. Por ello, el Sudoku no solo funciona como actividad lúdica, sino como unidad medible de desempeño sobre la cual se construyen experiencia, progresión, competencia y seguimiento del usuario.

Sobre esta base se incorpora la gamificación, entendida como el uso de mecánicas como experiencia, niveles, rachas, logros y estadísticas para aumentar la motivación, la retención y la constancia del usuario a partir de métricas objetivas de desempeño (Duolingo, n.d.; Khan Academy, n.d.). A continuación se desarrollan por separado los elementos clave de gamificación considerados en Cerebro.

Rachas: las rachas registran la continuidad de participación en el tiempo (por ejemplo, días consecutivos jugando o resolviendo tableros). En Cerebro las rachas se usan para incentivar la constancia y fomentar hábitos de práctica mediante recompensas temporales, notificaciones suaves y pequeñas bonificaciones de experiencia por conservar una racha activa.

Experiencia: la experiencia constituye una medida acumulativa del progreso del usuario dentro de la plataforma. Se otorga en función de parámetros como dificultad resuelta, rapidez y exactitud; la experiencia sirve como insumo para calcular niveles y desbloquear elementos de la gamificación, además de proporcionar retroalimentación cuantitativa del progreso.

Niveles: los niveles son agrupaciones basadas en umbrales de experiencia que permiten segmentar a los usuarios por dominio y visibilidad social. Los niveles facilitan la detección de saltos de habilidad, permiten adaptar retos y sirven como referencia para emparejamientos o condiciones de torneo.

Logros: los logros son hitos discretos (por ejemplo, completar un tablero de alta dificultad, encadenar una racha de 30 días o derrotar a un rival mejor valorado) que reconocen acciones relevantes y fomentan la diversidad de objetivos dentro de la plataforma. Los logros aportan señales sociales y personales que complementan la métrica puramente cuantitativa de experiencia.

Además, en este marco conceptual se define el concepto de "semilla": una semilla es un identificador único asociado a la generación de un tablero de Sudoku que permite reproducir exactamente la misma disposición inicial. Las semillas actúan como referencia auditables para partidas PvP y torneos, garantizando que dos jugadores compitan sobre la misma instancia del desafío.

Desde la dimensión competitiva, el proyecto se apoya en los conceptos de rankings, ELO y equidad competitiva. El uso coordinado de semillas y validación server-side permite comparar resultados sobre la misma instancia de juego.

En este marco, los torneos funcionan como estructuras competitivas organizadas que ordenan la participación de varios usuarios bajo reglas comunes. En Cerebro, un torneo define la inscripción de participantes, las ventanas temporales oficiales para resolver retos, los mecanismos de apertura y cierre de sesiones, las reglas de validación y desempate, y el registro de resultados que alimenta el ranking del evento.

De manera complementaria, el modo jugador contra jugador (PvP) traslada esa lógica competitiva a enfrentamientos directos entre dos participantes. Ambos resuelven el mismo tablero, generado a partir de una semilla única, de modo que la comparación dependa del desempeño y no de diferencias en el reto asignado. Por ello, el PvP prioriza la equidad, la trazabilidad de jugadas y tiempos, y la validación server-side para evitar manipulaciones desde el cliente. Sus resultados se incorporan al ranking general y pueden afectar la valoración ELO de los jugadores (Elo, 1978).

Para sostener la integridad de estos modos, una decisión técnica central es la validación server-side, mediante la cual el backend actúa como fuente de verdad para confirmar jugadas, resultados y cierres de partida, reduciendo inconsistencias y previniendo manipulaciones desde el cliente. Este enfoque convierte la competencia en una experiencia confiable, auditable y coherente con los objetivos del sistema, especialmente cuando se requiere comparar usuarios sobre un mismo tablero, consolidar rankings y registrar resultados oficiales en PvP o torneos.

A nivel de solución tecnológica, Cerebro se comprende desde una arquitectura modular basada en contenedores, donde frontend, backend central, backend PvP y backend administrativo se separan por responsabilidades para favorecer mantenibilidad, desacoplamiento y escalabilidad. La comunicación entre componentes se apoya en APIs REST con contratos formales, mientras que la persistencia y autenticación dependen de ROBLE como servicio externo compartido. Complementariamente, el proyecto incorpora observabilidad mediante métricas, heartbeats y snapshots administrativos, y utiliza técnicas como el uso de semillas para reproducir tableros y algoritmos especializados para asegurar validez y unicidad en Sudoku. En conjunto, estos conceptos permiten comprender el problema, justificar la solución propuesta y dar sentido a las principales decisiones técnicas del proyecto.

## 3. Planteamiento del problema

### 3.1 Descripción del problema

En la actualidad existen múltiples aplicaciones de Sudoku y de juegos de desafío mental; sin embargo, gran parte de estas soluciones se centran únicamente en la resolución individual de partidas y no en la construcción de una experiencia integral alrededor del usuario. Con frecuencia, estas plataformas presentan poca continuidad entre sesiones, escaso seguimiento del progreso, mecanismos limitados de gamificación y una oferta competitiva reducida o poco estructurada.

Esta situación afecta directamente a los usuarios que buscan una experiencia más completa y sostenida en el tiempo. La falta de estadísticas, niveles, logros, rankings y torneos disminuye la motivación para continuar jugando y limita las posibilidades de comparar desempeño, asumir nuevos retos o participar en dinámicas competitivas organizadas. A nivel técnico y operativo, también se evidencia la ausencia de soluciones que integren autenticación, validación competitiva, administración y observabilidad dentro de una misma arquitectura.

Por tanto, el problema central que se busca resolver consiste en diseñar y desarrollar una plataforma de desafío mental que no se limite al juego aislado, sino que articule autenticación, juego, seguimiento del progreso, modos competitivos, torneos, rankings y herramientas administrativas en una solución coherente, mantenible y escalable.

### 3.2 Restricciones y supuestos de diseño

El proyecto se plantea bajo un conjunto de restricciones técnicas y operativas que delimitan la solución:

- La plataforma deberá construirse sobre una arquitectura basada en contenedores, separando responsabilidades entre frontend, backend principal, backend PvP y backend administrativo.
- La persistencia y la autenticación dependerán de la integración con ROBLE, por lo que el funcionamiento de varios módulos estará condicionado por la disponibilidad y correcta configuración de este servicio externo.
- Los modos competitivos deberán apoyarse en validación server-side, lo que implica una mayor exigencia de coordinación entre servicios y una implementación cuidadosa de reglas de negocio.
- El desarrollo deberá priorizar el juego de Sudoku como base funcional inicial, evitando ampliar prematuramente el alcance hacia otros juegos de desafío mental.
- La solución asumirá la disponibilidad de variables de entorno, conectividad entre contenedores y acceso a un navegador moderno para la ejecución del cliente principal.

Además, se asumirá que la primera etapa del proyecto se centrará en consolidar los módulos esenciales antes de incorporar funcionalidades más avanzadas de expansión, automatización u optimización.

### 3.3 Alcance

El alcance del proyecto comprenderá el diseño e implementación de una plataforma funcional centrada inicialmente en Sudoku, con los siguientes entregables y fronteras principales:

- juego individual de Sudoku con validación, pistas y registro de resultados
- seguimiento del usuario mediante estadísticas, experiencia, niveles, rachas y logros
- partidas PvP con creación de match, unión por código, validación y cierre
- gestión de torneos, incluyendo creación, inscripción, control de estado y ranking
- backend administrativo y dashboard para métricas, observabilidad y operación
- despliegue reproducible mediante contenedores e integración entre servicios

Fuera del alcance inmediato del proyecto quedarán, por ahora, la incorporación de un catálogo amplio de juegos adicionales, esquemas avanzados de monetización, analítica predictiva, infraestructura distribuida de alta complejidad.

## 4. Objetivos

### 4.1 Objetivo General

Desarrollar una primera versión funcional de la plataforma Cerebro, centrada inicialmente en Sudoku, que integre juego individual, seguimiento del progreso, gamificación, modos competitivos y una arquitectura modular capaz de sostener la evolución futura del sistema.

### 4.2 Objetivos Específicos

- Diseñar e implementar una arquitectura basada en contenedores que separe frontend, backend principal, backend PvP y servicios administrativos, facilitando despliegue, mantenimiento y escalabilidad.
- Implementar un módulo base de Sudoku que asegure generación de tableros, validación de movimientos, uso de pistas y registro del resultado de cada partida para multiples niveles de dificultad.
- Implementar un módulo de seguimiento del usuario que permita medir estadísticas, experiencia, niveles, rachas y logros asociados al desempeño dentro de la plataforma.
- Implementar un módulo PvP que permita crear partidas, unir jugadores, validar jugadas y registrar resultados.
- Implementar un módulo de torneos que permita crear eventos, gestionar inscripciones, controlar sesiones oficiales y generar rankings con base en resultados.
- Diseñar e Implementar un plan de pruebas que permita validar componentes, integraciones, flujos completos y condiciones operativas críticas del sistema.

---

## 5. Estado del arte / soluciones relacionadas

### 5.1 Gamificación

La gamificación se fundamenta en la incorporación de mecánicas propias de los videojuegos en contextos no lúdicos, tales como niveles, puntos de experiencia, logros, misiones periódicas y recompensas virtuales. Diversas plataformas han demostrado que estas estrategias incrementan la retención, el compromiso y la constancia del usuario.

**Duolingo** (Duolingo, n.d.)

Destaca por su sistema de rachas diarias, progresión por niveles y retroalimentación inmediata. Resultan particularmente relevantes:

- La estructura clara de niveles progresivos.
- El refuerzo positivo constante tras cada actividad completada.
- La motivación sostenida mediante metas diarias.

Duolingo ilustra cómo las rachas y el refuerzo frecuente pueden aumentar la retención y la adherencia al aprendizaje, lecciones aplicables a la gamificación de juegos de práctica como Sudoku.

**Khan Academy** (Khan Academy, n.d.)

Sobresale por su sistema de insignias y seguimiento detallado del progreso por habilidades. Son de interés:

- El reconocimiento de logros específicos vinculados al desempeño.
- La visualización estructurada del avance del usuario.
- La alineación de la gamificación con métricas objetivas de rendimiento.

El enfoque de Khan Academy muestra la efectividad de vincular logros y métricas de competencia para orientar la progresión por habilidades y mantener la motivación del usuario.

---

### 5.2 Modo Torneos

Las plataformas competitivas digitales implementan estructuras organizadas que garantizan equidad, escalabilidad y claridad en la clasificación.

**Chess.com** (Chess.com, n.d.)

Se caracteriza por su sistema de torneos automatizados y rankings dinámicos. Resultan relevantes:

- La implementación de sistemas de eliminación directa.
- Rankings actualizados en tiempo real.
- Emparejamiento competitivo basado en desempeño.

Chess.com evidencia la necesidad de mecanismos robustos de emparejamiento y actualización de ranking para sostener competencia continua y justa.

**Plataformas de eSports**

Estas plataformas destacan por la organización de competencias estructuradas a gran escala. Son de interés:

- La utilización de brackets claramente definidos.
- Sistemas de clasificación automática.
- Temporadas competitivas que fomentan continuidad y fidelización.

Las prácticas de eSports muestran cómo la estructura de temporadas y brackets promueve continuidad y engagement a escala.

---

### 5.3 Sudoku Digital

Las aplicaciones modernas de Sudoku incluyen generación automática de tableros, validación de soluciones y múltiples niveles de dificultad.

**Sudoku.com** (Sudoku.com, n.d.)

Se distingue por su experiencia de usuario intuitiva y variedad de niveles. Resultan relevantes:

- Generación dinámica de tableros.
- Validación automática de errores.
- Diseño accesible y claro.

Importancia: La solvencia de Sudoku.com en generación y validación subraya la necesidad de algoritmos fiables para asegurar unicidad y reproducibilidad de retos.

**WebSudoku** (WebSudoku, n.d.)

Destaca por su simplicidad y enfoque directo en la experiencia de juego. Son de interés:

- Interfaz minimalista.
- Claridad en la selección de dificultad.
- Experiencia rápida sin elementos distractores.

WebSudoku evidencia que la simplicidad y la claridad en la UI favorecen adopción y experiencia directa del usuario.

---

### 5.4 PvP Digital

El modo jugador contra jugador en entornos digitales requiere mecanismos que garanticen equidad, sincronización y control centralizado.

**Plataformas de ajedrez online**

Se caracterizan por la validación server-side y sincronización precisa de partidas. Resultan relevantes:

- Control central del estado de la partida.
- Prevención de trampas mediante validación en servidor.
- Determinación clara del ganador por tiempo o resultado.

Importancia: En juegos con componente competitivo directo, la validación server-side es crítica para mantener integridad y confianza en los resultados.

**Juegos de trivia en tiempo real**

Destacan por su dinámica competitiva inmediata. Son de interés:

- Competencia basada en velocidad y precisión.
- Retroalimentación instantánea.
- Experiencia dinámica y directa.

Los juegos de trivia muestran cómo la latencia y la retroalimentación inmediata influyen en la percepción de competencia en tiempo real.

---

El análisis de plataformas consolidadas evidencia que la combinación de progresión estructurada, competencia organizada y experiencia intuitiva constituye un factor determinante en la retención y el compromiso de los usuarios.

Cerebro se posiciona como un aporte relevante al integrar de manera coherente:

- Gamificación basada en métricas objetivas de desempeño.
- Competencia estructurada mediante PvP y torneos.
- Juego base sólido con validación centralizada.
- Experiencia consistente entre entornos web y móvil.
- Arquitectura tecnológica moderna basada en contenedores.

A diferencia de las plataformas analizadas, que suelen especializarse en uno de estos componentes, Cerebro propone una integración integral de progresión, competencia y solidez arquitectónica dentro del ámbito de los juegos de desafío mental, configurándose como una contribución innovadora en este contexto.

## 6. Requerimientos

### 6.1 Funcionales

Definirán las funciones y comportamientos que deberá ofrecer Cerebro.

-- El sistema deberá ofrecer gestión de perfil de usuario, incluyendo alias, avatar y preferencias básicas.

- El sistema deberá implementar Sudoku como juego base, permitiendo seleccionar dificultad, generar tableros válidos y validar partidas.
- El sistema deberá incorporar un sistema de pistas limitadas dentro del modo de juego.
- El sistema deberá registrar el desempeño del usuario para alimentar progresión, experiencia y niveles.
- El sistema deberá incluir gamificación, mediante logros, rachas, recompensas y seguimiento del avance personal.
- El sistema deberá ofrecer un modo PvP, donde dos jugadores compitan resolviendo el mismo tablero en igualdad de condiciones.
- El sistema deberá permitir la creación, inscripción, ejecución y cierre de torneos.
- El sistema deberá generar rankings, tanto globales como por torneo o temporada.
- El sistema deberá incluir herramientas de administración y monitoreo, para consultar métricas del sistema y apoyar la operación de torneos.

### 6.2 No funcionales

Definirán las condiciones de calidad, restricciones técnicas y atributos que deberá cumplir la plataforma.

- La solución deberá construirse bajo una arquitectura basada en contenedores.
- El backend deberá ser único y compartido entre los clientes web y móvil.
- El sistema deberá contar con validación server-side, especialmente en modos competitivos, para garantizar integridad y evitar trampas.
- La plataforma deberá manejar una API formal y documentada, con contratos claros entre frontend y backend.
- El sistema deberá ser escalable, de forma que permita incorporar nuevos módulos, modos de juego o servicios sin rehacer toda la arquitectura.
- El sistema deberá ser mantenible, separando responsabilidades entre autenticación, juego, torneos, PvP, métricas y administración.
- El despliegue deberá ser reproducible, con configuración clara de ambientes de desarrollo, pruebas y producción.
- La solución deberá garantizar un nivel adecuado de seguridad, mediante autenticación, control de acceso y protección de endpoints sensibles.
- La plataforma deberá procurar consistencia de experiencia entre sus distintos canales de acceso.
- El sistema deberá incluir mecanismos de observabilidad, como métricas, monitoreo de actividad y estado de servicios.
- El producto deberá desarrollarse con enfoque incremental, priorizando funcionalidades esenciales antes de ampliar alcance.

## 7. Diseño y arquitectura

Esta sección describe cómo se estructura la solución de Cerebro a nivel conceptual y técnico, justificando las decisiones que tienen mayor impacto sobre el desarrollo, la mantenibilidad y la escalabilidad del sistema.

### 7.1 Evaluación de alternativas

La evaluación de alternativas se concentró en decisiones estructurales que afectan directamente la reproducibilidad del juego, la integridad competitiva y la coordinación entre módulos. Los criterios considerados fueron equidad, trazabilidad, mantenibilidad, complejidad operativa y capacidad de evolución del sistema.

En el módulo de Sudoku se analizaron alternativas basadas en tableros prefabricados y en generación dinámica. Se adoptó la generación dinámica apoyada en una librería especializada con resolución y verificación de unicidad, porque evita depender de catálogos estáticos y permite controlar con mayor rigor la validez del tablero. Dentro de esta decisión, el uso de semillas se definió como mecanismo central para reproducir exactamente una partida, compartir el mismo reto entre jugadores y auditar resultados posteriores. Esta elección tiene un impacto directo sobre la equidad de PvP y torneos, ya que garantiza que la comparación entre jugadores se realice sobre una misma instancia de juego y no sobre tableros equivalentes solo de manera aproximada.

| Alternativa en Sudoku                          | Ventajas                                                                                                                  | Desventajas                                                                                             | Evaluación frente a los criterios                                                         | Decisión    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------- |
| Tableros prefabricados                         | Implementación inicial más simple, menor costo de cómputo al momento de jugar                                             | Catálogo finito, menor flexibilidad, más difícil garantizar variedad y trazabilidad fina entre partidas | Favorece simplicidad operativa, pero limita evolución, auditabilidad y control de equidad | No adoptada |
| Generación dinámica con validación de unicidad | Permite variedad controlada, verificación técnica del tablero, mejor ajuste de dificultad y uso de semillas reproducibles | Mayor complejidad de implementación y validación                                                        | Responde mejor a equidad, trazabilidad, mantenibilidad y crecimiento del sistema          | Adoptada    |

También se evaluó cómo representar la dificultad, el puntaje y la progresión del jugador. Frente a un enfoque centrado únicamente en completar partidas, se adoptó un esquema que relaciona dificultad del tablero, desempeño del usuario, estadísticas, experiencia, niveles y logros. Esta decisión permite que la progresión no dependa solo de la frecuencia de uso, sino también de métricas consistentes con el reto resuelto, haciendo que la gamificación tenga una base medible y coherente con la experiencia competitiva. De esta manera, el sistema puede registrar resultados, comparar rendimiento y sostener rankings y recompensas sobre información homogénea.

| Alternativa de progresión                                                               | Ventajas                                                                                                        | Desventajas                                                                                              | Evaluación frente a los criterios                                                                         | Decisión    |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------- |
| Progresión basada solo en cantidad de partidas                                          | Implementación simple, medición inmediata, menor complejidad de reglas                                          | Incentiva volumen por encima del desempeño, menor relación con dificultad real y menor valor competitivo | Favorece simplicidad, pero debilita equidad, trazabilidad del rendimiento y coherencia de la gamificación | No adoptada |
| Progresión basada en dificultad, desempeño, estadísticas, experiencia, niveles y logros | Relaciona progreso con reto resuelto, permite métricas homogéneas y soporta rankings y recompensas consistentes | Requiere más reglas de negocio y mayor coordinación entre módulos                                        | Responde mejor a equidad, trazabilidad, mantenibilidad y evolución funcional                              | Adoptada    |

En la arquitectura del módulo PvP se compararon alternativas de validación client-side y server-side, así como esquemas de comunicación puramente basados en polling o completamente orientados a sockets. La solución adoptada centraliza en backend la validación de jugadas, el estado oficial del match, la finalización y el abandono, porque en un entorno competitivo la lógica del cliente no puede considerarse fuente confiable. Para la sincronización se adoptó un enfoque híbrido: polling para consultar el estado visible de la partida y webhooks para notificar eventos relevantes entre servicios. Esta combinación reduce complejidad operativa frente a una infraestructura completamente en tiempo real, pero conserva trazabilidad, desacoplamiento y capacidad de integración con otros módulos.

| Alternativa en PvP                                                                    | Ventajas                                                                                               | Desventajas                                                                                | Evaluación frente a los criterios                                                      | Decisión    |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ----------- |
| Validación client-side y sincronización completamente local o dependiente del cliente | Menor carga inicial sobre backend, respuesta visual inmediata, implementación aparentemente rápida     | Menor confiabilidad, mayor exposición a inconsistencias y manipulación, baja auditabilidad | Penaliza integridad competitiva y trazabilidad, aunque reduzca complejidad aparente    | No adoptada |
| Validación server-side con sincronización híbrida entre polling y webhooks            | Backend como fuente de verdad, mejor control del estado oficial, mayor desacoplamiento entre servicios | Mayor esfuerzo de integración y coordinación operativa                                     | Equilibra integridad competitiva, trazabilidad, mantenibilidad y complejidad operativa | Adoptada    |

En el módulo de torneos, la evaluación se centró en la necesidad de coordinar inscripción, control de estados, sesiones oficiales de juego y generación de ranking. Frente a una solución donde el torneo fuera solo un contenedor visual de partidas, se adoptó un módulo con reglas explícitas de acceso, participación y cierre, integrado con autenticación, Sudoku y ranking. Esta decisión permite que el torneo funcione como una estructura competitiva real, con control sobre quién participa, cuándo se habilita una sesión oficial, cómo se registran los resultados y de qué manera se actualiza la clasificación. En conjunto, estas decisiones muestran que la evaluación de alternativas no se limitó a elegir tecnologías de interfaz o soporte, sino a justificar los mecanismos que sostienen la reproducibilidad del juego, la progresión del usuario y la integridad competitiva del sistema.

| Alternativa en torneos                                                              | Ventajas                                                                                          | Desventajas                                                                                                 | Evaluación frente a los criterios                                                            | Decisión    |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------- |
| Torneo como contenedor visual de partidas                                           | Menor esfuerzo de implementación, flujo simple de presentar partidas agrupadas                    | Poco control sobre inscripción, estados, sesiones oficiales y clasificación, menor consistencia competitiva | Reduce complejidad inicial, pero afecta trazabilidad, mantenibilidad e integridad del módulo | No adoptada |
| Módulo de torneos con reglas explícitas de acceso, participación, estados y ranking | Permite control operativo real, integra autenticación y juego oficial, sostiene ranking confiable | Mayor complejidad de negocio e integración entre componentes                                                | Responde mejor a equidad, trazabilidad, mantenibilidad y evolución del sistema competitivo   | Adoptada    |

### 7.2 Arquitectura

#### 7.2.1 Descripción general de la arquitectura

Cerebro se organiza bajo una arquitectura cliente-servidor, modular y desplegada mediante contenedores. La solución combina una aplicación principal para el usuario final, varios servicios backend especializados y un entorno administrativo orientado a observabilidad y operación. Este enfoque permite separar responsabilidades entre autenticación, juego, seguimiento del usuario, competencia PvP, torneos y administración, evitando concentrar toda la lógica en un único componente.

De manera general, la solución se apoya en un frontend que centraliza la experiencia del usuario, un backend principal que resuelve autenticación, progreso y torneos, un backend PvP encargado de la lógica competitiva uno contra uno, un backend administrativo para métricas y monitoreo, y ROBLE como proveedor compartido de autenticación y persistencia. Esta organización guarda coherencia con la alternativa seleccionada previamente, ya que responde a criterios de desacoplamiento, mantenibilidad, despliegue reproducible e integridad competitiva.

#### 7.2.2 Componentes del sistema e interacción

##### 7.2.2.1 Descripción de componentes

Los componentes principales del sistema son el frontend principal, el backend central, el backend PvP, el backend administrativo, el dashboard administrativo, la librería de Sudoku y ROBLE como servicio externo. El frontend principal tiene la responsabilidad de ofrecer los flujos de autenticación, juego, perfil, torneos y acceso al modo PvP. El backend central concentra autenticación, gestión de usuarios, experiencia, niveles, rachas, logros, estadísticas y torneos. El backend PvP resuelve creación de partidas, validación de jugadas, sincronización competitiva, cierre de match y ranking. El backend administrativo consolida métricas, snapshots y datos operativos para monitoreo. El dashboard administrativo permite visualizar esa información para el rol administrador. La librería de Sudoku encapsula funciones de generación, resolución, verificación de unicidad y evaluación de dificultad, mientras que ROBLE actúa como proveedor común de autenticación y persistencia.

Cada uno de estos componentes se relaciona de forma directa con los requerimientos del sistema. El frontend y el backend central soportan autenticación, perfil, progresión y torneos; el backend PvP y la librería de Sudoku sostienen la equidad competitiva y la validación del juego; el backend y dashboard administrativos responden a la necesidad de observabilidad y operación; y ROBLE permite centralizar usuarios, tokens y datos persistentes. En conjunto, esta distribución asegura que los requerimientos funcionales y no funcionales se atiendan mediante componentes con responsabilidades claramente delimitadas.

![Diagrama de arquitectura del sistema](./Diagramas/DiagramaDeArquitectura/Arquitectura.png)

##### 7.2.2.2 Interacción entre módulos

La comunicación entre los componentes se realiza principalmente mediante APIs REST y mecanismos complementarios de sincronización y notificación. El frontend consume rutas del backend central para autenticación, perfil, progreso y torneos, y consume rutas del backend PvP para partidas competitivas. El backend PvP consulta al backend central cuando requiere validar información relacionada con torneos, participantes o sincronización de historial competitivo. El backend administrativo consulta a los otros servicios para construir vistas agregadas del estado del sistema, mientras que el frontend reporta actividad mediante heartbeats para soportar monitoreo en vivo.

Los flujos de datos muestran una dependencia controlada entre módulos: los clientes envían solicitudes a servicios especializados, estos aplican reglas de negocio y luego consultan o actualizan información en ROBLE. Existen dependencias funcionales entre autenticación, progreso, torneos y PvP, pero se mantienen mediante interfaces claras, lo que reduce el acoplamiento y favorece la evolución independiente de cada servicio. Esta interacción refleja una arquitectura modular con colaboración entre dominios, en lugar de un diseño fuertemente acoplado o centralizado.

![Diagrama de interacción entre módulos](./Diagramas/DiagramaDeInteraccion/Interaccion.png)

##### 7.2.2.3 Comportamiento

El comportamiento de la arquitectura se observa en secuencias como autenticación de usuarios, inicio y cierre de partidas de Sudoku, actualización de estadísticas y logros, inscripción y ejecución de torneos, creación y validación de partidas PvP y consulta de métricas administrativas. Estos flujos muestran que el sistema distribuye sus responsabilidades de manera coherente entre cliente, servicios backend especializados y persistencia compartida. En términos generales, el flujo es adecuado para el tipo de solución propuesta porque cada operación crítica se resuelve en el módulo que concentra la responsabilidad correspondiente.

No se identifican pasos claramente innecesarios en los flujos principales, aunque sí existen puntos donde puede aparecer latencia, especialmente en validaciones competitivas, consultas agregadas del panel administrativo o dependencia de ROBLE como servicio externo. Los posibles cuellos de botella se concentran en el backend PvP, la generación o reconstrucción de tableros y la coordinación de torneos en escenarios de concurrencia. Aun así, la interacción refleja un buen desacoplamiento, ya que la lógica de autenticación, juego, torneos, PvP y observabilidad se mantiene separada y coordinada mediante contratos e integraciones controladas.

![Diagrama de secuencia](./Diagramas/DiagramaDeSecuencia/SecuenciaGeneral.png)

![Diagrama de secuenciaPVP](./Diagramas/DiagramaDeSecuencia/SecuenciaPVP.png)

![Diagrama de secuenciaTorneos](./Diagramas/DiagramaDeSecuencia/SecuenciaTorneos.png)

## 8. Implementación

Esta sección documenta lo construido en Cerebro, mostrando el apartado funcional y técnico real del proyecto. Se describen las tecnologías utilizadas, los componentes que existen en el repositorio y las integraciones activas entre módulos y servicios externos.

### 8.1 Stack tecnológico

El stack implementado combina tecnologías de frontend, backend, despliegue y soporte operativo que responden a las necesidades actuales del proyecto.

- En la aplicación principal se utiliza React 18 con Vite. Esta elección permite trabajar con una interfaz basada en componentes, manejar estados complejos del juego y mantener una estructura adecuada para crecer hacia flujos de autenticación, perfil, torneos y PvP.
- En el dashboard administrativo se utiliza HTML, CSS y JavaScript del lado del cliente. Esta decisión mantiene el panel ligero y suficiente para tareas operativas, sin introducir una complejidad innecesaria en una interfaz más acotada.
- En backend se utiliza NestJS con TypeScript. Este framework facilita la organización modular del sistema, la definición de controladores y servicios, el uso de DTOs y validaciones, y una estructura clara para separar autenticación, seguimiento, torneos, PvP y administración.
- La persistencia y autenticación se apoyan en ROBLE, que actúa como proveedor externo de base de datos y auth. Esto reduce la necesidad de construir infraestructura propia en esta etapa y centraliza usuarios, tokens y datos persistentes.
- Para despliegue se utilizan Docker, Dockerfiles y docker-compose. Esto permite reproducir el entorno de desarrollo y levantar en conjunto la aplicación principal, los servicios backend y el dashboard administrativo.
- En la capa web se utiliza Nginx como servidor y proxy para redirigir rutas del frontend hacia los distintos servicios backend.
- Para documentación técnica de APIs se utiliza Swagger en los servicios NestJS, lo que facilita inspección, prueba y validación de endpoints.
- Para pruebas se incluyen Jest, Supertest, Vitest y React Testing Library, además de un script en Python para validación del flujo PvP. Esto refleja una estrategia mixta para cubrir frontend, backend e integraciones.
- Existe además una librería separada de Sudoku publicada, enfocada en generación, resolución y validación de tableros.

En conjunto, este stack muestra una implementación alineada con el objetivo del proyecto: construir una plataforma web funcional, modular, reproducible y extensible.

### 8.2 Componentes

El proyecto se encuentra organizado en varios componentes que ya tienen una responsabilidad técnica definida.

![Diagrama de Componentes](./Diagramas/DiagramaDeComponentes/Componentes.png)

#### 8.2.1 Interfaz de usuario

La aplicación principal corresponde al frontend para usuario final. Desde esta interfaz se encuentran implementados los flujos de:

- autenticación de usuario
- juego individual de Sudoku
- perfil y estadísticas personales
- exploración y gestión de torneos
- flujo PvP mediante código de acceso

Este frontend consume varias APIs y centraliza la experiencia del usuario final en una sola aplicación web.

![Pantalla de inicio de sesión](./images/Login.png)

![Pantalla de registro](./images/Signup.png)

![Pantalla de juego individual](./images/Single%20Player.png)

#### 8.2.2 Módulo central de gestión de usuarios, personal tracking y torneos

Este servicio concentra la mayor parte de la lógica de negocio no relacionada con PvP directo. Entre sus responsabilidades se encuentran:

- inicialización y gestión del perfil del usuario
- manejo de perfiles, experiencia, niveles y rachas
- gestión de logros, sesiones de juego y estadísticas por juego
- creación, consulta, edición y cancelación de torneos
- inscripción de participantes y generación de ranking por torneo
- apertura y cierre de sesiones oficiales de torneo para Sudoku

Este backend funciona como servicio central para gestión de usuarios, progreso y torneos.

![Pantalla de perfil](./images/Perfil.png)

![Pantalla de torneos](./images/Torneos.png)

#### 8.2.3 Módulo PvP

El módulo PvP se encuentra separado del backend central y atiende exclusivamente la lógica competitiva uno contra uno. Implementa:

- creación de partidas
- unión a partidas por código
- validación de jugadas sobre el tablero compartido
- detección de finalización o abandono
- actualización de ranking PvP
- emisión de eventos mediante webhooks
- sincronización del historial PvP hacia el backend principal cuando la configuración de servicio lo permite

Este componente representa el dominio más especializado del sistema y se mantiene desacoplado del backend central para favorecer mantenibilidad y crecimiento futuro.

![Pantalla del modo PvP](./images/Pvp.png)

#### 8.2.4 Módulo administrativo

El dashboard administrativo es la interfaz web orientada al rol administrador. Desde esta capa se implementa:

- exposición de métricas agregadas del sistema
- consulta de snapshots de usuarios, actividad y torneos
- heartbeats de presencia desde el frontend
- datos en vivo para el panel administrativo
- función de puente operativo hacia los otros servicios
- datos agregados del sistema
- consulta de sesiones activas y estados en vivo
- listado y gestión operativa de torneos

Su valor dentro del proyecto está en ofrecer visibilidad del estado del sistema sin depender directamente de herramientas externas.

![Dashboard de estadísticas](./images/Estadisticas%20Dashboard.png)

![Dashboard de torneos](./images/Torneos%20Dashboard.jpeg)

![Dashboard de actividad](./images/Actividad%20Dashboard.jpeg)

#### 8.2.5 Librería de Sudoku

El proyecto también incluye una librería especializada en Sudoku. Esta librería concentra funciones de:

- generación de soluciones
- creación de puzzles
- verificación de unicidad
- resolución de tableros
- evaluación de dificultad
- soporte para notas y pistas

Este componente es importante porque encapsula la lógica de juego y evita repetir implementaciónes en otras capas.

### 8.3 Integraciones

La implementación no funciona como un conjunto de módulos aislados, sino como una red de servicios conectados entre sí y con componentes externos.

#### 8.3.1 Integración con ROBLE

La integración más importante del proyecto es con ROBLE. Este servicio se utiliza para:

- autenticación de usuarios
- validación de tokens
- lectura e insercion de datos
- actualización de perfiles, torneos, sesiones, rankings y suscripciones

En la práctica, el backend central y el backend PvP dependen de ROBLE como proveedor común de persistencia y autenticación. Esto significa que gran parte del funcionamiento real del sistema está condicionado por la disponibilidad y configuración correcta de este servicio externo.

#### 8.3.2 Integración entre frontend y backends

La aplicación principal consume rutas del backend central para autenticación, perfil, progreso y torneos, y consume rutas del backend PvP para partidas competitivas. Esta integración se realiza mediante endpoints REST y se apoya en configuración centralizada del cliente para resolver bases URL y tokens.

#### 8.3.3 Integración entre servicios internos

También existe comunicación directa entre servicios backend:

- el backend PvP consulta al backend central cuando necesita validar información de torneos o participantes
- el backend PvP puede sincronizar historial competitivo hacia el backend central
- el backend administrativo consulta tanto al backend central como al backend PvP para construir vistas agregadas del sistema

Esto muestra que la arquitectura ya no es solo modular a nivel de código, sino también a nivel de colaboración entre servicios.

#### 8.3.4 Integración mediante sockets

En el módulo PvP se encuentra implementado un sistema de sockets. Su función es notificar eventos importantes de la partida, como:

- inicio del match
- finalización de un jugador
- cierre del match
- abandono

Esta integración se encuentra operativa en backend y también tiene soporte en frontend mediante rutas receptoras en desarrollo y configuración de proxy.

#### 8.3.5 Integración de observabilidad

El frontend principal envía heartbeats al backend administrativo para reportar actividad de usuario, modo de juego, ruta actual y contexto de sesión. A partir de estos heartbeats, el backend admin construye snapshots en vivo que luego son consumidos por el dashboard.

Esta integración muestra que el proyecto no solo implementa funcionalidad de negocio, sino también mecanismos operativos de monitoreo.

## 9. Despliegue y operación

![Diagrama de Despliegue](./Diagramas/DiagramaDeDespliegue/Despliegue.png)

La solución se despliega bajo un esquema basado en contenedores, coordinado mediante `docker-compose`, tanto para entornos locales de desarrollo como para el entorno de despliegue general del proyecto. Este enfoque permite levantar de forma reproducible la aplicación principal, el backend central, el backend PvP, el backend administrativo, el dashboard de administración y un contenedor adicional de simulación para pruebas de PvP. En el caso del despliegue institucional, el proyecto se ejecuta sobre los servidores de OpenLab brindados por la Universidad del Norte, lo que permite contar con una infraestructura accesible para integración, demostración y validación continua del sistema en condiciones más cercanas a un entorno real.

Desde el punto de vista operativo, el proyecto depende de Docker, Docker Compose, Node.js dentro de los contenedores y un conjunto de variables de entorno por servicio. El backend central expone su lógica sobre el puerto `3000`, mientras que el backend PvP y el backend administrativo operan sobre el puerto `3001` dentro de sus contenedores. Hacia el exterior, en el entorno local, el frontend principal se publica en `http://localhost:5051`, el dashboard administrativo en `http://127.0.0.1:5052` y el simulador PvP en `http://localhost:3003`; en el entorno desplegado, estos servicios quedan accesibles a través de la configuración de red y dominio definida en OpenLab. La autenticación y persistencia no se resuelven localmente, sino a través de ROBLE, por lo que el funcionamiento del sistema exige configurar correctamente variables como `ROBLE_AUTH_BASE`, `ROBLE_DB_BASE`, `ROBLE_DBNAME`, además de variables de integración interna como `CONTENEDOR1_BASE_URL`, `CONTENEDOR2_BASE_URL`, `FRONTEND_ORIGIN` y, para el módulo administrativo, credenciales o tokens de administración.

La puesta en marcha del entorno integrado puede realizarse desde la raíz del proyecto mediante `docker compose up --build`, lo que construye las imágenes necesarias y levanta todos los servicios definidos en `docker-compose.yml`. En esta configuración, el frontend depende del backend central, del backend PvP y del backend administrativo; el backend PvP y el backend administrativo dependen del backend central; y el dashboard administrativo depende del backend admin. Esta secuencia asegura que las rutas consumidas por el cliente, los flujos competitivos y las funciones de observabilidad cuenten con los servicios mínimos disponibles antes de iniciar su operación. Para el despliegue general, el repositorio incorpora además un workflow de GitHub Actions en `.github/workflows/main.yml`, activado por `push` a la rama `release`, que se conecta por SSH al servidor de OpenLab, actualiza el repositorio y ejecuta la reconstrucción de los contenedores principales mediante `docker compose build` y `docker compose up -d --remove-orphans`. De esta manera, el despliegue no depende únicamente de ejecución manual, sino también de un mecanismo automatizado de actualización controlada.

En operación, el sistema requiere mantener disponibilidad de ROBLE, conectividad entre contenedores y consistencia en la configuración de endpoints y orígenes permitidos. El frontend principal opera como punto de acceso del usuario final y redirige solicitudes hacia los backends correspondientes mediante la configuración del entorno y del proxy web. El backend PvP añade condiciones particulares de operación, ya que maneja validación server-side, sincronización de partidas y emisión de webhooks, mientras que el backend administrativo recibe heartbeats, consolida snapshots y expone métricas para monitoreo. En el entorno de OpenLab, esto implica además conservar acceso al servidor, integridad de los secretos usados por el workflow de despliegue y consistencia entre la rama publicada y la configuración activa del servicio. En consecuencia, las condiciones mínimas de operación incluyen disponibilidad de red, variables de entorno válidas, acceso a los servicios desplegados y datos de autenticación o prueba para verificar flujos de usuario, torneos, PvP y observabilidad dentro del entorno en ejecución.

## 10. Validación

La validacion del proyecto se apoyo en evidencia automatizada consolidada en la carpeta `Pruebas`, organizada por contenedor y por capa de verificacion. En lugar de limitar la comprobacion a ejecuciones manuales aisladas, se construyeron suites orientadas a backend por componentes, backend de integracion y frontend, segun la naturaleza de cada modulo. Esta estrategia permitio verificar no solo funciones individuales, sino tambien contratos HTTP, validacion de DTOs, autenticacion, autorizacion, interoperabilidad entre servicios y comportamiento observable desde las interfaces cliente.

La evidencia disponible cubre tres frentes principales del sistema. El contenedor `AuthPersonalTrackingTorneos` fue validado sobre `Auth`, `PersonalTracking` y `Torneos`, incluyendo backend y frontend. El contenedor `ContenedorAdmin` fue validado sobre autenticacion administrativa, guards, servicios de snapshot, actividad en vivo y dashboard web. Finalmente, el contenedor `PvP` fue validado sobre la logica competitiva de partidas, ranking y rutas protegidas del modulo competitivo. En conjunto, esta cobertura responde a los requerimientos funcionales asociados a autenticacion, juego, seguimiento del usuario, competencia, torneos y observabilidad, asi como a los requerimientos no funcionales de mantenibilidad, validacion server-side, integracion entre componentes y despliegue reproducible.

De forma consolidada, la evidencia automatizada reporta `117 pruebas unitarias/backend por componentes` exitosas entre `AuthPersonalTrackingTorneos`, `ContenedorAdmin` y `PvP`; `70 pruebas de integracion backend` exitosas entre esos mismos contenedores; y `45 pruebas frontend` exitosas entre la aplicacion principal y el dashboard administrativo. Adicionalmente, en los informes de pruebas se documenta compilacion satisfactoria de los contenedores evaluados mediante `npm run build`, lo que aporta una verificacion adicional sobre consistencia estructural del codigo.

### 10.1 Pruebas por componentes

Las pruebas por componentes se utilizaron para validar controladores, servicios, guards y utilidades con dependencias aisladas mediante mocks. El criterio general de exito consistio en comprobar que cada componente respondiera correctamente a entradas validas e invalidas, preservara las reglas de negocio esperadas y delegara las responsabilidades en los servicios o dependencias adecuadas sin introducir efectos colaterales no controlados.

En `AuthPersonalTrackingTorneos`, estas pruebas cubrieron autenticacion, seguimiento personal y torneos. Para `Auth` se verificaron flujos como `login`, `refresh`, `signup`, `signup-direct`, `verify-email`, `forgot-password`, `reset-password`, `verify-token`, `users` y `logout`, ademas del comportamiento del guard `RobleAuthGuard`. En `PersonalTracking` se probaron bootstrap de perfil, estadisticas iniciales, perfiles, experiencia, niveles, rachas, logros, titulos, progreso activo de Sudoku, sesiones de juego e historial PvP. En `Torneos` se validaron listados, detalle, participantes, ranking, creacion, cancelacion, cambio de estado, avance de sesiones `SERIE`, resultados por usuario y flujos PvP asociados. El resultado reportado para este contenedor fue de `16 suites` y `97 pruebas` backend unitarias, sin fallos.

En `ContenedorAdmin`, las pruebas por componentes se enfocaron en `AuthService`, `RobleAuthGuard`, `AdminRoleGuard`, `AdminService`, `LiveService` y `HealthController`. Los casos evaluados comprobaron autenticacion administrativa contra ROBLE, rechazo de usuarios sin rol `admin`, lectura correcta de `Bearer token`, proteccion por rol, creacion y actualizacion de torneos oficiales, sanitizacion de configuraciones `SERIE`, construccion de snapshots del dashboard, recepcion de heartbeats, consolidacion de sesiones en vivo y exposicion del estado del contenedor. El resultado fue de `6 suites` y `15 pruebas`, sin fallos.

En `PvP`, la validacion por componentes se concentro en las piezas mas criticas y menos acopladas externamente. Se incluyeron pruebas para `RankingService`, comprobando recuperacion del ranking mas reciente, creacion por defecto, actualizacion historica de ELO, calculo de top 20 y ranking del usuario actual. Tambien se probaron `PvpController`, `RobleService` y `AppController`, verificando extraccion del `userId` desde JWT, delegacion de endpoints como creacion de match, union por codigo, registro de jugadas, consulta de partida y abandono. El resultado fue de `4 suites` y `11 pruebas`, sin fallos.

Tomadas en conjunto, las pruebas por componentes evidencian que la logica interna de los modulos principales fue validada antes de evaluar la colaboracion entre servicios. Esto es especialmente relevante en Cerebro, donde varios flujos dependen de reglas de negocio encadenadas, como inicializacion de perfil, progresion del usuario, manejo de torneos, control administrativo y calculo competitivo de ranking.

### 10.2 Pruebas de integración

Las pruebas de integracion se orientaron a verificar la interaccion real entre controladores, pipes de validacion, guards, contratos HTTP y servicios mockeados o conectados segun el alcance de cada contenedor. El criterio de exito consistio en confirmar que las rutas expuestas aceptaran payloads validos, rechazaran entradas incorrectas, propagaran adecuadamente el contexto del usuario autenticado y produjeran respuestas coherentes con los flujos funcionales definidos.

En `AuthPersonalTrackingTorneos`, las pruebas de integracion backend cubrieron rutas de `Auth`, `PersonalTracking` y `Torneos`. Se validaron solicitudes HTTP reales sobre autenticacion, inicializacion de contexto autenticado, consultas y actualizaciones de seguimiento personal, asi como flujos de torneos relacionados con participantes, ranking, sesiones y administracion del torneo. El informe consolidado del contenedor registra `4 suites` y `53 pruebas` de integracion backend, sin fallos.

En `ContenedorAdmin`, la integracion verifico el comportamiento HTTP de `POST /api/admin/auth/login`, la proteccion de rutas administrativas mediante `Bearer token` y rol `admin`, la delegacion correcta de `GET /api/admin/overview`, el paso de parametros en `GET /api/admin/snapshot`, el manejo de `404` en consultas de usuario inexistente, la validacion de `POST /api/admin/torneos`, el registro de `POST /api/admin/live/heartbeat` y la proteccion de `GET /api/admin/live/snapshot`. El resultado obtenido fue de `1 suite` y `5 pruebas`, sin fallos.

En `PvP`, la integracion se concentro en la superficie HTTP del modulo competitivo. Se validaron `POST /api/pvp/match`, `POST /api/pvp/match/join-by-code`, `POST /api/pvp/match/:id/join`, `POST /api/pvp/match/:id/move`, `GET /api/pvp/match/:id`, `POST /api/pvp/match/:id/forfeit`, `GET /api/pvp/ranking` y `GET /api/pvp/ranking/me`, ademas de la ruta base del contenedor. Los casos comprobaron rechazo de payloads invalidos, uso correcto del usuario autenticado suministrado por el guard, delegacion consistente al servicio de partidas y consulta autenticada del ranking. El resultado fue de `2 suites` y `12 pruebas`, sin fallos.

En suma, las pruebas de integracion muestran que la arquitectura modular planteada en el proyecto no solo esta separada a nivel de codigo, sino que tambien mantiene contratos operativos verificables entre capas. Esta evidencia es importante porque Cerebro depende de autenticacion compartida, validacion server-side, coordinacion entre dominios y flujos HTTP coherentes para sostener la experiencia del usuario, la competencia PvP, la gestion de torneos y la observabilidad administrativa.

### 10.3 Pruebas de usabilidad

Las pruebas de usabilidad se realizaron en un contexto de uso real del sistema mediante la organizacion de dos torneos: uno orientado a estudiantes del area de ingenieria y otro abierto a participantes de toda la Universidad del Norte. Esta validacion permitio observar el comportamiento de la plataforma fuera de un entorno controlado de desarrollo y comprobar la comprension de la interfaz, la continuidad de los flujos de juego y la capacidad del sistema para sostener interacciones reales entre multiples usuarios.

La metodologia consistio en utilizar los torneos como escenario natural de prueba, de manera que los participantes interactuaran con la plataforma cumpliendo tareas representativas del producto: registro e inicio de sesion, acceso al juego individual de Sudoku, consulta de perfil y progreso, inscripcion y participacion en torneos, consulta de ranking y, en los casos aplicables, uso del modo `PvP`. De esta forma, la validacion de usabilidad no se limito a preguntas abstractas sobre la interfaz, sino que se apoyo en el uso efectivo de funcionalidades centrales dentro de un evento competitivo real.

Los criterios de aceptacion considerados fueron la capacidad de los usuarios para completar los flujos principales sin acompañamiento permanente, la comprension general de las pantallas de juego y torneo, la continuidad entre autenticacion, juego y competencia, y la estabilidad suficiente del sistema para registrar actividad real. Como evidencia cuantitativa de esta validacion, el panel administrativo consolido `173 usuarios`, `143 participaciones`, `958 partidas de Sudoku jugadas`, `70 torneos creados` y `98 encuentros PvP jugados`. Estas cifras muestran que la prueba no fue marginal, sino que involucro una carga de uso suficiente para observar interaccion sostenida con los principales modulos del proyecto.
![Estadisticas Dashboard](./images/Estadisticas%20Dashboard.png)

#### 10.3.1 Resultados Torneo de Lanzamiento Cerebro (Ingenieria)

![Datos torneo1](./images/participantes%20torneo%201.png)

En el torneo dirigido al area de ingenieria participaron `43 usuarios`, lo que permitio obtener una primera lectura cualitativa del uso de la plataforma con una comunidad cercana al contexto tecnico del proyecto. A partir de esta actividad se recibieron multiples comentarios enfocados principalmente en funcionalidades esperadas por los usuarios durante la experiencia de juego y competencia. Entre las solicitudes mas relevantes se identificaron la incorporacion de un boton para deshacer jugadas, el movimiento entre celdas mediante el teclado, opciones para visualizar partidas despues de finalizarlas, la posibilidad de continuar tableros no terminados, optimizaciones de tiempo para el modulo `PvP` y la creación de una nueva modalidad de torneo mas amigable para los usuarios. Esta retroalimentacion fue incorporada al proceso de mejora del sistema y las funcionalidades mencionadas fueron aplicadas en la plataforma, lo que evidencia un ciclo efectivo de validacion, ajuste e iteracion a partir del uso real.
![foto1 torneo1](./images/Torneo%201%20imagen%201.jpeg)
![foto2 torneo1](./images/Torneo%201%20imagen%202.jpeg)

#### 10.3.2 Resultados Torneo Uninorte Cerebro

![Datos torneo2](./images/participantes%20torneo%202.png)

En el torneo universitario se obtuvieron `61 personas inscritas`, lo que permitio evaluar la plataforma en un escenario mas amplio y con una comunidad de usuarios mas diversa dentro de la Universidad del Norte. A diferencia del torneo de ingenieria, durante esta etapa no se recibieron anotaciones importantes por parte de los usuarios en relacion con funcionalidades faltantes o dificultades relevantes de uso. Este comportamiento demuestra una mayor estabilidad de la plataforma y evidencia que las mejoras aplicadas despues de la primera prueba respondieron adecuadamente a las necesidades observadas.

La unica observacion relevante durante esta etapa correspondio a un bug menor asociado a los errores del torneo, el cual fue identificado y posteriormente solucionado. En consecuencia, el torneo universitario aporto evidencia positiva sobre la madurez funcional de la plataforma, ya que los usuarios pudieron participar sin reportar fricciones significativas en los flujos principales de inscripcion, juego, competencia y consulta de resultados.
![foto1 torneo2](./images/Torneo%202%20imagen%201.jpeg)
![foto2 torneo2](./images/Torneo%202%20imagen%202.jpeg)

Desde el punto de vista cualitativo, esta validacion aporta evidencia de que la aplicacion resulta utilizable en escenarios reales, ya que los participantes pudieron recorrer de forma integrada los modulos de juego individual, torneos y PvP. Ademas, el hecho de haber ejecutado un torneo departamental y otro a escala universitaria permitio contrastar el comportamiento del sistema en dos niveles de alcance distintos: uno mas acotado y cercano al equipo organizador, y otro con mayor diversidad de usuarios y condiciones de uso. En consecuencia, el nivel de cumplimiento observado para esta etapa de usabilidad puede considerarse satisfactorio para una primera version funcional, aunque deja abierta la posibilidad de futuras iteraciones centradas en accesibilidad, claridad de retroalimentacion visual y refinamiento de flujos de onboarding.

## 11. Resultados y discusión

Los resultados obtenidos muestran que Cerebro logro consolidarse como una version funcional de plataforma de desafio mental centrada en Sudoku, con alcance real sobre autenticacion, juego individual, seguimiento del usuario, competencia PvP, torneos y observabilidad administrativa. Este resultado no se limita a la existencia de codigo implementado, sino que se apoya en un sistema efectivamente desplegable, compuesto por frontend principal, backend central, backend PvP, backend administrativo y dashboard operativo, todos organizados bajo una arquitectura modular basada en contenedores. En ese sentido, el objetivo general del proyecto se cumple de manera satisfactoria, ya que la solucion desarrollada no corresponde a un prototipo aislado del juego, sino a un ecosistema integrado con capacidad de evolucion.

Frente a los objetivos especificos, los resultados permiten afirmar que se alcanzo una implementacion coherente de los modulos planteados. El objetivo relacionado con arquitectura se materializo en la separacion entre frontend, backend central, backend PvP y servicios administrativos, con integraciones REST, soporte de despliegue con Docker Compose y automatizacion de despliegue hacia OpenLab. El objetivo de autenticacion y gestion de usuarios se refleja en los flujos implementados de registro, inicio de sesion, verificacion de correo, recuperacion de contrasena y bootstrap del perfil. El objetivo del modulo base de Sudoku se cumple mediante generacion de tableros, validacion de movimientos, uso de pistas y registro de sesiones. El objetivo de seguimiento del usuario se observa en la existencia de estadisticas, experiencia, niveles, rachas, logros e historial. El objetivo competitivo se expresa en el backend PvP, la gestion de torneos y los rankings. Finalmente, el objetivo asociado a pruebas tambien se cumple, ya que el proyecto termino con evidencia automatizada y con validacion en uso real, en lugar de quedarse en comprobaciones manuales informales.

Los resultados de validacion refuerzan esta interpretacion. En backend por componentes se documentaron `117 pruebas` exitosas entre los contenedores principales; en integracion backend, `70 pruebas` exitosas; y en frontend, `45 pruebas` exitosas en los modulos evaluados. A esto se suma la compilacion satisfactoria de los contenedores probados y la evidencia de uso real obtenida en dos torneos, uno dirigido al area de ingenieria y otro a toda la Universidad del Norte. Durante esta validacion se registraron `173 usuarios`, `143 participaciones`, `958 partidas de Sudoku jugadas`, `70 torneos creados` y `98 encuentros PvP jugados`. Estas cifras son relevantes porque permiten interpretar que el sistema no solo funciona en escenarios controlados de prueba, sino que fue capaz de sostener interacciones reales y recorridos completos sobre los modulos mas importantes de la plataforma.

Desde la perspectiva de requerimientos, los resultados indican un cumplimiento amplio de los requerimientos funcionales definidos. El sistema permite autenticacion, juego individual, gestion de perfil, progresion, logros, PvP, torneos, rankings y herramientas administrativas de monitoreo. Del lado no funcional, tambien se observan avances consistentes: la arquitectura basada en contenedores efectivamente se implemento; la validacion server-side existe en los modos competitivos; la solucion mantiene separacion de responsabilidades entre dominios; la API se encuentra documentada mediante Swagger; el despliegue es reproducible; y el sistema incorpora observabilidad mediante heartbeats, snapshots y panel administrativo. Aunque no todos estos atributos pueden considerarse resueltos de manera definitiva o a escala productiva plena, la base implementada demuestra alineacion clara con los criterios de diseño establecidos desde etapas tempranas del proyecto.

Las decisiones de diseño adoptadas durante el desarrollo resultan, en general, justificadas por los resultados observados. La separacion entre backend central y backend PvP permitio mantener aislada la logica competitiva, lo que favorece mantenibilidad y control de reglas de juego. La validacion server-side se confirma como una decision adecuada para proteger la integridad de PvP y torneos, especialmente al trabajar con ranking, cierre de partidas y comparacion entre usuarios. El uso de ROBLE como proveedor de autenticacion y persistencia permitio acelerar la construccion de la plataforma al evitar el desarrollo de infraestructura propia en esta etapa, aunque tambien introdujo dependencias externas que condicionan parte del comportamiento operativo del sistema. Del mismo modo, la inclusion de un backend y dashboard administrativos aporto valor real, no solo para observabilidad tecnica, sino tambien para extraer evidencia cuantitativa de uso durante la validacion.

Sin embargo, los resultados tambien deben discutirse a la luz de las limitaciones del proyecto. La solucion depende fuertemente de la disponibilidad, configuracion y restricciones de ROBLE, lo que impacta autenticacion, persistencia y ciertos flujos de integracion. Algunas decisiones debieron ajustarse precisamente por estas restricciones, como la eliminacion de supuestos de lectura publica cuando no existia soporte real para ello. Ademas, aunque la validacion automatizada es amplia, no cubre todavia todas las rutas posibles ni todos los escenarios extremos de concurrencia, especialmente en logica competitiva, sincronizacion entre servicios o rendimiento bajo carga sostenida. En usabilidad, aunque se realizo prueba en contexto real y se atendio retroalimentacion de usuarios, aun existen oportunidades de mejora en onboarding, accesibilidad, claridad visual y refinamiento de ciertos flujos.

En conjunto, la discusion permite concluir que el proyecto cumple con exito su proposito como version funcional y validada de una plataforma integral de Sudoku con gamificacion y competencia. Su mayor aporte no esta solo en implementar un juego digital, sino en articular alrededor de este una solucion modular que integra autenticacion, progresion, torneos, PvP y administracion. Al mismo tiempo, los resultados muestran con claridad que Cerebro todavia se encuentra en una etapa de consolidacion: ya supera el nivel de prototipo academico minimo, pero aun conserva espacio para fortalecerse en robustez operativa, cobertura de pruebas, experiencia de usuario y desacoplamiento frente a dependencias externas. Precisamente esa tension entre logro funcional actual y potencial de evolucion futura constituye uno de los hallazgos mas significativos del desarrollo realizado.

## 12. Referencias

Duolingo. (n.d.). Duolingo. https://www.duolingo.com

Khan Academy. (n.d.). Khan Academy. https://www.khanacademy.org

Chess.com. (n.d.). Chess.com — Play Chess Online. https://www.chess.com

Elo, A. (1978). The rating of chessplayers, past and present. Arco Pub.

Sudoku.com. (n.d.). Sudoku.com — Play Free Sudoku Online. https://sudoku.com

WebSudoku. (n.d.). WebSudoku. https://www.websudoku.com

Docker, Inc. (n.d.). Docker Documentation. https://docs.docker.com

Swagger. (n.d.). OpenAPI Specification. https://swagger.io/specification/

Jest. (n.d.). Jest — JavaScript Testing. https://jestjs.io
