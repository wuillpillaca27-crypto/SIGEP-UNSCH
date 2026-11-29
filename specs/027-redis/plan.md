# Plan de implementación: Redis para el estado de identidad

**Especificación**: [spec.md](spec.md)

## Decisiones
1. **Módulo `server/src/almacen-efimero.js`** con la interfaz `registrarIntento`, `revocar`, `estaRevocada`, `cerrar` y dos implementaciones: memoria (comportamiento anterior, incluido el tope de 4096 IP) y Redis.
2. **Cliente oficial `redis` (node-redis)**, cargado solo si hay `REDIS_URL`; `disableOfflineQueue: true` y manejador de `error` para que una caída no detenga el proceso.
3. **Respaldo en memoria** ante cualquier error de Redis, con un único aviso JSON por caída.
4. **`registrarIdentidad(app, prisma, secreto, almacen)`** recibe el almacén (inyectable en pruebas); el contador se incrementa y luego se compara con el límite.
5. **Docker**: servicio `redis:8-alpine` sin persistencia en el Compose de pruebas; `api` depende de él con `REDIS_URL=redis://redis:6379`.

## Conformidad constitucional
- [x] Redis es de código abierto y se ejecuta en Docker en local.
- [x] Sin secretos versionados: `REDIS_URL` es configuración.
- [x] Verificado en GitHub Actions: las corridas de Newman y k6 de la spec 026 usan la API con Redis.
- [x] Observabilidad: el fallo de Redis se registra como evento JSON.
- [x] Dependencia nueva justificada: `redis` (cliente oficial).
