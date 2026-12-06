# Plan de implementación: Catálogo y pantalla de pago

**Rama de la funcionalidad**: `037-catalogo-tramites-pagables` | **Fecha**: 2026-12-05 | **Spec**: [spec.md](spec.md)

## Resumen

Incorporar el catálogo autenticado “Tramitar y pagar” y la experiencia de selección/envío de pago, reutilizando Pago y la validación de comprobantes de la spec 036. El esquema actual solo admite una ConfiguracionTramite por Programa y Solicitud no identifica cuál la originó. Para cumplir el catálogo de múltiples trámites independientes, el diseño convierte la relación en uno-a-muchos, asigna identidad estable a cada configuración y vincula cada nueva solicitud y sus requisitos con la opción seleccionada. La migración conserva datos preexistentes. Se agregan catálogo autorizado, experiencia web responsiva, contratos y pruebas sin duplicar el ciclo de pagos.

## Contexto técnico

- **Lenguajes**: JavaScript Node.js CommonJS, TypeScript, React 19, Prisma Schema.
- **Dependencias**: Express 5, Prisma 7 con `@prisma/adapter-pg`, Next.js 16, Tailwind CSS 4, Jest y Testing Library. No se prevén dependencias nuevas.
- **Persistencia**: PostgreSQL con migraciones Prisma; archivos privados bajo el almacenamiento actual.
- **Pruebas**: Jest con cobertura para servidor y cliente; colección Postman/Newman existente; pruebas manuales de teclado y responsive.
- **Plataforma**: Web institucional, API y despliegue local verificable con Docker.
- **Estructura**: aplicación web con `server/` Express y `client/` Next.js.
- **Rendimiento**: consultar opciones agrupadas por matrículas propias; no se define una meta cuantitativa nueva.
- **Restricciones**: servidor fuente de monto y autorización; migración versionada compatible; reutilizar pagos 036; no inventar datos ni integrar servicios bancarios; archivos UTF-8 sin BOM.
- **Alcance**: opciones habilitadas para todas las matrículas activas propias, cuatro modalidades institucionales, catálogo, pago y continuidad en Mis Trámites.

## Verificación de conformidad con la constitución (previa)

- [X] Parte de la spec, conserva alcance y arquitectura existentes.
- [X] Mantiene stack y dependencias actuales.
- [X] No introduce secretos, servicios con costo ni infraestructura nueva.
- [X] Incluye migración versionada, pruebas automatizadas, privacidad, accesibilidad y verificación local.
- [X] Preserva observabilidad de API existente.

## Estructura del proyecto

```text
specs/037-catalogo-tramites-pagables/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
└── contracts/
    ├── catalogo-api.md
    └── experiencia-pago.md

server/
├── prisma/schema.prisma
├── prisma/migrations/<timestamp>_catalogo_tramites/
├── src/solicitudes.js
├── src/pagos.js                 # reutilizar reglas de 036
└── openapi.json

client/app/
├── components/ui/               # reutilizar componentes existentes
├── tramitar-y-pagar/            # catálogo
├── mis-tramites/pagos/          # experiencia integrada
├── admin/configuracion/medios-pago/ # configuración QR existente
└── __tests__/                   # Jest
```

**Decisión estructural**: incorporar las rutas y componentes en la aplicación actual. Mantener pagos, medios, comprobantes, Tesorería y compuerta de presentación de spec 036 como única implementación.

## Decisiones de diseño resumidas

1. `ConfiguracionTramite` pasa de PK `programaId` a PK propia y FK, con múltiples filas por programa; nombre y descripción publicables. Se agregan categorías generales para constancias, certificados y duplicados; no limitar unicidad por tipo.
2. `PlantillaRequisito` y `Solicitud` reciben relación a la configuración seleccionada, con estrategia de backfill/compatibilidad para filas y expedientes existentes.
3. El catálogo se calcula en servidor desde las matrículas activas del usuario, configuraciones habilitadas y requisitos publicados. El POST valida de nuevo la titularidad.
4. El importe se deriva en servidor; el cliente no lo decide. Sin monto se mantiene flujo actual sin Pago.
5. La interfaz consume rutas existentes de 036 para configuración de medios, QR y ciclo de pago; no hay integraciones externas ni datos ficticios.
6. OpenAPI y Postman se sincronizan si las rutas/campos cambian. Jest cubre aislamiento, selección, filtros, estados, archivos, accesibilidad y regresión.

## Verificación de conformidad (post-diseño)

- [X] Migración aditiva preserva la fila de configuración previa y las relaciones existentes; implementación debe probarla sobre datos existentes.
- [X] Identidad, matrícula, monto, comprobante y transición se validan en backend.
- [X] No se duplica Pago ni configuración de medios; el flujo sin costo sigue vigente.
- [X] Se prevén cobertura Jest, contratos y revisión de teclado/móvil.
- [X] No se incorporan valores institucionales ni servicios de pago no confirmados.

**Resultado de puerta**: aprobado para generar tareas. El riesgo principal es el backfill al transformar la relación uno-a-uno actual; debe verificarse antes de habilitar la nueva forma de configuración.

## Complejidad

Sin incumplimientos constitucionales ni dependencias adicionales que justificar.
