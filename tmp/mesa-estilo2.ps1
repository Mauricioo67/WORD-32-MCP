# Sonda 2: aislamiento del cuello de botella de la coleccion Styles.
# ASCII obligatorio (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).
$ErrorActionPreference = 'Stop'

$w = New-Object -ComObject Word.Application
$w.Visible = $false
$d = $w.Documents.Add()

$sw = [System.Diagnostics.Stopwatch]::StartNew()

# 1) enumeration sin leer propiedades
$sw.Restart()
$n = 0
foreach ($s in $d.Styles) { $n++ }
$sw.Stop()
Write-Output ("1 enumerar sin propiedades: {0} ms | estilos={1}" -f $sw.ElapsedMilliseconds, $n)

# 2) Count directo
$sw.Restart()
$c = $d.Styles.Count
$sw.Stop()
Write-Output ("2 Styles.Count: {0} ms | count={1}" -f $sw.ElapsedMilliseconds, $c)

# 3) una pasada leyendo SOLO NameLocal, guardando tipo y nombres de tabla
$sw.Restart()
$tablas = @()
$i = 0
foreach ($s in $d.Styles) {
    $i++
    $nl = $s.NameLocal
    if ($nl -like '*cuad*' -or $nl -like '*tabla*' -or $nl -like '*grid*') {
        $tablas += ("{0}: [{1}] {2}" -f $i, $s.Type, $nl)
    }
}
$sw.Stop()
Write-Output ("3 pasada SOLO NameLocal: {0} ms" -f $sw.ElapsedMilliseconds)
foreach ($t in $tablas) { Write-Output ("   estilo: " + $t) }

# 4) Item con nombre en ingles
$sw.Restart()
$h1 = $null
try { $h1 = $d.Styles.Item('Heading 1') } catch { }
$sw.Stop()
Write-Output ("4 Item('Heading 1'): {0} ms | {1}" -f $sw.ElapsedMilliseconds, $(if ($h1) { $h1.NameLocal } else { 'null' }))

# 5) una pasada leyendo SOLO Name (ingles)
$sw.Restart()
foreach ($s in $d.Styles) { $null = $s.Name }
$sw.Stop()
Write-Output ("5 pasada SOLO Name: {0} ms" -f $sw.ElapsedMilliseconds)

# 6) estilo de tabla: intento de asignacion con el nombre acentuado correcto
$t = $d.Tables.Add($w.Selection.Range, 3, 3)
$nombreGrid = 'Tabla con cuadr' + [char]0x00ED + 'cula'
$sw.Restart()
$asignado = $false
try { $t.Style = $nombreGrid; $asignado = $true } catch { Write-Output ("6 error: " + $_.Exception.Message) }
$sw.Stop()
Write-Output ("6 asignar '{0}': {1} ms | rows={2}" -f $nombreGrid, $sw.ElapsedMilliseconds, $t.Rows.Count)

try { $d.Close(0) } catch { }
try { $w.Quit(0) } catch { }
Write-Output "FIN"