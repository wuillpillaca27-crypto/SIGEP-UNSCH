# Tareas: Ingresar con otra cuenta desde el asistente

**Entrada**: artefactos de diseño de `specs/030-ingresar-otra-cuenta/`

**Prerrequisitos**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/interfaz-asistente.md](contracts/interfaz-asistente.md) y [quickstart.md](quickstart.md)

**Pruebas**: solicitadas en la especificación. Se escriben antes de la implementación de cada historia, se ejecutan con `npm test` desde `client/` y nunca con `npx jest`.

## Formato

`- [ ] T### [P?] [US#] Descripción con ruta de archivo`

- `[P]` indica tareas paralelizables: archivos distintos y sin dependencia pendiente.
- `[US#]` identifica la historia. Preparación, Fundamentos y Pulido no llevan esta etiqueta.

## Fase 1: Preparación

**Propósito**: trabajar en una rama propia con una línea base verde.

- [X] T001 Crear la rama `030-ingresar-otra-cuenta` desde `main` actualizada, conservando `specs/030-ingresar-otra-cuenta/`.
  Evidencia: `client/app/login/page.tsx`, `client/app/grados-titulos/iniciar-solicitud/asistente.tsx` y `client/app/__tests__/certificaciones/asistente.test.tsx`.
- [X] T002 Ejecutar `npm test` en `client/` sobre esa rama y registrar el resultado en `specs/030-ingresar-otra-cuenta/quickstart.md`; si no hay al menos 26 suites y 76 pruebas correctas, detenerse e informar.

---

  Evidencia: `specs/030-ingresar-otra-cuenta/quickstart.md`.
## Fase 2: Fundamentos

**Propósito**: preparar los ayudantes de prueba que comparten las historias, sin modificar las pruebas existentes.

- [X] T003 En `client/app/__tests__/certificaciones/asistente.test.tsx`, agregar un bloque `describe` para el botón con un ayudante que simule `solicitudes.perfil` y `solicitudes.opciones` de una matrícula de Maestría con trámite solicitado `doctor`, y un `afterEach` que restaure espías y temporizadores. Usar solo datos sintéticos.

**Punto de control**: la suite existente sigue verde.

---

  Evidencia: `client/app/__tests__/certificaciones/asistente.test.tsx`.
## Fase 3: Historia de usuario 1 - Cambiar a la cuenta que corresponde al trámite (Prioridad: P1) 🎯 MVP

**Meta**: cerrar la sesión desde el aviso, llegar al login con el trámite preservado y volver al asistente.

**Prueba independiente**: con matrícula de Maestría y trámite de Doctorado, pulsar el botón, ingresar en el login real con una cuenta sintética de Doctorado y comprobar que se abre ese asistente.

### Pruebas de US1

- [X] T004 [US1] En `client/app/__tests__/certificaciones/asistente.test.tsx`, agregar pruebas de visibilidad (RF-001, RF-009, RF-010): `<button type="button">` con nombre "Ingresar con otra cuenta" y enfocable; se conservan el aviso, la alternativa de Maestría y "Solicitar orientación". Cubrir Grados y Títulos y también `certificaciones`.
  Evidencia: `client/app/__tests__/certificaciones/asistente.test.tsx`.
- [X] T005 [US1] En `client/app/__tests__/certificaciones/asistente.test.tsx`, agregar la prueba del cierre correcto (RF-003, RF-004, RF-006) con un `authService.logout` pendiente y dirección con `tramite=doctor&programa=9`: doble clic produce una sola llamada, el botón queda deshabilitado, el asistente tiene `aria-busy="true"` y no se navega hasta resolver; después se navega una vez a `/login?continuar=...` con ambos parámetros, sin `sesion=expirada`, y el botón sigue deshabilitado. Cubrir también que el destino se fija al pulsar, aunque la dirección cambie durante la espera.
  Evidencia: `client/app/__tests__/certificaciones/asistente.test.tsx`.
- [X] T006 [US1] En `client/app/__tests__/certificaciones/asistente.test.tsx`, agregar la prueba del retorno (RF-007, RF-008) según `specs/030-ingresar-otra-cuenta/research.md`: pulsar el botón, pasar el destino capturado a la página real `client/app/login/page.tsx` mediante `SearchParamsContext`, comprobar que no se llama a `solicitudes.ingresar` antes de enviar el formulario, enviar credenciales sintéticas, capturar el destino de `Location.replace` y abrir con él el asistente de Doctorado con una cuenta compatible. Restaurar siempre `FormData`, `Location.replace` y la dirección.
  Evidencia: `client/app/__tests__/certificaciones/asistente.test.tsx`, `specs/030-ingresar-otra-cuenta/research.md`, `client/app/login/page.tsx`.
- [X] T007 [US1] Ejecutar `npm test` en `client/` y confirmar que T004-T006 fallan porque falta el botón en `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`, no por un error de preparación.

  Evidencia: `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`.
### Implementación de US1

- [X] T008 [US1] En `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`, importar `authService` e implementar `ingresarConOtraCuenta`: fijar `destinoLogin()` sin código antes de esperar, activar `ocupado` sin restablecerlo, esperar `authService.logout()` y llamar una vez a `navegar(destino)`. No usar `ejecutar()`. Aplicar `data-model.md` `EstadoAsistente.destino` y `data-model.md` `EstadoAsistente.ocupado`.
  Evidencia: `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`.
- [X] T009 [US1] En `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`, agregar el botón al final del aviso, deshabilitado mientras `ocupado`, sin alterar el contenido existente. Aplicar `data-model.md` `EstadoAsistente.visibilidad`.
  Evidencia: `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`.
- [X] T010 [P] [US1] En `client/app/grados-titulos/iniciar-solicitud/asistente.module.css`, agregar el estilo de `.aviso button` con altura mínima de 44 px, separación respecto al enlace y sin anular el foco visible de `.pagina :focus-visible`.

**Punto de control**: T004-T006 pasan; el flujo principal funciona de extremo a extremo.

---

  Evidencia: `client/app/grados-titulos/iniciar-solicitud/asistente.module.css`.
## Fase 4: Historia de usuario 2 - Cambiar de cuenta aunque falle el cierre de sesión (Prioridad: P1)

**Meta**: llegar al login ante cualquier fallo del cierre, en un máximo de 5 segundos.

**Prueba independiente**: simular error de red, error de API, rechazo y falta de respuesta, y comprobar la misma redirección única.

### Pruebas de US2

- [X] T011 [US2] En `client/app/__tests__/certificaciones/asistente.test.tsx`, agregar un `it.each` (RF-005, RF-006) con `{ ok: false }` por red, `{ ok: false, estadoHttp: 500 }`, `{ ok: false, estadoHttp: 401 }` y promesa rechazada: en todos se navega una vez al login con el trámite preservado, sin `sesion=expirada`, y el botón sigue deshabilitado.
  Evidencia: `client/app/__tests__/certificaciones/asistente.test.tsx`.
- [X] T012 [US2] En `client/app/__tests__/certificaciones/asistente.test.tsx`, agregar la prueba sin respuesta (RF-005) con temporizadores simulados: no se navega antes de 5 segundos, se navega una vez al cumplirse y una respuesta tardía, correcta o rechazada, no provoca otra navegación ni un rechazo sin manejar.
  Evidencia: `client/app/__tests__/certificaciones/asistente.test.tsx`.
- [X] T013 [US2] Ejecutar `npm test` en `client/` y confirmar que fallan los casos de rechazo y de falta de respuesta. Los casos `{ ok: false }` pueden pasar desde US1, porque la API no lanza excepciones.

  Evidencia: `client/app/__tests__/certificaciones/asistente.test.tsx` cubre el retorno con otra cuenta y conserva el programa/tramite.
### Implementación de US2

- [X] T014 [US2] En `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`, completar `ingresarConOtraCuenta` con un límite de 5 segundos frente a `authService.logout()`, captura del rechazo y limpieza del temporizador, manteniendo una sola navegación.

**Punto de control**: T011 y T012 pasan; US1 sigue verde.

---

  Evidencia: `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`.
## Fase 5: Historia de usuario 3 - No ver el botón cuando no aplica (Prioridad: P2)

**Meta**: garantizar que el botón no aparezca en ninguna otra situación.

**Prueba independiente**: abrir el asistente en cada situación excluida y comprobar la ausencia del botón.

### Pruebas de US3

- [X] T015 [US3] En `client/app/__tests__/certificaciones/asistente.test.tsx`, agregar pruebas de ausencia (RF-002), esperando siempre el estado final de cada caso: trámite compatible; 401 en `perfil` y en `opciones`, comprobando la redirección actual; carga inicial; error de conexión en `perfil` y en `opciones`; y rol distinto de estudiante.
  Evidencia: `client/app/__tests__/certificaciones/asistente.test.tsx`.
- [X] T016 [US3] En `client/app/__tests__/certificaciones/asistente.test.tsx`, agregar un `it.each` de ausencia (RF-002) para `sin_matricula`, `programa_inactivo`, `sin_requisitos_activos`, `tramite_deshabilitado`, `plantilla_no_publicada` y `matricula_no_habilitada`, más un motivo proveniente de `matriculas`; en todos debe verse "No hay un trámite habilitado para tu matrícula".

  Evidencia: `client/app/__tests__/certificaciones/asistente.test.tsx`.
### Verificación de US3

- [X] T017 [US3] Comprobar que `client/app/grados-titulos/iniciar-solicitud/asistente.tsx` condiciona el botón con `!textoMotivo`. Retirar temporalmente esa condición, confirmar con `npm test` que T016 falla, restaurarla y confirmar que pasa.

**Punto de control**: las tres historias pasan juntas.

---

  Evidencia: `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`.
## Fase 6: Pulido y aspectos transversales

**Propósito**: verificar regresiones, accesibilidad y alcance, con evidencia.

- [X] T018 Ejecutar `npm test`, `npm run lint` y `npm run build` en `client/`; exigir al menos 26 suites y más de 76 pruebas correctas con cobertura, y registrar los resultados en `specs/030-ingresar-otra-cuenta/quickstart.md`.
  Evidencia: `specs/030-ingresar-otra-cuenta/quickstart.md`.
- [ ] T019 Ejecutar la validación manual de `specs/030-ingresar-otra-cuenta/quickstart.md` (teclado, foco visible, móvil, cierre bloqueado y Certificaciones) y registrar allí la evidencia; si algún paso no puede ejecutarse, dejarlo pendiente con su motivo.
  Pendiente justificado: falta evidencia verificable en el ?rbol auditado que demuestre el criterio completo de Cierre: cotejar T019 con los archivos y pruebas de main, registrar la evidencia concreta y marcarla solo si cubre todo el criterio.
- [X] T020 Revisar el diff de la rama: solo `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`, `client/app/grados-titulos/iniciar-solicitud/asistente.module.css`, `client/app/__tests__/certificaciones/asistente.test.tsx` y `specs/030-ingresar-otra-cuenta/`; sin cambios en `server/`, dependencias, pruebas existentes ni secretos. Registrar la conformidad con la constitución v1.4.0 en `specs/030-ingresar-otra-cuenta/quickstart.md`.

---

  Evidencia: `client/app/grados-titulos/iniciar-solicitud/asistente.tsx`, `client/app/grados-titulos/iniciar-solicitud/asistente.module.css`, `client/app/__tests__/certificaciones/asistente.test.tsx`, `specs/030-ingresar-otra-cuenta/quickstart.md`.
## Dependencias y orden de ejecución

| Fase | Depende de |
|---|---|
| Preparación (T001-T002) | Ninguna |
| Fundamentos (T003) | T002 |
| US1 (T004-T010) | T003 |
| US2 (T011-T014) | US1, porque amplía su acción |
| US3 (T015-T017) | T009 para verificar la condición; sus pruebas pueden escribirse tras T003 |
| Pulido (T018-T020) | US1, US2 y US3 |

- **Dentro de US1**: T004 → T005 → T006 → T007 → T008 → T009. T010 puede hacerse en paralelo con ellas.
- **Dentro de US2**: T011 → T012 → T013 → T014.
- **Dentro de US3**: T015 → T016 → T017.
- **Pulido**: T018 → T019 → T020.

## Oportunidades de paralelismo

Son pocas: casi todas las pruebas comparten un archivo y toda la lógica, otro.

```text
US1: T010 (asistente.module.css) junto con T004-T009.
US2: ninguna; T011-T012 comparten archivo y T014 depende de ellas.
US3: ninguna dentro de la historia; T015-T016 pueden adelantarse mientras se implementa T008-T009,
     siempre que nadie más edite asistente.test.tsx.
```

## Estrategia de implementación

1. **MVP**: T001-T010 entregan el flujo principal de US1.
2. **Incremento 2**: T011-T014 añaden la tolerancia a fallos. Es P1 y debe entregarse antes de integrar.
3. **Incremento 3**: T015-T017 protegen la visibilidad.
4. **Cierre**: T018-T020 aportan la evidencia exigida por la constitución.

No integrar el MVP por sí solo: sin US2, un cierre sin respuesta dejaría el botón deshabilitado y la pantalla bloqueada.
