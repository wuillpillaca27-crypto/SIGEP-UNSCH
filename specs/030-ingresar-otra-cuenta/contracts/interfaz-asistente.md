# Contrato de interfaz: botón del asistente

## Visibilidad

| Situación | Botón |
|---|---|
| Estudiante, opciones cargadas, sin compatibles y sin motivo | Visible |
| Trámite compatible | Ausente |
| Motivo de indisponibilidad, incluida la falta de matrícula | Ausente |
| Sin sesión, sesión vencida, carga, error o rol distinto | Ausente |

## Accesibilidad

- Elemento `<button type="button">` con nombre "Ingresar con otra cuenta".
- Activable con Enter y Espacio, foco visible y altura mínima de 44 px.
- Durante el cierre: `disabled` en el botón y `aria-busy="true"` en el asistente.

## Acción

| Resultado de `POST /auth/logout` | Navegación |
|---|---|
| Éxito | `/login?continuar=<ruta y query codificadas>` |
| Error HTTP, fallo de red o rechazo | La misma |
| Sin respuesta en 5 segundos | La misma |

Se envía una solicitud de cierre y se navega una vez. El destino no contiene `sesion=expirada`. Los contratos HTTP y el login existentes no cambian.
