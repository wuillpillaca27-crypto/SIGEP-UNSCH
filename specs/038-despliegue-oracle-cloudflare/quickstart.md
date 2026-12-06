# Quickstart de validación: despliegue Oracle A1 y Cloudflare

Este quickstart describe las comprobaciones que debe completar la implementación de la spec. No aprovisiona recursos ni contiene secretos reales. Ejecutar pruebas locales antes de conectar un hostname público.

## Prerrequisitos

- Docker Engine/Desktop y Docker Compose funcionales para la validación local.
- Node.js compatible con `deploy/generar-secretos.js` y herramientas del repositorio.
- Para despliegue real: tenancy elegible con A1 disponible, Ubuntu LTS ARM64, acceso SSH por clave desde CIDR autorizado y cuota confirmada.
- Para dominio estable: dominio controlado por la UNSCH en Cloudflare y túnel nombrado configurado. Para respaldo durable: destino institucional separado de la VM entregado al operador.

## Validación local de Compose

Desde `deploy/`, usar una configuración temporal basada en `.env.prod.example`, completada con secretos efímeros locales; no copiar valores a Git ni a la terminal compartida. Confirmar que la configuración se renderiza y que todas las imágenes tienen versión explícita:

```bash
TUNNEL_TOKEN=token-de-prueba-no-valido docker compose --env-file .env.prod.example -f docker-compose.prod.yml config --quiet
TUNNEL_TOKEN=token-de-prueba-no-valido docker compose --env-file .env.prod.example -f docker-compose.prod.yml config --images
```

La validación definitiva debe proveer un token ficticio solo a la prueba aislada si Compose lo exige; nunca una credencial de Cloudflare productiva. En CI se genera un `.env` temporal fuera del workspace y se elimina al terminar.

Comprobar manifiestos ARM64 para cada imagen externa fijada y builds locales de API, portal y PgBouncer. Si no hay host ARM64 disponible, validar manifest list y usar construcción multiplataforma/emulación, registrando la limitación.

## Validación del stack

Generar una configuración local con `node generar-secretos.js` y levantar el compose de producción sin activar un túnel productivo. El perfil local debe conservar puertos solo loopback o los valores de pruebas ya usados por el repositorio; no replicar aperturas públicas del servidor. Esperar health checks y ejecutar:

```bash
node verificar.js http://localhost:8080
docker compose --env-file .env.prod -f docker-compose.prod.yml ps
```

Resultado esperado: portal y salud responden; `/metrics`, `/api-docs`, Grafana y cuentas demo no están disponibles desde el front público. Revisar logs sanitizados, estado de PostgreSQL/Redis/PgBouncer y consumo de memoria.

## Migración y despliegue

En la VM real, guardar `.env.prod` con permisos restrictivos y agregar el token solo desde la configuración segura de Cloudflare. Confirmar DNS/hostname, CIDR SSH, reglas OCI y UFW antes de iniciar el túnel. Ejecutar `deploy/desplegar.sh`; debe completar build, Compose up, `prisma migrate deploy`, health checks y verificación final o salir con error en la etapa fallida.

Quick Tunnel se valida únicamente como demo; anotar la URL asignada, cerrar el túnel al terminar y no usarla para cuentas, datos ni operación institucional estable.

## Respaldo y restauración

1. Confirmar un nuevo dump con `pg_dump` y comprobar que su tamaño/checksum no está vacío.
2. Copiarlo al almacenamiento institucional separado y confirmar la copia íntegra.
3. Crear PostgreSQL aislado sin datos de producción, restaurar el dump y validar consultas de control.
4. Registrar fecha, identificador/checksum, resultado y tiempo observado; no registrar datos personales.
5. Confirmar política de siete días en las copias operativas. No borrar volúmenes para “probar” una restauración.

## URL pública y k6 de humo

Con una instancia autorizada y dominio estable:

```bash
node deploy/verificar.js https://<hostname-institucional>
```

Ejecutar el perfil k6 de humo público ya existente o agregado por la implementación, con concurrencia baja y duración breve. Registrar fecha, tamaño A1, límites de Compose, versión y resultado. No correr carga/estrés/capacidad contra producción y no extrapolar de esta corrida al resultado histórico de 15 000–20 000 personas medido en otro hardware.

Resultado de seguridad esperado: HTTPS portal/salud accesibles; `/metrics`, `/api-docs` y Grafana rechazados; escaneo desde un origen no administrativo no alcanza 80, 443, 5432 ni 6379 directamente y SSH no responde fuera del CIDR autorizado.

## CI y criterios de cierre

- Ejecutar la validación Compose/build/ARM64 y la suite existente de Jest/Newman/k6 que aplique.
- Confirmar prueba de respaldo inmediato y ensayo de restauración aislado.
- `probar-todo.ps1`: cinco `[OK]`.
- `verificar-sdd.ps1`: cero pendientes.
- Adjuntar evidencia del servidor real separada del resultado de CI/local; si el destino de respaldo, CIDR, tenancy o dominio aún no fue entregado, registrar el bloqueo y no afirmar que existe un despliegue público productivo.
