# Guía: medición de capacidad distribuida desde GitHub Actions

> ⚠️ **Úsala solo contra servidores propios y autorizados.** Esta ejecución simula hasta 20 000 personas. Dirigirla a un servidor de terceros es un ataque de denegación de servicio, y dirigirla a producción en uso interrumpe el servicio a estudiantes y personal. El flujo bloquea `unsch.edu.pe` y sus subdominios, exige HTTPS, confirmación escrita y, para el perfil capacidad, la aprobación de un revisor. Aun así, la responsabilidad es de quien la lanza y de quien la aprueba.

## 1. Requisitos

- Repositorio **público** en GitHub: los ejecutores estándar son gratuitos. En un repositorio privado, una medición completa consume unos `generadores × 35` minutos de la cuota gratuita (≈ 140 min con 4); comprueba que no la superas.
- Un **servidor de pruebas** propio, que no sea producción en uso:
  - con SIGEP desplegado como en `deploy/`;
  - base, Redis y cuentas propios;
  - accesible desde Internet por **HTTPS con un certificado válido** (Let's Encrypt es gratuito).
- Permiso de administración del repositorio para crear el secreto, la variable y el entorno protegido.

## 2. Generar la semilla

En un equipo de confianza:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Copia el valor directamente a los dos destinos del paso 3. No lo pegues en issues, chats, commits ni archivos del repositorio.

## 3. Guardar la semilla

1. **GitHub**: *Settings → Secrets and variables → Actions → New repository secret*, con nombre `SIGEP_CARGA_SEMILLA`.
2. **Servidor de pruebas**: en `deploy/.env.servidor-pruebas`, que no se versiona:

   ```bash
   cd deploy
   cp .env.prod.example .env.servidor-pruebas && cat .env.servidor-pruebas.example >> .env.servidor-pruebas
   node generar-secretos.js   # o completa a mano POSTGRES_PASSWORD, SIGEP_JWT_SECRET, etc.
   # Edita .env.servidor-pruebas: SIGEP_CARGA_SEMILLA=<la semilla> y SIGEP_ORIGEN_PUBLICO=https://<tu dominio de pruebas>
   ```

   `docker-compose.servidor-pruebas.yml` activa `SIGEP_SERVIDOR_PRUEBAS=1`, aplica `SIGEP_LOGIN_LIMITE` (1000 por defecto) y pasa la semilla a la API.

**Rotación**:

1. Genera una semilla nueva y actualiza ambos sitios.
2. En el servidor de pruebas, ejecuta `--rollback-derivadas` y vuelve a sembrar (paso 4).

Si los dos sitios no coinciden, la preparación falla con 401.

## 4. Preparar el servidor de pruebas

```bash
cd deploy
docker compose --env-file .env.servidor-pruebas -f docker-compose.prod.yml -f docker-compose.servidor-pruebas.yml up -d --build --wait
docker compose --env-file .env.servidor-pruebas -f docker-compose.prod.yml -f docker-compose.servidor-pruebas.yml exec api \
  node scripts/sembrar-carga.js --derivadas --count 20000
```

Para borrar las cuentas derivadas, por ejemplo al rotar la semilla: `… exec api node scripts/sembrar-carga.js --rollback-derivadas`.

- La siembra imprime una línea JSON sin datos sensibles.
  - Crea el programa «Maestría sintética de carga SIGEP» y, por cuenta, una matrícula, una solicitud en borrador, 3 validaciones e historial.
  - Usa coste bcrypt 8 (`SIGEP_CARGA_BCRYPT_COSTO`) y todos los núcleos: 20 000 cuentas en ~3 min con 8 núcleos.
  - Si se repite, no cambia nada (`ya_sembradas`). Con otra semilla, se rechaza.
- Al arrancar, la API registra `servidor_de_pruebas_activo`. **Nunca** uses `docker-compose.servidor-pruebas.yml` en producción.
- Con esa capa, Nginx usa el mismo `nginx.conf` de producción con el `limit_req` de `/api/` elevado (5000 r/s, ráfaga de 10 000), porque los generadores salen de pocas IP. El archivo de producción no cambia.

## 5. Configurar GitHub una vez

1. *Settings → Environments → New environment* `capacidad-distribuida` → *Required reviewers*: una o más personas responsables.
2. Opcional: *Settings → Secrets and variables → Actions → Variables* → `SIGEP_DOMINIOS_PRODUCCION`, con otros dominios de producción separados por comas. `unsch.edu.pe` y sus subdominios se bloquean siempre.

## 6. Lanzar

*Actions → Capacidad distribuida → Run workflow*:

| Entrada | Qué poner |
|---|---|
| `base_url` | `https://pruebas.tu-dominio/api/sigep` con la capa del servidor de pruebas (Nginx de producción), o `https://…/api` si la API se publica sin prefijo |
| `generadores` | 4 (1–5) |
| `perfil` | `humo` primero; `capacidad` solo cuando humo salga bien |
| `meta_por_segundo` | 220 |
| `confirmacion` | El dominio exacto de `base_url`, por ejemplo `pruebas.tu-dominio` |
| `entorno_de_pruebas` | Solo si el servidor de pruebas está en un subdominio de `unsch.edu.pe` |

Con el perfil capacidad, la ejecución espera en *Review deployments* hasta que un revisor la apruebe. Después, los generadores arrancan y empiezan a medir todos a la vez, unos 6 minutos más tarde. La medición completa dura unos 35 minutos.

## 7. Leer el resultado

El resumen aparece en la página de la ejecución (*Summary*) y en el artefacto `resumen-distribuido`, en JSON y Markdown.

| Estado | Significado |
|---|---|
| **DEFINITIVA (generador separado)** | Todos los generadores midieron a la vez con latencia de red aceptable. Es el resultado válido para CE-001 de la spec 031. |
| **INCOMPLETA** | Algún generador falló, llegó tarde o faltan fases. No se concluye nada; revisa los registros del generador indicado. |
| **NO CONCLUYENTE (red)** | La latencia base de algún generador supera 250 ms: la red consume la mitad del presupuesto de 500 ms. Mide desde más cerca o acepta la conclusión solo como orientativa. |

Lectura por fase: es la misma que en `specs/031-escalabilidad-capacidad/quickstart.md`. Además:

| Señal | Interpretación |
|---|---|
| p95 alto y su cota (`mín–máx`) estrecha | Todos los generadores ven lo mismo: el límite está en SIGEP o en su red. |
| Un generador con iniciados mucho menores que el resto | Ese generador se quedó sin CPU o usuarios virtuales: no es un límite de SIGEP. |
| p95 ≈ latencia base y no sube con la carga | SIGEP va sobrado; el tiempo es casi todo red. |
| 401 en la preparación | La semilla del servidor y la del secreto no coinciden, o faltan cuentas sembradas. |
| 429 en la preparación | Falta `SIGEP_SERVIDOR_PRUEBAS=1` con `SIGEP_LOGIN_LIMITE`, o actúa el `limit_req` de Nginx. |

**Equivalencia**: personas = recorridos/s logrados × 90. Mide rendimiento sostenido con sesiones reutilizadas; no demuestra 20 000 conexiones simultáneas ni el pico de inicios de sesión.

## 8. Comprobar el mecanismo en local (sin GitHub)

Con Docker Desktop libre (sin otras pruebas que usen los puertos 55432 y 18000):

```powershell
cd server
npm run test:api:segmentos
```

Resultado esperado:

- dos segmentos medidos a la vez durante unos 3 minutos;
- el resumen combinado;
- «✔ La suma de los segmentos equivale a la carga total en todas las fases».

## Escenarios de validación

| Escenario | Cómo | Esperado |
|---|---|---|
| Confirmación incorrecta | Lanzar con `confirmacion` distinta del host | `validar` falla; no hay aprobación ni carga |
| Dominio de producción | `base_url` en `*.unsch.edu.pe` sin `entorno_de_pruebas` | `validar` falla |
| HTTP | `base_url` con `http://` | `validar` falla |
| Humo | 2 generadores, perfil humo, servidor propio | Resumen DEFINITIVA con la fase `humo`, sin aprobación |
| Capacidad | 4 generadores, 220/s | Espera aprobación; resumen por escalón en menos de 45 min |
| Fugas | Revisar el registro y los artefactos de la primera ejecución real | Ni la semilla, contraseñas, cookies, tokens ni correos |
| Simulación local | `npm run test:api:segmentos` | La suma de segmentos coincide con la carga total |

## Registro de evidencias

| Comprobación | Fecha | Resultado |
|---|---|---|
| T001: `probar-todo.ps1` antes de implementar | 2026-12-02 | 5 [OK]: Jest server 25 suites (164 correctas, 1 omitida), Jest client 26 (107), Newman, k6 humo (p95 25,6 ms) y limitador |
| T014: siembra de 20 000 cuentas derivadas (CE-008) | 2026-12-02 | 186 s con 8 núcleos y coste bcrypt 8, con la pila de producción local en marcha a la vez; repetirla devuelve `ya_sembradas` sin cambios |
| T013/T023: Compose del servidor de pruebas | 2026-12-02 | `docker compose config` correcto con y sin la capa; `SIGEP_SERVIDOR_PRUEBAS` no aparece sin ella; `nginx -t` correcto sobre el `nginx.conf` de producción con el `limit_req` elevado; validación añadida a `produccion.yml` |
| T023: `actionlint` 1.7.7 | 2026-12-02 | Sin errores en los 4 workflows (se corrigió un `ls \| grep` previo de `produccion.yml`) |
| T025: `npm run test:api:segmentos` (2 segmentos, CE-007) | 2026-12-02 | Aprobada en 7,3 min (con construcción de imágenes): DEFINITIVA, 7 fases CUMPLE, suma de segmentos = carga total en todas las fases (diferencia 0), 0 % errores |
| T025: `--segmentos 4` (CE-003) | 2026-12-02 | Aprobada en 4,7 min: 4 generadores con 575 recorridos cada uno; suma = carga total en las 7 fases (diferencia 0) |
| T028: `npm test` en `server/` | 2026-12-02 | 29 suites, 206 correctas y 1 omitida; cobertura de sentencias 86,8 % |
| T028: `probar-todo.ps1` final | 2026-12-02 | 5 [OK]: Jest server 29/206, Jest client 26/107, Newman, k6 humo (p95 23,9 ms) y k6 limitador |
| T029: revisión del diff y constitución v1.4.0 | 2026-12-02 | Sin secretos, `.env`, TSV ni semillas reales; `nginx.conf`, Compose de producción, `.env.prod.example` y esquema Prisma sin cambios; sin migraciones; limitador de login de producción (10) intacto salvo con `SIGEP_SERVIDOR_PRUEBAS=1`, que solo pasa la capa del servidor de pruebas; ninguna carga en push ni en PR; solo herramientas gratuitas (k6, actionlint MIT). Conforme |
| `probar-todo.ps1` antes del commit | 2026-12-02 | 5 [OK]: Jest server 29/206 (1 omitida), Jest client 26/107, Newman, k6 humo (p95 30,1 ms) y k6 limitador |
| T027: humo real con 2 generadores | Pendiente | Requiere un servidor de pruebas propio con HTTPS, el secreto y el entorno protegido configurados por el usuario |
| T030: medición definitiva (4 × 220/s) | Pendiente | Requiere el servidor de pruebas y la aprobación del usuario; cerrará CE-001/T062 de la spec 031 |
