# Contrato: resumen distribuido (combinado)

Lo escribe `tests/distribuida/combinar.js`:

```text
node tests/distribuida/combinar.js --entrada <carpeta> --salida <carpeta> --generadores N [--meta 220] [--contexto contexto.json]
```

## JSON (`resumen-distribuido.json`)

Extiende el resumen de la spec 031 (`perfil`, `destino`, `tipo`, `entorno`, `fases`, `ultimoEscalonQueCumple`, `metaAlcanzada`, `completa`):

```json
{
  "perfil": "capacidad",
  "destino": "https://pruebas.example/api",
  "tipo": "DEFINITIVA (generador separado)",
  "entorno": { "generadores": 4, "vus": 600, "cuentas": 600 },
  "fases": [
    {
      "fase": "220", "programado": 220, "logrado": 219.9, "iniciadosPct": 99.95, "omitidos": 12,
      "personas": 19791, "p95Ms": 180.4, "p95Cota": { "min": 176.0, "max": 186.2 },
      "erroresPct": 0.02, "cumple": true, "motivos": [],
      "generadores": [{ "segmento": 0, "iniciados": 6597 }]
    }
  ],
  "ultimoEscalonQueCumple": { "fase": "220", "personas": 19800 },
  "metaAlcanzada": true,
  "completa": true,
  "distribuida": {
    "ejecucion": "1234567890", "lanzadoPor": "usuario", "aprobadoPor": "revisor",
    "dominio": "pruebas.example", "fecha": "2026-12-02T15:00:00.000Z",
    "parametros": { "generadores": 4, "perfil": "capacidad", "meta": 220, "entornoDePruebas": false },
    "generadores": [{ "segmento": 0, "estado": "completo", "latenciaBase": { "p50Ms": 118.2, "p95Ms": 131.0 } }]
  },
  "aclaracion": "Mide rendimiento sostenido con sesiones reutilizadas; no demuestra 20 000 conexiones simultáneas ni el pico de inicios de sesión."
}
```

## Reglas

- `logrado` = Σ iniciados / `duracionS`; `programado` = Σ tasa de los segmentos (igual a la tasa de la fase).
- `erroresPct` = máx(Σ fallidas / Σ peticiones, 1 − Σ checksCorrectos / Σ checksTotales) × 100, como en la spec 031.
- `p95Ms`: la distribución conjunta ponderada por peticiones, a partir de los cuantiles de cada generador (research R4). `p95Cota` = [mín, máx] de los p95 de los generadores.
- `cumple`: los mismos umbrales de la spec 031 (`p95Ms` < 500, errores < 1 %, iniciados ≥ 99 %).
- `tipo`:
  - `INCOMPLETA` si falta algún parcial, alguno es `tardio` o falta una fase;
  - si no, `NO CONCLUYENTE (red)` si alguna `latenciaBase.p95Ms` > 250;
  - si no, `DEFINITIVA (generador separado)`.
- `metaAlcanzada` es `true` solo con `tipo` DEFINITIVA y todas las fases cumpliendo.

## Markdown (`resumen-distribuido.md`)

1. Título y estado destacado («DEFINITIVA (generador separado)», «INCOMPLETA» o «NO CONCLUYENTE (red)»).
2. Datos de la ejecución: dominio, fecha, quién la lanzó y aprobó, parámetros, entorno de pruebas.
3. Tabla por fase: Fase · Programado · Logrado · Iniciados · Personas · p95 (cota) · Errores · Resultado.
4. Último escalón que cumple y meta.
5. Tabla de generadores: segmento, estado, iniciados totales, latencia base p50/p95.
6. Aclaración de lo que mide y lo que no.
