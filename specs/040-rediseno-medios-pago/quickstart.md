# Quickstart: Rediseño visual de Medios de Pago

## Validación local

Desde `client/`:

```powershell
npm test -- --runInBand app/__tests__/mis-tramites/pagos.test.tsx
npm run build
```

## Revisión visual

1. Iniciar cliente/API con la base local y abrir `/mis-tramites/pagos?solicitudId=<id-de-prueba>` con una sesión de estudiante local.
2. Confirmar que solo aparezcan medios activos de la configuración y que resumen, QR/cuenta, instrucciones y estado coincidan con datos reales.
3. Capturar la vista a 1440 px y 390 px; comparar banner, tarjetas, panel/resumen, navegación y acciones con la imagen de referencia.
4. Probar selección, Continuar hacia el formulario actual, Cancelar antes de continuar, y controles de teclado.
5. Confirmar que la aprobación de pago sigue disponible solo en Tesorería.


## Verificación realizada

- Suite completa del cliente: 30 suites y 122 pruebas pasaron; incluye `pagos.test.tsx` y continuidad de comprobantes.
- `npm run build`: pasó. Next.js mostró solo la advertencia existente por dos `package-lock.json` y selección de raíz del workspace.
- Captura visual de escritorio revisada contra la referencia. Se ajustó Cancelar de gris sólido a contorno guinda y se recapturó.
- La captura usa una fixture local aislada para representar medios y resumen. La base local no tenía medios de pago activos con QR, por lo que no se inventó QR; el detalle muestra únicamente los datos disponibles de la fixture. No se registró pago ni se tocó producción.
- El CSS define una columna para tarjetas y panel en anchos móviles (hasta 560 px); no se hizo una captura móvil independiente.
