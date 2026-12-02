# Contrato: comandos, flujo manual y verificación de réplicas

## `tests/ejecutar.js`

```text
node tests/ejecutar.js <newman|humo|limitador|carga|estres|capacidad|replicas>
  [--replicas N] [--procesos P] [--observabilidad] [--destino URL --cuentas TSV]
  [--instalar] [--conservar]
```

| Opción | Valores | Predeterminado | Efecto |
|---|---|---|---|
| `--replicas` | 1–8 | 1; 2 en `replicas` | Define `SIGEP_API_REPLICAS` |
| `--procesos` | 1–4 | 1; 2 en `replicas` | Define `SIGEP_API_PROCESOS` |
| `--observabilidad` | Sin valor | No | Levanta Prometheus y Grafana locales e imprime solo la ruta del archivo de acceso |
| `--destino` | URL http(s) | Ninguno | Solo `capacidad`: no levanta Docker y mide contra esa URL |
| `--cuentas` | Ruta a un TSV | Obligatorio con `--destino` | Credenciales del destino; nunca se copian ni se imprimen |

Reglas:

- Un valor fuera de rango termina con código 2 antes de crear contenedores.
- `replicas` exige al menos 2 réplicas y 2 procesos.
- `newman`, `humo`, `limitador`, `carga` y `estres` conservan sus resultados y umbrales.

Scripts en `server/package.json`, con las opciones después de `--`:

- `test:api:capacidad`: `node ../tests/ejecutar.js capacidad`. Ejemplo: `npm run test:api:capacidad -- --replicas 4 --procesos 2`.
- `test:api:replicas`: `node ../tests/ejecutar.js replicas`.

## GitHub Actions (`.github/workflows/pruebas-api.yml`)

**En cada `pull_request`** se ejecutan los trabajos actuales y el nuevo `api-replicas`: `node tests/ejecutar.js replicas --instalar`, con un límite de 20 min.

**En `workflow_dispatch`**:

| Entrada | Tipo | Predeterminado |
|---|---|---|
| `perfil` | `carga \| estres \| capacidad` | `carga` |
| `replicas` | Número 1–8 | 1 |
| `procesos` | Número 1–4 | 1 |
| `destino` | Texto (URL); vacío = Docker en el ejecutor | Vacío |

Con `destino`:

- Las cuentas salen del secreto cifrado `SIGEP_CAPACIDAD_CUENTAS` (TSV en base64).
- El trabajo falla si el secreto falta o si algún inicio de sesión de la preparación recibe 429.
- El resumen JSON se sube como artefacto, sin el TSV.
- El límite del trabajo es de 45 min.

## Verificación de réplicas (`tests/k6/replicas.js`)

Se ejecuta con 1 usuario virtual y 1 iteración. Recibe `REPLICAS` (los nombres de contenedor de cada réplica, separados por comas) y `ENTRADA` (`http://entrada`). Todas las comprobaciones son obligatorias.

| Comprobación | Procedimiento | Esperado |
|---|---|---|
| Limitador de login | Se ejecuta al final, tras 61 s de espera, porque los inicios de sesión de las demás comprobaciones cuentan en la misma ventana. Son 11 logins fallidos: los 5 primeros por `ENTRADA` y los demás alternando réplicas directamente (misma IP de origen) | 1.º–10.º sin 429; 11.º con 429 |
| Límite de orientación | 21 envíos alternando réplicas | 21.º con 429 |
| Revocación | Login en la réplica 1, logout en la 2, perfil en todas | 401 en todas |
| Caché compartida | Opciones en la 2; un administrador modifica la matrícula en la 1; opciones en la 2 | La segunda lectura refleja el cambio |
| Documentos | Subir un PDF sintético en la 1 y descargarlo en la 2 | 200 y mismo tamaño |
| Reparto | `sigep_peticiones_por_proceso_total` de cada réplica, leído desde la red interna | Mayor que 0 en todos los procesos |

Al terminar, `ejecutar.js` falla si los registros de `api` contienen `redis_no_disponible`.
