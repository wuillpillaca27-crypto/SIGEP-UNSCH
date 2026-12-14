# Plan de implementación: Acceso «TRAMITAR Y PAGAR»

**Rama**: `039-tramitar-y-pagar` | **Fecha**: 2026-12-10 | **Especificación**: [spec.md](spec.md)

## Resumen

Integrar la página y accesos públicos de catálogo de 037 con el CTA de Mis Trámites, la creación actual de solicitudes y el módulo de pagos manuales. Mantener motivos por matrícula, comprobante privado y revisión de Tesorería; evitar enlaces duplicados en la misma superficie.

## Contexto técnico

- **Cliente**: Next.js 16, React 19, TypeScript; panel `client/app/mis-tramites/page.tsx`, asistente `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`, tipos y cliente `client/app/grados-titulos/solicitudes-api.ts`.
- **Servidor**: Express 5, Prisma 7 y PostgreSQL. Opciones en `server/src/solicitudes.js`; pagos en `server/src/pagos.js` y compuerta de presentación en el router de solicitudes.
- **Persistencia**: El cambio 037 integrado requiere la migración versionada `20261205120000_catalogo_tramites`, además de la migración de pagos `20261205000000_medios_pago` cuando el destino aún no la tenga. 039 por sí solo no añade migración. Revisar/restaurar un respaldo y comprobar el historial antes de aplicar migraciones; no usar `db push` ni reset.
- **Dependencias**: No agregar paquetes ni servicios externos.
- **Pago**: Reusar `MediosPago`, endpoints existentes, comprobante privado, importe autoritativo del servidor y aprobación de Tesorería.
- **Pruebas**: Jest cliente/servidor; cubrir disponibilidad y estados de error, navegación, continuidad, acceso propio y compuerta de pago. La implementación deberá ejecutar las suites/build según constitución.

## Investigación y decisiones

1. El commit 037 ya aporta menú público, botón de inicio y catálogo `/tramitar-y-pagar`; el panel de Mis Trámites tenía un CTA separado al asistente anterior y una tarjeta «Nueva solicitud» redundante.
2. `opcionesDeMatricula` filtra las opciones cuando hay programa inactivo, matrícula no habilitada o con inicio futuro, tipo no compatible, configuración deshabilitada o sin requisitos activos publicados.
3. La API devuelve matrículas con `motivo` y una razón general, pero arma `programas` solo con opciones sin motivo. La interfaz debe hacer visibles los motivos por matrícula sin convertir errores de carga en inelegibilidad.
4. El asistente muestra motivos; se debe verificar su cobertura, incluyendo una combinación de varias matrículas, rol sin asociación y catálogo sin causa estructurada.
5. Spec 036 ya define el pago manual, su comprobante, Tesorería, estados y autorización. Evitar duplicar lógica o crear un segundo modelo de pago.

## Comprobación de constitución

- [x] Especificación antes de código; revisar contratos/diseño existente de 017, 024 y 036 antes de implementar.
- [x] Reusar stack, autenticación, modelo, UI y almacenamiento actuales.
- [x] Sin costo nuevo, servicio externo, secreto nuevo ni pasarela en línea.
- [x] Servidor conserva elegibilidad, monto, pago aprobado y titularidad.
- [x] Sin migración planeada; si fuera necesaria, conservar datos con migración versionada y reversible.
- [x] Accesibilidad por teclado y móvil considerada para CTA, motivos, errores y reintentos.

## Diseño propuesto

### Interfaz

- Conservar el acceso del menú público y el botón de la página de inicio hacia `/tramitar-y-pagar`. Dirigir allí el CTA del panel; retirar la tarjeta adicional «Nueva solicitud» y el subenlace que duplicaba el nuevo acceso del menú.
- Mantener la página de catálogo de 037 y sus botones por opción; cada selección crea un borrador asociado a su configuración, y continúa a pagos actuales si tiene monto o a solicitudes si no tiene costo.
- No condicionar la visibilidad del acceso a que haya lista previa de solicitudes ni a la carga exitosa del resumen.
- Dentro del asistente, mostrar disponibilidad como estados distintos: opciones elegibles, matrícula no elegible con motivo, error recuperable y sesión vencida.
- Con varias matrículas, conservar las elegibles y acompañar cada matrícula no elegible con su motivo. No impedir seleccionar una matrícula elegible por la existencia de otra bloqueada.
- Los mensajes serán breves, accionables y accesibles (`role=status`/`role=alert` según semántica); no mostrar claves internas de motivo.

### Servidor y pagos

- Mantener endpoint de opciones como autoridad de elegibilidad y aprovechar motivos actuales.
- Corregir contrato/cálculo solo si al implementar la cobertura se constata un caso sin razón identificable; el fallback debe ser “no se pudo determinar” y guía de contacto, sin diagnóstico ficticio.
- Reusar el flujo de creación de borrador, carga de requisitos, pago y presentación existente.
- Usar `GET /api/solicitudes/catalogo`, `POST /api/solicitudes` con `configuracionTramiteId`, y las rutas existentes de pagos/Tesorería. El commit 037 no requiere cambios en Nginx.
- No introducir callback de navegador que marque pago como aprobado ni permitir saltar las transiciones del backoffice.
- No modificar schema si no hay necesidad demostrada.

### Archivos candidatos

```text
client/app/mis-tramites/page.tsx
client/app/grados-titulos/iniciar-solicitud/asistente.tsx
client/app/grados-titulos/solicitudes-api.ts
client/app/__tests__/mis-tramites/panel.test.tsx
client/app/__tests__/certificaciones/asistente.test.tsx
client/app/__tests__/mis-tramites/pagos-continuidad.test.tsx
server/src/solicitudes.js
server/src/solicitudes.test.js
specs/039-tramitar-y-pagar/{spec.md,plan.md,tasks.md,quickstart.md}
```

## Estrategia de entrega

1. **P1 acceso y elegibilidad explicada**: CTA en panel, estados accesibles en asistente y cobertura de cada motivo.
2. **P1 pago manual y continuidad**: integrar visiblemente el paso vigente, comprobar observación/reenvío/aprobación y preservar la compuerta existente.
3. **Cierre**: revisar documentación de recorrido, correr Jest y build cliente, validar compatibilidad de contrato; registrar evidencia antes de proponer despliegue.

## Riesgos y mitigaciones

- La configuración por programa puede originar listas vacías aun con matrícula de egresado: mostrar motivo específico y dejar la corrección a administración.
- Cambiar la presentación sin tocar reglas del servidor puede crear falsas expectativas: CTA lleva al mismo asistente y el servidor sigue rechazando acciones inválidas.
- El acceso al hosting y los datos reales de URL/rama no fueron proporcionados; este plan no identifica commit productivo ni autoriza desplegar.
- Los cambios locales no confirmados de Spec 038 deben preservarse al implementar esta funcionalidad.
- La migración del catálogo convierte `configuraciones_tramite` a identificador propio y añade relaciones desde requisitos y solicitudes; se aplicará después de la migración de pagos. Probarla sobre una copia restaurada antes de cualquier despliegue.

## Fuera de alcance

- Integración Niubiz, Izipay, Culqi, Mercado Pago, Págalo.pe u otra pasarela; webhooks y consulta remota de pagos.
- Cambios de identidad institucional/DNI, procesos nuevos de verificación de deudas o bloqueos sin contrato institucional confirmado.
- Despliegue, push, migración productiva y cambios a datos reales.
