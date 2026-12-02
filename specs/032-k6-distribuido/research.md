# Investigación y decisiones: pruebas de capacidad distribuidas (spec 032)

Fecha: 2026-12-02. Cada decisión indica qué se eligió, por qué y qué alternativas se descartaron. Las comprobaciones con k6 se hicieron con la misma imagen del proyecto (`grafana/k6:2.4.0`).

## R1. Generador: la imagen Docker de k6 en `ubuntu-latest`

- **Decisión**: cada generador ejecuta `grafana/k6:2.4.0` con `docker run`, igual que `tests/ejecutar.js`.
- **Motivo**:
  - Es la misma versión que las mediciones locales de la spec 031, así que los resultados son comparables.
  - Docker viene instalado en los ejecutores estándar.
  - No añade dependencias.
- **Alternativas**:
  - `grafana/setup-k6-action`: otra acción de terceros que mantener y versionar.
  - Grafana Cloud k6: es de pago fuera de una cuota mínima, lo que incumple la constitución.

## R2. Reparto de la carga: segmentos de ejecución de k6

- **Decisión**:
  - El generador `i` de `N` (empezando en 0) se ejecuta con `--execution-segment i/N:(i+1)/N` y `--execution-segment-sequence 0,1/N,…,1`.
  - El perfil, los escalones y los usuarios virtuales totales se escriben como si hubiera una sola máquina; k6 asigna a cada segmento su fracción de la tasa y de los usuarios virtuales.
- **Comprobado**: con `ramping-arrival-rate`, un escenario de 180 iteraciones dio 90 + 90 en dos segmentos, y 20 usuarios virtuales se repartieron 10 + 10.
- **Motivo**:
  - Es el mecanismo nativo de k6 para ejecución distribuida.
  - Garantiza fracciones disjuntas cuya suma es la carga total (RF-008).
- **Alternativa descartada**: dividir la tasa a mano por N. Los redondeos no suman exacto y hay que duplicar la lógica de escalones.

## R3. Instante común de inicio

- **Decisión**:
  1. Un trabajo previo calcula `INICIO_COMUN` = ahora + 6 min (epoch en ms) y lo pasa a la matriz.
  2. En `setup()`, cada generador inicia sesión con sus cuentas y espera hasta `INICIO_COMUN`. El escenario de k6 empieza al terminar `setup()`.
  3. Si al acabar las sesiones ya pasó `INICIO_COMUN` + 2 s, el generador **sigue midiendo**, para no alterar la carga de los demás, pero su parcial queda con estado `tardio` y la ejecución será INCOMPLETA.
- `setupTimeout` es de 15 min.
- La fase de cada recorrido se sigue calculando con `exec.scenario.startTime` (spec 031). Como todos empiezan a la vez, las fases coinciden entre generadores.
- **Motivo**:
  - Los relojes de los ejecutores de GitHub están sincronizados por NTP.
  - El margen de 6 min cubre la cola de ejecutores, el checkout, la descarga de la imagen y ~150 inicios de sesión por generador.
- **Alternativas**:
  - Arrancar sin sincronizar: los escalones se desfasan minutos y la tasa combinada es falsa.
  - Usar `startTime` del escenario: es relativo al arranque de cada proceso, no absoluto.

## R4. p95 combinado sin datos crudos

- **Decisión**:
  - Cada generador publica, por fase, el número de peticiones y su función de cuantiles: `p(50)`, `p(75)`, `p(80)`, `p(85)`, de `p(90)` a `p(99)` cada 0,5 y `p(99.5)`, `p(99.9)`, `min` y `max`. Usa `summaryTrendStats` con submétricas `http_req_duration{escalon:X}`, como en la spec 031.
  - El combinador reconstruye la distribución de cada generador por interpolación lineal entre esos cuantiles.
  - Calcula la distribución conjunta ponderada por el número de peticiones y busca el valor que deja el 95 % por debajo, por bisección.
  - Publica además la cota exacta: el p95 de una mezcla siempre está entre el menor y el mayor p95 de sus componentes.
- **Precisión**: los generadores reciben la misma carga contra el mismo servidor, así que sus distribuciones son casi iguales y el error de interpolación cae dentro de 5 ms o del 1 % (suposición de la spec). Si la cota máxima es menor de 500 ms, el escalón cumple con certeza aunque la interpolación tuviera error.
- **Alternativas**:
  - Salida `--out json` o CSV: emite todas las métricas de cada petición, decenas de millones de líneas y cientos de MB por generador.
  - Histograma con un contador por cubeta: necesita miles de submétricas declaradas como umbrales para aparecer en el resumen.
  - Promediar los p95: es incorrecto y lo prohíbe la spec (HU4-2).

## R5. Contraseñas derivadas de una semilla

- **Decisión**: `contraseña(n) = base64url(HMAC-SHA256(clave = semilla, mensaje = "sigep-carga-v1:" + n))`, de 43 caracteres.
  - **Node**: `crypto.createHmac`.
  - **k6**: `crypto.hmac("sha256", semilla, mensaje, "base64rawurl")` de `k6/crypto`.
- **Comprobado**: ambos producen el mismo valor para la misma semilla y el mismo número.
- **Prefijo `v1`**: permite cambiar el esquema en el futuro sin colisiones.
- **Semilla**:
  - Mínimo 43 caracteres del alfabeto base64url (32 bytes aleatorios); se genera con `crypto.randomBytes(32).toString("base64url")`.
  - Una semilla más corta o con otros caracteres se rechaza en la siembra, en k6 y en la validación del workflow.
- **Motivo**: HMAC-SHA256 es estándar e irreversible. Conocer contraseñas derivadas no revela la semilla ni las de otra semilla (HU3-3).

## R6. Identidad de las cuentas derivadas

- **Decisión**: la cuenta número `n` (de 1 a 20 000):
  - correo `sigep-carga-<n>@carga.sigep.test`;
  - DNI `92<n con 8 dígitos>`, que no coincide con los rangos 90… y 91… de la spec 031;
  - código universitario `CARGA-<n>`.
- El generador `i` usa las cuentas `i × ⌈VU/N⌉ + 1` a `(i + 1) × ⌈VU/N⌉`. El usuario virtual local `j` (`exec.vu.idInInstance`) usa la cuenta `inicial + j − 1`. Así ningún generador repite cuentas (RF-011).
- **Motivo**: k6 deduce correo y contraseña a partir del número, sin ninguna lista.
- **Alternativa descartada**: reutilizar el prefijo `sigep-load-<runId>-`. Depende de un identificador de corrida que el generador no conoce.

## R7. Programa sintético en el servidor de pruebas

- **Problema**: en un servidor con `NODE_ENV=production`, `datos-demostracion.js` oculta los programas de demostración. Las cuentas de la spec 031, matriculadas en el programa demo, verían sus opciones vacías y el recorrido no sería representativo.
- **Decisión**: el modo derivado crea, si no existe, un programa sintético propio:
  - nombre «Maestría sintética de carga SIGEP»;
  - facultad «Servidor de pruebas de carga»;
  - 3 plantillas de requisito activas con código `SIGEP-CARGA-SINT-*`.
  - Matricula allí cada cuenta y crea su solicitud en borrador, con validaciones e historial, como en la spec 031.
- **Motivo**: el recorrido (perfil, opciones y listado) devuelve datos con la misma forma que en la spec 031, también en modo producción.
- **Seguridad**: solo se crea con el modo de servidor de pruebas (R8) o contra una base local fuera de producción.

## R8. Modo explícito de servidor de pruebas: `SIGEP_SERVIDOR_PRUEBAS=1`

- **Decisión**: una sola variable que:
  1. permite a `resolverLimiteLogin` aceptar `SIGEP_LOGIN_LIMITE` distinto de 10 aunque `NODE_ENV=production`;
  2. permite a `sembrar-carga.js` usar la semilla con `NODE_ENV=production` y una base que no sea `localhost`, como los servicios `postgres` o `pgbouncer` de Compose cuando se siembra con `docker compose exec`.
- **Salvaguardas**:
  - Sin la variable, todo sigue igual que hoy: en producción el límite de login es siempre 10 y la siembra se rechaza.
  - Con la variable activa, la API escribe al arrancar un aviso JSON `servidor_de_pruebas_activo` en el log.
  - `deploy/docker-compose.prod.yml` no la declara. Una prueba de Jest falla si aparece en ese archivo o en `.env.prod.example`.
  - El servidor de pruebas la recibe desde su propio `.env` mediante un archivo Compose adicional (`deploy/docker-compose.servidor-pruebas.yml`), que solo se usa al desplegar un servidor de pruebas.
- **Alternativa descartada**: reutilizar `NODE_ENV=development` en el servidor de pruebas. Cambiaría otros comportamientos (cookies sin `Secure`, demostraciones) y el servidor dejaría de parecerse a producción.

## R9. Siembra de 20 000 contraseñas distintas en menos de 5 minutos

- **Problema**: la spec 031 cifra una sola contraseña por corrida. Con contraseñas derivadas hay 20 000 hashes bcrypt distintos. Con `bcryptjs` y coste 10 (~70 ms cada uno), serían ~23 min en un núcleo.
- **Decisión**:
  - Cifrado en paralelo con `node:worker_threads` (módulo integrado), tantos hilos como `os.availableParallelism()`.
  - El modo derivado usa coste 8 por defecto (~17 ms por hash) mediante el `SIGEP_CARGA_BCRYPT_COSTO` existente (4–12).
  - Estimación: 20 000 × 17 ms / 4 núcleos ≈ 85 s.
- **Motivo**: son cuentas sintéticas de un servidor de pruebas. El coste solo afecta al inicio de sesión de preparación, que no se mide.
- **Idempotencia**:
  - Si las cuentas derivadas ya existen, se comprueba la contraseña de la cuenta 1 con la semilla actual.
  - Si coincide, la siembra termina sin cambios (`ya_sembradas`).
  - Si no coincide, se rechaza con «semilla distinta». `--rollback-derivadas` borra las cuentas derivadas para volver a sembrar.
  - `--count` mayor que el existente añade solo las que faltan.

## R10. Validación de entradas y destino

- **Decisión**: un módulo puro `tests/distribuida/validar-entradas.js`, probado con Jest y usado por el primer trabajo del workflow. Rechaza:
  - una confirmación distinta del nombre de host de la dirección base (comparación exacta, sin mayúsculas ni punto final);
  - `unsch.edu.pe` y sus subdominios, más los de la variable de repositorio `SIGEP_DOMINIOS_PRODUCCION` (separados por comas), salvo `entorno_de_pruebas=true`;
  - un esquema distinto de `https:`, usuario o contraseña en la URL, o un puerto fuera de 1–65535;
  - un nombre que resuelva (`dns.lookup` con `all: true`) a direcciones privadas, de bucle local, de enlace local, CGNAT, multicast, reservadas o IPv6 ULA o de enlace local;
  - generadores fuera de 1–5 o una meta fuera de 1–220;
  - una semilla ausente o inválida. Se comprueba solo su forma; nunca se imprime.
- **Certificado**: el primer trabajo hace una petición `HEAD` o `GET` a `/api/salud` con la verificación TLS de Node. Un certificado inválido rechaza la ejecución (RF-005).
- **Motivo**: todas las salvaguardas se cumplen antes de la aprobación y de cualquier carga (RF-006a, CE-002).

## R11. Aprobación con un entorno protegido

- **Decisión**:
  - El trabajo `aprobacion` usa `environment: capacidad-distribuida` y solo se ejecuta con el perfil capacidad.
  - Los revisores se configuran en *Settings → Environments*; es gratuito en repositorios públicos.
  - Los generadores dependen de `aprobacion` y continúan si terminó bien o se omitió (perfil humo).
  - Quién aprobó se obtiene en el trabajo final con `GET /repos/{repo}/actions/runs/{id}/approvals` y el `GITHUB_TOKEN` (permiso `actions: read`).
- **Concurrencia**: `concurrency: { group: capacidad-distribuida, cancel-in-progress: false }`. Una segunda ejecución espera (RF-006).

## R12. Latencia base

- **Decisión**: antes de `setup()`, cada generador ejecuta `tests/distribuida/latencia.js` (Node 24, `fetch`). Hace 20 peticiones secuenciales a `GET /api/salud` y guarda p50 y p95 en `latencia-<i>.json`.
- Si el p95 de algún generador supera 250 ms, el resultado es `NO CONCLUYENTE (red)`.
- **Motivo**: es una petición mínima sin carga que mide la red y el coste fijo del servidor, como pide la aclaración.

## R13. Simulación local de 2 segmentos

- **Decisión**: el comando nuevo `node tests/ejecutar.js segmentos` (`npm run test:api:segmentos`):
  1. Levanta el entorno local de la spec 031 (1 réplica).
  2. Genera una semilla aleatoria en memoria y siembra 40 cuentas derivadas.
  3. Lanza a la vez dos contenedores k6, con los segmentos `0:1/2` y `1/2:1` y un instante común.
  4. Usa un perfil corto: meta 20/s, escalones de 20 s y fase sostenida de 40 s, unos 3 min.
  5. Combina los resultados con `combinar.js`.
  6. Falla si en alguna fase la suma de recorridos iniciados de los segmentos difiere de `tasa × duración` en más de 1 por segmento, o si el resumen combinado no cumple el contrato.
- La semilla se pasa a los contenedores como variable de entorno y no se imprime.
- **Motivo**: valida el reparto, la sincronización y la combinación sin GitHub ni servidor externo (RF-025 a RF-027).

## R14. Perfil configurable

- **Decisión**: `tests/k6/resumen-capacidad.js` gana `configurar({ meta, duracionEscalonS, duracionSostenidaS })`.
  - Los escalones son `round(meta × [40, 80, 120, 160, 200, 220] / 220)`, con mínimo 1, sin repetidos y sin superar la meta.
  - Por defecto devuelve exactamente lo de la spec 031.
- `perfiles.js` lee `META`, `DURACION_ESCALON_S` y `DURACION_SOSTENIDA_S`.
- **Motivo**: la meta configurable (RF-007) y el perfil corto de la simulación (R13) usan el mismo código que mide la spec 031.

## R15. Verificación automática sin generar carga

- **Decisión**:
  - **En cada PR**, en el workflow existente de pruebas del servidor:
    - Jest de `validar-entradas.js`, `combinar.js`, `cuentas-derivadas` y el modo de servidor de pruebas;
    - `actionlint` (imagen Docker `rhysd/actionlint`, licencia MIT) sobre `capacidad-distribuida.yml`.
  - **La búsqueda de secretos** de CE-006 la hace el trabajo `combinar` de cada ejecución real. Recorre los artefactos y busca la semilla (`grep -F`, sin mostrarla), `sigep_sesion=`, tokens JWT (`eyJ…`) y correos `@carga.sigep.test`. Si encuentra algo, falla sin publicar el artefacto.
- **Motivo**: la constitución exige una verificación automática de cada componente de infraestructura, y la spec prohíbe generar carga en push o PR.
