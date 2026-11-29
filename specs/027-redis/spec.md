# Especificación de funcionalidad: Estado de identidad compartido con Redis

**Rama de funcionalidad**: `026-pruebas-api` (implementado junto con las pruebas de API para verificarlo con ellas)
**Creada**: 2026-11-29
**Estado**: Implementado, pendiente de verificación local

**Entrada**: "Integrar Redis en SIGEP antes del despliegue, sin que la API dependa de él para funcionar."

## Contexto

El limitador de intentos de login y la lista de sesiones revocadas vivían en memoria del proceso (`Map`). Con más de una instancia de la API, cada una tendría su propio contador y su propia lista: un atacante repartiría intentos entre instancias y un cierre de sesión no se respetaría en las demás.

## Historias de usuario

### HU1: Limitador de login compartido (P1)
Como responsable de seguridad, quiero que los intentos de login por IP se cuenten en Redis, para que el límite valga para todas las instancias de la API.

**Aceptación**: con `REDIS_URL` definida, 10 intentos por IP en 60 s se permiten y el undécimo recibe 429, aunque las peticiones lleguen a instancias distintas. La ventana empieza en el primer intento y no se extiende.

### HU2: Cierre de sesión respetado en todas las instancias (P1)
Como estudiante, quiero que al cerrar sesión mi token quede invalidado en toda la API.

**Aceptación**: tras `POST /api/auth/logout`, el `jti` queda en Redis con caducidad igual a la del token, y cualquier instancia responde 401 con esa cookie.

### HU3: Degradación controlada (P1)
Como operador, quiero que la API siga funcionando si Redis no está disponible.

**Aceptación**: sin `REDIS_URL` se usa memoria como antes. Si Redis cae, la API usa memoria al instante sin bloquear peticiones, registra un único aviso JSON `redis_no_disponible` y vuelve a Redis cuando se recupera.

## Requisitos funcionales

- **RF-001**: `REDIS_URL` opcional (`redis://` o `rediss://`); cualquier otro esquema impide iniciar la API.
- **RF-002**: Claves con prefijo `sigep:`: `sigep:login:<ip>` (contador con expiración de 60 s desde el primer intento) y `sigep:revocada:<jti>` (expira al vencer el token).
- **RF-003**: El límite sigue gobernado por `SIGEP_LOGIN_LIMITE` (spec 026); el comportamiento observable no cambia: 429 en el intento posterior al límite.
- **RF-004**: Sin cola de comandos offline: un fallo de Redis no debe retrasar las respuestas.
- **RF-005**: `server/docker-compose.test.yml` incluye un servicio `redis` sin persistencia, con health check, del que depende `api`.
- **RF-006**: Pruebas Jest del almacén en memoria, en Redis (cliente simulado) y del respaldo ante fallo.
- **RF-007**: Sin datos personales en Redis: solo IP como clave del contador y `jti` aleatorio.

## Fuera de alcance
Caché del catálogo, sesiones completas en Redis, colas (se evaluará SQS) y Redis gestionado en la nube.

## Criterios de éxito
- **CE-001**: `npm test` pasa, incluidas las 8 pruebas de `almacen-efimero.test.js`.
- **CE-002**: `npm run test:api:limitador` obtiene 429 en el undécimo intento con la API usando Redis.
- **CE-003**: `npm run test:api:newman` pasa (login y logout funcionan con Redis).
- **CE-004**: Con Redis detenido, la API sigue respondiendo y registra un solo aviso `redis_no_disponible`.
