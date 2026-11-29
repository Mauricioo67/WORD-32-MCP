# Modulo: edicion
# Deshacer y rehacer, incluidos los grupos de deshacer.
# Cada comando se registra en $global:Comandos y recibe ($idMensaje, $argumentos):
#   $idMensaje = identificador del mensaje JSON
#   $argumentos  = objeto args del mensaje
# Archivo 100% ASCII (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).

$global:Comandos['undo'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $done = 0
        try { $done = $w.Undo() } catch {
            try { $w.Selection.Undo() | Out-Null; $done = 1 } catch {
                try { $doc = Get-Doc; $doc.Undo() | Out-Null; $done = 1 } catch { throw "No se pudo deshacer: esta version de Word no soporta Undo via COM" }
            }
        }
        Send-Result $idMensaje @{ undone = [int]$done }
}

$global:Comandos['redo'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $done = 0
        try { $done = $w.Redo() } catch {
            try { $w.Selection.Redo() | Out-Null; $done = 1 } catch {
                try { $doc = Get-Doc; $doc.Redo() | Out-Null; $done = 1 } catch { throw "No se pudo rehacer: esta version de Word no soporta Redo via COM" }
            }
        }
        Send-Result $idMensaje @{ redone = [int]$done }
}

$global:Comandos['undo_record_start'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Com { Get-WordInstance }
        $name = Get-Prop $argumentos 'name'
        if (-not $name) { $name = 'MCP batch' }
        $started = Try-Com { $w.UndoRecord.StartCustomRecord([string]$name) }
        if ($null -eq $started) { $started = $false }
        Send-Result $idMensaje @{ started = [bool]$started; name = $name }
}

$global:Comandos['undo_record_end'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Com { Get-WordInstance }
        $ended = Try-Com { $w.UndoRecord.EndCustomRecord() }
        if ($null -eq $ended) { $ended = $false }
        Send-Result $idMensaje @{ ended = [bool]$ended }
}

$global:Comandos['undo_available'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $count = Try-Com { $doc.Undo(0) }
        Send-Result $idMensaje @{ undoCount = $count }
}
