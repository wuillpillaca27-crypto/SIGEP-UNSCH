# Ejecuta TODAS las pruebas de SIGEP como en GitHub Actions y guarda los reportes en .\reportes
# Uso: powershell -ExecutionPolicy Bypass -File .\probar-todo.ps1   (opcional: -SinApi)
param([switch]$SinApi)
$ErrorActionPreference = "Continue"
$raiz = $PSScriptRoot
$reportes = Join-Path $raiz "reportes"
New-Item -ItemType Directory -Force $reportes | Out-Null
$resultados = [ordered]@{}

Remove-Item Env:SIGEP_DEMOSTRACION -ErrorAction SilentlyContinue
Remove-Item Env:SIGEP_LOGIN_LIMITE -ErrorAction SilentlyContinue
$docker = Join-Path $env:LOCALAPPDATA "Programs\DockerDesktop\resources\bin"
if ((Test-Path $docker) -and ($env:Path -notlike "*$docker*")) { $env:Path += ";$docker" }

$deploy = Join-Path $raiz "deploy"
$stackEncendido = $false
if (Get-Command docker -ErrorAction SilentlyContinue) {
  $activos = docker ps --filter "label=com.docker.compose.project=sigep" -q 2>$null
  if ($activos) {
    $stackEncendido = $true
    Write-Host "`n== Pausando el stack de produccion mientras se prueba ==" -ForegroundColor Yellow
    Push-Location $deploy
    docker compose --env-file .env.prod -f docker-compose.prod.yml --profile observabilidad stop | Out-Null
    Pop-Location
  }
}

function Ejecutar($nombre, $carpeta, [scriptblock]$accion) {
  Write-Host "`n== $nombre ==" -ForegroundColor Cyan
  Push-Location (Join-Path $raiz $carpeta)
  & $accion
  $resultados[$nombre] = ($LASTEXITCODE -eq 0)
  Pop-Location
}

try {
  Ejecutar "Jest server" "server" { npm test -- --json --outputFile="$reportes\jest-server.json" }
  Ejecutar "Jest client" "client" { npm test -- --json --outputFile="$reportes\jest-client.json" }
  if (-not $SinApi) {
    if (Get-Command docker -ErrorAction SilentlyContinue) {
      Ejecutar "Newman" "server" { npm run test:api:newman *> "$reportes\newman.txt" }
      Ejecutar "k6 humo" "server" { npm run test:api:humo *> "$reportes\k6-humo.txt" }
      Ejecutar "k6 limitador" "server" { npm run test:api:limitador *> "$reportes\k6-limitador.txt" }
    } else {
      Write-Host "Docker no esta disponible: se omiten Newman y k6." -ForegroundColor Yellow
    }
  }
} finally {
  if ($stackEncendido) {
    Write-Host "`n== Reanudando el stack de produccion ==" -ForegroundColor Yellow
    Push-Location $deploy
    docker compose --env-file .env.prod -f docker-compose.prod.yml --profile observabilidad start | Out-Null
    Pop-Location
  }
}

Write-Host "`n================ RESUMEN ================"
foreach ($nombre in $resultados.Keys) {
  if ($resultados[$nombre]) { Write-Host "  [OK]    $nombre" -ForegroundColor Green }
  else { Write-Host "  [FALLA] $nombre" -ForegroundColor Red }
}
Write-Host "`nReportes en: $reportes"
Write-Host "Cobertura:   server\coverage\lcov-report\index.html y client\coverage\lcov-report\index.html"
if ($resultados.Values -contains $false) { exit 1 }
