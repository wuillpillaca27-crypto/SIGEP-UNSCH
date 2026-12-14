<#
.SYNOPSIS
  Activa o desactiva el trámite de prueba de SIGEP. Todo lo que crea queda marcado "PRUEBA - NO PAGAR".
.PARAMETER BaseUrl
  Dirección del portal (por ejemplo, la URL actual del túnel) o de la API local. Debe usar HTTPS salvo en localhost.
.PARAMETER Desactivar
  Retira el trámite, el requisito y los medios de pago de prueba.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\activar-demo.ps1 -BaseUrl https://tu-portal.example
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [ValidateNotNullOrEmpty()]
  [string]$BaseUrl,
  [switch]$Desactivar
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
$BaseUrl = $BaseUrl.TrimEnd('/')
$baseUri = $BaseUrl -as [Uri]
if (-not $baseUri -or -not $baseUri.IsAbsoluteUri -or $baseUri.Scheme -notin @("http", "https")) {
  throw "Indica una dirección completa, por ejemplo https://tu-portal.example."
}
if ($baseUri.Scheme -ne "https" -and $baseUri.DnsSafeHost -notin @("localhost", "127.0.0.1", "::1")) {
  throw "Usa HTTPS, excepto para pruebas locales."
}
if ($baseUri.Scheme -eq "https") { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 }

$programaId = 1
$configuracionId = 1
$codigoRequisito = "PRUEBA-PDF-P1-C1"
$marca = "PRUEBA - NO PAGAR"
$nombreRequisito = "$marca (PDF)"
$nombreAnterior = "PRUEBA PDF"
$prefijoApi = "/api"
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$resultados = New-Object 'System.Collections.Generic.List[string]'
$securePassword = $null
$plainPassword = $null
$bstr = [IntPtr]::Zero
$fatal = $null

# El portal publica la API en /api/sigep; la API local directa, en /api.
function Get-PrefijoApi {
  foreach ($prefijo in @("/api/sigep", "/api")) {
    try {
      $salud = Invoke-RestMethod -Uri "$BaseUrl$prefijo/salud" -Method GET -TimeoutSec 15
      if ($salud.PSObject.Properties["estado"] -and $salud.estado -eq "disponible") { return $prefijo }
    } catch { Write-Verbose "Sin respuesta en ${prefijo}: $($_.Exception.Message)" }
  }
  throw "No se encontró la API de SIGEP en $BaseUrl. Comprueba que la dirección esté vigente."
}

function Invoke-Api {
  param([string]$Method, [string]$Path, [object]$Body)
  $params = @{ Uri = "$BaseUrl$($Path -replace '^/api', $prefijoApi)"; Method = $Method; WebSession = $session; Headers = @{ Accept = "application/json" } }
  if ($null -ne $Body) {
    $params.ContentType = "application/json"
    $params.Body = ConvertTo-Json -InputObject $Body -Depth 10 -Compress
  }
  try {
    $response = Invoke-RestMethod @params
    if ($response -is [Array]) { foreach ($item in $response) { Write-Output $item } }
    else { Write-Output $response }
  } catch {
    $detalle = if ($_.ErrorDetails) { $_.ErrorDetails.Message } else { $null }
    if ($detalle) { throw "$Method ${Path}: $detalle" }
    throw "$Method ${Path}: $($_.Exception.Message)"
  }
}

function Get-Configuracion {
  $detalle = Invoke-Api -Method GET -Path "/api/administracion/configuracion-academica/$programaId" -Body $null
  if ($detalle.id -ne $programaId) { throw "No se encontró el programa $programaId." }
  $config = @($detalle.configuracionesTramite | Where-Object { $_.id -eq $configuracionId }) | Select-Object -First 1
  if (-not $config) { throw "No se encontró la configuración de trámite $configuracionId en el programa $programaId." }
  return @{ detalle = $detalle; config = $config }
}

function Add-Resultado {
  param([string]$Texto)
  $resultados.Add($Texto)
  Write-Host $Texto
}

try {
  $prefijoApi = Get-PrefijoApi
  $identificador = Read-Host "Usuario Administrador (DNI o correo)"
  $securePassword = Read-Host "Contraseña de Administrador" -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
  $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  $login = Invoke-Api -Method POST -Path "/api/auth/login" -Body @{ dni = $identificador; email = $identificador; password = $plainPassword }
  $plainPassword = $null
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  $bstr = [IntPtr]::Zero
  if ($login.usuario.rol -ne "administrador") { throw "La cuenta autenticada no tiene rol Administrador." }

  $datos = Get-Configuracion
  $config = $datos.config
  if ([decimal]$config.monto -ne [decimal]100.00) { throw "La configuración $configuracionId ya no tiene monto 100.00; no se modificó." }

  Write-Host "Destino: $BaseUrl"
  Write-Host "Programa $programaId / trámite $configuracionId ($($config.nombre)), monto $($config.monto)."
  Write-Host "La configuración de medios de pago es global en esta API; Yape, Plin y Transferencia pueden afectar a otros usuarios."
  $frase = if ($Desactivar) { "DESACTIVAR PRUEBA" } else { "ACTIVAR PRUEBA" }
  $confirmar = Read-Host "Para continuar, escribe '$frase'"
  if ($confirmar -cne $frase) { throw "Operación cancelada." }

  if (-not $Desactivar) {
    # Los medios de pago son globales: no reemplazar datos oficiales ya habilitados.
    $oficiales = @(Invoke-Api -Method GET -Path "/api/pagos/configuracion-medios" -Body $null |
      Where-Object { $_.habilitado -and -not ($_.modalidad -eq "caja_unsch" -and $_.instrucciones -eq $marca) })
    if ($oficiales.Count) {
      throw "Hay medios de pago habilitados que no son de prueba ($(($oficiales | ForEach-Object { $_.modalidad }) -join ', ')). No se modificó nada."
    }
  }

  $requisitosGlobales = @(Invoke-Api -Method GET -Path "/api/administracion/requisitos" -Body $null)
  $requisitosAsociados = @($datos.detalle.plantillasRequisito | Where-Object {
    $_.configuracionTramiteId -eq $configuracionId -and ($_.codigo -eq $codigoRequisito -or $_.nombre -in @($nombreRequisito, $nombreAnterior))
  })
  if ($requisitosAsociados.Count -gt 1) { throw "Hay más de un requisito '$nombreRequisito' asociado; no modificaré ni duplicaré." }
  $requisito = $requisitosAsociados | Select-Object -First 1
  $requisitoGlobal = if ($requisito) { $requisitosGlobales | Where-Object { $_.id -eq $requisito.id } | Select-Object -First 1 } else { $null }

  if ($Desactivar) {
    Invoke-Api -Method PATCH -Path "/api/administracion/configuracion-academica/tramites/$configuracionId" -Body @{
      nombre = $config.nombre; descripcion = $config.descripcion; tipoTramite = $config.tipoTramite
      habilitado = $false; fuente = [string]$config.fuente; costos = [string]$config.costos
      plazos = [string]$config.plazos; procedimiento = [string]$config.procedimiento
    } | Out-Null
    Add-Resultado "DESACTIVADO: trámite $configuracionId."
    foreach ($req in $requisitosAsociados) {
      if ($req.activo) {
        Invoke-Api -Method PATCH -Path "/api/administracion/requisitos/$($req.id)/publicacion" -Body @{ activo = $false } | Out-Null
      }
    }
    Add-Resultado "DESACTIVADO: requisito(s) de prueba asociado(s)."
    foreach ($modalidad in @("yape", "plin", "transferencia_bancaria", "caja_unsch")) {
      try {
        Invoke-Api -Method PUT -Path "/api/pagos/configuracion-medios/$modalidad" -Body @{ habilitado = $false } | Out-Null
        Add-Resultado "DESACTIVADO: medio ${modalidad}."
      } catch { Add-Resultado "FALLÓ desactivar ${modalidad}: $($_.Exception.Message)" }
    }
    try {
      $estadoFinal = Get-Configuracion
      $activos = @($estadoFinal.detalle.plantillasRequisito | Where-Object { $_.configuracionTramiteId -eq $configuracionId -and ($_.codigo -eq $codigoRequisito -or $_.nombre -in @($nombreRequisito, $nombreAnterior)) -and $_.activo }).Count
      Add-Resultado "VERIFICADO: tramite habilitado=$($estadoFinal.config.habilitado); requisitos activos=$activos."
    } catch { Add-Resultado "FALLÓ verificación final: $($_.Exception.Message)" }
    try {
      $estadoMedios = @(Invoke-Api -Method GET -Path "/api/pagos/configuracion-medios" -Body $null)
      foreach ($medio in $estadoMedios) { Add-Resultado "VERIFICADO: medio $($medio.modalidad), habilitado=$($medio.habilitado), disponible=$($medio.disponible)." }
    } catch { Add-Resultado "FALLÓ verificación de medios: $($_.Exception.Message)" }
  } else {
    if ($requisito) {
      if (-not $requisitoGlobal -or $requisitoGlobal.tipo -ne "documental" -or $requisitoGlobal.obligatorio -ne $true -or
          $requisitoGlobal.codigo -like "DEMO-*" -or $requisitoGlobal.versionNorm -eq "Demostración") {
        throw "Ya existe '$nombreRequisito', pero la API no ofrece una ruta para corregir su tipo/obligatoriedad/visibilidad sin duplicarlo."
      }
      if (-not $requisito.activo) {
        Invoke-Api -Method PATCH -Path "/api/administracion/requisitos/$($requisito.id)/publicacion" -Body @{ activo = $true } | Out-Null
      }
      Add-Resultado "OK: se reutilizó y publicó el requisito '$nombreRequisito' (id $($requisito.id))."
    } else {
      $codigoExistente = $requisitosGlobales | Where-Object { $_.codigo -eq $codigoRequisito } | Select-Object -First 1
      if ($codigoExistente) { throw "El código $codigoRequisito ya existe fuera de esta configuración; no crearé un duplicado." }
      $nuevo = Invoke-Api -Method POST -Path "/api/administracion/requisitos" -Body @{
        programaId = $programaId; configuracionTramiteId = $configuracionId; codigo = $codigoRequisito
        nombre = $nombreRequisito; descripcion = "$marca. Adjuntar un archivo PDF de prueba, hasta 10 MB."
        tipo = "documental"; versionNorm = $marca; obligatorio = $true; activo = $true
      }
      Add-Resultado "OK: creado y publicado el requisito '$nombreRequisito' (id $($nuevo.id))."
    }

    $despuesRequisito = Get-Configuracion
    $requisitoPublicado = @($despuesRequisito.detalle.plantillasRequisito | Where-Object {
      $_.configuracionTramiteId -eq $configuracionId -and ($_.codigo -eq $codigoRequisito -or $_.nombre -in @($nombreRequisito, $nombreAnterior)) -and $_.activo -and $_.obligatorio
    }) | Select-Object -First 1
    if (-not $requisitoPublicado) { throw "La API no confirma un requisito obligatorio y publicado para el trámite." }

    # Se omite monto en PATCH: el servidor conserva el valor existente de 100.00.
    Invoke-Api -Method PATCH -Path "/api/administracion/configuracion-academica/tramites/$configuracionId" -Body @{
      nombre = $config.nombre; descripcion = $config.descripcion; tipoTramite = $config.tipoTramite
      habilitado = $true; fuente = [string]$config.fuente; costos = [string]$config.costos
      plazos = [string]$config.plazos; procedimiento = [string]$config.procedimiento
    } | Out-Null
    $verificado = Get-Configuracion
    if (-not $verificado.config.habilitado -or [decimal]$verificado.config.monto -ne [decimal]100.00) {
      throw "La API no confirmó trámite publicado con monto 100.00."
    }
    Add-Resultado "OK: trámite $configuracionId publicado; monto conservado en $($verificado.config.monto)."

    try {
      Invoke-Api -Method PUT -Path "/api/pagos/configuracion-medios/caja_unsch" -Body @{ habilitado = $true; instrucciones = $marca } | Out-Null
      Add-Resultado "ACTIVO: Caja con instrucciones '$marca'."
    } catch { Add-Resultado "FALLÓ Caja: $($_.Exception.Message)" }

    foreach ($medio in @(
      @{ id = "yape"; razon = "la API requiere titular y teléfono o QR; no se proporcionaron" },
      @{ id = "plin"; razon = "la API requiere titular y teléfono o QR; no se proporcionaron" },
      @{ id = "transferencia_bancaria"; razon = "la API requiere titular, banco, número de cuenta y CCI; no se proporcionaron" }
    )) {
      try {
        Invoke-Api -Method PUT -Path "/api/pagos/configuracion-medios/$($medio.id)" -Body @{ habilitado = $false } | Out-Null
        Add-Resultado "APAGADO: $($medio.id), $($medio.razon)."
      } catch { Add-Resultado "FALLÓ $($medio.id): $($_.Exception.Message)" }
    }

    try {
      $estadoMedios = @(Invoke-Api -Method GET -Path "/api/pagos/configuracion-medios" -Body $null)
      foreach ($medio in $estadoMedios) {
        $razon = if ($medio.modalidad -eq "yape" -or $medio.modalidad -eq "plin") { "requiere titular y teléfono o QR" }
          elseif ($medio.modalidad -eq "transferencia_bancaria") { "requiere titular, banco, número de cuenta y CCI" }
          else { $marca }
        Add-Resultado "VERIFICADO: $($medio.modalidad), habilitado=$($medio.habilitado), disponible=$($medio.disponible); $razon."
      }
    } catch { Add-Resultado "FALLÓ verificación final de medios: $($_.Exception.Message)" }
  }

  Write-Host "Resumen final:"
  foreach ($resultado in $resultados) { Write-Host " - $resultado" }
} catch {
  $fatal = $_.Exception.Message
  Write-Host "FALLÓ: $fatal"
  Write-Host "Resumen de pasos completados:"
  foreach ($resultado in $resultados) { Write-Host " - $resultado" }
} finally {
  $plainPassword = $null
  if ($bstr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
  if ($securePassword) { $securePassword.Dispose() }
}

if ($fatal -or @($resultados | Where-Object { $_ -like "FALLÓ*" }).Count -gt 0) { exit 1 }
