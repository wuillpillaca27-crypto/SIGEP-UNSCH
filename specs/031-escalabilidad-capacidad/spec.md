# Especificación de funcionalidad: Escalabilidad de SIGEP para 15 000 a 20 000 personas

**Rama de funcionalidad**: `031-escalabilidad-capacidad`

**Creada**: 2026-12-01 · **Ampliada**: 2026-12-01

**Estado**: Borrador

**Entrada**: Descripción del usuario: "Spec 031 – Escalabilidad SIGEP para 15 000–20 000 personas conectadas simultáneamente, usando solo software libre y gratuito. Una persona completa un recorrido (login → perfil → opciones → listado de solicitudes) cada ~90 s; 15 000 personas ≈ 170 recorridos/s y 20 000 ≈ 220. Meta: sostener 220 recorridos/s durante 10 min con p95 < 500 ms y errores < 1 %. Línea base en laptop con 1 réplica: ~36 recorridos/s rápidos y ~57 máximo (p95 813 ms, 0 % errores). Incluye: perfil k6 por escalones con BASE_URL configurable; siembra de hasta 20 000 cuentas; N réplicas tras Nginx y modo cluster opcional; PgBouncer, pool de Prisma e índices por migración; caché en Redis de catálogos y opciones; seguridad intacta; panel de Grafana; comando de capacidad e informe antes/después. Constitución v1.4.0, solo herramientas gratuitas y open source, sin secretos versionados y probar-todo.ps1 con 5 [OK]."

## Modelo de capacidad

Una persona conectada completa un recorrido cada 90 segundos: **personas = recorridos/s × 90**.

| Escalón (recorridos/s) | Personas equivalentes | Peticiones/s medidas |
|---:|---:|---:|
| 40 | 3 600 | 120 |
| 80 | 7 200 | 240 |
| 120 | 10 800 | 360 |
| 160 | 14 400 | 480 |
| 200 | 18 000 | 600 |
| 220 | 19 800 (≈ 20 000) | 660 |

**Línea base** (2026-12-01, laptop, 1 réplica, generador en el mismo equipo): unos 36 recorridos/s dentro de los umbrales (≈ 3 240 personas) y unos 57 como máximo, con p95 de 813 ms y 0 % de errores. La meta exige multiplicar por seis el valor que cumple.

El recorrido **medido** consulta perfil, opciones y listado de solicitudes. El login se hace una vez por usuario virtual, antes de medir.

**Límites de la afirmación**: el resultado demuestra rendimiento sostenido bajo esa cadencia. No demuestra 20 000 sesiones distintas, 20 000 conexiones abiertas ni 220 logins por segundo, ni cubre la carga de páginas del portal o la subida de documentos. Los informes deben conservar esta aclaración.

## Aclaraciones

### Sesión 2026-12-01

- P: ¿Cómo se comprueba la meta de sostener 220 recorridos/s durante 10 minutos, si los escalones duran 2 minutos cada uno? → R: Con una fase sostenida extra: seis escalones de 2 minutos y después 10 minutos a 220, unos 22 minutos en total.
- P: ¿Contra qué servidor se hará la medición definitiva? → R: Contra un servidor de pruebas aislado, equivalente al de producción, con base, Redis y cuentas propios y protecciones de prueba. Producción no se toca.
- P: ¿Cuántas réplicas y procesos por réplica se admiten como máximo? → R: 8 réplicas y 4 procesos por réplica, hasta 32 procesos.
- P: ¿Cuándo se ejecuta en GitHub Actions la verificación con varias réplicas? → R: En cada pull request, con 2 réplicas y 2 procesos por réplica.
- P: ¿Cuánto puede servirse un catálogo u opciones desde la caché antes de recalcularse? → R: 60 segundos por defecto, configurable. Los cambios de administración invalidan al instante.

## Escenarios de usuario y pruebas

### Historia de usuario 1 - Medir la capacidad por escalones (Prioridad: P1)

Como responsable de calidad, quiero medir el sistema en escalones crecientes y ver el resultado de cada uno, para saber cuántas personas soporta y dónde deja de cumplir.

**Prioridad**: Es la evidencia que pide la funcionalidad y la base del informe antes/después.

**Prueba independiente**: Ejecutar la medición con una réplica contra el entorno local y comprobar que el resumen presenta los seis escalones, la fase sostenida y la conclusión.

**Escenarios de aceptación**:

1. **Dado** un entorno aislado y sembrado, **cuando** se ejecuta la medición, **entonces** recorre 40, 80, 120, 160, 200 y 220 recorridos/s durante 2 minutos cada uno y después sostiene 220 durante 10 minutos.
2. **Dado** un usuario virtual, **cuando** realiza varios recorridos, **entonces** inició sesión una sola vez, antes del primer escalón, y ese inicio no cuenta en las métricas.
3. **Dado** el final de la medición, **cuando** se muestra el resumen, **entonces** cada escalón y la fase sostenida indican tasa programada, recorridos/s logrados, personas equivalentes, p95, errores y si cumplen.
4. **Dado** que un escalón cumple y el siguiente no, **cuando** se calcula la conclusión, **entonces** se indica el último escalón que cumple junto con todos los anteriores.
5. **Dado** que el generador no inicia los recorridos programados, **cuando** se evalúa el escalón, **entonces** no cumple aunque su p95 y sus errores sean bajos.
6. **Dado** un destino distinto del local, **cuando** se indica su dirección base, **entonces** se mide contra él sin modificar el perfil.
7. **Dado** que ningún escalón cumple o la ejecución se interrumpe, **cuando** se muestra el resumen, **entonces** se indica "ninguno" o "incompleta" y nunca se declara la meta alcanzada.

---

### Historia de usuario 2 - Escalar la API horizontalmente sin perder protecciones (Prioridad: P1)

Como responsable de operación, quiero ejecutar varias réplicas de la API, cada una con uno o más procesos, detrás del mismo punto de entrada, para aumentar la capacidad sin debilitar la seguridad.

**Prioridad**: Es el mecanismo principal de escalado y puede debilitar controles si el estado no se comparte.

**Prueba independiente**: Levantar dos réplicas con dos procesos cada una y comprobar reparto, limitador, revocación y documentos.

**Escenarios de aceptación**:

1. **Dado** que no se indican réplicas ni procesos, **cuando** se levanta cualquier entorno, **entonces** se usa una réplica con un proceso y los comandos actuales funcionan igual.
2. **Dado** N réplicas con P procesos, **cuando** se envía tráfico por el punto de entrada, **entonces** todos los procesos reciben peticiones.
3. **Dado** varias réplicas o procesos y el límite de login predeterminado, **cuando** una misma IP hace 11 intentos, **entonces** los diez primeros no reciben 429 y el undécimo sí.
4. **Dado** una sesión cerrada en un proceso, **cuando** se usa en cualquier otro, **entonces** se rechaza con 401.
5. **Dado** un documento subido por una réplica, **cuando** se consulta por otra, **entonces** está disponible con las mismas reglas de acceso.
6. **Dado** un proceso o réplica que termina inesperadamente, **cuando** sigue llegando tráfico, **entonces** los demás atienden, el proceso se repone y la réplica recreada recibe tráfico sin reiniciar el punto de entrada.

---

### Historia de usuario 3 - Preparar datos representativos (Prioridad: P1)

Como responsable de calidad, quiero sembrar hasta 20 000 cuentas sintéticas en poco tiempo, para medir con un volumen parecido al real.

**Prioridad**: Sin volumen, ni la medición ni la revisión de índices representan el uso esperado.

**Prueba independiente**: Sembrar 20 000 cuentas en una base de pruebas vacía, comprobar conteos e iniciar sesión con cuentas de los extremos del conjunto.

**Escenarios de aceptación**:

1. **Dado** que no se indica cantidad, **cuando** se siembran cuentas autenticables, **entonces** se crean 200.
2. **Dado** una cantidad entre 1 y 20 000, **cuando** se siembra, **entonces** se crean exactamente esas cuentas por lotes, cada una con matrícula y al menos una solicitud propia, y sus credenciales quedan en un archivo de la corrida dentro de la carpeta local protegida.
3. **Dado** un valor no entero, menor que 1 o mayor que 20 000, **cuando** se intenta sembrar, **entonces** falla antes de escribir.
4. **Dado** un fallo a mitad de la siembra, **cuando** termina el proceso, **entonces** no quedan datos parciales de esa corrida.
5. **Dado** un destino remoto o de producción, **cuando** se intenta sembrar, **entonces** se rechaza como hoy.

---

### Historia de usuario 4 - Repartir y aprovechar las conexiones a la base de datos (Prioridad: P1)

Como responsable de operación, quiero un intermediario de conexiones entre las réplicas y PostgreSQL y que las consultas del recorrido usen índices adecuados, para que la base no limite el escalado.

**Prioridad**: Con varias réplicas y procesos, las conexiones directas superan pronto el límite de PostgreSQL.

**Prueba independiente**: Levantar el máximo de réplicas y procesos admitido, medir y comprobar que las conexiones reales a PostgreSQL se mantienen bajo su límite; revisar los planes de ejecución con 20 000 cuentas.

**Escenarios de aceptación**:

1. **Dado** cualquier combinación admitida de réplicas y procesos, **cuando** todos usan su máximo de conexiones, **entonces** las conexiones reales a PostgreSQL no superan el tamaño configurado del intermediario y quedan libres las necesarias para migraciones, respaldos, métricas y administración.
2. **Dado** una combinación que supera los límites, **cuando** se intenta levantar el entorno, **entonces** falla con un mensaje que indica el límite.
3. **Dado** el intermediario activo, **cuando** se ejecutan las pruebas funcionales y de concurrencia existentes, **entonces** transacciones, bloqueos por estudiante y migraciones se comportan igual que con conexión directa.
4. **Dado** 20 000 cuentas con solicitudes, **cuando** se revisan login, perfil, opciones y listado, **entonces** se registra el plan de cada consulta y se añaden por migración los índices que falten, con su efecto medido antes y después.

---

### Historia de usuario 5 - Responder catálogos y opciones desde caché (Prioridad: P2)

Como estudiante, quiero que los catálogos y mis opciones de trámite respondan rápido y reflejen pronto los cambios de administración, para no ver información desactualizada.

**Prioridad**: Reduce el trabajo de la base en consultas repetidas, pero el sistema funciona sin ella.

**Prueba independiente**: Consultar dos veces, comprobar que la segunda no consulta la base, modificar la configuración desde administración y comprobar que la siguiente consulta, en cualquier réplica, devuelve el dato nuevo.

**Escenarios de aceptación**:

1. **Dado** un catálogo u opciones ya consultados, **cuando** se repite la consulta dentro de la vigencia, **entonces** se responde sin consultar la base con el mismo contenido.
2. **Dado** un cambio desde administración en programas, configuración del trámite, requisitos o matrículas, **cuando** termina con éxito, **entonces** la siguiente consulta afectada, en cualquier réplica, refleja el cambio.
3. **Dado** que la vigencia expira, **cuando** se consulta, **entonces** se recalcula desde la base.
4. **Dado** que Redis no está disponible, **cuando** se consulta, **entonces** se responde desde la base, con el mismo contenido y sin error.
5. **Dado** las opciones de una persona, **cuando** otra consulta las suyas, **entonces** nunca recibe las de la primera.

---

### Historia de usuario 6 - Ver el cuello de botella durante la prueba (Prioridad: P2)

Como responsable de operación, quiero un panel que muestre carga, latencias, CPU por réplica y conexiones a la base durante la medición, para saber qué componente se satura.

**Prioridad**: Sin él, un escalón fallido no indica qué mejorar.

**Prueba independiente**: Lanzar una medición con el panel abierto y comprobar que cada gráfico muestra datos de todas las réplicas.

**Escenarios de aceptación**:

1. **Dado** una medición en curso, **cuando** se abre el panel, **entonces** muestra recorridos/s, p95 por ruta, CPU por réplica, conexiones a PostgreSQL y uso del intermediario.
2. **Dado** varias réplicas y procesos, **cuando** se consultan las métricas, **entonces** reflejan la suma real de todos y cada réplica se distingue.
3. **Dado** el entorno de medición, **cuando** se activa la observabilidad, **entonces** el panel sigue disponible solo localmente y con usuario y contraseña.

---

### Historia de usuario 7 - Ejecutar la medición e informar antes y después (Prioridad: P2)

Como integrante del equipo, quiero lanzar la medición con un comando eligiendo réplicas y procesos, y conservar un informe comparativo, para demostrar el efecto de los cambios sin conclusiones equivocadas.

**Prioridad**: Hace repetible la medición y deja constancia del resultado.

**Prueba independiente**: Seguir la guía desde cero en un equipo con Docker y comparar con la línea base.

**Escenarios de aceptación**:

1. **Dado** un equipo con los requisitos, **cuando** se ejecuta el comando de capacidad eligiendo réplicas y procesos, **entonces** se prepara, mide, informa y limpia sin pasos manuales.
2. **Dado** GitHub Actions, **cuando** se lanza manualmente eligiendo capacidad, réplicas y procesos, **entonces** ejecuta la misma medición; nunca corre automáticamente en un pull request.
3. **Dado** el informe de la spec, **cuando** se lee, **entonces** compara la línea base con el resultado después de cada mejora en las mismas condiciones e identifica equipo, CPU, memoria, réplicas, procesos y datos.
4. **Dado** un equipo que ejecuta a la vez el generador y el sistema, **cuando** se lee la guía o el informe, **entonces** se advierte que compiten por CPU y que el resultado es orientativo.

### Casos límite

- Si Redis no está disponible, cada proceso usa su memoria: el límite efectivo de login puede multiplicarse por réplicas × procesos y una sesión cerrada puede aceptarse en otro proceso. La medición y la verificación deben exigir Redis disponible y fallar si alguno usó el respaldo. En producción este modo degradado se documenta, con su alerta, sin cambiarlo.
- Si la caché devuelve un dato mientras ocurre una modificación, o si la invalidación no llega, un dato antiguo dura como máximo la vigencia: 60 segundos por defecto.
- Si una respuesta tiene un estado distinto del esperado, incluido 401 o 429, cuenta como error.
- Si un recorrido empieza en un escalón y acaba en el siguiente, cuenta en el que empezó; las transiciones no se evalúan.
- Si el destino externo aplica el control de ráfagas por IP o el limitador predeterminado, la preparación o la medición fallarán. Antes de medir debe comprobarse que el destino no es producción y que admite la preparación.
- Si hay menos cuentas que usuarios virtuales previstos, la medición falla antes de empezar.
- Si las réplicas no son un entero entre 1 y 8, o los procesos por réplica entre 1 y 4, el comando falla antes de crear contenedores.
- Si la medición se interrumpe, se eliminan los datos y credenciales de esa corrida, salvo que se pida conservarlos.

## Requisitos

### Requisitos funcionales

**Medición**

- **RF-001**: La medición DEBE iniciar recorridos a tasa constante por escalón (40, 80, 120, 160, 200 y 220 por segundo, 2 minutos cada uno), independiente del tiempo de respuesta, y añadir una fase sostenida de 10 minutos a 220.
- **RF-002**: Cada recorrido DEBE consultar perfil, opciones y listado de solicitudes de una cuenta sintética y comprobar que las tres respuestas son correctas.
- **RF-003**: Cada usuario virtual DEBE usar una cuenta distinta, iniciar sesión una sola vez antes del primer escalón y reutilizar su sesión; la preparación NO DEBE contar en las métricas.
- **RF-004**: El resumen DEBE informar, por escalón y para la fase sostenida: tasa programada, recorridos/s logrados, personas equivalentes (recorridos/s × 90), recorridos omitidos, p95, porcentaje de errores y cumplimiento.
- **RF-005**: Un escalón cumple solo si p95 < 500 ms, errores < 1 % y se inició al menos el 99 % de sus recorridos. El resumen DEBE indicar el último escalón que cumple junto con todos los anteriores y declarar la meta alcanzada solo si cumplen los seis escalones y la fase sostenida.
- **RF-006**: Una medición completa DEBE terminar sin error aunque no alcance la meta, con el resultado claramente indicado. Una medición incompleta o con fallo de preparación DEBE terminar con error.
- **RF-007**: La dirección base del destino DEBE ser configurable. Las credenciales de un destino externo NO DEBEN versionarse ni imprimirse.

**Datos**

- **RF-008**: La siembra autenticable DEBE admitir una cantidad configurable, 200 por defecto y 20 000 como máximo, insertar por lotes y no dejar datos parciales ante un fallo. El argumento explícito existente prevalece sobre la variable, y el modo no autenticable conserva su comportamiento.
- **RF-009**: La siembra DEBE crear por cada cuenta una matrícula compatible y al menos una solicitud con sus validaciones e historial.
- **RF-010**: Las credenciales DEBEN ser aleatorias, efímeras, no impresas ni versionadas, y quedar en la carpeta local de la corrida con los permisos de la spec 026. Las cuentas de una corrida PUEDEN compartir una contraseña aleatoria.

**Escalado y seguridad**

- **RF-011**: Los entornos de prueba y producción DEBEN admitir réplicas y procesos por réplica configurables: 1 y 1 por defecto, con un máximo de 8 réplicas y 4 procesos por réplica, y todo el tráfico externo repartido desde un único punto de entrada.
- **RF-012**: El limitador de login (10 intentos por minuto e IP) y la revocación de sesiones DEBEN ser únicos para todos los procesos con Redis disponible, y la IP de origen DEBE conservarse tras el punto de entrada.
- **RF-013**: En producción, el limitador de login y el control de ráfagas DEBEN seguir activos y sin cambios. El límite de login y el coste de cifrado de las contraseñas sembradas DEBEN poder ajustarse solo fuera de producción; un valor distinto en producción DEBE impedir el inicio. Ambos ajustes DEBEN estar documentados.
- **RF-014**: El límite de consultas de orientación NO DEBE aumentar al añadir réplicas o procesos.
- **RF-015**: Los documentos DEBEN ser accesibles desde cualquier réplica.
- **RF-016**: DEBE existir una verificación automatizada con al menos dos réplicas y dos procesos que pruebe reparto, limitador, revocación, caché compartida y documentos. Debe ejecutarse en local y en GitHub Actions en cada pull request.

**Base de datos**

- **RF-017**: Las réplicas DEBEN conectarse a PostgreSQL a través de un intermediario de conexiones; las migraciones PUEDEN usar conexión directa.
- **RF-018**: El tamaño del pool de cada proceso y el del intermediario DEBEN ser configurables y validarse contra el límite de PostgreSQL menos una reserva documentada.
- **RF-019**: Con el intermediario, transacciones, bloqueos consultivos y pruebas existentes DEBEN mantener su comportamiento.
- **RF-020**: DEBE registrarse el plan de ejecución de login, perfil, opciones y listado con 20 000 cuentas, sin datos personales, y añadirse por migración versionada los índices que falten.

**Caché**

- **RF-021**: Los catálogos públicos y las opciones de trámite de cada persona DEBEN guardarse en Redis con una vigencia de 60 segundos por defecto, configurable y compartida entre réplicas. Las opciones DEBEN aislarse por persona.
- **RF-022**: Toda modificación exitosa desde administración de programas, configuración de trámite, requisitos o matrículas DEBE invalidar las entradas afectadas antes de responder.
- **RF-023**: Sin Redis, el sistema DEBE responder desde la base sin caché local que pueda quedar desactualizada entre réplicas.

**Observabilidad**

- **RF-024**: Las métricas DEBEN ser correctas con varias réplicas y procesos, y cada réplica DEBE recolectarse por separado.
- **RF-025**: DEBE existir un panel versionado con recorridos/s, p95 por ruta, CPU por réplica, conexiones a PostgreSQL y uso del intermediario. Las alertas existentes DEBEN seguir siendo correctas.
- **RF-026**: La observabilidad DEBE poder activarse en el entorno de medición con el mismo acceso solo local y protegido de la spec 029.

**Ejecución e informe**

- **RF-027**: DEBE existir un comando de capacidad con opciones de réplicas y procesos, y su ejecución manual equivalente en GitHub Actions. Los comandos y perfiles existentes DEBEN conservar su comportamiento.
- **RF-028**: La spec DEBE incluir una guía de interpretación y un informe que compare la línea base con el resultado tras cada mejora: réplicas, procesos, intermediario, índices y caché.
- **RF-029**: La medición definitiva DEBE hacerse contra un servidor de pruebas aislado, equivalente al de producción, con base, Redis y cuentas sintéticas propios, protecciones de prueba documentadas y el generador en otro equipo. NO DEBE medirse contra producción.

### Entidades clave

- **Recorrido**: secuencia de consultas de una persona con sesión iniciada; es la unidad de medida.
- **Escalón**: periodo con tasa fija de recorridos, métricas propias y veredicto.
- **Corrida**: ejecución aislada con identificador, réplicas, procesos, datos sintéticos, credenciales efímeras y resumen.
- **Réplica y proceso**: instancias de la API que comparten base de datos, estado efímero, caché y documentos.
- **Entrada de caché**: catálogo u opciones de una persona, con vigencia y reglas de invalidación.

## Criterios de éxito

### Resultados medibles

- **CE-001**: En la medición definitiva se sostienen 220 recorridos/s durante 10 minutos con p95 < 500 ms, errores < 1 % y al menos el 99 % de recorridos iniciados (≈ 20 000 personas).
- **CE-002**: En el mismo equipo de la línea base y con una réplica, el número de recorridos/s que cumple los umbrales supera al de la línea base medida con el perfil `capacidad` (T024; ~36 con la medición previa); el informe muestra la mejora atribuible a cada cambio.
- **CE-003**: El 100 % de las corridas completas informa los seis escalones, la fase sostenida, el último que cumple y las personas equivalentes.
- **CE-004**: Con varias réplicas y procesos, el undécimo intento de login por IP se rechaza y una sesión cerrada se rechaza en todos, en el 100 % de las verificaciones.
- **CE-005**: Tras un cambio desde administración, el 100 % de las consultas siguientes en cualquier réplica refleja el dato nuevo.
- **CE-006**: Con 8 réplicas y 4 procesos por réplica, no hay errores por falta de conexiones y las conexiones reales a PostgreSQL no superan su límite.
- **CE-007**: La siembra de 20 000 cuentas con matrícula y solicitud termina en 5 minutos o menos en un equipo de desarrollo y sus conteos coinciden exactamente.
- **CE-008**: Ninguna consulta del recorrido recorre por completo una tabla que crece con el número de cuentas.
- **CE-009**: `probar-todo.ps1` termina con 5 [OK] y las pruebas existentes de cliente y servidor siguen correctas.

## Verificación requerida y restricciones

Condiciones fijadas en la solicitud, que el plan debe respetar:

- **k6**: perfil `capacidad` en `tests/k6/perfiles.js` con `ramping-arrival-rate` y `BASE_URL` configurable.
- **Datos**: `server/scripts/sembrar-carga.js` con `SIGEP_CARGA_CANTIDAD`, `createMany` y TSV en `server/.sigep-local/`.
- **Escalado**: `SIGEP_API_REPLICAS` y `SIGEP_API_PROCESOS` en `server/docker-compose.test.yml` y `deploy/docker-compose.prod.yml`; Nginx con el resolver de Docker existente; modo cluster de Node opcional por réplica.
- **Base de datos**: PgBouncer entre réplicas y PostgreSQL, pool de Prisma acorde, `EXPLAIN ANALYZE` sobre 20 000 usuarios e índices por migración.
- **Caché**: Redis con TTL de 60 s por defecto e invalidación desde administración.
- **Seguridad**: `SIGEP_LOGIN_LIMITE` y el coste de bcrypt ajustables solo fuera de producción y documentados.
- **Observabilidad**: panel de Grafana con recorridos/s, p95 por ruta, CPU por réplica y conexiones a PostgreSQL.
- **Ejecución**: `test:api:capacidad` con opción de réplicas e informe antes/después en `specs/031-escalabilidad-capacidad/`.
- **Herramientas**: solo gratuitas y de código abierto: Nginx, Redis, PostgreSQL, PgBouncer, k6, Prometheus y Grafana.
- **Constitución v1.4.0**: sin secretos ni `.env` versionados; los secretos nuevos, como los de PgBouncer, se generan como los existentes. Verificación en Docker local y GitHub Actions, migraciones versionadas, dependencias justificadas en el plan y documentos de arquitectura actualizados antes de implementar.
- **Regresión**: `probar-todo.ps1` con 5 [OK]: Jest server, Jest client, Newman, k6 humo y k6 limitador.

## Dependencias

- `probar-todo.ps1` solo existe en la rama `chore-probar-todo`, aún no integrada en `main`; debe integrarse para verificar CE-009.
- La rama 030 tampoco está integrada en `main`; esta funcionalidad no depende de ella.
- CE-001 depende del servidor de pruebas aislado y de un generador en otro equipo. Para medir desde GitHub Actions, ese servidor debe ser accesible desde internet y aportar sus propias cuentas sintéticas. Hasta entonces CE-001 queda pendiente y solo habrá mediciones orientativas.

## Suposiciones

- Medir contra producción no es posible sin relajar sus protecciones: producción admite 10 logins por minuto y 20 peticiones/s por IP, y el generador sale de una sola IP.
- La siembra solo admite bases locales. En un servidor externo se ejecuta en el propio servidor y las credenciales llegan al generador por un canal no versionado, como un secreto cifrado de GitHub.
- El recorrido del modelo incluye el login, pero el medido no lo repite. El coste del login masivo queda fuera de alcance.
- En la laptop de la línea base es improbable alcanzar 220 recorridos/s, porque el generador y el sistema comparten CPU. Ahí solo se exige mejora (CE-002); la meta se comprueba en el entorno definitivo.
- La caché cubre solo catálogos y opciones de trámite; perfil y listado de solicitudes siguen leyéndose de la base para mostrar siempre el estado actual.
- Todas las réplicas corren en un mismo servidor; repartir entre servidores, replicar PostgreSQL o Redis y el escalado automático quedan fuera de alcance.
- Muchas personas tras una misma IP institucional comparten los límites por IP vigentes. Es un riesgo de uso real que esta funcionalidad no cubre ni modifica.
- Si el repositorio es privado, la ejecución manual consume minutos del cupo gratuito de GitHub Actions; no se usarán ejecutores de pago.
