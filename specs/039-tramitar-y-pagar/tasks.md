# Tareas: Acceso «TRAMITAR Y PAGAR»

**Entrada**: [spec.md](spec.md), [plan.md](plan.md) y contratos existentes de solicitudes y pagos.

**Estado**: Integración local de 037 completada y verificada; ver evidencia en [quickstart.md](quickstart.md).

## Fase 1: Preparación

- [X] T001 Revisar contratos y antecedentes funcionales de solicitudes en `specs/017-flujo-solicitudes-academicas/`, `specs/024-mis-tramites-integral/` y pagos en `specs/036-medios-pago/`; anotar las rutas y estados que se reutilizan en `specs/039-tramitar-y-pagar/quickstart.md`.
- [X] T002 Confirmar desde datos/contratos existentes que cada motivo de `server/src/solicitudes.js` tiene mensaje visible y siguiente paso definido en `specs/039-tramitar-y-pagar/spec.md` y `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`.

## Fase 2: Historia US1 — Acceso desde el panel

- [X] T003 [P] [US1] Agregar el CTA accesible «TRAMITAR Y PAGAR» hacia `/mis-tramites/nueva-solicitud` sin condicionar su visibilidad por el resumen en `client/app/mis-tramites/page.tsx`.
- [X] T004 [US1] Cubrir presencia, destino y disponibilidad del CTA mientras carga o falla el resumen en `client/app/__tests__/mis-tramites/panel.test.tsx`.
- [X] T005 [US1] Confirmar que entrar repetidamente al asistente no crea una solicitud ni pago adicional y que permite continuar un borrador mediante las pruebas de borrador único del servidor y continuidad del asistente.

## Fase 3: Historia US2 — Motivos de inelegibilidad

- [X] T006 [P] [US2] Completar estados de elegibilidad, error recuperable y sesión vencida sin mezclarlos, y mostrar motivo/siguiente paso por matrícula en `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`.
- [X] T007 [P] [US2] Confirmar que los tipos de opciones representan motivos por matrícula y fallback sin diagnóstico en `client/app/grados-titulos/solicitudes-api.ts`.
- [X] T008 [US2] Cubrir motivos individuales, matrículas elegibles junto a no elegibles, rol/registro incorrecto y fallo recuperable en `client/app/__tests__/certificaciones/asistente.test.tsx`.
- [X] T009 [US2] Verificar que el endpoint existente ya devuelve motivo por matrícula y conserva elegibilidad y privacidad por usuario; no se requirió cambiar el servidor.

## Fase 4: Historia US3 — Pago manual y continuidad

- [X] T010 [P] [US3] Verificar continuidad entre requisito, comprobante, pago observado, aprobación y presentación con el componente/servicios existentes en `client/app/grados-titulos/iniciar-solicitud/asistente.tsx` y `client/app/components/MediosPago.tsx`.
- [X] T011 [US3] Cubrir reenvío del mismo pago observado, intento tras rechazo y trámite sin monto en `client/app/__tests__/mis-tramites/pagos-continuidad.test.tsx`.
- [X] T012 [US3] Verificar que el endpoint exige pago aprobado solo cuando el trámite tiene monto configurado y conserva el control de titularidad en `server/src/solicitudes.js` y `server/src/pagos-presentacion.test.js`.

## Fase 5: Cierre

- [X] T013 Actualizar el recorrido de validación manual, mensajes y motivos en `specs/039-tramitar-y-pagar/quickstart.md`.
- [X] T014 Ejecutar Jest de cliente y servidor, build cliente y verificación accesible del CTA/motivos; registrar comandos y resultados en `specs/039-tramitar-y-pagar/quickstart.md`.

## Integración del commit 037

- [X] T015 [US1] Conectar el CTA del panel al catálogo 037, conservar menú público y botón de inicio, y retirar accesos duplicados en `client/app/mis-tramites/page.tsx` y `client/app/components/NavbarPublica.tsx`.
- [X] T016 [US1] Verificar que el catálogo crea la solicitud con `configuracionTramiteId` y deriva a pagos vigentes o a solicitudes sin costo; cubrir acceso único y continuidad en `client/app/__tests__/mis-tramites/panel.test.tsx` y `client/app/__tests__/tramitar-y-pagar/catalogo.test.tsx`.
- [X] T017 [US3] Revisar compatibilidad y orden de `20261205120000_catalogo_tramites` con el modelo y migración de pagos; registrar cambios de esquema/API y ausencia de cambios Nginx en `specs/039-tramitar-y-pagar/quickstart.md`.
- [X] T018 Ejecutar pruebas existentes de cliente/servidor y `npm run build`; registrar resultados actuales en `specs/039-tramitar-y-pagar/quickstart.md`.

## Dependencias

- Fase 2 después de T001.
- Fase 3 después de T001; T006–T008 pueden avanzar en cliente y T009 solo si T002 demuestra una brecha de servidor.
- Fase 4 reutiliza pagos ya integrados en Spec 036 y depende de mantener la navegación existente.
- Fase 5 depende de las fases anteriores.

## Alcance MVP

US1 y US2: el usuario encuentra el acceso y entiende por qué no puede avanzar. US3 conecta el CTA con el recorrido manual de pago existente y garantiza que sus reglas actuales sigan vigentes. No incluye pasarela en línea.
