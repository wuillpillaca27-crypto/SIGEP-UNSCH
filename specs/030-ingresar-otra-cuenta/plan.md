# Plan de implementación: Ingresar con otra cuenta desde el asistente

**Rama**: `030-ingresar-otra-cuenta` (por crear) | **Fecha**: 2026-12-01 | **Especificación**: [spec.md](spec.md)

## Resumen

Agregar al aviso "El trámite solicitado no corresponde a tu matrícula" del asistente compartido un `<button>` que cierra la sesión con `authService.logout()` y navega al login con el destino que ya construye `destinoLogin()`. La navegación ocurre ante éxito, error o 5 segundos sin respuesta. El login no cambia: ya devuelve al asistente indicado en `continuar`.

## Contexto técnico

**Lenguaje y versión**: TypeScript 5, React 19.3.0, Next.js 16.4.3

**Dependencias principales**: las existentes; ninguna nueva

**Almacenamiento**: no aplica; la sesión sigue en la cookie que gestiona el servidor

**Pruebas**: Jest 30.5.2, Testing Library y MSW mediante `npm test` en `client/`. Línea base comprobada el 2026-12-01: 26 suites y 76 pruebas correctas

**Plataforma objetivo**: navegadores de escritorio y móvil

**Tipo de proyecto**: aplicación web; solo se modifica `client/`

**Metas de rendimiento**: salida hacia el login en un máximo de 5 segundos desde la pulsación

**Restricciones**: sin cambios en servidor, login, contratos HTTP ni dependencias; nunca ejecutar `npx jest`

**Alcance**: un componente, su hoja de estilos y su archivo de pruebas; afecta a Grados y Títulos y a Certificaciones

## Verificación de conformidad con la constitución

*Revisada antes de la Fase 0 y después de la Fase 1.*

- [x] La especificación precede al cambio y se conservan contratos, arquitectura y alcance.
- [x] No se incorporan herramientas, servicios ni costos.
- [x] Docker y GitHub Actions: no se añade infraestructura; el job de cliente existente ejecuta las pruebas nuevas.
- [x] No se versionan secretos ni archivos `.env`.
- [x] Métricas y logs: la API no cambia y conserva su observabilidad.
- [x] Seguridad: no se transmiten credenciales en la dirección y la autenticación sigue en el servidor. El límite de un cierre que no llega a la API está documentado.
- [x] Accesibilidad: botón nativo, teclado, foco visible y uso móvil.
- [x] Cambios mínimos: se reutiliza `destinoLogin()`; sin refactorización, migraciones ni cambio arquitectónico que documentar en `docs/`.
- [x] Verificación: `npm test` con cobertura y `npm run build`, con evidencia en [quickstart.md](quickstart.md).

**Resultado**: sin incumplimientos.

## Diseño

1. **Condición**: dentro de `opciones && !compatibles.length`, mostrar el botón solo con `!textoMotivo`, la misma condición que elige el título del aviso. No se compara el texto del título.
2. **Acción** `ingresarConOtraCuenta`:
   - Calcular `destinoLogin()` sin código **antes** de esperar, para conservar la dirección solicitada y no mostrar "sesión expirada".
   - Activar `ocupado`, que ya gobierna `aria-busy`, y deshabilitar el botón.
   - Competir `authService.logout()` con un temporizador de 5 segundos y capturar un posible rechazo. `api.post` normalmente devuelve `{ ok: false }` sin lanzar, por lo que el resultado no decide la navegación.
   - Limpiar el temporizador y llamar a `navegar(destino)` una sola vez.
   - No restablecer `ocupado` ni pasar por `ejecutar()`, que lo libera en su `finally` y volvería a habilitar la interfaz.
   - Los enlaces del aviso se conservan. Si se sigue uno durante la espera, al terminar prevalece el login con el trámite original.
3. **Presentación**: botón al final del aviso, junto a "Solicitar orientación", sin alterar lo existente. Estilo `.aviso button` con altura mínima de 44 px. El foco visible lo aporta la regla `.pagina :focus-visible`, que cubre ambas páginas. El texto visible es el nombre accesible y no cambia durante la espera.
4. **Programa preservado**: `destinoLogin()` ya incluye toda la query. Un `programa` ajeno a la nueva cuenta no coincide con `compatibles` y rige la selección habitual.

Decisiones en [research.md](research.md), estados en [data-model.md](data-model.md) y contrato en [contracts/interfaz-asistente.md](contracts/interfaz-asistente.md).

## Estrategia de pruebas

Todas en `client/app/__tests__/certificaciones/asistente.test.tsx`, escritas antes de la implementación:

| Prueba | Cobertura |
|---|---|
| Visible con matrícula no compatible | RF-001, RF-009, RF-010: rol, nombre y foco; aviso, alternativas y orientación presentes; también con `certificaciones` |
| Ausente en los demás casos | RF-002: compatible, 401, carga, error, rol distinto y cada motivo de indisponibilidad |
| Cierre correcto | RF-003, RF-004: una llamada a logout aun con doble clic; destino con trámite y programa, sin `sesion=expirada`; no navega antes de concluir |
| Cierre fallido (`it.each`) | RF-005: `{ ok: false }` por red, por error de API y promesa rechazada |
| Sin respuesta | RF-005: temporizadores simulados; navega a los 5 s y una respuesta tardía no repite la navegación |
| Estado ocupado | RF-006: botón deshabilitado, `aria-busy` y sin rehabilitación tras el fallo |
| Retorno tras el login | RF-007, RF-008: tomar el destino capturado, renderizar el login real, comprobar que no ingresa solo, enviar credenciales sintéticas, capturar el destino final y abrir allí el asistente con una cuenta compatible |

**Viabilidad del retorno**: comprobada con una prueba temporal, ya eliminada. Requiere `SearchParamsContext` de Next, un sustituto local de `FormData` e interceptar `replace` en la implementación interna de `Location` de jsdom. Los ajustes se restauran al terminar cada prueba; detalles y riesgo en [research.md](research.md).

El foco visible y la activación con Enter y Espacio se confirman también en la validación manual, porque jsdom no aplica los estilos reales.

## Estructura del proyecto

```text
specs/030-ingresar-otra-cuenta/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/interfaz-asistente.md
└── checklists/requirements.md

client/app/
├── grados-titulos/iniciar-solicitud/
│   ├── asistente.tsx              # botón y acción
│   └── asistente.module.css       # estilo del botón
├── services/auth.service.ts       # sin cambios; aporta logout()
├── login/page.tsx                 # sin cambios; procesa continuar
└── __tests__/certificaciones/
    └── asistente.test.tsx         # pruebas nuevas
```

**Decisión de estructura**: mantener la acción en el componente existente; no hay otro consumidor que justifique un módulo nuevo.
