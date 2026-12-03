# Especificación: Documentación técnica integral de SIGEP-UNSCH

**Rama de funcionalidad**: `033-documentacion-integral`

**Creada**: 2026-12-02

**Estado**: Borrador

**Entrada**: Descripción del usuario: "Spec 033 – Documentación técnica integral de SIGEP-UNSCH. Convertir el borrador de `docs/05-documentacion-integral/README.md` en documentación oficial versionada, verificando datos, rutas, versiones y fragmentos de código contra `main`; enlazar desde los README requeridos; agregar índice; documentar mantenimiento por cada spec nueva; excluir secretos; limitar el cambio a documentación, respetar constitución v1.4.0 y conservar cinco `[OK]` en `probar-todo.ps1`."

## Escenarios de usuario y pruebas

### Historia de usuario 1 - Consultar documentación oficial confiable (Prioridad: P1)

Como integrante del equipo del proyecto, quiero consultar una guía técnica integral que coincida con el estado actual de `main`, para comprender y operar SIGEP-UNSCH sin depender de información desactualizada.

**Por qué esta prioridad**: La documentación solo es útil como referencia oficial si sus afirmaciones reflejan el repositorio vigente.

**Prueba independiente**: Revisar cada sección del documento publicado y comprobar sus afirmaciones verificables frente a los archivos y configuraciones actuales de `main`.

**Escenarios de aceptación**:

1. **Dado** el borrador de 17 secciones, **cuando** se convierta en documentación oficial, **entonces** cada versión, ruta, comando y fragmento de código citado habrá sido contrastado con el contenido de `main` y corregido si difiere.
2. **Dado** que algún dato no pueda verificarse con el repositorio, **cuando** se redacte la documentación, **entonces** se identificará claramente como pendiente, estimación o resultado histórico y no se presentará como hecho actual confirmado.
3. **Dado** que una cifra de capacidad se documente, **cuando** se consulte, **entonces** se distinguirá su evidencia y alcance para no confundir una medición orientativa con una garantía de producción.

### Historia de usuario 2 - Encontrar la guía desde la documentación principal (Prioridad: P1)

Como lector del repositorio, quiero llegar a la guía integral desde los puntos de entrada principales, para ubicarla sin conocer previamente su ruta.

**Por qué esta prioridad**: Los enlaces visibles convierten el documento en una referencia accesible del proyecto.

**Prueba independiente**: Seguir los enlaces añadidos desde el README raíz y desde `docs/04-modelo-c4` y confirmar que llevan al documento integral.

**Escenarios de aceptación**:

1. **Dado** el README de la raíz, **cuando** se consulte su sección de documentación, **entonces** incluirá un enlace válido al documento integral.
2. **Dado** el README de `docs/04-modelo-c4`, **cuando** se consulte, **entonces** incluirá un enlace relativo válido al documento integral.
3. **Dado** el documento integral, **cuando** se abra, **entonces** comenzará con un índice cuyos enlaces apunten a sus secciones existentes.

### Historia de usuario 3 - Mantener la documentación y proteger información sensible (Prioridad: P1)

Como mantenedor del proyecto, quiero una regla clara para actualizar la documentación cuando se agreguen especificaciones y asegurar que no contenga secretos, para conservar una referencia útil y segura.

**Por qué esta prioridad**: La guía debe seguir siendo válida después de esta entrega y no exponer credenciales.

**Prueba independiente**: Revisar el plan de la funcionalidad para encontrar la regla de mantenimiento y buscar en los cambios documentales valores que parezcan secretos o contraseñas.

**Escenarios de aceptación**:

1. **Dado** que se agrega una nueva spec, **cuando** se completa su documentación, **entonces** la sección de mantenimiento exige revisar y actualizar las secciones de la guía que esa spec afecte.
2. **Dado** el contenido y los ejemplos documentados, **cuando** se revisen, **entonces** no incluirán secretos, contraseñas reales ni valores de `.env`.
3. **Dado** que el alcance es solo documentación, **cuando** se implementen los cambios, **entonces** no se modificarán archivos de código y `probar-todo.ps1` conservará cinco marcadores `[OK]`.
4. **Dado** que la constitución del proyecto está en v1.4.0, **cuando** se redacte la guía, **entonces** estará en español y reflejará la arquitectura documentada aplicable.

### Casos límite

- Una ruta mencionada en el borrador ya no existe en `main`: se corrige o se elimina la referencia.
- Un comando o fragmento ha cambiado: se actualiza para coincidir con el archivo vigente o se presenta como histórico.
- Una especificación futura aún no existe: no se describe como integrada ni se incorpora como hecho del catálogo vigente.
- Un ejemplo de configuración contiene campos sensibles: se reemplazan por marcadores no secretos o se omite.
- Un enlace relativo desde `docs/04-modelo-c4` resuelve a una ubicación incorrecta: se corrige antes de cerrar la documentación.
- La verificación del script total encuentra un número de `[OK]` distinto de cinco: no se altera el código del script; se registra la discrepancia y se resuelve dentro del alcance documental permitido.

## Requisitos

### Requisitos funcionales

- **FR-001**: La documentación oficial MUST cubrir las 17 secciones del borrador, incluyendo SDD y constitución, catálogo de specs, arquitectura, estructura del repositorio, backend, frontend, base de datos, seguridad, pruebas, CI/CD, producción, observabilidad, capacidad, comandos, problemas resueltos y próximos pasos, ajustadas al contenido comprobable de `main`.
- **FR-002**: Cada afirmación sobre versión, ruta, comando o código MUST contrastarse con la fuente correspondiente del repositorio y corregirse cuando no coincida.
- **FR-003**: La documentación MUST incluir al inicio un índice navegable con enlaces a las secciones publicadas.
- **FR-004**: El README de la raíz MUST enlazar al documento integral mediante una ruta válida.
- **FR-005**: El README dentro de `docs/04-modelo-c4` MUST enlazar al documento integral mediante una ruta relativa válida.
- **FR-006**: El plan de trabajo MUST establecer que cada especificación nueva requiere revisar y actualizar las secciones de documentación integral que afecte.
- **FR-007**: Los archivos modificados por esta funcionalidad MUST ser documentación del proyecto o artefactos de planificación de Spec Kit; no se cambiará código.
- **FR-008**: Los contenidos y ejemplos MUST excluir secretos, contraseñas reales y valores sensibles procedentes de archivos `.env`.
- **FR-009**: La documentación MUST redactarse en español, respetar la constitución v1.4.0 y reflejar la arquitectura vigente documentada.
- **FR-010**: La entrega MUST conservar el resultado esperado de cinco marcadores `[OK]` en `probar-todo.ps1`, sin cambiar ese script.
- **FR-011**: Las cifras y resultados de capacidad MUST indicar la evidencia disponible y sus límites; no se presentarán mediciones orientativas como garantías.

### Entidades clave

- **Documento integral**: Guía técnica oficial, versionada en el repositorio, con índice, secciones verificadas y referencias a fuentes del proyecto.
- **Especificación**: Registro de alcance y decisiones funcionales cuyo impacto documental se revisa al crear una spec nueva.
- **Fuente verificable**: Archivo o evidencia de `main` que respalda una afirmación de arquitectura, configuración, comando, versión o resultado.

## Criterios de éxito

### Resultados medibles

- **SC-001**: Las 17 secciones previstas están presentes o su contenido se reubica de forma identificable, y las afirmaciones factuales verificables se cotejan con `main`.
- **SC-002**: Los dos puntos de entrada solicitados contienen enlaces que resuelven al documento oficial.
- **SC-003**: El índice contiene un enlace válido para cada sección principal publicada.
- **SC-004**: El plan especifica la actualización documental al incorporar cada nueva spec.
- **SC-005**: La revisión de los cambios no encuentra secretos ni contraseñas reales, no encuentra modificaciones de código y confirma cinco `[OK]` en `probar-todo.ps1`.
- **SC-006**: La documentación declara la constitución v1.4.0 y está redactada en español.

## Supuestos

- `docs/05-documentacion-integral/README.md` es el destino oficial del documento, porque el usuario lo identificó como borrador existente.
- El catálogo oficial actual abarca las specs 001–032; Spec 033 describe la documentación en curso y no debe afirmarse como integrada antes de completar su implementación.
- La verificación de contenido se limita al estado local correspondiente a `main`; cualquier divergencia no presente en ese estado se registra como pendiente de confirmación.
- Solo se editarán documentación y artefactos de especificación/planificación requeridos por Spec Kit.
