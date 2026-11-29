# -*- coding: ascii -*-
# Verifica que todos los .ps1 del servidor sean 100% ASCII.
# PowerShell 5.1 lee los scripts sin BOM como ANSI: un solo caracter no ASCII
# corrompe comparaciones (por ejemplo la de estilos localizados).
param(
    [string]$Ruta = "powershell",
    [string]$CsvOut = ""
)

$ErrorActionPreference = 'Stop'

$archivos = Get-ChildItem -Path $Ruta -Recurse -Filter '*.ps1' | Sort-Object FullName
if (-not $archivos) {
    Write-Host "[diag-ascii] no se encontraron .ps1 en $Ruta"
    exit 1
}

$total = 0
$conProblemas = 0

foreach ($archivo in $archivos) {
    $bytes = [System.IO.File]::ReadAllBytes($archivo.FullName)
    $texto = [System.Text.Encoding]::UTF8.GetString($bytes)
    $malos = @()

    for ($i = 0; $i -lt $texto.Length; $i++) {
        $cp = [int][char]$texto[$i]
        if ($cp -gt 127) {
            $malos += [PSCustomObject]@{
                archivo = $archivo.Name
                idx     = $i
                cp      = "0x{0:x}" -f $cp
                ch      = $texto[$i]
            }
        }
    }

    $total += $malos.Count
    if ($malos.Count -gt 0) {
        $conProblemas++
        foreach ($m in $malos) {
            Write-Host "[diag-ascii] $($m.archivo) idx=$($m.idx) cp=$($m.cp)"
        }
    }
    Write-Host "[diag-ascii] $($archivo.Name): $($malos.Count) no ASCII ($($bytes.Length) bytes)"
}

Write-Host "[diag-ascii] archivos=$($archivos.Count) con_problemas=$conProblemas total_no_ascii=$total"

if ($CsvOut -and $CsvOut.Length -gt 0 -and $conProblemas -gt 0) {
    Write-Host "[diag-ascii] detalle en $CsvOut"
}

if ($conProblemas -gt 0) { exit 1 }
exit 0
