# Contrato: resumen del perfil `capacidad`

Salida de `handleSummary` en `tests/k6/perfiles.js` cuando `PERFIL=capacidad`. Se escribe en stdout y en `resumen-capacidad.json`, dentro de la carpeta de la corrida. No contiene correos, DNI, contraseñas ni cookies.

## Texto (stdout)

```text
SIGEP k6 · perfil capacidad contra http://entrada/api
  Entorno: 2 réplicas × 2 procesos · 20000 cuentas · 600 usuarios virtuales · 8 CPU · 15,6 GiB
  Tipo: ORIENTATIVA (generador y sistema en el mismo equipo)

  Escalón   Programado  Logrado  Iniciados  Personas  p95 (ms)  Errores  Resultado
  40/s          40,0      40,0    100,0 %     3 600     120,4    0,00 %  CUMPLE
  80/s          80,0      79,9     99,9 %     7 191     310,2    0,00 %  CUMPLE
  120/s        120,0     112,3     93,6 %    10 107     780,9    0,10 %  NO CUMPLE (p95, iniciados)
  ...
  Sostenida   220,0      ...

  Último escalón que cumple: 80/s ≈ 7 191 personas (recorrido cada 90 s)
  Meta 220/s durante 10 min: NO ALCANZADA
  Mide rendimiento sostenido con sesiones reutilizadas; no mide 20 000 conexiones simultáneas ni logins masivos.
```

## JSON

```json
{
  "perfil": "capacidad",
  "destino": "http://entrada/api",
  "tipo": "orientativa | definitiva",
  "entorno": { "replicas": 2, "procesos": 2, "cuentas": 20000, "vus": 600, "cpus": 8, "memoriaGiB": 15.6 },
  "fases": [
    { "fase": "40", "programado": 40, "logrado": 40.0, "iniciadosPct": 100.0, "omitidos": 0, "personas": 3600,
      "p95Ms": 120.4, "erroresPct": 0.0, "cumple": true, "motivos": [] }
  ],
  "ultimoEscalonQueCumple": { "fase": "80", "personas": 7191 },
  "metaAlcanzada": false,
  "completa": true
}
```

## Reglas

- La columna `Personas` usa la tasa lograda. Si ningún escalón cumple, `ultimoEscalonQueCumple` vale `null` y el texto dice "ninguno".
- `omitidos` = recorridos programados − iniciados.
- `motivos` admite tres valores: `p95`, `errores` e `iniciados`.
- El tipo es `definitiva` solo con `--destino`, que indica un generador en otro equipo. En cualquier otro caso es `orientativa`.
- Si falta alguna fase, `completa` vale `false`, `metaAlcanzada` vale `false` y el proceso termina con código distinto de 0.
- Cada fase se mide durante toda su meseta y descarta las transiciones de 5 s.
