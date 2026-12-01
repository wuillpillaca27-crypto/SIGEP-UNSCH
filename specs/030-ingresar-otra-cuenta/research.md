# Investigación: Ingresar con otra cuenta desde el asistente

## Condición de visibilidad

- **Decisión**: usar `!textoMotivo` dentro del aviso existente.
- **Razón**: es la condición que elige el título requerido. Con `textoMotivo` el problema es otro, por ejemplo un programa inactivo.
- **Alternativas consideradas**: comparar el título (frágil) o mostrarlo en todo aviso (contradice la spec).

## Alcance del componente compartido

- **Decisión**: mostrarlo en Grados y Títulos y en Certificaciones.
- **Razón**: comparten componente y aviso, y el login admite ambos destinos. La pregunta de aclaración quedó sin responder; se aplica la suposición de la spec.
- **Alternativa considerada**: excluir Certificaciones con `!certificaciones`; bastaría cambiar una condición si se decide después.

## Cierre de sesión y espera

- **Decisión**: `Promise.race` entre `authService.logout()` y 5 segundos, con navegación en todos los casos.
- **Razón**: `client/app/lib/api.ts` no tiene tiempo límite y convierte los fallos de red en `{ ok: false }`. También se captura un rechazo, por robustez.
- **Alternativas consideradas**: esperar sin límite (puede bloquear), modificar `api.ts` (afecta a toda la aplicación) o navegar sin esperar (puede cancelar el cierre).
- **Límites conocidos**: si la solicitud no llega a la API, la cookie puede seguir vigente hasta expirar o ser reemplazada por otro login; el cliente no puede borrarla y el servidor queda fuera de alcance. Sin conexión total, la página de login tampoco puede descargarse hasta recuperar la red.

## Destino del login

- **Decisión**: `destinoLogin()` sin código, calculado antes de esperar.
- **Razón**: conserva ruta y query sin marcar la sesión como expirada. Calcularlo después podría usar otra dirección si el usuario sigue un enlace durante la espera.
- **Alternativa considerada**: construir otra dirección (duplica lógica).

## Estado ocupado

- **Decisión**: reutilizar `ocupado` sin restablecerlo.
- **Razón**: ya controla `aria-busy`, y la página se abandona siempre. `ejecutar()` lo liberaría al terminar.
- **Alternativa considerada**: un estado adicional (innecesario).

## Prueba del retorno tras el login

- **Hallazgos**, comprobados el 2026-12-01 con una prueba temporal en el entorno del proyecto:
  - `window.location.replace` no es configurable ni escribible en jsdom, así que no admite `jest.spyOn` directo. Sí se puede interceptar `replace` en el prototipo de su implementación interna, alcanzable por `Symbol(impl)`.
  - `jest.setup.ts` sustituye `FormData` por el de undici, que rechaza un formulario del DOM. Hace falta un sustituto local que lea los campos.
  - `SearchParamsContext` de `next/dist/shared/lib/hooks-client-context.shared-runtime` permite dar `continuar` a la página real.
  - Con los tres ajustes, el login real produjo `/grados-titulos/iniciar-solicitud?tramite=doctor`.
- **Decisión**: ejercitar el login real con ayudantes locales al archivo de pruebas y restaurarlos siempre.
- **Riesgo**: depende de detalles internos de jsdom y Next; una actualización puede exigir ajustar la prueba, no el producto.
- **Alternativas consideradas**: simular solo el destino (no verifica la validación de `continuar`), inyectar la navegación en el login (modifica producción) o agregar una herramienta de navegador (dependencia nueva).
