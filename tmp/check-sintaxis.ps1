$tokens = $null; $errores = $null
[System.Management.Automation.Language.Parser]::ParseFile($args[0], [ref]$tokens, [ref]$errores) | Out-Null
if ($errores.Count -eq 0) { Write-Output ("{0}: sintaxis OK" -f (Split-Path $args[0] -Leaf)) }
else { $errores | ForEach-Object { Write-Output $_.Message } ; exit 1 }
