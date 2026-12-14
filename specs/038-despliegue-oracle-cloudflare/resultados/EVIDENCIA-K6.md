# Evidencia de las pruebas k6 de SIGEP

**La prueba no usó 18 000 VUs.** Usó 600 VUs como máximo. La cifra de 18 000–19 800 son *personas estimadas* con un modelo: cada persona hace un recorrido cada 90 s, así que 200 recorridos/s × 90 ≈ 18 000 y 220 recorridos/s × 90 = 19 800.

Hay dos pruebas distintas: **A**, de capacidad, en una laptop; y **B**, ligera, contra el servidor desplegado. Los resultados de A no se pueden atribuir al servidor.

## Prueba A: capacidad en local (1 de diciembre de 2026)

**1. Script.** `tests/k6/perfiles.js` (perfil `capacidad`), con `tests/k6/api.js` y `tests/k6/resumen-capacidad.js`. Cada recorrido hace 3 lecturas con sesión iniciada: perfil, opciones y listado de solicitudes.

**2. Comando.** Desde `server/`:

```
npm run test:api:capacidad        # node ../tests/ejecutar.js capacidad --replicas 4
```

Ese comando levantó el entorno y ejecutó k6 así (rutas locales abreviadas):

```
docker run --rm --network sigep-pruebas-cap031-4r-despues_default -e K6_NO_USAGE_REPORT=true \
  -v <repo>/tests/k6:/scripts:ro -v <carpeta-de-la-corrida>:/corrida grafana/k6:2.4.0 run /scripts/perfiles.js \
  -e BASE_URL=http://entrada -e PERFIL=capacidad -e CUENTAS_K6_FILE=/corrida/cuentas-carga.tsv \
  -e SIGEP_CAPACIDAD_VUS=600 -e RESUMEN_JSON=/corrida/resumen-capacidad.json -e DEFINITIVA=0 \
  -e REPLICAS=4 -e PROCESOS=1 -e CPUS=8 -e MEMORIA_GIB=7.7
```

**3. Ramp-up.** Ejecutor `ramping-arrival-rate`, que fija recorridos por segundo, no usuarios. Escalones de 40, 80, 120, 160, 200 y 220 recorridos/s, cada uno con 5 s de transición y 2 min de meseta; después, 10 min sostenidos a 220/s. Total: 22 min 30 s.

**4. Resultado.** Salida completa y resumen JSON en `specs/031-escalabilidad-capacidad/resultados/`: `k6-capacidad-4replicas-OPTIMIZADO.txt` y `resumen-capacidad-cap031-4r-despues.json`.

| Fase | Recorridos/s logrados | Personas estimadas | p95 (ms) | Errores |
|---|---:|---:|---:|---:|
| 40/s | 40 | 3 600 | 34,4 | 0 % |
| 80/s | 80 | 7 200 | 120,5 | 0 % |
| 120/s | 120 | 10 800 | 48,7 | 0 % |
| 160/s | 160 | 14 400 | 85,2 | 0 % |
| 200/s | 200 | 17 999 | 163,2 | 0 % |
| 220/s | 220 | 19 800 | 108,6 | 0 % |
| Sostenida, 10 min a 220/s | 220 | 19 800 | 126,3 | 0 % |

**5. Métricas.**

| Métrica | Valor |
|---|---|
| `vus_max` | 600 |
| `vus` | Máximo de 271 activos a la vez, según el progreso registrado por k6 |
| `iterations` | 233 936 |
| `http_reqs` | 702 408, **calculado**: 233 936 × 3 lecturas + 600 logins. El resumen no guardó este contador |
| `http_req_failed` | 0 % en todas las fases medidas |
| p95 | 126,3 ms en la fase sostenida; 163,2 ms en la peor fase |
| p99 | **No disponible**: el script no lo calculaba y no se puede recuperar |

**6. Tiempo con 18 000 VUs simultáneos.** Ninguno: nunca hubo 18 000 VUs. Lo que se sostuvo 10 minutos fueron 220 recorridos/s (unas 660 peticiones/s).

**7. Equipo.** Intel Core i5-10210U (4 núcleos, 8 hilos), 15,8 GB de RAM utilizables, Windows 11. Docker disponía de 8 CPU y 7,7 GiB.

**8. Backend y base de datos.** Sí, todo estaba en la misma laptop, en Docker: k6, Nginx, 4 réplicas de la API, PgBouncer, Redis y PostgreSQL 18 con 20 000 cuentas sintéticas. No hubo latencia de red real y k6 compartió CPU con el sistema, por lo que el propio informe marca la prueba como «orientativa».

**9. Versión.** El commit es `98aaabf3b`, creado a las 23:45, ocho minutos después de terminar la prueba (23:37). Se ejecutó con los cambios aún sin confirmar y la salida no registró un hash, así que la coincidencia exacta no se puede demostrar.

## Prueba B: servidor desplegado (14 de diciembre de 2026, 08:25–08:30)

**Entorno.** AWS EC2 `t8i.small` (2 GiB de RAM), con 1 réplica de la API, publicado con Cloudflare Quick Tunnel, según la documentación del despliegue (spec 038). k6 2.4.0 se ejecutó desde la laptop, por Internet. Falta anotar el commit desplegado.

**Script y comando.** `tests/k6/desplegado.js`. Solo lecturas públicas: la ruta de salud (API y PostgreSQL) y la portada.

```
k6 run --quiet -e BASE_URL=https://<url-del-servidor> -e RESUMEN_JSON=k6-desplegado.json tests/k6/desplegado.js
```

**Resultado.** Salida en `k6-desplegado.txt` y JSON completo en `k6-desplegado.json`, en esta carpeta.

| Escalón | Duración | Peticiones | p95 (ms) | p99 (ms) | Fallos |
|---|---:|---:|---:|---:|---:|
| API, 5/s | 30 s | 151 | 163,0 | 193,9 | 0 % |
| API, 10/s | 30 s | 301 | 161,2 | 193,1 | 0 % |
| API, 15/s | 60 s | 901 | 160,9 | 177,1 | 0 % |
| API, 30/s | 30 s | 900 | 158,3 | 177,8 | 28,89 % (260 respuestas 429) |
| Portada, 2/s | 30 s | 60 | 214,6 | 438,5 | 0 % |
| Portada, 5/s | 30 s | 151 | 174,1 | 211,5 | 0 % |
| Portada, 10/s | 30 s | 300 | 180,2 | 190,4 | 0 % |

Totales: `vus_max` 50, `vus` 5 activos como máximo, `iterations` 2 764, `http_reqs` 2 764, `http_req_failed` 9,41 %, p95 166,1 ms, p99 192,9 ms.

Los fallos son rechazos del límite de Nginx (20 peticiones/s por IP, ráfaga de 40), no caídas. A 30/s durante 30 s sobran 300 peticiones; menos las 40 de ráfaga, quedan exactamente 260.

## Qué demuestra cada prueba

- **A demuestra** que, en esa laptop y con 4 réplicas, el sistema sostuvo 220 recorridos/s durante 10 min con p95 de 126 ms y 0 % de errores. Si cada persona hace un recorrido cada 90 s, equivale a unas 19 800 personas activas.
- **A no demuestra** 18 000 usuarios o conexiones simultáneas, inicios de sesión masivos, subida de documentos, pagos ni la capacidad del servidor desplegado.
- **B demuestra** que el servidor desplegado atiende 15 peticiones/s a la ruta de salud y 10/s a la portada sin errores, con p95 inferior a 220 ms.
- **B no demuestra** la capacidad máxima del servidor: el límite de Nginx actúa antes, y no se probaron recorridos con sesión iniciada.
