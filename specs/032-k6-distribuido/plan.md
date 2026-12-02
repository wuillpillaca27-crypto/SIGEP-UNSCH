# Plan de implementación: Pruebas de capacidad distribuidas desde GitHub Actions

**Rama**: `032-k6-distribuido` (creada desde `main`, con la spec 031 integrada) | **Fecha**: 2026-12-02 | **Especificación**: [spec.md](spec.md)

## Resumen

El perfil `capacidad` de la spec 031 se reparte entre 1 y 5 ejecutores gratuitos de GitHub (`ubuntu-latest`) contra un servidor de pruebas externo, y un trabajo final combina sus resultados en un resumen marcado «DEFINITIVA (generador separado)». Las decisiones están en [research.md](research.md):

- **Lanzamiento** (`.github/workflows/capacidad-distribuida.yml`, solo `workflow_dispatch`):
  - validación de entradas y del destino (HTTPS, dominio, confirmación, IP pública);
  - aprobación con un entorno protegido para el perfil capacidad;
  - una sola ejecución a la vez.
- **Reparto**: segmentos de ejecución de k6 (`--execution-segment`) con un instante común de inicio, que se espera dentro de `setup()`.
- **Cuentas**: contraseñas `HMAC-SHA256(semilla, "sigep-carga-v1:" + n)`, iguales en Node y en k6. La siembra crea hasta 20 000 cuentas derivadas con hilos de trabajo y un programa sintético propio.
- **Servidor de pruebas**: `SIGEP_SERVIDOR_PRUEBAS=1` permite elevar el límite de login y usar la semilla con `NODE_ENV=production`. Sin esa variable, todo queda como hoy.
- **Resultado**:
  - cada generador publica, por fase, sus recuentos y sus cuantiles;
  - el combinador calcula el p95 conjunto y su cota, aplica los umbrales de la spec 031 y publica JSON y Markdown;
  - el estado es «DEFINITIVA», «INCOMPLETA» o «NO CONCLUYENTE (red)».
- **Simulación local**: `npm run test:api:segmentos` ejecuta 2 segmentos a la vez contra Docker y comprueba que su suma equivale a la carga total.

## Contexto técnico

**Lenguaje y versión**: Node.js 24 (CommonJS) para scripts y el servidor; JavaScript de k6 2.4 para el generador; YAML de GitHub Actions

**Dependencias principales**: las existentes. Se añaden los módulos integrados `node:worker_threads` y `node:dns` y el módulo `k6/crypto`, sin paquetes npm nuevos. Imagen nueva solo para la verificación del workflow: `rhysd/actionlint` (MIT).

**Almacenamiento**: PostgreSQL del servidor de pruebas, para las cuentas derivadas y el programa sintético. No hay cambios de esquema ni migraciones. Los artefactos de GitHub guardan los resúmenes 30 días.

**Pruebas**:

- Jest 30 en `server/` (`npm test`, con cobertura) para los módulos puros (`validar-entradas`, `combinar`, cuentas derivadas, perfil configurable) y para el modo de servidor de pruebas.
- Simulación local de 2 segmentos (`npm run test:api:segmentos`).
- `actionlint` en CI.
- `probar-todo.ps1`.

**Plataforma objetivo**: ejecutores `ubuntu-latest` de GitHub (públicos, gratuitos) como generadores; servidor de pruebas Linux con Docker Compose y HTTPS; Docker Desktop sobre Windows para la simulación local.

**Tipo de proyecto**: aplicación web (API Express + Next.js). La funcionalidad toca `server/` (siembra y limitador), `tests/` (k6, combinación, comandos), `.github/workflows/`, `deploy/` y la documentación.

**Metas de rendimiento**:

- Producir 220 recorridos/s (660 peticiones/s) repartidos entre 4 generadores de unos 55 recorridos/s cada uno.
- Medición completa en menos de 45 min (CE-004).
- Resumen publicado menos de 5 min después del último generador (CE-005).
- Siembra de 20 000 cuentas en menos de 5 min (CE-008).

**Restricciones**:

- Solo `workflow_dispatch`.
- Destino exclusivamente HTTPS, público y propio; `unsch.edu.pe` y sus subdominios bloqueados salvo `entorno_de_pruebas=true`.
- Semilla solo en un secreto de GitHub y en el `.env` del servidor de pruebas.
- Limitador de login y control de ráfagas de producción sin cambios.
- Coste cero.
- `probar-todo.ps1` con 5 [OK].

**Escala**: 1–5 generadores, 600 usuarios virtuales en total (150 por generador con 4) y 20 000 cuentas derivadas en el servidor de pruebas.

## Verificación de conformidad con la constitución

*Revisada antes de la Fase 0 y después de la Fase 1.*

- [x] **Especificación primero**: la spec 032 está aclarada (5 decisiones). Los contratos HTTP de la API no cambian.
- [x] **Herramientas gratuitas o de código abierto**:
  - ejecutores estándar de GitHub en repositorio público, con aprobación por entornos protegidos, gratuita en repositorios públicos;
  - k6 (AGPL-3.0) y actionlint (MIT);
  - ningún servicio de pago. Si el repositorio fuera privado, la guía advierte del consumo de minutos.
- [x] **Docker local antes de la nube**: la simulación de 2 segmentos (R13) reproduce en Docker el reparto, la sincronización y la combinación antes de cualquier ejecución en GitHub.
- [x] **Sin secretos versionados**:
  - la semilla vive en `secrets.SIGEP_CARGA_SEMILLA` y en el `.env` del servidor de pruebas;
  - k6 la recibe como variable de entorno del contenedor (`-e SIGEP_CARGA_SEMILLA`, sin el valor en la línea de órdenes);
  - el trabajo final comprueba que no aparece en los artefactos;
  - no se escriben archivos de contraseñas.
- [x] **Verificación de infraestructura en GitHub Actions**: `actionlint` y las pruebas de Jest de las salvaguardas y la combinación se ejecutan en cada PR sin generar carga (R15).
- [x] **Observabilidad**:
  - el resumen distribuido incluye la latencia base y el resultado por generador;
  - la API registra `servidor_de_pruebas_activo` al arrancar en ese modo;
  - el tablero de capacidad de la spec 031 sirve en el servidor de pruebas.
- [x] **Seguridad**:
  - Sin `SIGEP_SERVIDOR_PRUEBAS=1`, el límite de login en producción sigue siendo 10 y la siembra se rechaza.
  - Una prueba de Jest impide que la variable aparezca en `deploy/docker-compose.prod.yml` y en `.env.prod.example`.
  - El destino se valida (HTTPS con certificado válido, IP pública, confirmación, dominios bloqueados) antes de la aprobación.
  - Las contraseñas derivadas son irreversibles (R5).
  - Los registros no incluyen correos, contraseñas, cookies ni tokens.
- [x] **Base de datos**: sin cambios de esquema. La siembra derivada usa transacciones por lotes, como la spec 031, y `--rollback-derivadas` borra solo lo que creó.
- [x] **Cambios mínimos**:
  - `identidad.js` solo amplía `resolverLimiteLogin` con la excepción del modo de pruebas.
  - `sembrar-carga.js` gana un modo «derivado» y conserva intacto el modo con TSV.
  - `perfiles.js` y `api.js` añaden la fuente de cuentas derivada y la espera al instante común sin alterar los perfiles existentes.
  - `resumen-capacidad.js` gana `configurar()`, que por defecto devuelve el perfil de la spec 031.
  - `pruebas-api.yml` conserva su modo `destino` con TSV.
- [x] **Arquitectura documentada**: antes de implementar se añade a `docs/02-arquitectura-software/componentes-arquitectonicos.md` el componente «Generador de carga distribuido» y a `docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md` la relación entre los ejecutores de GitHub y el servidor de pruebas.
- [x] **Dependencias justificadas**: sin paquetes npm nuevos. `rhysd/actionlint` es solo una imagen de verificación, porque GitHub no valida los workflows antes de ejecutarlos.
- [x] **Verificación de las capas tocadas**: `npm test` (con cobertura) y build en `server/`; `client/` no se toca, pero `probar-todo.ps1` ejecuta sus pruebas.
- [x] **Idioma**: especificación, guía, mensajes y resúmenes en español.

**Resultado**: sin incumplimientos. No hay entradas en «Seguimiento de complejidad».

## Diseño

### 1. Lanzamiento y salvaguardas (HU1, HU2)

Trabajos de `.github/workflows/capacidad-distribuida.yml` (contrato en [contracts/workflow.md](contracts/workflow.md)):

| Trabajo | Depende de | Qué hace |
|---|---|---|
| `validar` | — | Ejecuta `tests/distribuida/validar-entradas.js`: entradas, confirmación, dominios, HTTPS, resolución DNS pública, certificado (`GET /api/salud`) y forma de la semilla. Devuelve la lista de segmentos y el dominio. No envía carga. |
| `aprobacion` | `validar` | Solo con el perfil capacidad. `environment: capacidad-distribuida` con revisores. |
| `sincronizar` | `validar`, `aprobacion` (bien u omitido) | Fija `INICIO_COMUN` = ahora + 6 min. |
| `generador` (matriz `segmento: 0…N-1`) | `sincronizar` | Mide la latencia base, ejecuta k6 con su segmento y sube `parcial-<i>.json` y `latencia-<i>.json`. Tiempo máximo: 60 min. |
| `combinar` | `generador` (`if: always()` tras `validar` correcto) | Une los parciales, busca secretos en los artefactos, publica el resumen de la ejecución y sube `resumen-distribuido.json` y `.md`. |

- `concurrency: capacidad-distribuida`.
- Permisos mínimos: `contents: read` y `actions: read` (para consultar quién aprobó).
- La semilla solo se expone a los pasos de `validar` (forma), `generador` (k6) y `combinar` (búsqueda de fugas), siempre como variable de entorno.

### 2. Reparto y sincronización (HU1, RF-008 a RF-012)

- `perfiles.js` admite `CUENTAS=semilla`. Calcula la cuenta de cada usuario virtual con `CUENTA_INICIAL + exec.vu.idInInstance − 1` y la contraseña con `k6/crypto` (R5, R6).
- `setup()`:
  1. inicia las sesiones de su segmento (`iniciarSesiones`, en lotes);
  2. si `INICIO_COMUN` está definido, espera hasta ese instante;
  3. si llega más de 2 s tarde, falla con `tardio`.
- Perfil humo distribuido: un recorrido por segundo en total (`constant-arrival-rate`) durante 60 s, repartido por segmentos, con la fase única `humo`.
- `META`, `DURACION_ESCALON_S` y `DURACION_SOSTENIDA_S` configuran el perfil (R14).

### 3. Cuentas derivadas y servidor de pruebas (HU3)

- **`server/scripts/cuentas-derivadas.js`** (puro): `validarSemilla`, `contrasena(semilla, n)`, `correo(n)`, `dni(n)` y `rangoDeSegmento(i, N, vus)`. Lo usan la siembra, los tests y la simulación. k6 tiene una copia mínima equivalente en `tests/k6/cuentas-derivadas.js`, cuya equivalencia comprueba una prueba de Jest con vectores fijos.
- **`sembrar-carga.js --derivadas`** (con `SIGEP_CARGA_SEMILLA`):
  - programa sintético (R7);
  - hashes con `worker_threads` y coste 8 por defecto (R9);
  - inserciones por lotes;
  - idempotencia por comprobación de la cuenta 1;
  - `--rollback-derivadas`;
  - sin TSV.
- **Guardas de la siembra**: la semilla se valida siempre. Con `NODE_ENV=production` o una base no local, exige `SIGEP_SERVIDOR_PRUEBAS=1`.
- **`identidad.js` → `resolverLimiteLogin`**: en producción admite un valor distinto de 10 solo con `SIGEP_SERVIDOR_PRUEBAS=1`. `index.js` registra el aviso al arrancar.
- **`deploy/docker-compose.servidor-pruebas.yml`**: capa opcional que pasa `SIGEP_SERVIDOR_PRUEBAS`, `SIGEP_LOGIN_LIMITE` y `SIGEP_CARGA_SEMILLA` a la API. Se documenta con `.env.servidor-pruebas.example`, sin valores.

### 4. Resultado combinado (HU4)

- `handleSummary` en modo parcial (`PARCIAL_JSON`) escribe el contrato [contracts/resumen-parcial.md](contracts/resumen-parcial.md): recuentos y cuantiles por fase, segmento, inicio común e inicio real.
- **`tests/distribuida/combinar.js`** (puro, con CLI):
  - valida los parciales;
  - suma recorridos iniciados y programados;
  - calcula errores con los recuentos;
  - obtiene el p95 conjunto por interpolación de cuantiles y su cota (R4);
  - reutiliza `evaluar()` de la spec 031 y añade el bloque `distribuida`;
  - determina el estado (RF-022);
  - escribe JSON y Markdown ([contracts/resumen-distribuido.md](contracts/resumen-distribuido.md)).
- **Búsqueda de fugas** antes de publicar (R15).

### 5. Simulación local (HU5)

`tests/ejecutar.js segmentos` (R13): reutiliza el entorno Docker de la spec 031, siembra 40 cuentas derivadas con una semilla aleatoria, lanza dos k6 en paralelo con `spawn` y el mismo `INICIO_COMUN`, combina los resultados y comprueba la suma por fase.

### 6. Documentación (HU6)

`specs/032-k6-distribuido/quickstart.md` es la guía operativa: advertencia inicial, semilla, servidor de pruebas, entorno protegido, lanzamiento, lectura del resultado y coste. Se enlaza desde `tests/README.md` y `deploy/README.md`.

## Estrategia de pruebas

| Qué | Cómo |
|---|---|
| Salvaguardas de entrada (CE-002) | Jest de `validar-entradas.js`: confirmación, dominios con subdominios, HTTP, credenciales en la URL, IP privada, IPv6 local, rangos y semilla. DNS simulado. |
| Derivación (HU3) | Jest con vectores fijos; Node y la copia de k6 coinciden; semillas distintas dan contraseñas distintas; semilla corta rechazada. |
| Modo de servidor de pruebas | Jest: el límite en producción sin la variable sigue siendo 10; con ella se admite otro; la siembra se rechaza en producción sin la variable; la variable no aparece en el Compose de producción. |
| Siembra derivada (CE-008) | Jest con PostgreSQL de pruebas (100 cuentas): idempotencia, semilla distinta y rollback. Medición de 20 000 cuentas en local registrada en el quickstart. |
| Combinación (HU4) | Jest con parciales sintéticos: suma, errores, p95 con distribuciones iguales y distintas (dentro de la cota), INCOMPLETA, tardío y NO CONCLUYENTE (red). |
| Reparto real (CE-003, CE-007) | `npm run test:api:segmentos` en local. |
| Workflow | `actionlint` en CI; ejecución real con el perfil humo contra un servidor de pruebas propio (CE-001). |
| Regresión (CE-009) | `npm test` en `server/` y `probar-todo.ps1`. |

## Riesgos

- **Ejecutores lentos en arrancar**: si uno tarda más de 6 min, la ejecución queda INCOMPLETA. El margen se puede subir en el YAML; se registra en el quickstart.
- **Latencia de Internet alta** (ejecutores en EE. UU., servidor en Perú): el resultado puede quedar NO CONCLUYENTE (red). La guía lo explica; no hay alternativa gratuita con ejecutores más cercanos.
- **Precisión del p95 interpolado**: se mitiga con cuantiles densos entre 90 y 99,9 y con la cota exacta publicada.
- **Servidor de pruebas mal configurado** (sin `SIGEP_SERVIDOR_PRUEBAS`, con el `limit_req` de Nginx o con otra semilla): la preparación falla con 429 o 401 antes de medir, y el mensaje indica la causa probable sin revelar valores.
- **Uso indebido contra terceros**: confirmación, HTTPS público, aprobación de un revisor, registro de quién lanzó y aprobó, y advertencia en la guía.

## Estructura del proyecto

### Documentación

```text
specs/032-k6-distribuido/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── workflow.md
│   ├── cuentas-derivadas.md
│   ├── resumen-parcial.md
│   └── resumen-distribuido.md
├── checklists/requirements.md
└── tasks.md              # /speckit.tasks
```

### Código

```text
.github/workflows/
├── capacidad-distribuida.yml      # nuevo
└── ci.yml                         # + actionlint y pruebas nuevas (ya en npm test)
server/
├── scripts/
│   ├── cuentas-derivadas.js       # nuevo (puro)
│   ├── cuentas-derivadas.test.js  # nuevo
│   ├── sembrar-carga.js           # + modo --derivadas
│   ├── sembrar-carga.test.js      # + casos derivados
│   ├── distribuida.test.js        # nuevo: validar-entradas y combinar
│   └── servidor-pruebas.test.js   # nuevo: límite de login y Compose de producción
└── src/
    ├── identidad.js               # resolverLimiteLogin con SIGEP_SERVIDOR_PRUEBAS
    └── index.js                   # aviso al arrancar
tests/
├── distribuida/
│   ├── validar-entradas.js        # nuevo
│   ├── latencia.js                # nuevo
│   └── combinar.js                # nuevo
├── k6/
│   ├── cuentas-derivadas.js       # nuevo
│   ├── api.js                     # + cuentas derivadas e inicio común
│   ├── perfiles.js                # + META, duraciones, segmento, parcial, humo distribuido
│   └── resumen-capacidad.js       # + configurar()
├── ejecutar.js                    # + comando segmentos
└── README.md
deploy/
├── docker-compose.servidor-pruebas.yml  # nuevo
├── .env.servidor-pruebas.example        # nuevo, sin valores
└── README.md
docs/02-arquitectura-software/componentes-arquitectonicos.md
docs/04-modelo-c4/Nivel2-DiagramadeContenedores.md
```

**Decisión de estructura**: se mantienen las carpetas de la spec 031. La lógica pura del workflow vive en `tests/distribuida/`, junto al resto de herramientas de prueba, y sus pruebas de Jest en `server/scripts/`, como `recursos-capacidad.test.js`, para que entren en la cobertura de `npm test`.

## Seguimiento de complejidad

Sin incumplimientos que justificar.
