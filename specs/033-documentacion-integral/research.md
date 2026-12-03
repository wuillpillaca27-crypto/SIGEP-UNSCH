# Investigación: Documentación técnica integral

## Decisiones y hallazgos

### Fuente de verdad para afirmaciones actuales

- **Decisión**: Contrastar cada afirmación de estado actual con los archivos del árbol Git de `main`; consultar la constitución y las specs versionadas para las decisiones del proyecto. Usar el borrador de `docs/05-documentacion-integral/README.md` como fuente de temas y como evidencia histórica, no como fuente automática de hechos actuales.
- **Fundamento**: La rama de trabajo actual es `033-documentacion-integral` y el usuario exige verificar contra `main`. El borrador y los artefactos de esta funcionalidad aparecen como no versionados en el estado revisado; por ello no deben confundirse con fuentes confirmadas de la rama `main`.
- **Alternativas consideradas**: Tratar el borrador como plenamente autorizado; rechazada porque perpetuaría posibles rutas, versiones o comandos obsoletos. Usar el árbol de trabajo como si fuera `main`; rechazado porque contiene cambios no versionados.

### Cifras de capacidad

- **Decisión**: Mantener cifras solo cuando exista evidencia identificable en `main` o un resultado versionado que pueda citarse. Presentar los resultados históricos u orientativos con fecha, fuente y limitaciones. La auditoría encontró la cifra aproximada de 19 800 en `specs/031-escalabilidad-capacidad/resultados/RESULTADO-CAPACIDAD.md`: corresponde a 220 recorridos/s durante 10 minutos, p95 126,3 ms y 0 % de errores, en una prueba orientativa donde SIGEP y k6 compartían la laptop. Conservarla como resultado histórico/orientativo; indicar que la medición definitiva con servidor aislado permanece pendiente. La corrida optimizada se identifica en el repositorio como `specs/031-escalabilidad-capacidad/resultados/k6-capacidad-4replicas-OPTIMIZADO.txt` y `specs/031-escalabilidad-capacidad/resultados/resumen-capacidad-cap031-4r-despues.json`. El informe contiene algunas referencias antiguas a nombres inexistentes; la guía cita solo rutas verificadas.
- **Fundamento**: La spec exige distinguir mediciones orientativas de garantías y no elevar datos no comprobados a hechos actuales.
- **Alternativas consideradas**: Mantener la cifra como garantía de producción; descartada porque la fuente la califica como orientativa. Omitirla; descartada porque existe un informe versionado y puede conservarse con límites explícitos.

### Secretos y ejemplos

- **Decisión**: Documentar nombres de variables, rutas de plantillas y comandos seguros cuando estén confirmados. Usar marcadores como `<valor-local>` y nunca copiar valores reales de `.env`, credenciales, tokens o contraseñas.
- **Fundamento**: La constitución v1.4.0 prohíbe versionar secretos y la spec prohíbe exponerlos en el documento.
- **Alternativas consideradas**: Copiar configuraciones reales para facilitar el despliegue; descartada por riesgo de filtración.

### Verificación de `probar-todo.ps1`

- **Decisión**: Ejecutar `probar-todo.ps1` sin modificarlo y confirmar que la ejecución termina con cinco resultados `[OK]` para `Jest server`, `Jest client`, `Newman`, `k6 humo` y `k6 limitador`.
- **Fundamento**: FR-010 y SC-005 piden conservar cinco `[OK]`; el script emite cada uno solo si el paso correspondiente termina con código cero. La ejecución es una verificación de aceptación solicitada, no una prueba nueva ni un cambio de código.
- **Alternativas consideradas**: Contar solo las cinco invocaciones estáticamente; descartada porque no demuestra cinco resultados exitosos. Cambiar el script o reemplazar sus pruebas para forzar la cuenta; descartada porque excede el alcance documental y alteraría la evidencia.

### Evidencia de ejecución durante la implementación

- **Resultado**: Se ejecutó el `probar-todo.ps1` existente sin modificarlo. Jest server terminó con 29 suites y 206 pruebas aprobadas (1 omitida); Jest client terminó con 26 suites y 107 pruebas aprobadas. El resumen fue 2 `[OK]` y 3 `[FALLA]` (Newman, k6 humo y k6 limitador) porque Docker no pudo conectarse al motor (`docker_engine` no disponible en este entorno). Por ello, el criterio de cinco `[OK]` queda pendiente de repetir en un entorno con Docker activo.
- **Integridad del alcance**: `git diff --exit-code -- probar-todo.ps1` no reportó cambios; tampoco hay archivos modificados en `client/`, `server/`, `deploy/`, `tests/` o `.github/`. La búsqueda de asignaciones típicas de secretos en los tres README no encontró coincidencias.

### Verificación de enlaces y cobertura

- **Decisión**: Comprobar los enlaces relativos desde ambas ubicaciones de README y enlazar el índice a cada encabezado que finalmente exista. Comparar la cobertura con las 17 secciones requeridas, aunque se cambien títulos o se reubique contenido.
- **Fundamento**: Un índice o enlace que no resuelve impide el acceso a la documentación; las 17 áreas corresponden al alcance explícito del usuario.
- **Alternativas consideradas**: Conservar enlaces sin comprobación; descartada porque el criterio de éxito requiere destinos válidos.

### Contratos e infraestructura

- **Decisión**: No crear contratos externos, modelos de API ni recursos de infraestructura. La entrega es documentación interna del repositorio.
- **Fundamento**: No se define una interfaz nueva para consumidores o sistemas externos; FR-007 excluye cambios de código.
- **Alternativas consideradas**: Crear contratos de interfaz vacíos; descartada porque no hay interfaz nueva y solo agregaría artefactos sin uso.

## Mapa de fuentes inspeccionado en `main`

- **Sistema**: `docs/01-analisis-de-sistema/` y los documentos C4 `docs/04-modelo-c4/Nivel1..4*.md`.
- **Servidor y base de datos**: `server/package.json`, `server/prisma/schema.prisma`, `server/prisma/migrations/`, `server/src/index.js`, `server/src/identidad.js` y `server/src/middleware/observabilidad.js`.
- **Cliente**: `client/package.json`, `client/next.config.ts` y `client/app/lib/api.ts`.
- **Despliegue y observabilidad**: `deploy/docker-compose.prod.yml`, `deploy/nginx/nginx.conf`, `deploy/pgbouncer/`, `deploy/observabilidad/` y workflows de `.github/workflows/`.
- **Contratos históricos**: `docs/legacy/openspec/api-contracts.md` y `docs/legacy/openspec/data-models.md`.
- **Riesgo de rutas**: `main` contiene tanto `docs/03-diseno-de-software/` como `docs/03-diseno-de-software/`; al documentar rutas se debe mantener exactamente la grafía de la fuente.

## Riesgos residuales

- Si `main` no contiene evidencia de una afirmación del borrador, deberá eliminarse o declararse histórica/estimada; no se inferirá como realidad vigente.
- Si el estado local de `main` no refleja el remoto, el plan valida únicamente la referencia local disponible y no asume acceso de red ni sincronización.





## Revisión usada para la auditoría

La referencia local de `main` empleada en esta ejecución es `79f7d8100fa3733f1cfeaaba4f43d1a871e5b6be`. La auditoría no sincroniza ni presupone cambios remotos posteriores.
