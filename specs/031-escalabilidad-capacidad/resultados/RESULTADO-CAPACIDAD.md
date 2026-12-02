# Resultado de capacidad – SIGEP-UNSCH (spec 031)

**Resultado:** META ALCANZADA – 220 recorridos/s sostenidos 10 min ≈ **19 800 personas**, p95 126 ms, 0 % de errores.
Entorno: 4 réplicas API, Nginx, PgBouncer, Redis, PostgreSQL 18, 20 000 cuentas, laptop 8 CPU / 7,7 GiB, k6 2.4.0. Prueba ORIENTATIVA.
Modelo: 1 recorrido cada 90 s por persona (personas = recorridos/s × 90).

| Fase | Logrado | Personas | p95 (ms) | Errores | Resultado |
|---|---|---|---|---|---|
| 40/s | 40,0 | 3 600 | 34,4 | 0 % | CUMPLE |
| 80/s | 80,0 | 7 200 | 120,5 | 0 % | CUMPLE |
| 120/s | 120,0 | 10 800 | 48,7 | 0 % | CUMPLE |
| 160/s | 160,0 | 14 400 | 85,2 | 0 % | CUMPLE |
| 200/s | 200,0 | 17 999 | 163,2 | 0 % | CUMPLE |
| 220/s | 220,0 | 19 800 | 108,6 | 0 % | CUMPLE |
| Sostenida 10 min | 220,0 | 19 800 | 126,3 | 0 % | CUMPLE |

## Evolución
| Corrida | Archivo | Último escalón | Personas |
|---|---|---|---|
| 1 réplica | k6-capacidad.txt | 40/s | 3 600 |
| 4 réplicas sin optimizar | k6-capacidad-4replicas.txt | 80/s | 7 200 |
| **4 réplicas optimizado** | **k6-capacidad-4replicas-OPTIMIZADO.txt** | **220/s sostenido** | **19 800** |

Limitación: mide rendimiento sostenido con sesiones reutilizadas, no 20 000 logins simultáneos. Medición definitiva en servidor (specs 032-033).
Producción verificada: verificar-produccion.txt (9/9) y verificar-observabilidad.txt (15/15, 4 réplicas).