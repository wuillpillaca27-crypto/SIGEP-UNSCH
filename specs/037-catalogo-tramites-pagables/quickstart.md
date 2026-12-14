# Quickstart de validación – Spec 037

Guía de comprobación. El resultado vigente es el del 14/12/2026, al final; los registros anteriores se conservan como historial. Requiere Node/npm y PostgreSQL local con Docker según la configuración existente. Mantener secretos solo en configuración local.

## Base de datos

1. En `server/`: `npx prisma generate`.
2. Aplicar la migración versionada, normalmente `npx prisma migrate deploy`, en base local con datos preservados. Confirmar que configuración/solicitudes anteriores sobreviven y que el mismo programa acepta varias configuraciones.
3. Usar solo el seed demo existente; no insertar datos de pago ficticios presentados como oficiales.

## Pruebas automatizadas

- `server/`: `npm test`, `npm run test:api:newman`, `npm run test:api:coleccion:check`.
- `client/`: `npm test`, `npm run lint`, `npm run build`.
- Raíz: `node tests/ejecutar.js humo`, `powershell -ExecutionPolicy Bypass -File .\probar-todo.ps1` (esperado: 5 `[OK]`) y `powershell -ExecutionPolicy Bypass -File .\verificar-sdd.ps1` (esperado: 0 pendientes).
- Registrar resultados reales cuando se ejecute cada comando; este plan no afirma ejecuciones.

## Escenarios

Crear varias opciones, incluso del mismo tipo, con distintos importes/requisitos/plazos; comprobar lista única y aislamiento por matrícula. Buscar, filtrar y limpiar; comprobar “Sin costo”. Iniciar/retomar opción y verificar vínculos, requisitos y monto servidor. Probar flujo pagable y flujo sin costo. Confirmar QR y medios no disponibles; probar titularidad, comprobantes y presentación según spec 036.

## Accesibilidad manual

Automatizar roles, nombres accesibles, etiquetas, `aria-pressed` y anuncios de estado. Revisar tabulación, foco, tecnología de asistencia disponible y anchos móviles (2×2/columna, resumen debajo); registrar evidencia y lo que requiera revisión manual.

## Registro de esta corrida

- La migración `20261205120000_catalogo_tramites` se aplicó desde las pruebas de integración PostgreSQL; el endpoint de catálogo pasó aislamiento de matrículas, opciones múltiples, costo nulo y creación vinculada.
- `npx prisma generate`: finalizó correctamente en la verificación previa de esta continuación.
- `npm test -- --runInBand` en `server/`: ejecutado; detectó una regresión en `catalogo-grados.test.js` porque la plantilla de fixture no quedaba vinculada a su configuración. Se corrigió el fixture y la suite completa debe volver a ejecutarse para confirmar.
- `node tests/postman/generar-coleccion.js` y `node tests/postman/generar-coleccion.js --check`: correctos; 24 solicitudes sincronizadas.
- `npm run lint` en `client/`: detectó seis errores preexistentes de reglas React/TypeScript en `LayoutPublico.tsx`, `hooks/useFetch.ts`, `app/page.tsx`, `jest.config.js` y `jest.setup.ts`, y uno en la página de pagos de este cambio; se corrigió la página de pagos. Volver a ejecutar para obtener el resultado final.
- `npm run build` en `client/`: bloqueado por falta de conexión a Google Fonts para Inter y Source Serif 4.
- Las pruebas dirigidas nuevas de catálogo y continuidad aún requieren corregir sus fixtures/esperas antes de marcarlas completas.
- No se ejecutó revisión manual con teclado, lector de pantalla ni dispositivo móvil; CSS comprobado: foco visible, breakpoints a 900/520 px en pago y 760/520 px en catálogo. La revisión manual sigue pendiente.
- Pendiente de datos oficiales UNSCH: números Yape y Plin, banco, cuenta, CCI, titular, QR e instrucciones de Caja. No hay integración externa; Tesorería confirma cada pago manualmente.
### Resultados finales de comandos verificados

- `npx prisma generate` (directorio `server/`): correcto, Prisma Client v7.8.0.
- `npm test -- --runInBand` (`server/`): correcto, 34 suites pasaron; 227 pruebas pasaron, 1 omitida. Jest imprime un error de recolección de cobertura preexistente en `src/index.js` por `return` superior, aunque el comando finaliza con 0.
- `npm run test:api:newman` (`server/`): no ejecutó la colección; Docker denegó acceso a `npipe:////./pipe/docker_engine`.
- `npm test -- --runInBand` dirigido a catálogo del cliente: 3 pruebas pasaron. La suite dirigida de continuidad/pagos mantiene una prueba de confirmación fallida; por ello la suite cliente completa no está verde.
- `npm run lint` (`client/`): falla por 5 errores base ajenos a este cambio (LayoutPublico, useFetch, inicio, jest.config y jest.setup); el archivo de pagos muestra advertencias de dependencias del efecto y elemento img.
- `npm run build` (`client/`): bloqueado por falta de red hacia Google Fonts (Inter/Source Serif 4), no por error de TypeScript informado.
- `node tests/ejecutar.js humo` (raíz): no ejecutó humo por denegación de Docker.
- `probar-todo.ps1`: 1 [OK] (Jest server), 4 [FALLA] (Jest client, Newman, humo y limitador); Docker no disponible y prueba cliente fallida.
- `verificar-sdd.ps1`: 0 pendientes sin justificar; las tareas abiertas conservan justificación de cierre y no se marcaron como completas.
- `node tests/postman/generar-coleccion.js --check`: correcto, colección de 24 solicitudes sincronizada.
- Verificación de codificación: 28 archivos modificados revisados, ninguno con BOM UTF-8.
- Revisado CSS: focus visible y breakpoints de catálogos/pago. Revisión manual con teclado y lector de pantalla no ejecutada.
### Actualización tras corregir pruebas del cliente

- `npm test -- --runInBand` (`client/`): correcto, 30 suites y 116 pruebas aprobadas. La suite incluye el catálogo (búsqueda/filtro/costo), selección y envío de comprobante, reenvío observado, rechazo/nuevo intento y enlaces Pagar/Ver pago.
- La prueba de asistente certificación ahora provee contexto de navegación requerido por la pantalla de pago; pasó junto con el resto de la suite.
- La tarea T024 quedó verificada con pruebas de continuidad y enlaces por solicitud.
- Las tareas de QR/copia avanzada y accesibilidad manual siguen abiertas en T016/T017; revisar esos escenarios antes de cerrar toda la cobertura.
### Cierre de la validación actual (2026-12-06)

- Confirmación del rerun completo servidor: 35 suites pasaron; 228 aprobadas, 1 omitida.
- `probar-todo.ps1`: 2 [OK] (Jest server/client), 3 [FALLA] (Newman, humo, limitador); las tres fases requieren Docker y fallaron por permiso denegado a `npipe:////./pipe/docker_engine`.
- `npm test` completo de cliente: 30 suites, 116 aprobadas.
- `verificar-sdd.ps1`: 0 pendientes sin justificar (las tareas aún abiertas tienen motivo y destino explícitos).
- La compilación, lint y revisión manual mantienen los resultados y límites descritos arriba; T031 sigue abierta hasta validar fuera de este sandbox.
### Estado posterior a ampliar accesibilidad y medios

- `npm test -- --runInBand` (`client/`) tras añadir QR/copia/teclado/responsive: 30 suites, 117 pruebas aprobadas.
- `npm run lint` tras corregir advertencias del módulo: quedan 5 errores existentes ajenos al cambio en `LayoutPublico.tsx`, `hooks/useFetch.ts`, `app/page.tsx`, `jest.config.js` y `jest.setup.ts`; el módulo de pagos no reporta lint.
- `client/app/components/MediosPago.module.css` se comprueba en prueba: 2 columnas debajo de 900 px, una columna debajo de 520 px y foco visible. La comprobación visual en dispositivos/lector de pantalla sigue siendo manual.

## Resultado vigente (2026-12-14)

| Comprobación | Resultado |
|---|---|
| `probar-todo.ps1` | 5 [OK]: Jest server, Jest client, Newman, k6 humo y k6 limitador |
| Jest en `server/` | 36 suites; 239 pruebas correctas y 1 omitida |
| Jest en `client/` | 31 suites; 141 pruebas correctas |
| `node tests/postman/generar-coleccion.js --check` | Correcto, 24 solicitudes |
| `npm run build` en `client/` | Correcto al segundo intento; el primero se detuvo por un aviso de seguridad de Next.js 16.4.3 |
| `npm run lint` en `client/` | 5 errores anteriores a este cambio, ninguno en los archivos de la funcionalidad |
| `verificar-sdd.ps1` | 0 pendientes sin justificar |
| `iniciar-local.ps1` | API, cliente e inicio de sesión verificados; sin migraciones pendientes |
| `scripts/activar-demo.ps1` | Sintaxis, acentos, URL obligatoria, HTTPS y detección de la API comprobados en PowerShell 5.1. No se ejecutó la activación completa |

Siguen pendientes el flujo de operación y comprobante en Postman (T018) y la revisión con lector de pantalla y teléfono físico (T031).
