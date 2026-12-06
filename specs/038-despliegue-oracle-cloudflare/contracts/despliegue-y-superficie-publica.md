# Contratos operativos y superficie pública

## Puertos y exposición

| Servicio | Ruta/destino de túnel | Ingreso público directo a VM | Resultado esperado |
|---|---|---:|---|
| Portal | Hostname público → Nginx HTTP interno | No se abre 80/443 | Portal HTTPS disponible a través de Cloudflare |
| API de salud | URL pública vigente `/api/sigep/salud` → ruta interna `/api/salud` | No se expone API directamente | HTTP 200 y estado de base disponible |
| PostgreSQL | Red interna de Compose | TCP 5432 bloqueado | Sin respuesta desde Internet |
| Redis | Red interna de Compose | TCP 6379 bloqueado | Sin respuesta desde Internet |
| SSH | Host de VM, puerto configurado | Solo CIDR administrativo por clave | Rechazo desde otros orígenes |
| Métricas/API docs/Grafana | Ninguna ruta de túnel | Ningún puerto público | `/metrics`, `/api-docs` y ruta de Grafana no disponibles públicamente |

Nginx sigue siendo el router del portal/API dentro de Compose. `cloudflared` solo recibe las rutas/hostname configurados por la institución. La seguridad perimetral debe coincidir en UFW y Oracle Security List/NSG. No usar el túnel para publicar SSH, PostgreSQL o Redis.

## Configuración requerida

| Variable o dato | Fuente | Sensibilidad | Regla |
|---|---|---|---|
| `SIGEP_ORIGEN_PUBLICO` | Administrador del hostname | Pública | URL HTTPS del portal estable |
| `TUNNEL_TOKEN` | Panel/API de Cloudflare de la UNSCH | Secreto | Solo `deploy/.env.prod` o GitHub Secrets; nunca plantilla, log o argumento visible |
| Claves DB/JWT/Redis/semilla | Generación local o responsables | Secreto | Solo archivo protegido o GitHub Secrets; no conservar cuentas demo de producción |
| CIDR SSH | Responsable de red UNSCH | Pública/restricción | Debe definirse antes del firewall; no usar `0.0.0.0/0` |
| Destino de respaldo remoto | Responsable de datos UNSCH | Puede incluir credencial | Destino separado del host y sin costo no aprobado; credencial protegida |
| Recursos/tags de imágenes | Mantenedor del despliegue | Pública | Versiones fijas; manifiesto ARM64 y digest revisados |

La URL de Quick Tunnel se genera al inicio y no se trata como valor estable de configuración ni como destino de credenciales institucionales.

## Contrato de comandos

### `deploy/desplegar.sh`

- Sin argumentos: valida instalación inicial y despliega la referencia configurada.
- Modo de actualización: obtiene la referencia aprobada (por defecto rama protegida o SHA explícito), construye, levanta, ejecuta `prisma migrate deploy`, espera salud y ejecuta verificaciones.
- Éxito: código 0 y resumen sanitizado de referencia/migración/salud.
- Error: código distinto de 0, etapa y diagnóstico sanitizados; no destruye volúmenes ni borra respaldos.
- Requisito: no imprime valores de entorno ni acepta credenciales como argumentos CLI.

### `deploy/verificar.js <URL_PUBLICA>`

- Verifica raíz y pantalla de acceso; salud (`/api/salud` en la ruta pública acordada); rutas sensibles `/metrics`, `/api-docs` y Grafana deben devolver rechazo/no encontrado, sin redirección a contenido privado.
- Resultado: lista comprobaciones, HTTP status y código 0 solo si todas pasan. Nunca recibe password real por argumentos.

### k6 humo público

- Entrada: URL pública y perfil pequeño de corta duración; sin cuentas reales ni generación de pagos/documentos.
- Salida: resumen con fecha, versión, hardware/configuración y métricas; no contiene tokens/cookies ni presenta medición como benchmark de 15k–20k.

## Respaldo y restauración

La tarea diaria crea `pg_dump` y mantiene una copia operacional local de rotación de siete días. Una copia institucional en ubicación independiente del host y el acceso de escritura/lectura los proporciona la UNSCH antes del despliegue. El ensayo de restauración importa una copia en un PostgreSQL aislado, valida esquema/conteos de control y deja evidencia con checksum/identificador no sensible. Nunca restaurar sobre la base productiva durante un ensayo.

## CI y workflow opcional

El workflow obligatorio de validación ejecuta Compose config/build, revisa que no existan `latest`, comprueba manifests multi-arch/ARM64, valida reglas de puertos/secretos, health y respaldo temporal. Un workflow SSH manual es opcional, usa `environment: produccion`, requiere reglas de aprobación configuradas por el administrador GitHub y consume solo GitHub Secrets. Un check de aprobación no es equivalente a una aprobación ya configurada: la ausencia del environment aprobado bloquea ese modo.
