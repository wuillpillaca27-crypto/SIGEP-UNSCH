# Guía de validación: Ingresar con otra cuenta

## Automática

Desde `client/`, con las dependencias instaladas:

```powershell
npm test
npm run lint
npm run build
```

Nunca usar `npx jest`. Resultado esperado: al menos 26 suites y más de 76 pruebas, todas correctas, con cobertura; build sin errores.

## Manual

Requisitos: aplicación local con datos de demostración, una cuenta con matrícula solo de Maestría y otra con matrícula de Doctorado.

1. Ingresar con la cuenta de Maestría y abrir `/grados-titulos/iniciar-solicitud?tramite=doctor`. Aparecen el aviso, las alternativas, "Solicitar orientación" y el botón.
2. Enfocar el botón con Tab: el foco es visible. Pulsar Enter: se abre el login con Doctorado preservado, sin mensaje de expiración y sin ingreso automático.
3. Ingresar con la cuenta de Doctorado: se abre directamente el asistente de Doctorado.
4. Repetir el paso 1 con `POST /auth/logout` bloqueado en las herramientas del navegador: se abre el login con el trámite preservado.
5. Comprobar que el botón no aparece con un trámite compatible ni con un aviso de motivo específico.
6. Repetir los pasos 1 a 3 con un trámite de Certificaciones y una vez en ancho móvil.

## Registro de evidencias

| Comprobación | Fecha | Resultado |
|---|---|---|
| Línea base `npm test` | 2026-12-01 | 26 suites y 76 pruebas correctas |
| T002: `npm test` en la rama creada desde `main` | 2026-12-01 | 26 suites y 76 pruebas correctas |
| T007: pruebas de US1 antes de implementar | 2026-12-01 | 8 fallos por ausencia del botón; 12 pruebas previas correctas |
| T013: pruebas de US2 antes de implementar | 2026-12-01 | 3 fallos: promesa rechazada y falta de respuesta (2 variantes) |
| RF-002: matrícula bloqueada y `programa` de otra cuenta | 2026-12-01 | La prueba falló antes de corregir `bloqueada` y pasa después |
| T017: retirar `!textoMotivo` | 2026-12-01 | Fallan los 9 casos de T016; condición restaurada y 43 pruebas del archivo correctas |
| T018: `npm test` final | 2026-12-01 | 26 suites y 107 pruebas correctas, con cobertura |
| T018: `npm run build` | 2026-12-01 | Correcto, incluida la comprobación de tipos |
| T018: `npm run lint` | 2026-12-01 | Falla con 903 errores y 10 787 advertencias, igual que antes del cambio; ESLint sobre los dos archivos TypeScript modificados termina sin problemas |
| T019: validación manual en navegador | Pendiente | No ejecutada; foco visible, móvil y flujo con cuentas reales de demostración por comprobar |
| T020: alcance y constitución v1.4.0 | 2026-12-01 | Solo los tres archivos previstos de `client/` y esta spec; sin cambios en servidor ni dependencias; en pruebas existentes solo cambian importaciones. Conforme, salvo la evidencia pendiente de T019 |
