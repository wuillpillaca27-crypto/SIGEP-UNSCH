# Modelo C4 de SIGEP-UNSCH

Diagramas de arquitectura del sistema, organizados por nivel:

1. [Nivel 1: contexto del sistema](Nivel1-DiagramadeContextodelSistema.md)
2. [Nivel 2: contenedores](Nivel2-DiagramadeContenedores.md)
3. [Nivel 3: componentes](README.md#nivel-3-componentes)
4. [Nivel 4: código](Nivel4-DiagramadeCodigo.md)

Consulta también la [documentación técnica integral](../05-documentacion-integral/README.md) para conocer la arquitectura, las rutas de código y las instrucciones de operación.

Consulta la [matriz de trazabilidad SDD](../05-documentacion-integral/matriz-trazabilidad-sdd.md) para relacionar los archivos principales con sus especificaciones.

## Nivel 3: componentes

El contenedor API expone las rutas de pagos para que estudiantes registren sus intentos y consulten medios institucionales, mientras Tesorería busca pagos, revisa comprobantes privados y registra decisiones. La administración configura los datos oficiales de cada modalidad. El backend obtiene el monto de `ConfiguracionTramite`, aplica la compuerta antes de presentar la solicitud y persiste pagos e historial en PostgreSQL; notificaciones y auditoría se escriben en la misma transacción. Los comprobantes y QR usan el almacenamiento privado existente. El contenedor web integra la tarjeta de pagos en Mis Trámites, el panel de Tesorería y la configuración administrativa. No hay integración automática con Yape, Plin ni bancos.
