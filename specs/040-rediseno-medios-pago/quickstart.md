# Quickstart: Rediseño visual de Medios de Pago

## Validación local

Desde `client/`:

```powershell
npm test -- --runInBand app/__tests__/mis-tramites/pagos.test.tsx
npm run build
```

## Revisión visual

1. Iniciar cliente/API con la base local y abrir `/mis-tramites/pagos?solicitudId=<id-de-prueba>` con una sesión de estudiante local.
2. Confirmar que aparezcan las cuatro tarjetas, que las no configuradas digan “No disponible” y que resumen, QR/cuenta, instrucciones y estado coincidan con datos reales.
3. Capturar la vista a 1440 px y 390 px; comparar banner, tarjetas, panel/resumen, navegación y acciones con la imagen de referencia.
4. Probar selección, Continuar hacia el formulario actual, Cancelar antes de continuar, y controles de teclado.
5. Confirmar que la aprobación de pago sigue disponible solo en Tesorería.


## Verificación del 2026-12-10

- Suite completa del cliente: 30 suites y 122 pruebas pasaron; incluye `pagos.test.tsx` y continuidad de comprobantes.
- `npm run build`: pasó. Next.js mostró solo la advertencia existente por dos `package-lock.json` y selección de raíz del workspace.
- Captura visual de escritorio revisada contra la referencia. Se ajustó Cancelar de gris sólido a contorno guinda y se recapturó.
- La captura usa una fixture local aislada para representar medios y resumen. La base local no tenía medios de pago activos con QR, por lo que no se inventó QR; el detalle muestra únicamente los datos disponibles de la fixture. No se registró pago ni se tocó producción.
- El CSS define una columna para tarjetas y panel en anchos móviles (hasta 560 px); no se hizo una captura móvil independiente.

## Verificación del 2026-12-14 (integración 037, 038 y 040)

- `npm test` en `client/`: 31 suites y 141 pruebas correctas.
- `npm run build`: correcto. El primer intento terminó con un aviso de seguridad de Next.js 16.4.3; al repetirlo finalizó con código 0. `npm audit` confirma el aviso (severidad moderada) y propone 16.5.1.
- `npx eslint` sobre los archivos de la funcionalidad: sin errores. El lint completo conserva 5 errores anteriores en `LayoutPublico.tsx`, `hooks/useFetch.ts`, `app/page.tsx`, `jest.config.js` y `jest.setup.ts`.
- Revisión en Chrome con la aplicación local, a 1440, 1366 y 390 px: catálogo, Medios de Pago, Mis Trámites, Mis solicitudes y Continuar borrador. La página de pago se midió además entre 320 y 1920 px, sin desbordamiento horizontal.
- En esa revisión el catálogo y el caso “No disponible” usaron respuestas simuladas en el navegador, porque la base local no tiene trámites publicados y sus cuatro medios están activos con datos ficticios. No se registraron pagos.
- No se probó con lector de pantalla ni en un teléfono físico.
