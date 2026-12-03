[CmdletBinding()]
param(
    [string]$Root = (Get-Location).Path
)

$ErrorActionPreference = 'Stop'
$specsRoot = Join-Path $Root 'specs'
if (-not (Test-Path -LiteralPath $specsRoot -PathType Container)) {
    throw "No se encontró la carpeta specs en: $Root"
}

$specDirs = Get-ChildItem -LiteralPath $specsRoot -Directory |
    Where-Object { $_.Name -match '^\d{3}-' } |
    Sort-Object Name
$totalUnjustified = 0
Write-Output "Spec`t spec.md`tplan.md`ttasks.md`tPendientes sin justificar"

foreach ($dir in $specDirs) {
    $specPath = Join-Path $dir.FullName 'spec.md'
    $planPath = Join-Path $dir.FullName 'plan.md'
    $tasksPath = Join-Path $dir.FullName 'tasks.md'
    $missing = @()
    foreach ($item in @(@('spec.md', $specPath), @('plan.md', $planPath), @('tasks.md', $tasksPath))) {
        if (-not (Test-Path -LiteralPath $item[1] -PathType Leaf)) { $missing += $item[0] }
    }

    $unjustified = 0
    if (Test-Path -LiteralPath $tasksPath -PathType Leaf) {
        $lines = [System.IO.File]::ReadAllLines($tasksPath)
        $inFence = $false
        for ($i = 0; $i -lt $lines.Length; $i++) {
            if ($lines[$i] -match '^\s*```') { $inFence = -not $inFence; continue }
            if ($inFence -or $lines[$i] -notmatch '^\s*-\s*\[\s\]') { continue }

            $justification = ''
            if ($lines[$i] -match '^\s*Pendiente justificado:\s*(.+)$') {
                $justification = $Matches[1]
            } else {
                for ($j = $i + 1; $j -lt $lines.Length; $j++) {
                    if ($lines[$j] -match '^\s*-\s*\[[ xX]\]\s+T\d{3}\b' -or $lines[$j] -match '^\s*#{1,6}\s') { break }
                    if ($lines[$j] -match '^\s*Pendiente justificado:\s*(.+)$') {
                        $justification = $Matches[1]
                        break
                    }
                }
            }
            if ([string]::IsNullOrWhiteSpace($justification) -or
                $justification -notmatch '(?i)(Cierre|Destino):\s*\S+') {
                $unjustified++
            }
        }
    }
    $totalUnjustified += $unjustified
    $present = @(
        $(if (Test-Path -LiteralPath $specPath -PathType Leaf) { 'Sí' } else { 'No' }),
        $(if (Test-Path -LiteralPath $planPath -PathType Leaf) { 'Sí' } else { 'No' }),
        $(if (Test-Path -LiteralPath $tasksPath -PathType Leaf) { 'Sí' } else { 'No' })
    )
    $missingText = if ($missing.Count) { ' [faltan: ' + ($missing -join ', ') + ']' } else { '' }
    Write-Output ("{0}`t{1}`t{2}`t{3}`t{4}{5}" -f $dir.Name, $present[0], $present[1], $present[2], $unjustified, $missingText)
}

Write-Output ("Total de pendientes sin justificar: {0}" -f $totalUnjustified)
if ($totalUnjustified -gt 0) { exit 1 }
exit 0
