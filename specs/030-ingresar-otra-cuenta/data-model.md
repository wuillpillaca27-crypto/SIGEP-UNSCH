# Modelo de datos: Ingresar con otra cuenta desde el asistente

No hay entidades persistentes, cambios de esquema ni migraciones. Solo existe estado transitorio de interfaz.

| Entidad.campo | Origen | Regla |
|---|---|---|
| `EstadoAsistente.visibilidad` | `opciones`, `compatibles`, `textoMotivo` | Visible solo con opciones cargadas, sin compatibles y sin motivo de indisponibilidad |
| `EstadoAsistente.destino` | Ruta y query actuales | Se fija al pulsar; conserva `tramite` y `programa`; sin datos personales ni credenciales |
| `EstadoAsistente.ocupado` | Estado existente `ocupado` | Se activa al pulsar y no se restablece |

## Transiciones

| Desde | Evento | Hacia |
|---|---|---|
| Aviso disponible | Pulsar botón | Cerrando |
| Cerrando | Éxito, error o rechazo del cierre | Login con destino preservado |
| Cerrando | 5 segundos sin respuesta | Login con destino preservado |
| Cerrando | Nueva pulsación | Sin efecto |
| Login | Ingreso correcto de estudiante autorizado | Asistente del trámite preservado |
