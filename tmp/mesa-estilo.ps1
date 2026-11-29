# Mesa de ayuda: cronometra los pasos de table_insert con estilo.
# ASCII obligatorio (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).
$ErrorActionPreference = 'Stop'

$w = New-Object -ComObject Word.Application
$w.Visible = $false
$d = $w.Documents.Add()

$sw = [System.Diagnostics.Stopwatch]::StartNew()

# A: iterar la coleccion Styles leyendo NameLocal y Name (simula los bucles de Resolve-StyleName)
$sw.Restart()
$found = $null
foreach ($s in $d.Styles) {
    $nl = $s.NameLocal
    $n = $s.Name
    if ($n -eq 'Table Grid') { $found = $nl }
}
$sw.Stop()
Write-Output ("A iterar Styles: {0} ms | encontrado={1}" -f $sw.ElapsedMilliseconds, $found)

# B: Styles.Item por nombre (el camino lento que comenta el codigo)
$sw.Restart()
$it = $null
try { $it = $d.Styles.Item('Table Grid') } catch { $it = $null }
$sw.Stop()
Write-Output ("B Styles.Item('Table Grid'): {0} ms | item={1}" -f $sw.ElapsedMilliseconds, $(if ($it) { $it.NameLocal } else { 'null' }))

# C: Tables.Add basico
$sw.Restart()
$t = $d.Tables.Add($w.Selection.Range, 3, 3)
$sw.Stop()
Write-Output ("C Tables.Add: {0} ms" -f $sw.ElapsedMilliseconds)

# D: asignar el estilo por nombre en ingles
$sw.Restart()
try { $t.Style = 'Table Grid' } catch { Write-Output ("D error: " + $_.Exception.Message) }
$sw.Stop()
Write-Output ("D asignar Style 'Table Grid': {0} ms | rows={1}" -f $sw.ElapsedMilliseconds, $t.Rows.Count)

# E: asignar el estilo por nombre localizado en otra tabla
$t2 = $d.Tables.Add($w.Selection.Range, 3, 3)
$sw.Restart()
try { $t2.Style = 'Tabla con cuadricula' } catch { try { $t2.Style = 'Tabla con cuadrícula' } catch { Write-Output ("E error: " + $_.Exception.Message) } }
$sw.Stop()
Write-Output ("E asignar Style localizado: {0} ms | rows={1}" -f $sw.ElapsedMilliseconds, $t2.Rows.Count)

try { $d.Close(0) } catch { }
try { $w.Quit(0) } catch { }
Write-Output "FIN"