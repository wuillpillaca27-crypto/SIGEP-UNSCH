# Implementation Plan: Módulo de Medios de Pago de SIGEP-UNSCH

**Branch**: `036-medios-pago` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

**Input**: Aclaraciones de `specs/036-medios-pago/spec.md` y decisiones técnicas en “Insumos para el plan”.

## Summary

Integrar pagos institucionales a las solicitudes: el estudiante registra operación y comprobante antes de presentar; Tesorería revisa; solo una aprobación permite presentar a revisión. El diseño amplía PostgreSQL con una migración versionada, reutiliza autenticación, auditoría, notificaciones y almacenamiento privado actuales, y añade pantallas separadas por rol. No hay confirmación automática ni llamadas a billeteras o bancos. Se publican montos y medios solo con configuración institucional válida.

## Technical Context

**Language/Version**: Node.js 24 para servidor; TypeScript 5 / JavaScript para cliente.
**Primary Dependencies**: Express 5.3.0, Prisma 7.8.0 con `@prisma/adapter-pg` y `pg`, Next.js 16.4.3, React 19.3.0, Jest 30.5.2. Reutilizar dependencias instaladas.
**Storage**: PostgreSQL y directorio privado `SIGEP_UPLOAD_DIR` (por defecto `uploads/documentos`) para comprobantes y QR. No crear otro volumen.
**Testing**: Jest con cobertura en server/client, contrato Postman generado desde OpenAPI, verificaciones integrales y build de client. El servidor no tiene script de build; usar sus suites Jest y `node --check` para los archivos JavaScript cambiados.
**Target Platform**: Aplicación web institucional y API, ejecutadas con el entorno Docker existente.
**Project Type**: Aplicación web cliente-servidor existente en monorepo.
**Performance Goals**: No introducir regresiones en recorridos existentes (p95 < 500 ms y errores < 1% en el perfil de capacidad Spec 031). Se mide lectura y transición; transferencia de comprobantes no entra en esa cota. 220 recorridos/s es objetivo compartido de sistema, no garantía nueva de este módulo.
**Constraints**: Migración aditiva, preservación de datos, nunca `db push`; importe solo del servidor; comprobantes validados por contenido y protegidos por titularidad; Tesorería no obtiene administración general; sin proveedores externos ni datos oficiales ficticios.
**Scale/Scope**: Una institución, cuatro modalidades, configuración institucional por modalidad, varios intentos de pago por solicitud y un pago aprobado requerido para presentar. Listados paginados y archivos de hasta 10 MB. No se atribuye capacidad independiente del servicio.

## Verificación de conformidad con la constitución v1.4.0

*Gate previo a investigación; repetir tras el diseño.*

- [x] Especificación aclarada; alcance limitado a pagos, configuración y compuerta de presentación.
- [x] Se reutilizan herramientas y servicios existentes; no hay costos ni dependencias nuevas.
- [x] No se agrega infraestructura; servicio y volumen actuales corren localmente con Docker.
- [x] No se versionan secretos ni `.env`; fixtures sintéticos no se presentan como datos oficiales.
- [x] Se reutiliza CI actual para pruebas de cliente/servidor y verificaciones contractuales/SDD; no se agrega infraestructura fuera de CI.
- [x] Rutas nuevas heredan métricas/logs globales por patrón parametrizado; no registran DNI, operación, contenido ni rutas privadas.
- [x] Se definen titularidad, permisos, archivos privados, acceso por teclado/móvil, Jest y cobertura.
- [x] Toda alteración de esquema usa migración versionada; no cambia stack ni dependencias.

## Phase 0: Research

Las decisiones y alternativas se documentan en [research.md](research.md). `ConfiguracionTramite.costos` es texto normativo, no un importe inequívoco; se agregará un importe decimal estructurado. El enum de rol distingue a Tesorería de los permisos académicos. La auditoría de pago conserva la FK existente al expediente.

## Phase 1: Design & Contracts

- **Modelo**: [data-model.md](data-model.md) define Pago, HistorialPago, ConfiguracionMedioPago, importe de ConfiguracionTramite, relaciones, restricciones y transiciones.
- **Contrato**: [contracts/pagos-api.md](contracts/pagos-api.md) define lectura/registro, comprobantes, revisión, reportes y configuración.
- **Guía de validación**: [quickstart.md](quickstart.md) contiene migración, pruebas y recorridos con fixtures sintéticos.
- **Documentación arquitectónica antes de código**: actualizar `docs/01-analisis-de-sistema/01-actores.md`, `03-requisitos-funcionales.md`, `04-atributos-de-calidad.md`; `docs/02-arquitectura-software/componentes-arquitectonicos.md`; `docs/04-modelo-c4/Nivel3-DiagramadeComponentes.md`; y `docs/03-diseno-de-software/operacion-postgresql.md`. Reflejar el rol, módulo de pagos, compuerta de presentación y migración. No se agregan contenedores.

## Constitution Check (post-design)

- [x] El diseño deriva de la especificación y conserva contratos/identidad/flujo vigentes.
- [x] Solo usa stack y dependencias instalados y sin costo adicional.
- [x] Conserva ejecución local Docker; no incorpora infraestructura.
- [x] Comprobantes y QR quedan en volumen privado; nunca se exponen rutas físicas.
- [x] CI actual cubre ambas capas; las suites existentes incorporarán pruebas del módulo.
- [x] API hereda observabilidad global, sin valores personales en logs/metrics.
- [x] Servidor valida rol, titularidad, monto, archivo y transiciones.
- [x] Cambio de rol/campos/tablas es migración aditiva sin backfill de montos ni pérdida de datos.

## Project Structure

### Documentation

```text
specs/036-medios-pago/{spec.md,plan.md,research.md,data-model.md,quickstart.md,tasks.md}
specs/036-medios-pago/contracts/pagos-api.md
```

### Source Code

```text
server/prisma/schema.prisma
server/prisma/migrations/<timestamp>_medios_pago/migration.sql
server/src/{pagos.js,solicitudes.js,administracion.js,index.js}
server/openapi.json
client/app/services/pagos.service.ts
client/app/types/index.ts
client/app/mis-tramites/{page.tsx,nueva-solicitud/page.tsx}
client/app/grados-titulos/iniciar-solicitud/asistente.tsx
client/app/admin/{layout.tsx,configuracion/page.tsx,tesoreria/page.tsx}
client/app/components/ui/ (reutilizar)
server/src/pagos.test.js
client/app/__tests__/{mis-tramites,admin}/
tests/postman/
docs/{01-analisis-de-sistema,02-arquitectura-software,03-diseno-de-software,04-modelo-c4,05-documentacion-integral}/
```

**Structure Decision**: Monorepo cliente-servidor actual; un router nuevo autenticado y una vista `/admin/tesoreria` con autorización de backend y navegación limitada por rol. La edición de medios se reserva al administrador.

## Complexity Tracking

Sin nuevos proyectos, contenedores, servicios o dependencias. Complejidad acotada a una migración, autorización por rol y ciclo de estado propio de pagos.

## Insumos para el plan

- Backend Express 5 + Prisma 7: `server/src/pagos.js`, registro en `index.js` con middleware `autenticar`; modelos Pago, HistorialPago y ConfiguracionMedioPago; migración versionada, nunca `db push`; cambios de estado transaccionales.
- Monto basado en ConfiguracionTramite. Reutilizar almacenamiento de adjuntos de `solicitudes.js` y volumen `documentos`.
- El enum `Rol` incorpora el nuevo rol `tesoreria`; el usuario tesoreria no puede validar pagos asociados a solicitudes propias.
- Frontend Next.js 16: panel Tesorería en `/admin`; reutilizar `app/components/ui`, paleta guinda, rojo y dorado y layout actual; responsive.
- Actualizar `server/openapi.json` y Postman; `generar-coleccion.js --check` verde; `probar-todo.ps1` con cinco `[OK]` y `verificar-sdd.ps1` en cero pendientes.
- Pruebas Jest servidor y cliente según cobertura solicitada. Actualizar `docs/05-documentacion-integral`.
- No simular integraciones con billeteras ni bancos. No inventar datos oficiales; listar los que falten como pendientes de datos oficiales.
- Documentar el contrato API y cubrir con Jest registro, montos, formatos, duplicados, permisos, transiciones, notificaciones, formularios, tarjetas, estados y Tesorería.
- Actualizar documentación integral de backend, datos, seguridad, pruebas y matriz de trazabilidad.
- Integrarse a autenticación, solicitudes, auditoría, notificaciones, componentes y convenciones visuales existentes sin duplicar ni romper módulos.
