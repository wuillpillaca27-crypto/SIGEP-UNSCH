# Implementation Plan: Rediseño visual de Medios de Pago

**Branch**: `039-tramitar-pagar-037` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

## Summary

Ajustar la presentación de `/mis-tramites/pagos` al diseño de referencia usando la pantalla, servicios, estados y componentes existentes. El alcance es visual: no se modifican API, base de datos ni reglas del flujo de pago.

## Technical Context

**Language/Version**: TypeScript, React 19, Next.js 16.  
**Primary Dependencies**: Dependencias y componentes actuales del cliente; sin nuevas dependencias.  
**Storage**: N/A; datos actuales consumidos en lectura desde los servicios existentes.  
**Testing**: Jest de cliente y `npm run build`.  
**Target Platform**: Navegador de escritorio y móvil.  
**Project Type**: Aplicación web cliente/API existente.  
**Performance Goals**: Sin nuevas solicitudes ni carga adicional.  
**Constraints**: Mantener handlers, API, persistencia, autorización y reglas del pago sin cambios; adaptar a una columna a 390 px; no crear logos ficticios.  
**Scale/Scope**: Una ruta, un componente visual, su hoja de estilos, navegación local y pruebas visuales del componente.

## Verificación de conformidad con la constitución

- [X] Se conserva la arquitectura, los contratos, los datos y el alcance visual aprobado.
- [X] No se añaden herramientas o servicios, infraestructura ni dependencias.
- [X] No se modifican secretos ni configuración de entorno.
- [X] No se modifica la API ni el registro de observabilidad.
- [X] Se mantienen datos reales, acceso autenticado, titularidad y acciones autorizadas existentes.
- [X] Se verificarán accesibilidad, adaptación móvil, pruebas de cliente y build.
- [X] No hay cambios de esquema ni migraciones.

## Diseño e implementación

1. Mantener las llamadas actuales de perfil, solicitud, configuración de medios y pagos en `client/app/components/MediosPago.tsx`.
2. Reordenar solo el marcado visual: migas, banner, tarjetas iguales, detalle con QR/datos, resumen y acciones.
3. Mostrar tarjetas a partir de los medios activos entregados por la configuración actual y usar fallback “Medio no disponible” si falta un dato.
4. Añadir una navegación lateral visual para Mis Trámites con “Medios de Pago” activa en `client/app/mis-tramites/pagos/page.tsx`; conservar la envoltura institucional actual.
5. Ajustar la hoja existente y la nueva hoja de la navegación para escritorio, móvil y foco visible.
6. Añadir o adaptar pruebas existentes de cliente para validar datos y presentación; probar visualmente con captura antes/después.

## Project Structure

```text
specs/040-rediseno-medios-pago/
├── spec.md
├── plan.md
├── research.md
├── quickstart.md
├── checklists/requirements.md
└── tasks.md

client/app/components/
├── MediosPago.tsx
└── MediosPago.module.css

client/app/mis-tramites/pagos/
├── page.tsx
└── pagos.module.css

client/app/__tests__/mis-tramites/pagos.test.tsx
```

**Structure Decision**: El componente existente es dueño del pago; el shell y sus estilos quedan en la ruta de pagos. No se duplica la lógica de pago ni el menú administrativo.

## Alcance y dependencias

- No se cambian las funciones `cargar`, `continuar`, `enviar`, `copiar` y `descargarQr` ni sus contratos.
- No se alteran configuración, monto, estados de pago, aprobación de Tesorería ni persistencia.
- Los nombres e iconos genéricos bastan mientras no se entreguen logos oficiales.
- No hay dependencias externas pendientes para esta entrega.
