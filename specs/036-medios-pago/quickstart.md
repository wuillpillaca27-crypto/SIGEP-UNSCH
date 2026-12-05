# Guía de validación — Spec 036

## Prerrequisitos

- PostgreSQL local de desarrollo con Docker y dependencias existentes instaladas.
- Variables locales configuradas desde ejemplos existentes; no versionar `.env`.
- Usar fixtures sintéticos y rotulados. No cargar teléfonos, cuentas, CCI, QR o montos oficiales inventados.
- Los medios oficiales sin datos proporcionados permanecen no disponibles.

## Migración

1. Revisar el SQL versionado en `server/prisma/migrations/`.
2. Desde `server/`, ejecutar `npx prisma migrate deploy` y `npm run db:generate` con la configuración Prisma existente.
3. Comprobar que usuarios, solicitudes, documentos y textos actuales de costos se conservan; el monto nuevo queda nulo salvo configuración local explícita.

## Jest y cobertura

- `npm test --prefix server -- --runInBand`: registro, monto de servidor, formatos y firmas, límite, duplicados concurrentes, titularidad, rol, autovalidación, transiciones, compuerta de solicitud y efectos atómicos de historial/aviso/auditoría.
- `npm test --prefix client -- --runInBand`: formulario, tarjeta y estados; medio no disponible; navegación por rol; búsqueda, comprobante, acciones y reporte de Tesorería en vista móvil/teclado.
- Como `server/package.json` no declara un build, comprobar sintaxis de los archivos JavaScript modificados con `node --check` además de Jest. Ejecutar `npm run build --prefix client` para el build del cliente.
- Confirmar el reporte de cobertura de ambos scripts.

## Contrato y verificaciones del sistema

- `npm run test:api:coleccion:check --prefix server`: colección corresponde al OpenAPI actualizado.
- En PowerShell desde raíz: `./probar-todo.ps1` produce cinco `[OK]` y `./verificar-sdd.ps1` deja cero pendientes.

## Recorridos de aceptación

1. Estudiante elige trámite sin monto configurado: no ve pagos y presenta según flujo habitual.
2. Con importe de fixture, el estudiante no puede sustituir el monto. Medios incompletos aparecen no disponibles.
3. Estudiante crea intento, envía modalidad, operación y PDF/JPG/PNG válido; firma falsa, tipo inválido o archivo mayor a 10 MB se rechaza.
4. Operación duplicada en misma modalidad devuelve conflicto; modalidades distintas no colisionan.
5. Otro estudiante no consulta ni descarga el pago. Tesorería consulta pagos ajenos, pero no los propios.
6. Tesorería inicia revisión. Aprobación permite presentar; observación requiere motivo y reenvío del mismo pago; rechazo conserva intento y requiere pago nuevo.
7. Cada transición deja historial, notificación al estudiante y auditoría; cualquier fallo transaccional no deja cambios parciales.
8. Solo administrador edita datos de medios; Tesorería los consulta sin editar.
9. Anular un intento no aprobado conserva motivo e historial; registrar reembolso tras una devolución externa no inicia una transferencia desde SIGEP.
10. Ninguna respuesta, log o métrica expone rutas privadas, DNI, operación o contenido documental.

## Evidencia

Registrar comandos, versiones, cobertura, migración, cinco `[OK]`, cero pendientes SDD, resultados de accesibilidad y datos oficiales aún pendientes en `docs/05-documentacion-integral` y matriz de trazabilidad. No declarar capacidad no medida; la carga de archivos queda fuera de p95 de recorridos.
