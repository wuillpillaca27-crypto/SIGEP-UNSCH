# Contrato: workflow «Capacidad distribuida»

Archivo: `.github/workflows/capacidad-distribuida.yml`. Solo se lanza con `workflow_dispatch`.

## Entradas

| Entrada | Tipo | Obligatoria | Por defecto |
|---|---|---|---|
| `base_url` | string | sí | — |
| `generadores` | choice `1`–`5` | sí | `4` |
| `perfil` | choice `humo` \| `capacidad` | sí | `humo` |
| `meta_por_segundo` | string (entero) | sí | `220` |
| `confirmacion` | string | sí | — |
| `entorno_de_pruebas` | boolean | no | `false` |

## Secretos y variables

- `secrets.SIGEP_CARGA_SEMILLA` (obligatorio).
- `vars.SIGEP_DOMINIOS_PRODUCCION` (opcional; `unsch.edu.pe` siempre está incluido).
- Entorno protegido `capacidad-distribuida`, con al menos un revisor.

## Rechazos (antes de enviar carga)

El trabajo `validar` termina con error y un mensaje en español en estos casos:

| Condición | Mensaje (resumen) |
|---|---|
| `confirmacion` ≠ host de `base_url` | «La confirmación debe ser exactamente `<host>`» |
| Host en dominios de producción y sin `entorno_de_pruebas` | «`<host>` es un dominio de producción institucional» |
| Esquema distinto de `https:` | «Solo se admiten direcciones HTTPS» |
| Usuario o contraseña en la URL | «La dirección no puede incluir credenciales» |
| IP privada, local, de enlace local, CGNAT, multicast o reservada | «El destino debe ser un servidor público» |
| Certificado TLS inválido o `/api/salud` inaccesible | «No se pudo verificar el destino por HTTPS» |
| `generadores` fuera de 1–5 o `meta_por_segundo` fuera de 1–220 | «… debe ser un entero entre …» |
| Semilla ausente o con formato inválido | «Configura el secreto SIGEP_CARGA_SEMILLA (ver quickstart)» |

## Salidas de `validar`

- `segmentos`: JSON `[0, 1, …, N-1]`.
- `secuencia`: `0,1/N,…,1`.
- `host`.
- `ruta_api`: prefijo de `base_url`, o `/api` si no tiene.

## Artefactos

| Nombre | Contenido | Retención |
|---|---|---|
| `parcial-<i>` | `parcial-<i>.json`, `latencia-<i>.json` | 7 días |
| `resumen-distribuido` | `resumen-distribuido.json`, `resumen-distribuido.md` | 30 días |

Ningún artefacto contiene la semilla, contraseñas, cookies, tokens ni correos de cuentas. El trabajo `combinar` lo comprueba y, si encuentra algo, falla sin subir `resumen-distribuido`.

## Resumen de la ejecución

`$GITHUB_STEP_SUMMARY` recibe `resumen-distribuido.md` íntegro.
