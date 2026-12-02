# Contrato: cuentas derivadas de una semilla

## Semilla

- Formato: `^[A-Za-z0-9_-]{43,}$` (32 bytes aleatorios en base64url como mínimo).
- Generación recomendada: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.

## Derivación (versión `v1`)

```text
contraseña(n) = base64url_sin_relleno( HMAC-SHA256( clave = semilla (UTF-8), mensaje = "sigep-carga-v1:" + n (decimal) ) )
correo(n)     = "sigep-carga-" + n + "@carga.sigep.test"
dni(n)        = "92" + n con relleno de ceros a 8 dígitos
```

- `n` es un entero de 1 a 20 000.
- Node (`crypto.createHmac(...).digest("base64url")`) y k6 (`crypto.hmac("sha256", …, "base64rawurl")`) DEBEN producir el mismo valor. Una prueba de Jest lo comprueba con vectores fijos de una semilla sintética.

## Reparto entre generadores

Con `V` usuarios virtuales en total y `N` segmentos, el segmento `i` usa las cuentas `i·⌈V/N⌉ + 1` a `min((i+1)·⌈V/N⌉, 20 000)`. Hacen falta al menos `N·⌈V/N⌉` cuentas sembradas; si faltan, la preparación se detiene.

## Siembra

```text
SIGEP_CARGA_SEMILLA=… [SIGEP_SERVIDOR_PRUEBAS=1] node scripts/sembrar-carga.js --derivadas --count 20000
node scripts/sembrar-carga.js --rollback-derivadas
```

Salida (una línea JSON, sin datos sensibles): `{"modo":"derivadas","solicitadas":20000,"creadas":N,"existentes":M,"estado":"sembradas"|"ya_sembradas","programaId":…}`.

| Situación | Resultado |
|---|---|
| Semilla con formato inválido | Error «SIGEP_CARGA_SEMILLA debe tener al menos 43 caracteres base64url» |
| `NODE_ENV=production` o base no local sin `SIGEP_SERVIDOR_PRUEBAS=1` | Error, sin escrituras |
| Cuentas existentes creadas con otra semilla | Error «semilla distinta», sin escrituras |
