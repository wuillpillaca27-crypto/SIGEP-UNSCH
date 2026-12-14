# Especificación: Publicación de SIGEP-UNSCH en AWS

**Rama**: `038-despliegue-oracle-cloudflare`  
**Creada**: 2026-12-06  
**Estado**: En servicio de demostración; endurecimiento de producción pendiente  
**Entrada**: El despliegue público de SIGEP-UNSCH se realizó en AWS. Esta especificación registra el funcionamiento observado, las decisiones confirmadas y las tareas aún necesarias antes de usarlo como producción institucional.

## Clarifications

### Session 2026-12-06

- Q: ¿Qué plataforma se utilizará para alojar SIGEP? → A: AWS, cuenta nueva con plan gratuito en Ohio; Oracle se descartó porque no aceptó la tarjeta débito. Azure for Students y el equipo propio quedan como alternativas.
- Q: ¿Qué tipo de servidor se eligió? → A: Un servidor pequeño para la demostración; las capacidades y el sistema elegidos están en “Insumos para el plan”.
- Q: ¿Cómo se limita el acceso administrativo? → A: Solo desde la dirección de red actual del administrador; las conexiones web directas al servidor están cerradas.
- Q: ¿Cómo se publica la demostración? → A: Con una dirección HTTPS temporal que puede cambiar al reiniciar; una dirección estable con dominio propio queda como mejora futura.
- Q: ¿Qué configuración corresponde al servidor elegido? → A: Ajustes reducidos, compilación de a un componente y sin paneles de operación; los valores están en “Insumos para el plan”.
- Q: ¿Qué se comprobó en el servidor? → A: Sus componentes están funcionando, la actualización de datos terminó correctamente, el portal respondió desde el servidor y desde Internet, y la página de métricas no quedó pública.
- Q: ¿Cómo se tratarán las cuentas? → A: La demostración usa cuentas de prueba; producción debe crear un único administrador independiente.
- Q: ¿Cómo se administran los costos? → A: Detener el servidor cuando no se usa y vigilar el presupuesto; revisar los recursos persistentes aunque esté detenido.

## Historias de usuario

### HU1 — Acceder al portal de demostración (Prioridad: P1)

Como estudiante o integrante de la UNSCH, quiero abrir el portal mediante una dirección HTTPS para usar la demostración sin conectarme directamente al servidor.

**Por qué es prioridad**: permite comprobar el sistema desde fuera de la red del equipo administrador.

**Prueba independiente**: abrir la dirección pública vigente desde un navegador externo y completar la página inicial.

**Escenarios de aceptación**:

1. **Dado** que el servicio y el túnel están activos, **cuando** una persona abre la dirección vigente, **entonces** recibe la página de SIGEP por HTTPS.
2. **Dado** que el servidor se reinició, **cuando** el administrador obtiene la nueva dirección y actualiza la configuración pública, **entonces** el portal vuelve a abrir con la dirección actualizada.
3. **Dado** que una persona intenta entrar directamente a los puertos web del servidor, **cuando** la conexión llega desde Internet, **entonces** el acceso es rechazado.

### HU2 — Mantener acceso administrativo restringido (Prioridad: P1)

Como administrador, quiero conservar un acceso remoto limitado a mi dirección de red para poder operar la instancia y reducir intentos de acceso no autorizado.

**Por qué es prioridad**: la demostración está disponible en Internet y requiere una vía administrativa protegida.

**Prueba independiente**: desde la dirección autorizada se puede administrar el servidor; desde otra dirección no autorizada no se puede abrir la sesión.

**Escenarios de aceptación**:

1. **Dado** que el administrador tiene acceso vigente, **cuando** se conecta con su credencial privada, **entonces** obtiene acceso administrativo.
2. **Dado** que cambia la dirección de red del administrador, **cuando** actualiza el acceso permitido a la nueva dirección, **entonces** puede volver a conectarse sin ampliar el acceso a otras personas.
3. **Dado** que cambia la clase de dirección de red, **cuando** se actualiza el acceso permitido, **entonces** se reemplaza por una autorización nueva del tipo correcto.

### HU3 — Operar la demostración sin perder la configuración (Prioridad: P1)

Como operador, quiero iniciar, detener y verificar la demostración con su configuración protegida para limitar el consumo de recursos y recuperar el acceso después de un reinicio.

**Por qué es prioridad**: la cuenta gratuita es temporal y el costo del servidor debe vigilarse.

**Prueba independiente**: detener y volver a iniciar la instancia, verificar servicios y migraciones, recuperar la nueva dirección pública y confirmar que no se publicaron secretos.

**Escenarios de aceptación**:

1. **Dado** que el servicio se ha iniciado, **cuando** se comprueba su estado, **entonces** sus componentes aparecen saludables y las migraciones terminan correctamente.
2. **Dado** que el administrador detiene la instancia cuando no la usa, **cuando** la inicia de nuevo, **entonces** conserva los datos persistentes y verifica los servicios antes de anunciar la dirección pública.
3. **Dado** que finaliza el periodo/crédito del plan gratuito, **cuando** el equipo decide continuar, **entonces** revisa el presupuesto y la autorización institucional antes de cambiar a un plan con cobro.

### HU4 — Usar cuentas adecuadas para demostración y producción (Prioridad: P1)

Como responsable institucional, quiero distinguir las cuentas de demostración de las cuentas productivas para evitar que credenciales compartidas se conviertan en accesos oficiales.

**Por qué es prioridad**: las cuentas demo son necesarias para validar el sistema, pero no son adecuadas para producción.

**Prueba independiente**: la demostración usa únicamente cuentas generadas en el servidor y producción dispone de un procedimiento separado para crear un solo administrador.

**Escenarios de aceptación**:

1. **Dado** que se siembran cuentas para la demostración, **cuando** se ejecuta el sembrado aislado, **entonces** las contraseñas se guardan solo en el archivo protegido del servidor.
2. **Dado** que se prepara un entorno productivo, **cuando** se crea el acceso inicial, **entonces** se crea un único administrador con contraseña aleatoria y no se siembran usuarios demo.

## Casos límite

- Si se reinicia el servidor y la dirección temporal cambia, el administrador obtiene la dirección de los registros del túnel y actualiza la configuración pública antes de comunicar el portal.
- Si cambia la dirección de red del administrador, se elimina o actualiza el acceso antiguo y se autoriza únicamente la nueva dirección.
- Si se necesita cambiar la clase de dirección autorizada, se elimina el acceso anterior y se crea uno nuevo del tipo correcto.
- Si se detiene la instancia, no se producen respaldos nuevos mientras está detenida; el operador verifica el estado y el respaldo al volver a iniciarla.
- Si el saldo de crédito se agota o termina el periodo gratuito, no se continúa en un plan con cobro sin autorización institucional.
- Si falta una contraseña o llave, se detiene el acceso administrativo; no se guardan credenciales en el repositorio ni se recuperan desde el historial de Git.

## Requisitos funcionales

- **RF-001**: El portal de demostración debe ser accesible mediante HTTPS sin aceptar conexiones web directas a la máquina desde Internet.
- **RF-002**: El acceso administrativo remoto debe limitarse a la llave privada del administrador y a su dirección de red individual previamente autorizada.
- **RF-003**: Si cambia la dirección IP administrativa, la guía debe indicar cómo consultarla y actualizar la regla restringida; para cambiar entre versiones de direcciones debe eliminarse la regla anterior y crearse otra del tipo correcto.
- **RF-004**: La dirección pública temporal debe poder recuperarse después de un reinicio y la configuración del portal debe actualizarse antes de volver a anunciarla.
- **RF-005**: Las contraseñas y claves del sistema deben generarse y permanecer protegidas en el servidor; nunca deben guardarse en los archivos compartidos del proyecto.
- **RF-006**: La demostración puede usar cuentas demo creadas en el servidor por un proceso temporal, sin cambiar el script de sembrado; sus contraseñas quedan solo en un archivo privado con permisos restringidos.
- **RF-007**: Un entorno productivo debe contar con un procedimiento distinto que cree solo un administrador con contraseña aleatoria y no ejecute el sembrado demo.
- **RF-008**: La información interna del sistema y las páginas de diagnóstico no deben quedar disponibles desde Internet.
- **RF-009**: El operador debe poder detener la instancia cuando no la usa y revisar el presupuesto de AWS; antes de pasar a un plan con cobro debe obtener aprobación institucional.
- **RF-010**: La guía debe distinguir el costo de cómputo mientras la instancia funciona de los recursos persistentes que pueden seguir consumiendo crédito mientras está detenida.
- **RF-011**: Antes de informar disponibilidad, el operador debe confirmar que los componentes funcionan, las actualizaciones de datos terminaron correctamente, el portal abre desde el servidor y desde Internet, y las páginas de diagnóstico no están disponibles públicamente.
- **RF-012**: Las cifras de capacidad de este servidor solo pueden publicarse con la evidencia de su medición; el resultado de 15 000–20 000 personas obtenido en otro hardware debe identificarse por separado.
- **RF-013**: La documentación debe dejar registrado que Oracle Cloud se descartó tras el rechazo de la tarjeta débito, y que Azure for Students y el equipo propio son alternativas para una migración futura.

## Fuera de alcance

- Convertir la dirección temporal del túnel en un hostname estable; un túnel con nombre y dominio institucional queda como mejora futura.
- Afirmar que las cuentas demo son apropiadas para producción.
- Atribuir a este servidor resultados de capacidad obtenidos en otro hardware.
- Aprobar automáticamente cargos o convertir la cuenta AWS a un plan pagado.

## Supuestos

- La instancia documentada sirve para una demostración limitada; no se considera producción institucional hasta completar las tareas abiertas de seguridad, administración inicial y recuperación.
- La dirección temporal puede cambiar después de reiniciar el servidor o el servicio de publicación, y el administrador actualizará la configuración antes de compartirla de nuevo.
- Las credenciales de demostración no son credenciales oficiales y no se publican fuera del servidor protegido.
- La cuenta de AWS mantiene su plan gratuito mientras el periodo y el crédito estén disponibles; cualquier continuidad con cobro requiere una decisión institucional.
- No hay cifras k6 disponibles en esta actualización. La capacidad se dejará como no medida hasta recibir evidencia del servidor actual.

## Criterios de éxito

- **CE-001**: En la verificación registrada, el portal devuelve respuesta satisfactoria desde el servidor y desde la dirección HTTPS vigente.
- **CE-002**: Los servicios quedan saludables y las actualizaciones de base de datos terminan sin error antes de comunicar disponibilidad.
- **CE-003**: Solo la dirección individual autorizada del administrador puede abrir acceso remoto; no hay acceso web entrante directo.
- **CE-004**: Las páginas de operación interna no se muestran a las personas que visitan el portal.
- **CE-005**: Ningún secreto ni contraseña demo aparece en el repositorio; las credenciales demo se mantienen en el archivo privado del servidor.
- **CE-006**: La guía explica reinicio, dirección temporal cambiante, presupuesto y recursos que siguen activos al detener la instancia.
- **CE-007**: El informe de capacidad identifica servidor, fecha y límites reales; diferencia expresamente cualquier prueba hecha en otro hardware.

## Insumos para el plan

Los detalles de infraestructura y configuración están en [plan.md](plan.md#insumos-para-el-plan). La spec conserva los resultados y necesidades de usuario; la arquitectura y los comandos operativos se mantienen en los documentos de planificación.

