# Guía de validación documental

Esta guía describe comprobaciones que deberán realizarse al implementar Spec 033. No requiere modificar ni ejecutar el código de SIGEP.

## Preparación

- Abrir el repositorio y confirmar que la rama local `main` está disponible.
- Usar el árbol de `main` como fuente para las afirmaciones actuales y mantener el borrador como material de entrada.
- No abrir ni copiar valores de archivos `.env` a la documentación.

## Comprobaciones

1. Revisar las 17 áreas solicitadas en `docs/05-documentacion-integral/README.md`; por cada afirmación actual de versión, ruta, comando o fragmento, anotar el archivo fuente de `main` y corregir discrepancias.
2. Revisar el catálogo de specs 001–032 contra las carpetas y archivos presentes en `main`; no atribuir estado integrado a documentos ausentes de esa referencia.
3. Revisar la cifra aproximada de capacidad y conservarla únicamente con evidencia rastreable y límites explícitos; de lo contrario, marcarla como estimación/antecedente no verificado u omitirla.
4. Confirmar que el índice enlaza cada encabezado principal existente.
5. Seguir desde `README.md` de la raíz y desde el README de `docs/04-modelo-c4` los enlaces hacia `docs/05-documentacion-integral/README.md`.
6. Buscar en los cambios documentales cadenas sensibles y revisar manualmente los ejemplos para asegurar que solo contienen nombres de variables o marcadores sin valor real.
7. Ejecutar `probar-todo.ps1` sin modificarlo y comprobar que finaliza con cinco resultados `[OK]`; registrar el resultado y cualquier limitación del entorno.
8. Revisar `git diff --name-only` para comprobar que los cambios de implementación se limitan a documentación; los artefactos Spec Kit permanecen bajo `specs/033-documentacion-integral/`.

## Resultado esperado

La guía queda enlazada desde ambos puntos de entrada, su índice y sus rutas funcionan, las afirmaciones verificables coinciden con `main`, los datos inciertos están claramente etiquetados, no se introducen secretos y el script de verificación no se modifica.

## Evidencia a registrar

Anotar en las tareas de implementación las rutas consultadas, los enlaces comprobados, la revisión de contenido sensible y la salida de la ejecución de `probar-todo.ps1`. No registrar valores secretos ni afirmar ejecuciones de pruebas que no se realizaron.

