#!/bin/sh
# Genera pgbouncer.ini y userlist.txt desde variables de entorno y arranca PgBouncer.
# Variables: PGBOUNCER_DB_HOST, PGBOUNCER_DB_PORT, PGBOUNCER_DB_NAME, PGBOUNCER_DB_USER, PGBOUNCER_DB_PASSWORD,
#            SIGEP_PGBOUNCER_POOL (40), SIGEP_PGBOUNCER_MAX_CLIENTES (400), PGBOUNCER_MAX_CONEXIONES_PG (100).
set -eu

entero() { case "$2" in ''|*[!0-9]*) echo "PgBouncer: $1 debe ser un entero positivo (recibido: '$2')." >&2; exit 1;; esac; }

: "${PGBOUNCER_DB_HOST:=postgres}"
: "${PGBOUNCER_DB_PORT:=5432}"
: "${PGBOUNCER_DB_NAME:?Define PGBOUNCER_DB_NAME}"
: "${PGBOUNCER_DB_USER:?Define PGBOUNCER_DB_USER}"
: "${PGBOUNCER_DB_PASSWORD:?Define PGBOUNCER_DB_PASSWORD}"
POOL="${SIGEP_PGBOUNCER_POOL:-40}"
CLIENTES="${SIGEP_PGBOUNCER_MAX_CLIENTES:-400}"
MAX_PG="${PGBOUNCER_MAX_CONEXIONES_PG:-100}"
RESERVA_POOL=5
RESERVA_OTROS=15   # migraciones, respaldos, exportador de métricas y administración
entero SIGEP_PGBOUNCER_POOL "$POOL"
entero SIGEP_PGBOUNCER_MAX_CLIENTES "$CLIENTES"
entero PGBOUNCER_MAX_CONEXIONES_PG "$MAX_PG"
if [ "$POOL" -lt 1 ] || [ $((POOL + RESERVA_POOL + RESERVA_OTROS)) -gt "$MAX_PG" ]; then
  echo "PgBouncer: SIGEP_PGBOUNCER_POOL ($POOL) + $RESERVA_POOL de reserva + $RESERVA_OTROS para otros clientes supera max_connections de PostgreSQL ($MAX_PG)." >&2
  exit 1
fi

umask 077
escapar() { printf '%s' "$1" | sed 's/"/""/g'; }
printf '"%s" "%s"\n' "$(escapar "$PGBOUNCER_DB_USER")" "$(escapar "$PGBOUNCER_DB_PASSWORD")" > /etc/pgbouncer/userlist.txt
cat > /etc/pgbouncer/pgbouncer.ini <<INI
[databases]
${PGBOUNCER_DB_NAME} = host=${PGBOUNCER_DB_HOST} port=${PGBOUNCER_DB_PORT} dbname=${PGBOUNCER_DB_NAME}

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
unix_socket_dir = /var/run/pgbouncer
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
max_prepared_statements = 200
default_pool_size = ${POOL}
reserve_pool_size = ${RESERVA_POOL}
reserve_pool_timeout = 2
max_client_conn = ${CLIENTES}
max_db_connections = $((POOL + RESERVA_POOL))
server_reset_query =
ignore_startup_parameters = extra_float_digits,options
admin_users = ${PGBOUNCER_DB_USER}
stats_users = ${PGBOUNCER_DB_USER}
log_connections = 0
log_disconnections = 0
INI
echo "{\"nivel\":\"info\",\"evento\":\"pgbouncer\",\"pool\":$POOL,\"maxClientes\":$CLIENTES}"
exec pgbouncer /etc/pgbouncer/pgbouncer.ini
