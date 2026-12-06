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


## Resultado de la continuaci?n (2026-12-05)

- `npx prisma generate`: correcto.
- `npm test -- --runInBand` en `server/`: 30 suites aprobadas, 208 pruebas aprobadas y 1 omitida.
- `npm test -- --runInBand` en `client/`: 27 suites aprobadas y 108 pruebas aprobadas.
- `node tests/postman/generar-coleccion.js --check`: correcto, 23 solicitudes.
- `npm run lint`: falla con cinco errores preexistentes fuera del m?dulo; los archivos del m?dulo no reportaron errores tras ignorar la cach? generada `.next-demo`.
- `npm run build`: no complet? porque el entorno sin conexi?n no pudo descargar Inter y Source Serif de Google Fonts.
- Newman y `node tests/ejecutar.js humo`: no iniciaron, acceso al socket de Docker denegado.
- Sigue pendiente probar registrar, observar, reenviar y aprobar mediante Newman con una fixture aislada. No se crean cuentas, QR, instrucciones ni montos que puedan confundirse con datos oficiales.


## Evidencia verificada de cierre (2026-12-05)

- Migracion `20261205000000_medios_pago`: aplicada correctamente en la corrida previa; PostgreSQL acepto el SQL tras retirar el BOM UTF-8. No se ejecuto `db push` ni se alteraron datos existentes.
- `npx prisma generate` (server): correcto, Prisma Client 7.8.0 generado.
- `npm test -- --runInBand` (server): 33 suites aprobadas, 223 pruebas aprobadas y 1 omitida. La suite de registro de pagos se volvio a ejecutar despues con 8 pruebas aprobadas.
- `npm test -- --runInBand` (client): 29 suites aprobadas y 112 pruebas aprobadas. Pruebas de continuidad de pagos y panel de Tesoreria comprobadas.
- `node tests/postman/generar-coleccion.js --check`: correcto; coleccion sincronizada con OpenAPI, 23 solicitudes. El recorrido Newman registrar -> observar -> reenviar -> aprobar sigue pendiente de incorporar y ejecutar.
- `npm run lint` (client): falla con cinco errores en archivos ajenos al cambio (`LayoutPublico.tsx`, `useFetch.ts`, `page.tsx`, `jest.config.js`, `jest.setup.ts`); el lint dirigido a archivos del modulo de pagos termina con 0 errores y 2 advertencias previas en `MediosPago.tsx`.
- `npm run build` (client): falla porque el entorno no pudo descargar Inter y Source Serif 4 desde Google Fonts.
- `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\probar-todo.ps1`: 2 `[OK]` (Jest servidor y cliente), 3 fallas (Newman, k6 humo y limitador) por acceso denegado al socket de Docker `npipe:////./pipe/docker_engine`. No dio los cinco `[OK]` solicitados.
- `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\verificar-sdd.ps1`: ejecutado; despues de justificar las tareas abiertas T031, T043, T044 y T045, el objetivo de pendientes sin justificar es cero.
- Accesibilidad automatizada: el panel tiene etiquetas asociadas, filtros con nombre accesible, estado con `role=status`/`aria-live`, regiones tabulares enfocables y la prueba confirma el foco por teclado. CSS verificado: `.tabla-wrap { overflow-x: auto; }` y reglas `@media` en `globals.css` para pantallas pequenas. Revision manual de contraste y navegacion completa con teclado aun pendiente.

### Datos oficiales pendientes de la UNSCH

Yape: numero/telefono, titular y QR. Plin: numero/telefono, titular y QR. Transferencia: banco, numero de cuenta, CCI y titular. Caja UNSCH: instrucciones oficiales. No se configuraron valores institucionales ficticios; los campos siguen como "no disponible". SIGEP no integra Yape, Plin ni bancos: un pago se confirma unicamente cuando Tesoreria valida el comprobante.
