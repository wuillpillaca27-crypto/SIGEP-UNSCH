# Especificación: Despliegue público de SIGEP-UNSCH en Oracle Cloud

**Rama**: `038-despliegue-oracle-cloudflare`  
**Creada**: 2026-12-06  
**Estado**: Draft  
**Entrada**: Desplegar SIGEP públicamente en una VM Oracle Cloud Always Free Ampere A1 con Cloudflare Tunnel, manteniendo la arquitectura y el compose de producción existentes.

## Historias de usuario

### HU1 — Publicar SIGEP sin puertos de aplicación expuestos (P1)
Como administrador de infraestructura, quiero publicar el portal mediante un túnel HTTPS para que estudiantes y personal accedan desde Internet sin abrir en la VM los puertos de aplicación ni de datos.

**Aceptación**:
1. Con un túnel nombrado y dominio propio, el portal y la API de salud están disponibles por HTTPS.
2. La VM no acepta conexiones entrantes públicas por 80, 443, 5432 ni 6379; el único acceso entrante habilitado es SSH restringido a las direcciones administrativas autorizadas.
3. `/metrics`, `/api-docs` y Grafana no son accesibles desde la URL pública.
4. Un modo Quick Tunnel permite una demostración temporal y advierte que la URL cambia, deja de funcionar al parar el proceso y no ofrece disponibilidad de producción.

### HU2 — Instalar y actualizar la instancia (P1)
Como operador autorizado, quiero instalar o actualizar el sistema con un procedimiento reproducible para que las migraciones, los servicios y las comprobaciones de salud se ejecuten en orden y sin cambiar la arquitectura existente.

**Aceptación**:
1. La instalación y actualización usan la configuración de producción existente y documentan dependencias, configuración previa y recuperación ante fallos.
2. Los cambios de esquema se aplican mediante migraciones versionadas; el procedimiento no reconstruye la base mediante sincronización destructiva ni elimina volúmenes.
3. Si una migración o comprobación de salud falla, el procedimiento termina con error visible y no informa que el despliegue fue exitoso.

### HU3 — Proteger credenciales y cuentas institucionales (P1)
Como responsable de seguridad, quiero que secretos y accesos de producción permanezcan bajo control institucional para que no se filtren al repositorio ni queden credenciales demo activas.

**Aceptación**:
1. Ningún secreto de aplicación, base de datos, Redis, semilla o túnel está guardado en archivos versionados, imágenes o logs.
2. Las cuentas demo están desactivadas en producción o tienen credenciales nuevas provistas fuera del código.
3. La configuración impide publicar endpoints internos y restringe SSH tanto en el firewall de la VM como en las reglas de red de Oracle.

### HU4 — Recuperar datos y comprobar el servicio (P1)
Como operador, quiero contar con respaldos diarios y una restauración ensayada, además de verificaciones externas del portal, para detectar fallos y recuperar el servicio con datos consistentes.

**Aceptación**:
1. Se conserva una copia diaria de PostgreSQL con rotación de siete días y existe evidencia de una restauración probada.
2. La verificación pública comprueba portal, salud, respuesta de acceso/login y que las rutas internas de operación no estén expuestas.
3. La prueba de humo k6 contra la URL pública registra el resultado y la capacidad observada en el hardware A1 configurado.
4. Todo informe distingue esa medición de la demostración de 15 000 a 20 000 personas realizada en otro hardware.

## Casos límite

- Si la cuota A1 disponible en la región no permite 2 OCPU y 12 GB, o la consola indica capacidad insuficiente, no se elige automáticamente una forma pagada ni se crea una instancia fuera del perfil solicitado; se registra el bloqueo para que la institución decida.
- Si falta el token del túnel nombrado, el dominio no está activo o Cloudflare no puede establecer la conexión saliente, el portal no se declara publicado y la verificación de salud externa falla claramente.
- Si se inicia un Quick Tunnel, la URL resultante se presenta como temporal; al detenerse el túnel, la guía indica que el acceso cesa y que un nuevo túnel puede tener otro hostname.
- Si no hay espacio suficiente para respaldar, `pg_dump` termina con error o la copia no puede validarse, se alerta al operador y el respaldo fallido no se registra como satisfactorio.
- Si la restauración de prueba no valida los datos o una migración/servicio falla durante el despliegue, se detiene la secuencia y se siguen los pasos de recuperación documentados sin borrar volúmenes.
- Si un puerto interno resulta accesible públicamente o SSH acepta orígenes fuera del rango autorizado, la verificación de seguridad falla y no se considera aceptado el despliegue.
- Si una etiqueta de imagen no ofrece variante ARM64 o no puede fijarse a una versión, la actualización se bloquea antes de sustituir la instancia saludable.

## Requisitos funcionales

- **RF-001**: El despliegue MUST conservar la arquitectura actual y reutilizar `deploy/docker-compose.prod.yml`; la instancia objetivo es una VM Oracle Cloud Ampere A1 ARM64 con Ubuntu LTS, con asignación máxima de 2 OCPU y 12 GB de memoria total para Always Free.
- **RF-002**: La configuración MUST adaptar réplicas y procesos de API, pools de PostgreSQL y PgBouncer, y límites de memoria al presupuesto de CPU y RAM disponible, sin excederlo en conjunto.
- **RF-003**: Todas las imágenes usadas por el despliegue, incluidas Node, PostgreSQL, Redis, Nginx, PgBouncer, Prometheus y Grafana, MUST tener una etiqueta fija, soporte ARM64 verificado y no usar `latest`.
- **RF-004**: El modo de producción MUST publicar el portal mediante un servicio Cloudflare Tunnel con nombre y un token de túnel obtenido exclusivamente desde `deploy/.env.prod`; la conexión del túnel es saliente y los puertos 80, 443, 5432 y 6379 no se publican en la interfaz de red de la VM.
- **RF-005**: El sistema MUST documentar dos modos de publicación: túnel estable con dominio propio gestionado por Cloudflare y Quick Tunnel temporal solo para demostración. El segundo MUST comunicar que su URL es aleatoria, cambia al reiniciar el túnel y no ofrece garantía de disponibilidad.
- **RF-006**: Los secretos de JWT, base de datos, Redis, semilla y túnel MUST residir únicamente en `deploy/.env.prod` o en GitHub Secrets durante su uso automatizado; MUST quedar excluidos del control de versiones, registros y artefactos públicos.
- **RF-007**: Las cuentas demo MUST estar desactivadas en producción o contar con credenciales nuevas rotadas fuera del código fuente antes de habilitar el acceso público.
- **RF-008**: `/metrics`, `/api-docs` y Grafana MUST permanecer fuera de las rutas públicas; su uso administrativo, si está habilitado, se limita a acceso local o a un canal administrativo protegido.
- **RF-009**: La guía MUST configurar UFW y la lista de seguridad de Oracle para permitir únicamente SSH restringido y el tráfico de respuesta requerido por el túnel; MUST habilitar actualizaciones automáticas de seguridad del sistema operativo.
- **RF-010**: Las migraciones MUST aplicarse con `prisma migrate deploy`. El procedimiento de producción MUST prohibir `prisma db push` y la eliminación de volúmenes de datos.
- **RF-011**: El servicio MUST crear diariamente un respaldo PostgreSQL con `pg_dump`, conservar siete días y documentar y probar su restauración en un entorno aislado antes de depender de él para recuperación.
- **RF-012**: `deploy/desplegar.sh` MUST cubrir la primera instalación y actualizaciones: validar prerrequisitos y secretos, obtener la versión autorizada del código, construir imágenes, iniciar/actualizar servicios, aplicar migraciones y verificar salud. Cada fase fallida MUST detener el proceso con código no exitoso.
- **RF-013**: Un workflow manual de GitHub Actions MAY facilitar el despliegue por SSH; si existe, MUST exigir aprobación del entorno `produccion` y tomar credenciales solo de GitHub Secrets.
- **RF-014**: Una herramienta de verificación MUST probar la URL pública del portal, `/api/salud`, la disponibilidad esperada de la pantalla de acceso y el bloqueo público de `/metrics`, `/api-docs` y Grafana.
- **RF-015**: Una prueba k6 MUST poder ejecutarse contra la URL pública en modo humo y guardar un resultado que identifique fecha, configuración A1 y límites de la prueba; no MUST inferir con ello que se soportan 15 000–20 000 personas.
- **RF-016**: La documentación MUST guiar paso a paso la cuenta y VM de Oracle, SSH, dominio y túnel, instalación inicial, actualizaciones, respaldos, restauración, firewall y resolución de problemas; MUST registrar la capacidad observada en A1 y diferenciarla de mediciones en otro hardware.
- **RF-017**: La documentación integral y la matriz de trazabilidad MUST incluir la spec 038, sus pruebas y las decisiones operativas verificadas.
- **RF-018**: No se MUST habilitar recursos con costo, actualizar la cuenta a un plan de pago ni asumir cargos sin aprobación explícita de la institución. Si los recursos disponibles no cumplen el perfil Always Free, el despliegue se detiene y se documenta el bloqueo.
- **RF-019**: La validación local MUST conservar `probar-todo.ps1` con cinco resultados `[OK]` y `verificar-sdd.ps1` sin pendientes.

## Fuera de alcance

- Cambiar el diseño de la aplicación, dividir servicios o migrar a otra arquitectura de despliegue.
- Comprar un dominio, actualizar una cuenta Oracle a un plan pagado o contratar servicios externos.
- Afirmar que la VM A1 replica el resultado de capacidad de 15 000 a 20 000 personas demostrado en hardware diferente.
- Usar Quick Tunnel como publicación estable de producción.

## Criterios de éxito

- **CE-001**: El portal y la ruta de salud responden desde la URL pública HTTPS, mientras que las cuatro rutas administrativas/operativas verificadas no son accesibles públicamente.
- **CE-002**: Un escaneo externo confirma que ningún puerto de aplicación o base de datos indicado en RF-004 acepta conexiones entrantes directas; SSH solo es accesible desde el rango administrativo autorizado.
- **CE-003**: Una instalación y una actualización terminan con servicios saludables y migraciones aplicadas; un fallo inducido de migración o salud resulta en salida no exitosa.
- **CE-004**: Siete respaldos diarios como máximo quedan retenidos según la política y un ensayo de restauración recupera la base de datos verificable sin usar datos de producción.
- **CE-005**: La auditoría del repositorio, artefactos y logs no encuentra secretos de producción ni credenciales demo activas.
- **CE-006**: La prueba pública de humo produce un informe reproducible con fecha, configuración de recursos, resultados y límites de capacidad; no atribuye el benchmark de otro hardware a A1.
- **CE-007**: `probar-todo.ps1` muestra cinco `[OK]` y `verificar-sdd.ps1` informa cero pendientes al validar la entrega.

## Entidades clave

- **Instancia de producción**: máquina ARM64 con asignación de CPU, memoria, almacenamiento, sistema operativo y versión de imágenes documentadas.
- **Configuración de despliegue**: variables públicas y secretos requeridos, modo de túnel y límites de recursos asociados a una instalación.
- **Túnel de publicación**: conexión saliente entre la instancia y Cloudflare que publica el portal bajo un nombre estable o una URL temporal.
- **Respaldo**: volcado fechado de PostgreSQL sujeto a política de retención, con evidencia de validación y restauración.
- **Ejecución de despliegue**: registro de versión instalada, migraciones, resultado de salud y acciones de recuperación.
- **Informe de capacidad**: mediciones de humo y recursos observados en el hardware identificado, separado de resultados obtenidos en otros servidores.

## Supuestos

- La institución proporciona una cuenta Oracle elegible, acceso a su región de inicio y capacidad Always Free disponible; la cuota efectiva debe verificarse antes de crear recursos.
- Para el modo estable, la institución administra un dominio en Cloudflare y genera el túnel. El Quick Tunnel no requiere dominio pero es temporal y para demostraciones.
- El operador autorizado prepara `deploy/.env.prod` en la VM y no lo incorpora al repositorio. GitHub Secrets se usa solo si se habilita el workflow opcional.
- La copia fuera de la VM requiere un destino institucional separado que la UNSCH debe proporcionar antes del despliegue; no se incorpora almacenamiento externo que pueda generar cargos sin aprobación.
- Se conserva el compose y las aplicaciones existentes. Los cambios se limitan a adecuar la configuración operativa al hardware objetivo y exponer el servicio mediante túnel.
- Ubuntu LTS se instala con actualizaciones de seguridad habilitadas; acceso SSH utiliza claves y un conjunto explícito de IPs administrativas.
- Los resultados de k6 describen únicamente la configuración concreta en que se ejecutó la prueba. No se extrapolan a demanda máxima ni a hardware distinto.

## Referencias oficiales consultadas

- Oracle Cloud Infrastructure, [Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm): asignación Always Free equivalente a 2 OCPU y 12 GB para Ampere A1 y consideración de disponibilidad regional.
- Oracle Cloud Infrastructure, [Free Tier](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm): límites de A1 aplicables a tenencias Always Free.
- Cloudflare, [Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/): túnel temporal para prueba, URL `trycloudflare.com` cambiante, límites y ausencia de garantía de disponibilidad.
- Cloudflare, [Get started with Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/get-started/): requisitos para publicar una aplicación mediante un túnel con dominio.
