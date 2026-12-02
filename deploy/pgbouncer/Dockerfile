# PgBouncer para SIGEP (spec 031): imagen mínima sobre Alpine, sin contraseñas en la imagen.
# La configuración y userlist.txt se generan al arrancar desde variables de entorno (iniciar.sh).
FROM alpine:3.22
RUN apk add --no-cache pgbouncer \
  && addgroup -S pgbouncer && adduser -S -D -H -G pgbouncer pgbouncer \
  && mkdir -p /etc/pgbouncer /var/run/pgbouncer \
  && chown -R pgbouncer:pgbouncer /etc/pgbouncer /var/run/pgbouncer /var/log/pgbouncer
COPY --chmod=0755 iniciar.sh /usr/local/bin/iniciar-pgbouncer
USER pgbouncer
EXPOSE 6432
HEALTHCHECK --interval=5s --timeout=3s --retries=20 CMD nc -z 127.0.0.1 6432 || exit 1
ENTRYPOINT ["/usr/local/bin/iniciar-pgbouncer"]
