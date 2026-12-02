# Especificación de funcionalidad: Ingresar con otra cuenta desde el asistente

**Rama de funcionalidad**: `030-ingresar-otra-cuenta`

**Creada**: 2026-12-01

**Estado**: Borrador

**Entrada**: Descripción del usuario: "Agregar en el asistente de solicitud de Grados y Títulos un botón 'Ingresar con otra cuenta' que aparezca SOLO cuando el trámite solicitado no corresponde a la matrícula del usuario. Al pulsarlo, cerrar la sesión actual y redirigir al login preservando el trámite solicitado, reutilizando la lógica existente de sesión vencida; tras iniciar sesión con la cuenta correcta, volver al asistente de ese trámite. Si el cierre falla, igualmente redirigir con el trámite preservado y no dejar la sesión a medias en la interfaz. No iniciar sesión automáticamente ni omitir la contraseña. Mantener el aviso, la lista de trámites compatibles y 'Solicitar orientación'. Accesible. Con pruebas Jest y sin modificar el servidor."

## Escenarios de usuario y pruebas

### Historia de usuario 1 - Cambiar a la cuenta que corresponde al trámite (Prioridad: P1)

Como estudiante que ingresó con una cuenta cuya matrícula no corresponde al trámite que busca, quiero ingresar con otra cuenta desde el propio aviso, para continuar ese trámite sin cerrar sesión por mi cuenta ni volver a buscarlo.

**Prioridad**: Es el valor completo de la funcionalidad; hoy el aviso no ofrece una salida a quien tiene otra cuenta.

**Prueba independiente**: Abrir el asistente de Doctorado con una cuenta que solo tiene matrícula de Maestría, pulsar el botón, ingresar con una cuenta de Doctorado y comprobar que se abre el asistente de Doctorado.

**Escenarios de aceptación**:

1. **Dado** un estudiante con sesión válida y el aviso "El trámite solicitado no corresponde a tu matrícula", **cuando** se muestra el asistente, **entonces** aparece el botón "Ingresar con otra cuenta" junto al aviso, la lista de trámites compatibles (si existe) y el enlace "Solicitar orientación".
2. **Dado** ese aviso para Doctorado, **cuando** pulsa el botón, **entonces** se solicita el cierre de la sesión una sola vez y después se abre el login con el trámite de Doctorado preservado.
3. **Dado** el login abierto de esa forma, **cuando** ingresa sus credenciales con una cuenta de estudiante compatible, **entonces** llega directamente al asistente de Doctorado.
4. **Dado** el login abierto de esa forma, **cuando** todavía no ha ingresado credenciales, **entonces** no se inicia ninguna sesión y no se muestra el mensaje de sesión expirada.

---

### Historia de usuario 2 - Cambiar de cuenta aunque falle el cierre de sesión (Prioridad: P1)

Como estudiante, quiero llegar al login aunque el cierre de sesión falle, para no quedar atrapado en una pantalla con una cuenta que no me sirve.

**Prioridad**: Sin este comportamiento, un fallo de red dejaría la interfaz en un estado ambiguo.

**Prueba independiente**: Simular un fallo de red y una respuesta de error de la API al cerrar la sesión y comprobar la misma redirección en ambos casos.

**Escenarios de aceptación**:

1. **Dado** el aviso de trámite no correspondiente, **cuando** el cierre falla por red o por un error de la API, **entonces** se abre el login con el trámite preservado, igual que en el caso exitoso.
2. **Dado** un cierre en curso, **cuando** se espera su resultado, **entonces** el botón queda deshabilitado, el asistente se anuncia como ocupado y no se repite la solicitud de cierre.
3. **Dado** un cierre fallido, **cuando** se produce la redirección, **entonces** el asistente no vuelve a habilitar acciones con la cuenta anterior.

---

### Historia de usuario 3 - No ver el botón cuando no aplica (Prioridad: P2)

Como estudiante con un trámite compatible o con otro impedimento, quiero ver solo las opciones que resuelven mi situación, para no cerrar mi sesión sin motivo.

**Prioridad**: Evita cierres de sesión innecesarios y conserva los demás avisos.

**Prueba independiente**: Abrir el asistente en cada situación de la lista y comprobar la ausencia del botón.

**Escenarios de aceptación**:

1. **Dado** un estudiante con un trámite compatible, **cuando** se abre el asistente, **entonces** el botón no aparece.
2. **Dado** un visitante sin sesión o con sesión vencida, **cuando** se abre el asistente, **entonces** el botón no aparece y se conserva la redirección actual al login.
3. **Dado** un aviso "No hay un trámite habilitado para tu matrícula" (sin matrícula, programa inactivo, sin requisitos activos, trámite deshabilitado, plantilla no publicada o matrícula no habilitada), **cuando** se muestra, **entonces** el botón no aparece.
4. **Dado** una cuenta sin rol de estudiante, un error de conexión o la carga inicial, **cuando** se muestra el asistente, **entonces** el botón no aparece.

### Casos límite

- Si la nueva cuenta tampoco corresponde al trámite, se muestra de nuevo el aviso con el botón.
- Si la dirección incluye también un programa, se preserva junto con el trámite. Si ese programa no pertenece a la nueva cuenta, no se selecciona y rige la selección habitual entre sus programas compatibles.
- Si el usuario pulsa varias veces, hay un solo cierre y una sola redirección.
- Si el cierre no responde en 5 segundos, se trata como fallido y se redirige; una respuesta posterior no provoca otra redirección.
- Si la sesión ya había vencido al pulsar el botón, se redirige igualmente con el trámite preservado.
- Si el usuario ingresa con una cuenta administrativa o no autorizada, rigen las reglas actuales del login.
- Si el cierre no llega al servidor, la sesión anterior puede seguir vigente allí hasta que expire o sea reemplazada al ingresar con otra cuenta. La interfaz no debe afirmar que el cierre fue exitoso.

## Requisitos

### Requisitos funcionales

- **RF-001**: El asistente DEBE mostrar el botón "Ingresar con otra cuenta" únicamente junto al aviso "El trámite solicitado no corresponde a tu matrícula".
- **RF-002**: El botón NO DEBE mostrarse con trámites compatibles, sin sesión, durante la carga, ante errores, con roles distintos de estudiante ni con los demás avisos de indisponibilidad.
- **RF-003**: Al pulsar el botón, el sistema DEBE solicitar el cierre de la sesión actual una sola vez y, al conocer el resultado, abrir el login.
- **RF-004**: La redirección DEBE preservar el trámite solicitado y, si existe, el programa, con la misma lógica que usa la sesión vencida, sin duplicarla y sin indicar que la sesión expiró.
- **RF-005**: Ante fallo del cierre por red, error de la API o falta de respuesta en 5 segundos, el sistema DEBE redirigir al login con el mismo trámite preservado.
- **RF-006**: Desde que se pulsa el botón, este DEBE quedar deshabilitado, el asistente DEBE indicar que está ocupado y la interfaz NO DEBE volver a habilitar acciones con la cuenta anterior antes de salir de la página.
- **RF-007**: Tras ingresar con una cuenta de estudiante autorizada, el usuario DEBE llegar directamente al asistente del trámite preservado.
- **RF-008**: El sistema NO DEBE iniciar sesión automáticamente, omitir la contraseña ni incluir credenciales o datos personales en la dirección de redirección.
- **RF-009**: El aviso actual, la lista de trámites compatibles y el enlace "Solicitar orientación" DEBEN conservarse sin cambios.
- **RF-010**: El botón DEBE ser un botón nativo, operable con teclado, con nombre accesible "Ingresar con otra cuenta" y foco visible, y utilizable en móvil.

## Criterios de éxito

### Resultados medibles

- **CE-001**: El estudiante llega del aviso al login con una sola acción y, tras ingresar con la cuenta correcta, al asistente del mismo trámite sin volver a buscarlo.
- **CE-002**: El 100 % de los resultados del cierre (éxito, fallo de red, error de la API y falta de respuesta) termina en el login con el trámite preservado en un máximo de 5 segundos desde la pulsación.
- **CE-003**: El botón aparece en el 100 % de los casos de trámite no correspondiente verificados y en ninguno de los casos excluidos por RF-002.
- **CE-004**: El botón se puede localizar por su nombre, enfocar de forma visible y activar solo con teclado.
- **CE-005**: No hay regresiones: se conservan al menos las 26 suites y 76 pruebas existentes del cliente, todas correctas, además de las nuevas.

## Verificación requerida y restricciones

Condiciones fijadas en la solicitud, que el plan debe respetar:

- Cambios solo en `client/`, en el componente del asistente de `grados-titulos/iniciar-solicitud` y sus estilos o pruebas; no modificar el servidor ni agregar dependencias. Cumplir la constitución v1.4.0.
- Cerrar la sesión con `authService.logout()` y reutilizar la construcción existente del destino de login.
- Usar un `<button>` real.
- Agregar en `client/app/__tests__/certificaciones/asistente.test.tsx` pruebas Jest que comprueben:
  1. El botón aparece solo en el caso de matrícula no compatible; no aparece en casos compatibles ni sin sesión.
  2. Al pulsarlo se llama al cierre y se redirige al login con el trámite preservado, también cuando el cierre falla.
  3. Tras el login se abre el asistente del trámite preservado.
- Ejecutar las pruebas del cliente con `npm test`, nunca con `npx jest`, y completar el build sin errores antes de cerrar las tareas.

## Suposiciones

- El asistente es compartido con Certificaciones, por lo que el botón aparece también allí ante el mismo aviso.
- "Solo cuando no corresponde a la matrícula" se refiere al aviso con ese título exacto; los avisos con otro motivo quedan excluidos.
- El login actual ya admite volver a los asistentes de Grados y Títulos y de Certificaciones, y no requiere cambios.
- Los métodos de ingreso disponibles en el login no cambian; esta funcionalidad no altera el ingreso con Google.
- El límite de 5 segundos es un valor propuesto para que un cierre sin respuesta no bloquee al usuario; puede ajustarse en la aclaración o el plan.
- Revocar en el servidor una sesión cuyo cierre no llegó queda fuera de alcance, porque el servidor no se modifica.
