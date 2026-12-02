# Contrato: resumen parcial de un generador

Lo escribe `handleSummary` de `tests/k6/perfiles.js` cuando se define `PARCIAL_JSON`.

```json
{
  "version": 1,
  "perfil": "capacidad",
  "segmento": { "indice": 0, "total": 4, "fraccion": "0:1/4" },
  "meta": 220,
  "duracionEscalonS": 120,
  "duracionSostenidaS": 600,
  "inicioComun": "2026-12-02T15:00:00.000Z",
  "inicioReal": "2026-12-02T15:00:00.140Z",
  "estado": "completo",
  "cuentas": { "inicial": 1, "cantidad": 150 },
  "fases": [
    {
      "fase": "40",
      "programado": 10,
      "duracionS": 120,
      "iniciados": 1200,
      "peticiones": 3600,
      "fallidas": 0,
      "checksCorrectos": 3600,
      "checksTotales": 3600,
      "cuantilesMs": { "min": 9.1, "50": 21.4, "75": 30.2, "80": 33.0, "85": 37.9, "90": 44.0, "90.5": 45.1, "…": 0, "99": 120.3, "99.5": 150.2, "99.9": 220.0, "max": 410.7 }
    }
  ]
}
```

- `programado` es la tasa del segmento (recorridos/s); `programado × duracionS` son los recorridos esperados del segmento.
- `fases` sigue el orden de la spec 031, o contiene una sola fase `humo` en el perfil humo.
- `estado`: `completo`, o `tardio` si `inicioReal − inicioComun > 2 s`. Un generador que aborta no escribe parcial; el combinador lo marca `fallido`.
- `cuantilesMs` incluye `min`, `50`, `75`, `80`, `85`, de `90` a `99` cada 0,5, `99.5`, `99.9` y `max`.
- No contiene correos, contraseñas, cookies, tokens ni la semilla.

`latencia-<i>.json`: `{ "segmento": 0, "muestras": 20, "p50Ms": 118.2, "p95Ms": 131.0, "fallidas": 0 }`.
