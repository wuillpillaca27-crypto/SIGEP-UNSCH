# Especificación de funcionalidad: Pruebas de capacidad distribuidas desde GitHub Actions

**Rama de funcionalidad**: `032-k6-distribuido`

**Creada**: 2026-12-02

**Estado**: Borrador

**Entrada**: Descripción del usuario: "Spec 032 – Pruebas de capacidad distribuidas con k6 en GitHub Actions (solo recursos gratuitos). Generar la carga del perfil 'capacidad' (spec 031) desde varios runners estándar de GitHub (ubuntu-latest, gratuitos en repositorio público) contra un servidor SIGEP externo, para que el sistema bajo prueba no comparta CPU con el generador y el resultado sea DEFINITIVO. 1) Workflow solo con ejecución manual; entradas: dirección base (obligatoria), generadores (1-5, por defecto 4), perfil (humo | capacidad), meta por segundo (por defecto 220) y confirmación con el dominio de la dirección base; prohibido contra el dominio de producción institucional salvo que se marque explícitamente 'entorno_de_pruebas=true'. 2) Reparto de carga por segmentos de ejecución, con los mismos escalones y umbrales de la spec 031 (p95 < 500 ms, errores < 1 %). 3) Cuentas de carga sin archivos de credenciales: contraseñas deterministas derivadas de un secreto (HMAC-SHA256 de SIGEP_CARGA_SEMILLA + número de cuenta); la siembra crea las 20 000 cuentas con esa semilla en el servidor de pruebas y el generador calcula la misma contraseña; la semilla vive solo como secreto de GitHub y en el .env del servidor de pruebas, nunca en el repositorio ni en los logs; se rechaza con NODE_ENV=production sin un modo explícito de servidor de pruebas. 4) Trabajo final que une los resúmenes de cada generador por escalón (recorridos/s, p95, errores, personas = recorridos/s × 90) y lo publica en el resumen de la ejecución y como artefacto (JSON + Markdown), marcado 'DEFINITIVA (generador separado)'. 5) Prueba local que simule 2 segmentos y verifique que su suma equivale a la carga total. 6) Documentar el secreto, el lanzamiento desde Actions y la interpretación, con advertencia de usar solo contra servidores propios. Constitución v1.4.0, solo herramientas gratuitas, sin secretos versionados, limitador de login intacto en producción y probar-todo.ps1 con 5 [OK]."

## Contexto

La spec 031 dejó la medición de capacidad en la laptop de desarrollo, donde el generador de carga y SIGEP compiten por la misma CPU. Por eso sus resultados son **orientativos**: indican una cota inferior. La medición **definitiva** (CE-001 de la spec 031, tarea T062) exige que la carga salga de equipos distintos del servidor medido.

Esta spec reparte esa carga entre varios generadores gratuitos de GitHub Actions. Cada uno produce una fracción del mismo perfil, y un paso final une los resultados en un solo resumen por escalón. El perfil, los escalones, el recorrido y los umbrales son los de la spec 031:

- **Escalones:** 40, 80, 120, 160, 200 y 220 recorridos/s durante 2 minutos cada uno.
- **Fase sostenida:** 10 minutos más a 220 recorridos/s.
- **Umbrales:** p95 < 500 ms, errores < 1 % e iniciados ≥ 99 %.
- **Equivalencia:** personas = recorridos/s × 90.

## Aclaraciones

### Sesión 2026-12-02

- P: ¿Qué dominios se consideran producción institucional? → R: `unsch.edu.pe` y todos sus subdominios (`*.unsch.edu.pe`), en una variable del repositorio que puede ampliarse sin cambiar el código.
- P: ¿Se admiten servidores de pruebas con HTTP o solo con HTTPS? → R: Solo HTTPS; cualquier dirección `http://` se rechaza. El servidor de pruebas necesita un certificado válido (puede ser gratuito, por ejemplo de Let's Encrypt).
- P: ¿Cómo inician sesión los ~600 usuarios virtuales si el límite normal es de 10 logins por minuto e IP? → R: Solo el servidor de pruebas, con el modo explícito de servidor de pruebas activado, admite un límite de login elevado, como en la spec 031. En producción el límite sigue siendo 10 por minuto e IP, sin excepción. La preparación de sesiones dura unos 1-2 minutos.
- P: ¿El umbral de p95 < 500 ms incluye la latencia de Internet entre los generadores y el servidor? → R: Sí, el p95 se mide de extremo a extremo, como lo vive un usuario. Si la latencia base hacia el servidor supera 250 ms, la mitad del presupuesto, el resultado se marca "NO CONCLUYENTE (red)" en lugar de "DEFINITIVA".
- P: ¿Además de la confirmación escrita, la ejecución debe esperar la aprobación de un revisor? → R: Solo el perfil capacidad espera la aprobación de un revisor, mediante un entorno protegido del repositorio. El perfil humo se ejecuta sin aprobación.

## Escenarios de usuario y pruebas

### Historia de usuario 1 - Lanzar una medición definitiva desde la pestaña Actions (Prioridad: P1)

Como responsable de calidad, quiero lanzar a mano la medición de capacidad contra el servidor de pruebas, indicando su dirección y cuántos generadores usar, para obtener un resultado definitivo sin equipos propios adicionales.

**Prioridad**: Es el objetivo de la spec. Sin ella, la medición definitiva de la spec 031 sigue pendiente.

**Prueba independiente**: Lanzar la ejecución con el perfil humo y 2 generadores contra un servidor de pruebas propio, y comprobar que ambos generadores terminan y que aparece un único resumen.

**Escenarios de aceptación**:

1. **Dado** un servidor de pruebas sembrado, **cuando** se lanza la ejecución con su dirección, 4 generadores, el perfil capacidad, una meta de 220 y la confirmación correcta, **entonces** cuatro generadores producen juntos los escalones de la spec 031 y la fase sostenida.
2. **Dado** el perfil humo, **cuando** se lanza la ejecución, **entonces** se hace una comprobación corta del recorrido, sin escalones, que confirma el acceso y las cuentas antes de gastar una medición completa.
3. **Dado** un número de generadores fuera de 1 a 5, **cuando** se lanza la ejecución, **entonces** se rechaza antes de generar carga.
4. **Dado** una meta por segundo distinta de 220, **cuando** se lanza la ejecución, **entonces** el último escalón y la fase sostenida usan esa meta y los escalones anteriores se ajustan de forma proporcional, sin superarla.
5. **Dado** que la ejecución solo se lanza a mano, **cuando** se abre o actualiza un pull request o se hace push, **entonces** no se genera ninguna carga.

---

### Historia de usuario 2 - Evitar pruebas accidentales o contra servidores ajenos (Prioridad: P1)

Como responsable del servicio, quiero que la ejecución exija una confirmación explícita y se niegue a atacar producción, para que un error al escribir la dirección no sature el servicio real ni un servidor de terceros.

**Prioridad**: Una prueba de 20 000 personas contra producción o contra un tercero sería una interrupción del servicio o un abuso. Debe ser imposible por descuido.

**Prueba independiente**: Lanzar la ejecución con una confirmación que no coincide y con un dominio de producción sin la marca de entorno de pruebas, y comprobar que ambas se rechazan sin enviar ninguna petición.

**Escenarios de aceptación**:

1. **Dado** una confirmación que no coincide exactamente con el dominio de la dirección base, **cuando** se lanza la ejecución, **entonces** se rechaza antes de enviar ninguna petición e indica qué valor se esperaba.
2. **Dado** una dirección base cuyo dominio pertenece a la lista de dominios de producción institucional, **cuando** se lanza sin marcar "entorno de pruebas", **entonces** se rechaza antes de enviar ninguna petición.
3. **Dado** un dominio de producción institucional con "entorno de pruebas" marcado y la confirmación correcta, **cuando** se lanza la ejecución, **entonces** se permite y el resumen deja constancia de que se usó esa marca.
4. **Dado** una dirección base sin HTTPS, con credenciales incrustadas o hacia una red privada o local, **cuando** se lanza la ejecución, **entonces** se rechaza, porque los generadores de GitHub solo deben alcanzar servidores públicos propios.
5. **Dado** el perfil capacidad con entradas válidas, **cuando** se lanza la ejecución, **entonces** queda en espera hasta que un revisor designado la apruebe, y si se rechaza o vence la espera no se envía ninguna petición; el perfil humo no espera aprobación.
6. **Dado** cualquier ejecución, **cuando** se consulta su resumen, **entonces** constan quién la lanzó, quién la aprobó (si aplica), contra qué dominio, cuándo, con qué parámetros y si se marcó "entorno de pruebas".

---

### Historia de usuario 3 - Cuentas de carga sin archivos de credenciales (Prioridad: P1)

Como responsable de seguridad, quiero que el servidor de pruebas y los generadores obtengan las mismas contraseñas de carga a partir de un único secreto, para no copiar ni guardar archivos con 20 000 credenciales.

**Prioridad**: El mecanismo de la spec 031 exige copiar el archivo de cuentas al equipo generador. Con varios generadores efímeros, ese archivo tendría que viajar en cada ejecución. Un secreto derivable lo evita.

**Prueba independiente**: Sembrar cuentas con una semilla de prueba en un entorno local y comprobar que el generador inicia sesión con todas ellas sin leer ningún archivo de cuentas.

**Escenarios de aceptación**:

1. **Dado** una semilla configurada en el servidor de pruebas, **cuando** se siembran 20 000 cuentas, **entonces** la contraseña de cada cuenta depende solo de la semilla y del número de cuenta, y no se escribe ningún archivo con contraseñas.
2. **Dado** la misma semilla en los generadores, **cuando** cada generador prepara sus usuarios virtuales, **entonces** calcula la contraseña de cada cuenta que le toca e inicia sesión con ella.
3. **Dado** dos semillas distintas, **cuando** se derivan las contraseñas de una misma cuenta, **entonces** son distintas, y conocer contraseñas de una semilla no permite deducir las de otra ni la propia semilla.
4. **Dado** un servidor con entorno de producción, **cuando** se intenta sembrar o arrancar con la semilla sin el modo explícito de servidor de pruebas activado, **entonces** se rechaza con un mensaje claro y no se crea ninguna cuenta.
5. **Dado** cualquier ejecución, de siembra o de carga, **cuando** se revisan sus registros y artefactos, **entonces** no aparecen la semilla, contraseñas, cookies ni tokens de sesión.
6. **Dado** que la semilla no está configurada como secreto, **cuando** se lanza la ejecución, **entonces** se rechaza antes de generar carga y explica cómo configurarla.

---

### Historia de usuario 4 - Un único resultado definitivo por escalón (Prioridad: P1)

Como responsable de calidad, quiero ver un solo resumen que combine todos los generadores, con el mismo formato que la spec 031 y marcado como definitivo, para decidir si SIGEP soporta la meta sin sumar tablas a mano.

**Prioridad**: Sin el resumen combinado, cada generador solo ve su fracción y nadie puede afirmar la capacidad total.

**Prueba independiente**: Combinar resúmenes de varios generadores con valores conocidos y comprobar los recorridos/s, el p95, los errores y las personas resultantes.

**Escenarios de aceptación**:

1. **Dado** que todos los generadores terminan, **cuando** se combina el resultado, **entonces** cada escalón y la fase sostenida muestran tasa programada, recorridos/s logrados (suma de los generadores), iniciados, personas equivalentes, p95, errores y si cumplen.
2. **Dado** el p95 combinado, **cuando** se calcula, **entonces** se obtiene sobre todas las peticiones de todos los generadores, no como promedio de los p95 de cada uno.
3. **Dado** el resumen combinado, **cuando** se publica, **entonces** aparece en el resumen de la ejecución en GitHub y como artefacto descargable en dos formatos (estructurado y legible), marcado "DEFINITIVA (generador separado)".
4. **Dado** que un generador falla, no termina o empieza tarde, **cuando** se combina el resultado, **entonces** se marca "INCOMPLETA", se indica qué generador falló y nunca se declara la meta alcanzada.
5. **Dado** el resumen combinado, **cuando** se lee, **entonces** incluye el último escalón que cumple, si se alcanzó la meta y la aclaración de la spec 031 sobre lo que la medición demuestra y lo que no.
6. **Dado** el resumen combinado, **cuando** se lee, **entonces** incluye la latencia de red base entre cada generador y el servidor, para distinguir el tiempo de red del de SIGEP.
7. **Dado** que la latencia base de algún generador supera 250 ms, **cuando** se combina el resultado, **entonces** se marca "NO CONCLUYENTE (red)" y no "DEFINITIVA".

---

### Historia de usuario 5 - Comprobar el reparto en local antes de gastar una ejecución (Prioridad: P2)

Como desarrollador, quiero simular en mi equipo la medición con 2 segmentos y comprobar que juntos producen la misma carga que la medición completa, para confiar en el reparto antes de usar GitHub.

**Prioridad**: Detecta errores de reparto o de combinación sin consumir minutos de GitHub ni tocar el servidor de pruebas.

**Prueba independiente**: Ejecutar el modo de simulación local y comprobar que informa la carga de cada segmento, la suma y la comparación con la total.

**Escenarios de aceptación**:

1. **Dado** el entorno local de pruebas, **cuando** se ejecuta la simulación con 2 segmentos, **entonces** ambos segmentos generan carga a la vez contra el mismo destino local y sus resultados se combinan con el mismo procedimiento que en GitHub.
2. **Dado** la simulación, **cuando** termina, **entonces** comprueba que los recorridos programados de los segmentos suman los de la carga total en cada fase, con una diferencia máxima de un recorrido por segmento y fase, y falla si no.
3. **Dado** la simulación, **cuando** se prepara, **entonces** usa la misma derivación de contraseñas desde una semilla generada para la corrida, sin archivo de cuentas, y la semilla no se muestra.
4. **Dado** que la simulación es una comprobación del mecanismo, **cuando** se ejecuta, **entonces** usa una versión corta del perfil, de unos minutos, para no bloquear el equipo 25 minutos.

---

### Historia de usuario 6 - Saber configurar, lanzar e interpretar (Prioridad: P2)

Como responsable de calidad, quiero una guía en español para configurar el secreto, preparar el servidor de pruebas, lanzar la ejecución e interpretar el resultado, para hacer la medición sin conocer los detalles internos.

**Prioridad**: La medición definitiva la lanzará alguien distinto de quien la implementó, y un error de configuración puede invalidarla o apuntar al servidor equivocado.

**Prueba independiente**: Seguir la guía desde cero en un fork o en el repositorio con un servidor de pruebas propio hasta obtener el resumen del perfil humo.

**Escenarios de aceptación**:

1. **Dado** la guía, **cuando** se sigue, **entonces** explica cómo generar la semilla, guardarla como secreto del repositorio y en la configuración del servidor de pruebas, y cómo rotarla.
2. **Dado** la guía, **cuando** se sigue, **entonces** explica cómo crear el entorno protegido con sus revisores, cómo lanzar la ejecución desde la pestaña Actions, cómo aprobarla y qué significa cada entrada.
3. **Dado** la guía, **cuando** se lee el resultado, **entonces** explica cómo distinguir un límite de SIGEP de un límite de la red o de los generadores.
4. **Dado** la guía, **cuando** se abre, **entonces** muestra al principio una advertencia visible: la ejecución solo debe dirigirse a servidores propios y autorizados; nunca a terceros ni a producción en uso.

---

### Casos límite

- **Generadores que arrancan en momentos distintos**: GitHub no garantiza que todos los generadores empiecen a la vez. Todos deben empezar a medir en el mismo instante acordado, después de preparar sus sesiones. Si alguno llega tarde a ese instante, la medición queda incompleta.
- **Límite de inicios de sesión**: cada generador prepara sus sesiones desde su propia IP. El servidor de pruebas debe tener elevado el límite de login (como en la spec 031); si responde 429, la preparación se detiene y se indica la causa. En producción el límite sigue siendo 10 por minuto e IP.
- **Control de ráfagas de Nginx**: si el servidor de pruebas está detrás del Nginx de producción con su control de ráfagas, la medición falla con 429. La guía indica cómo configurar el servidor de pruebas.
- **Latencia de Internet**: los generadores están lejos del servidor y el p95 incluye el tiempo de red. El resumen informa la latencia base (p95 de una petición mínima sin carga) de cada generador. Si alguna supera 250 ms, el resultado es "NO CONCLUYENTE (red)".
- **Generador saturado**: si un generador no logra iniciar el 99 % de sus recorridos programados, el escalón no cumple, igual que en la spec 031. El resumen indica qué generador se quedó corto.
- **Cancelación**: si se cancela la ejecución, no se publica un resultado definitivo; el resumen parcial queda marcado como incompleto.
- **Dos ejecuciones a la vez contra el mismo servidor**: se impide que se solapen dos ejecuciones del flujo; la segunda espera o se rechaza.
- **Repositorio privado**: los minutos de GitHub dejan de ser ilimitados. La guía advierte del consumo aproximado (generadores × ~30 minutos) y de que no se debe superar la cuota gratuita.
- **Semilla rotada**: si la semilla del servidor y la del repositorio no coinciden, el inicio de sesión de preparación falla con 401 y se indica que se revisen ambas, sin revelarlas.
- **Cuentas insuficientes**: si el servidor tiene menos cuentas sembradas de las que necesitan los usuarios virtuales, la preparación se detiene antes de medir.
- **Dirección base con ruta**: si la API está detrás de un prefijo (como `/api/sigep`), la ejecución lo admite sin cambiar el perfil.

## Requisitos

### Requisitos funcionales

**Lanzamiento y salvaguardas**

- **RF-001**: La medición distribuida DEBE poder lanzarse solo de forma manual desde GitHub Actions, nunca por push, pull request ni programación.
- **RF-002**: La ejecución DEBE recibir como entradas: dirección base (obligatoria), número de generadores (1 a 5, por defecto 4), perfil (humo o capacidad), meta por segundo (por defecto 220), confirmación (texto) y "entorno de pruebas" (sí/no, por defecto no).
- **RF-003**: La ejecución DEBE rechazarse, antes de enviar ninguna petición al destino, si la confirmación no coincide exactamente con el dominio de la dirección base.
- **RF-004**: La ejecución DEBE rechazarse si el dominio de la dirección base es `unsch.edu.pe`, alguno de sus subdominios u otro dominio de la lista de producción institucional, y no se marcó "entorno de pruebas". La lista se guarda en una variable del repositorio, incluye siempre `unsch.edu.pe` y puede ampliarse sin cambiar el código.
- **RF-005**: La ejecución DEBE rechazar toda dirección que no use HTTPS con un certificado válido (sin excepción ni entrada que lo desactive), con usuario o contraseña incrustados, o que resuelvan a redes privadas, locales o de enlace local.
- **RF-006**: Solo DEBE poder haber una ejecución del flujo en curso a la vez.
- **RF-006a**: Con el perfil capacidad, la ejecución DEBE esperar la aprobación de un revisor designado del repositorio antes de generar carga. Antes de la aprobación solo se permite una petición de salud (`/salud`) para verificar el certificado HTTPS (RF-005), y solo si la confirmación y el dominio ya son válidos. El perfil humo no la requiere. La aprobación se hace después de las validaciones de RF-003 a RF-005, de modo que el revisor solo ve ejecuciones válidas.
- **RF-007**: La meta por segundo DEBE estar entre 1 y 220; los escalones DEBEN conservar las proporciones de la spec 031 respecto de la meta (por defecto 40, 80, 120, 160, 200 y 220).

**Reparto de la carga**

- **RF-008**: Con N generadores, cada uno DEBE ejecutar una fracción disjunta de la misma carga, de modo que la suma de las fracciones sea la carga total en cada fase.
- **RF-009**: Los escalones, su duración, la fase sostenida, el recorrido medido y los umbrales DEBEN ser los de la spec 031.
- **RF-010**: Todos los generadores DEBEN preparar sus sesiones antes de medir y empezar la medición en un mismo instante común. Un generador que no llegue a tiempo DEBE invalidar la ejecución.
- **RF-011**: Los usuarios virtuales y las cuentas DEBEN repartirse entre generadores sin que dos generadores usen la misma cuenta.
- **RF-012**: El perfil humo DEBE comprobar el recorrido y el acceso a las cuentas con poca carga y en pocos minutos.

**Cuentas derivadas de una semilla**

- **RF-013**: La contraseña de cada cuenta de carga DEBE derivarse de la semilla secreta y del número de cuenta mediante HMAC-SHA256, de forma que el servidor y los generadores obtengan la misma contraseña por separado.
- **RF-014**: La siembra DEBE poder crear hasta 20 000 cuentas con esa semilla sin escribir ningún archivo con contraseñas. El mecanismo con archivo de la spec 031 se conserva para las mediciones locales.
- **RF-015**: Usar la semilla, y elevar el límite de login por encima de 10 por minuto e IP, DEBE rechazarse cuando el entorno es de producción, salvo que esté activado el modo explícito de servidor de pruebas. Ese modo no DEBE activarse en el despliegue de producción documentado, y sin él el límite de login es siempre 10.
- **RF-016**: La semilla DEBE existir solo como secreto del repositorio y en la configuración privada del servidor de pruebas. Nunca DEBE versionarse, imprimirse, escribirse en artefactos ni pasarse por un medio que la muestre en los registros.
- **RF-017**: La semilla DEBE tener una longitud mínima equivalente a 32 bytes aleatorios; una semilla más corta DEBE rechazarse.
- **RF-018**: Los registros y artefactos de la siembra y de los generadores NO DEBEN contener la semilla, contraseñas, cookies, tokens ni correos de las cuentas.

**Resultado combinado**

- **RF-019**: Cada generador DEBE producir, por fase, los datos necesarios para combinar con exactitud los recorridos iniciados, los programados, las peticiones fallidas y la distribución de tiempos de respuesta.
- **RF-020**: Un paso final DEBE combinar los datos de todos los generadores por fase: recorridos/s logrados (suma), iniciados (%), omitidos, personas equivalentes (recorridos/s × 90), p95 sobre todas las peticiones, errores (%) y si cumple.
- **RF-021**: El resultado combinado DEBE publicarse en el resumen de la ejecución en GitHub y como artefacto descargable en formato estructurado (JSON) y legible (Markdown), con el mismo contrato de la spec 031, ampliado con los datos de la ejecución distribuida.
- **RF-022**: El resultado DEBE marcarse "DEFINITIVA (generador separado)" solo si todos los generadores completaron todas las fases y la latencia base de cada uno es de 250 ms o menos. Si falta algún generador o fase, DEBE marcarse "INCOMPLETA"; si todos completan pero alguna latencia base supera 250 ms, "NO CONCLUYENTE (red)". En ambos casos nunca se declara la meta alcanzada.
- **RF-022a**: El p95 de cada fase DEBE medirse de extremo a extremo desde los generadores, incluida la red, y evaluarse contra el umbral de 500 ms de la spec 031 sin descontar la latencia.
- **RF-023**: El resultado DEBE incluir: quién lanzó la ejecución, quién la aprobó (perfil capacidad), el dominio de destino, la fecha, los parámetros, si se marcó "entorno de pruebas", el número de generadores, el resultado de cada generador y la latencia base hacia el destino.
- **RF-024**: El resultado DEBE conservar la aclaración de la spec 031: mide rendimiento sostenido con sesiones reutilizadas y no demuestra 20 000 conexiones simultáneas ni el pico de inicios de sesión.

**Simulación local**

- **RF-025**: El comando local de pruebas de API DEBE ofrecer un modo que simule 2 segmentos a la vez contra el entorno local, con una versión corta del perfil, y combine sus resultados con el mismo procedimiento que el paso final de GitHub.
- **RF-026**: La simulación DEBE fallar si, en alguna fase, los recorridos programados de los segmentos no suman los de la carga total (tolerancia de un recorrido por segmento y fase) o si el resultado combinado no cumple el contrato.
- **RF-027**: La simulación DEBE usar cuentas derivadas de una semilla generada para la corrida, sin archivo de contraseñas.

**Documentación y conformidad**

- **RF-028**: La documentación de la spec DEBE explicar cómo generar, guardar y rotar la semilla; cómo preparar el servidor de pruebas; cómo lanzar la ejecución; y cómo interpretar el resultado.
- **RF-029**: La documentación DEBE mostrar al principio la advertencia de usar la ejecución solo contra servidores propios y autorizados.
- **RF-030**: El limitador de login de producción (10 por minuto e IP) y el control de ráfagas de Nginx de producción NO DEBEN cambiar.
- **RF-031**: Solo DEBEN usarse herramientas y servicios gratuitos (generadores estándar de GitHub y herramientas de código abierto) y ningún servicio de pago.
- **RF-032**: Las pruebas existentes DEBEN seguir pasando (`probar-todo.ps1` con 5 [OK]) y el nuevo flujo DEBE validarse de forma automática sin generar carga (sintaxis y salvaguardas).

### Entidades clave

- **Ejecución distribuida**: una medición lanzada a mano. Tiene destino, parámetros, quién la lanzó, instante común de inicio, generadores y resultado combinado.
- **Generador**: cada máquina que produce una fracción de la carga. Tiene su número de segmento, las cuentas que usa, su resultado por fase y su estado (completo, fallido o tardío).
- **Semilla de carga**: el secreto del que se derivan las contraseñas de las cuentas de carga. Existe solo en el secreto del repositorio y en el servidor de pruebas.
- **Cuenta de carga**: una cuenta sintética numerada del servidor de pruebas. Su contraseña se calcula a partir de la semilla y su número.
- **Resultado parcial**: los datos de un generador por fase, suficientes para combinarlos con exactitud.
- **Resultado combinado**: el resumen único por fase, con el contrato de la spec 031 y los datos de la ejecución distribuida. Es "DEFINITIVA", "INCOMPLETA" o "NO CONCLUYENTE (red)".

## Criterios de éxito

### Resultados medibles

- **CE-001**: Una persona que no participó en la implementación puede, siguiendo la guía, configurar el secreto y obtener el resumen del perfil humo contra su servidor de pruebas en menos de 30 minutos.
- **CE-002**: El 100 % de las ejecuciones con confirmación incorrecta, dominio de producción sin la marca de entorno de pruebas, dirección no permitida o semilla ausente se rechazan sin enviar ninguna petición al destino.
- **CE-003**: Con 4 generadores, la carga total programada en cada fase difiere de la de un solo generador en menos del 1 %.
- **CE-004**: La medición completa con 4 generadores termina, preparación incluida, en menos de 45 minutos, dentro del límite de tiempo de los generadores gratuitos.
- **CE-005**: El resumen combinado se publica en el resumen de la ejecución y como artefacto en menos de 5 minutos después de que termine el último generador.
- **CE-006**: Ningún registro, artefacto ni archivo versionado contiene la semilla, contraseñas, cookies, tokens o correos de las cuentas de carga; se comprueba con una búsqueda automática en la verificación del flujo y una revisión manual de la primera ejecución real.
- **CE-007**: La simulación local de 2 segmentos termina en menos de 10 minutos y confirma que la suma de segmentos equivale a la carga total en todas las fases.
- **CE-008**: El servidor de pruebas puede sembrar 20 000 cuentas derivadas de la semilla en menos de 5 minutos, igual que la siembra de la spec 031.
- **CE-009**: Tras la implementación, `probar-todo.ps1` termina con 5 [OK] y las pruebas de `server/` pasan con cobertura.
- **CE-010**: El coste en servicios de pago es cero.

## Verificación requerida y restricciones

- Constitución v1.4.0: especificación primero, cambios mínimos, documentación en español, solo herramientas gratuitas, sin secretos ni `.env` versionados, Jest con cobertura y verificación automática en GitHub Actions de cada componente nuevo.
- El limitador de login de producción y el control de ráfagas de Nginx de producción no cambian. Solo el servidor de pruebas, en modo explícito de pruebas, puede elevar el límite de login.
- La carga se dirige únicamente a servidores propios y autorizados. Ninguna verificación automática (push o pull request) genera carga contra destinos externos.

## Dependencias

- Spec 031: perfil `capacidad`, contrato del resumen, siembra masiva y recorrido medido.
- Un servidor de pruebas aislado, propio, accesible desde Internet por HTTPS con un certificado válido (puede ser gratuito), con base, Redis y cuentas propios, que no sea producción en uso.
- Secretos del repositorio configurables por un administrador del repositorio.

## Suposiciones

- El repositorio es público, de modo que los generadores estándar de GitHub (`ubuntu-latest`) no consumen cuota de pago. Si fuera privado, la guía advierte del consumo y la ejecución sigue siendo posible dentro de la cuota gratuita.
- Cada generador estándar tiene capacidad suficiente para producir al menos 55 recorridos/s del perfil (220 / 4). Con 5 generadores, la holgura es mayor.
- Las cuentas de carga derivadas se identifican por un número correlativo. Su correo o DNI sintético también se deduce de ese número, de modo que los generadores no necesitan ninguna lista.
- Los relojes de los generadores de GitHub están sincronizados con suficiente precisión (menos de 1 s) para un instante común de inicio.
- La combinación del p95 usa una distribución de tiempos con resolución suficiente para que el error del p95 combinado sea menor de 5 ms o del 1 %, lo que sea mayor.
