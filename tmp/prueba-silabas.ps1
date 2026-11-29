Set-Location $PSScriptRoot
. (Join-Path $PSScriptRoot '..\powershell\modulos\comun.ps1')
$casos = @(
    @{ texto = 'hola mundo'; esperado = 4 },
    @{ texto = 'beautiful'; esperado = 3 },
    @{ texto = 'arbol'; esperado = 2 },
    @{ texto = 'cancion y coro'; esperado = 5 },
    @{ texto = 'city my'; esperado = 3 },
    @{ texto = ''; esperado = 0 },
    @{ texto = 'xyz'; esperado = 1 }
)
$fallas = 0
foreach ($c in $casos) {
    $obtenido = Get-SyllableEstimate $c.texto
    $ok = ($obtenido -eq $c.esperado)
    if (-not $ok) { $fallas++ }
    Write-Output ("{0} '{1}' -> {2} (esperado {3})" -f $(if ($ok) { 'OK  ' } else { 'FALLA' }), $c.texto, $obtenido, $c.esperado)
}
exit $(if ($fallas -eq 0) { 0 } else { 1 })
