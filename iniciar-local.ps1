<#
.SYNOPSIS
  Levanta la API (127.0.0.1:8000) y el cliente (http://localhost:3000) de SIGEP contra la base local sigep_dev.
.DESCRIPTION
  Solo acepta PostgreSQL local en el puerto 5432. Aplica las migraciones pendientes, abre una ventana por
  componente y comprueba salud, origen permitido y el inicio de sesión de la cuenta sintética de maestría.
.PARAMETER Componente
  Uso interno de las ventanas que abre el script: Api o Cliente.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\iniciar-local.ps1
#>
[CmdletBinding()]
param(
    [ValidateSet('', 'Api', 'Cliente')]
    [string]$Componente = ''
)

$ErrorActionPreference = 'Stop'
$Raiz = Split-Path -Parent $PSCommandPath
$Servidor = Join-Path $Raiz 'server'
$Cliente = Join-Path $Raiz 'client'
$OrigenLocal = 'http://localhost:3000'
$ApiLocal = 'http://127.0.0.1:8000'

function Get-UrlSigepDev {
    $archivoEnv = Join-Path $Servidor '.env'
    if (-not (Test-Path -LiteralPath $archivoEnv)) { throw 'Falta server/.env.' }
    $linea = Get-Content -LiteralPath $archivoEnv | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
    if (-not $linea) { throw 'Falta DATABASE_URL en server/.env.' }
    $texto = $linea.Substring('DATABASE_URL='.Length).Trim().Trim('"').Trim("'")
    try { $url = [uri]$texto } catch { throw 'DATABASE_URL no es una URL válida.' }
    $db = [uri]::UnescapeDataString($url.AbsolutePath.TrimStart('/'))
    if ($url.Scheme -ne 'postgresql' -or $url.Host -notin @('localhost', '127.0.0.1', '::1') -or
        $url.Port -ne 5432 -or $db -notin @('sigep', 'sigep_dev')) {
        throw 'Bloqueado: server/.env debe apuntar a PostgreSQL local (localhost:5432/sigep o sigep_dev).'
    }
    $builder = [System.UriBuilder]::new($url)
    $builder.Path = '/sigep_dev'
    return $builder.Uri.AbsoluteUri
}

function Test-PuertoLocal([int]$Puerto) {
    if (Test-NetConnection -ComputerName '127.0.0.1' -Port $Puerto -InformationLevel Quiet -WarningAction SilentlyContinue) { return $true }
    return [bool](Test-NetConnection -ComputerName '::1' -Port $Puerto -InformationLevel Quiet -WarningAction SilentlyContinue)
}

if ($Componente -eq 'Api') {
    $env:DATABASE_URL = Get-UrlSigepDev
    $env:NODE_ENV = 'development'
    $env:SIGEP_DEMOSTRACION = '1'
    $env:HOST = '127.0.0.1'
    $env:PORT = '8000'
    $env:CLIENT_ORIGINS = $OrigenLocal
    Set-Location -LiteralPath $Servidor
    npm.cmd start
    exit $LASTEXITCODE
}

if ($Componente -eq 'Cliente') {
    $env:SIGEP_API_URL = "$ApiLocal/api"
    $env:NEXT_PUBLIC_API_URL = "$ApiLocal/api"
    Remove-Item Env:SIGEP_DEMO_CLIENT -ErrorAction SilentlyContinue
    Set-Location -LiteralPath $Cliente
    npm.cmd run dev -- --hostname ::1 --port 3000
    if ($LASTEXITCODE -ne 0) {
        Write-Host 'Next.js terminó al mostrar su aviso de seguridad; reintentando el mismo inicio local.' -ForegroundColor Yellow
        npm.cmd run dev -- --hostname ::1 --port 3000
    }
    exit $LASTEXITCODE
}

$baseUrl = Get-UrlSigepDev

# PostgreSQL es un servicio local; no se usan contenedores ni hosts remotos.
if (-not (Test-PuertoLocal 5432)) {
    $serviciosPg = @(Get-Service -ErrorAction SilentlyContinue | Where-Object { $_.Name -like 'postgresql*' })
    if (-not $serviciosPg.Count) { throw 'No hay PostgreSQL local escuchando en 5432 ni un servicio PostgreSQL instalado.' }
    foreach ($servicio in $serviciosPg) {
        if ($servicio.Status -ne 'Running') { Start-Service -Name $servicio.Name }
    }
    $hasta = (Get-Date).AddSeconds(30)
    while (-not (Test-PuertoLocal 5432) -and (Get-Date) -lt $hasta) { Start-Sleep -Seconds 1 }
    if (-not (Test-PuertoLocal 5432)) { throw 'PostgreSQL local no abrió el puerto 5432.' }
}

$apiExistente = Test-PuertoLocal 8000
$clienteExistente = Test-PuertoLocal 3000

# Aplicar únicamente migraciones pendientes en la base local dedicada sigep_dev.
$teniaDatabaseUrl = Test-Path Env:DATABASE_URL
$databaseUrlAnterior = $env:DATABASE_URL
try {
    $env:DATABASE_URL = $baseUrl
    $env:NODE_ENV = 'development'
    Push-Location -LiteralPath $Servidor
    try {
        $prismaCli = Join-Path $Servidor 'node_modules/prisma/build/index.js'
        if (-not (Test-Path -LiteralPath $prismaCli)) { throw 'No se encuentran dependencias del servidor; ejecuta npm ci en server/.' }
        & node $prismaCli migrate deploy
        if ($LASTEXITCODE -ne 0) { throw "Fallaron las migraciones locales (código $LASTEXITCODE)." }
    } finally { Pop-Location }
} finally {
    if ($teniaDatabaseUrl) { $env:DATABASE_URL = $databaseUrlAnterior }
    else { Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue }
}

# Las ventanas secundarias vuelven a derivar sigep_dev desde server/.env;
# no se incluyen contraseñas ni URLs con credenciales en sus argumentos.
$powershell = Join-Path $PSHOME 'powershell.exe'
$apiArgs = "-NoExit -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Componente Api"
$clienteArgs = "-NoExit -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Componente Cliente"
if (-not $apiExistente) {
    $apiWindow = Start-Process -FilePath $powershell -ArgumentList $apiArgs -WorkingDirectory $Raiz -PassThru -WindowStyle Normal
}

$apiLista = $false
$hastaApi = (Get-Date).AddSeconds(60)
while (-not $apiLista -and (Get-Date) -lt $hastaApi) {
    try {
        $salud = Invoke-RestMethod -Uri "$ApiLocal/api/salud" -TimeoutSec 3
        $apiLista = $salud.estado -eq 'disponible' -and $salud.baseDatos -eq 'disponible'
    } catch { Start-Sleep -Seconds 1 }
}
if (-not $apiLista) { throw 'La API no confirmó conexión con sigep_dev. Revisa la ventana API.' }

$preflight = Invoke-WebRequest -Uri "$ApiLocal/api/auth/login" -Method Options -UseBasicParsing `
    -Headers @{ Origin = $OrigenLocal; 'Access-Control-Request-Method' = 'POST'; 'Access-Control-Request-Headers' = 'content-type' } `
    -TimeoutSec 10
if ($preflight.Headers['Access-Control-Allow-Origin'] -ne $OrigenLocal) {
    throw "La API no permite el origen requerido $OrigenLocal."
}

$archivoCredenciales = Join-Path $env:LOCALAPPDATA 'SIGEP-UNSCH\credenciales-sigep-dev.json'
if (-not (Test-Path -LiteralPath $archivoCredenciales)) {
    throw 'Faltan las credenciales locales del seed. En server/, ejecuta npm run db:seed:grados-dev con DATABASE_URL apuntando a la base local sigep_dev.'
}
$credenciales = Get-Content -LiteralPath $archivoCredenciales -Raw | ConvertFrom-Json
$passwordPrueba = $credenciales.passwords.ESTUDIANTE_MAESTRIA
if (-not $passwordPrueba) { throw 'El archivo externo no contiene credenciales de la cuenta de prueba de Maestría.' }
$sesion = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$cuerpoLogin = @{ dni = '98000101'; password = $passwordPrueba } | ConvertTo-Json -Compress
$respuestaLogin = Invoke-RestMethod -Uri "$ApiLocal/api/auth/login" -Method Post -ContentType 'application/json' `
    -Headers @{ Origin = $OrigenLocal } -Body $cuerpoLogin -WebSession $sesion -TimeoutSec 10
if ($respuestaLogin.usuario.rol -ne 'estudiante') { throw 'La verificación de login por DNI no devolvió un usuario estudiante.' }
Remove-Variable passwordPrueba, cuerpoLogin, credenciales -ErrorAction SilentlyContinue

if (-not $clienteExistente) {
    $clienteWindow = Start-Process -FilePath $powershell -ArgumentList $clienteArgs -WorkingDirectory $Raiz -PassThru -WindowStyle Normal
}
$paginaLista = $false
$hastaCliente = (Get-Date).AddSeconds(90)
while (-not $paginaLista -and (Get-Date) -lt $hastaCliente) {
    try {
        $pagina = Invoke-WebRequest -Uri "$OrigenLocal/tramitar-y-pagar" -UseBasicParsing -TimeoutSec 5
        $paginaLista = $pagina.StatusCode -eq 200
    } catch { Start-Sleep -Seconds 1 }
}
if (-not $paginaLista) { throw 'El cliente no respondió en http://localhost:3000. Revisa la ventana del cliente.' }

Write-Host 'SIGEP local listo. PostgreSQL: 127.0.0.1:5432/sigep_dev; API: 127.0.0.1:8000; cliente: http://localhost:3000.' -ForegroundColor Green
$apiDetalle = if ($apiWindow) { "ventana API PID $($apiWindow.Id)" } else { 'API local reutilizada' }
$clienteDetalle = if ($clienteWindow) { "ventana cliente PID $($clienteWindow.Id)" } else { 'cliente local reutilizado' }
Write-Host "Login por DNI 98000101 verificado; origen API permitido: $OrigenLocal; $apiDetalle; $clienteDetalle." -ForegroundColor Green
