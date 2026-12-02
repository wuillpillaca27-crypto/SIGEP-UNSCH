$ErrorActionPreference = "Continue"
$raiz = $PSScriptRoot
$rep  = Join-Path $raiz "reportes"
New-Item -ItemType Directory -Force -Path $rep | Out-Null
Remove-Item Env:SIGEP_DEMOSTRACION, Env:SIGEP_LOGIN_LIMITE -ErrorAction SilentlyContinue
$bin = Join-Path $env:LOCALAPPDATA "Programs\DockerDesktop\resources\bin"
if ((Test-Path $bin) -and ($env:Path -notlike "*$bin*")) { $env:Path = "$bin;$env:Path" }

$res = [ordered]@{}
$script:pausados  = @()
$script:detenidos = @()

function Correr($nombre, $carpeta, [string]$comando, $archivo) {
  Write-Host "`n== $nombre ==" -ForegroundColor Cyan
  Push-Location (Join-Path $raiz $carpeta)
  try {
    if ($archivo) { cmd /c "$comando 2>&1" | Tee-Object -FilePath (Join-Path $rep $archivo) }
    else          { cmd /c "$comando" }
    $res[$nombre] = ($LASTEXITCODE -eq 0)
  } catch { $res[$nombre] = $false } finally { Pop-Location }
}

function ConPuerto([string[]]$puertos) {
  foreach ($l in (docker ps --format "{{.ID}}|{{.Names}}|{{.Ports}}")) {
    $id, $nom, $p = $l -split "\|", 3
    foreach ($x in $puertos) { if ($p -match ":$x->") { [pscustomobject]@{Id=$id; Nombre=$nom}; break } }
  }
}

try {
  # 1) Pausar contenedores que no son la BD de pruebas (evita carga durante Jest)
  $bd = @(ConPuerto "55432" | ForEach-Object Id)
  $script:pausados = @(docker ps -q | Where-Object { $bd -notcontains $_ })
  if ($script:pausados.Count) { docker pause $script:pausados | Out-Null }

  Correr "Jest server" "server" "npm test -- --json --outputFile=$rep\jest-server.json" $null
  Correr "Jest client" "client" "npm test -- --json --outputFile=$rep\jest-client.json" $null

  # 2) Liberar puertos 55432 y 18000 para el entorno Docker de pruebas
  $ocupan = @(ConPuerto "55432","18000")
  foreach ($c in $ocupan) { Write-Host "Deteniendo temporalmente $($c.Nombre) (usa el puerto de pruebas)" -ForegroundColor Yellow }
  if ($ocupan.Count) { docker stop ($ocupan | ForEach-Object Id) | Out-Null; $script:detenidos = @($ocupan | ForEach-Object Id) }
  $pend = @($script:pausados | Where-Object { $script:detenidos -notcontains $_ })

  Correr "Newman"       "server" "npm run test:api:newman"    "newman.txt"
  Correr "k6 humo"      "server" "npm run test:api:humo"      "k6-humo.txt"
  Correr "k6 limitador" "server" "npm run test:api:limitador" "k6-limitador.txt"
}
finally {
  if ($script:detenidos.Count) { docker start $script:detenidos | Out-Null }
  $quedan = @($script:pausados | Where-Object { $script:detenidos -notcontains $_ })
  if ($quedan.Count) { docker unpause $quedan | Out-Null }
}

Write-Host "`n================ RESUMEN ================"
$falla = $false
foreach ($k in $res.Keys) {
  if ($res[$k]) { Write-Host "  [OK]    $k" -ForegroundColor Green }
  else          { Write-Host "  [FALLA] $k" -ForegroundColor Red; $falla = $true }
}
Write-Host "`nReportes en: $rep"
Write-Host "Cobertura:   server\coverage\lcov-report\index.html y client\coverage\lcov-report\index.html"
if ($falla) { exit 1 } else { exit 0 }
