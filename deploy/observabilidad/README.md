# Observabilidad (spec 029)

```powershell
cd deploy
node generar-secretos.js            # agrega GRAFANA_ADMIN_PASSWORD si falta
docker compose --env-file .env.prod -f docker-compose.prod.yml --profile observabilidad up -d --build --wait
node verificar-observabilidad.js
```

| Herramienta | Dirección | Acceso |
|---|---|---|
| Grafana | http://127.0.0.1:3001 | usuario `admin`, contraseña `GRAFANA_ADMIN_PASSWORD` de `deploy/.env.prod` |
| Prometheus | http://127.0.0.1:9090 | alertas en `/alerts`, objetivos en `/targets` |

Solo escuchan en `127.0.0.1`. En un servidor, usa un túnel: `ssh -L 3001:127.0.0.1:3001 usuario@servidor`.

Ver la contraseña de Grafana (PowerShell): `Select-String -Path .env.prod -Pattern GRAFANA`.
