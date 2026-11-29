# Prueba manual de la deteccion compartida config/deteccion-word.json
# Uso: powershell -NoProfile -ExecutionPolicy Bypass -File tmp/probar-deteccion.ps1
$ErrorActionPreference = 'Continue'
$raiz = Split-Path $PSScriptRoot -Parent
Set-Location $raiz
. (Join-Path $raiz 'powershell\modulos\comun.ps1')

Write-Output ('RutaDeteccionWord = ' + $global:RutaDeteccionWord)
Write-Output ('Existe config     = ' + (Test-Path -LiteralPath $global:RutaDeteccionWord))

$cfg = Get-DeteccionWord
if ($cfg) {
    Write-Output ('clsid             = ' + $cfg.clsid)
    Write-Output ('rutasWord         = ' + @($cfg.rutasWord).Count)
} else {
    Write-Output 'Get-DeteccionWord devolvio $null'
}

Write-Output ('Find-WordExe      = ' + (Find-WordExe))

# Con una ruta inexistente debe caer al registro COM y aun asi encontrar Word.
$prueba = Join-Path $raiz 'tmp\deteccion-prueba.json'
@{ clsid = $cfg.clsid; rutasWord = @('C:\no\existe\WINWORD.EXE') } |
    ConvertTo-Json | Set-Content -LiteralPath $prueba -Encoding ASCII
$global:RutaDeteccionWord = $prueba
Write-Output ('Find-WordExe (rutas inutiles) = ' + (Find-WordExe))
Remove-Item -LiteralPath $prueba -ErrorAction SilentlyContinue