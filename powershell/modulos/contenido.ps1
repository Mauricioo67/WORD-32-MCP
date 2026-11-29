# Modulo: contenido
# Hipervinculos y comentarios.
# Cada comando se registra en $global:Comandos y recibe ($idMensaje, $argumentos):
#   $idMensaje = identificador del mensaje JSON
#   $argumentos  = objeto args del mensaje
# Archivo 100% ASCII (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).

$global:Comandos['hyperlink_add'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $w = Get-WordInstance; $url = Get-Prop $argumentos 'url'
        if (-not $url) { throw 'Falta el parametro url' }
        $text = Get-Prop $argumentos 'text'; if (-not $text) { $text = [string]$url }
        $doc.Hyperlinks.Add($w.Selection.Range, [string]$url, '', '', [string]$text) | Out-Null
        Send-Result $idMensaje @{ added = $true }
}

$global:Comandos['hyperlink_list'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $list = @()
        $i = 1
        foreach ($h in $doc.Hyperlinks) {
            $list += @{ index = $i; text = $h.TextToDisplay; address = $h.Address; subAddress = $h.SubAddress }
            $i++
        }
        Send-Result $idMensaje @{ hyperlinks = $list; count = $list.Count }
}

$global:Comandos['hyperlink_remove'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $index = Get-Prop $argumentos 'index'
        $address = Get-Prop $argumentos 'address'
        $removed = 0
        $i = 1
        foreach ($h in $doc.Hyperlinks) {
            if (($null -ne $index -and $i -eq [int]$index) -or ($address -and $h.Address -eq [string]$address)) {
                Invoke-Com { $h.Delete() }
                $removed++
            }
            $i++
        }
        Send-Result $idMensaje @{ removed = $removed; remaining = $doc.Hyperlinks.Count }
}

$global:Comandos['comment_add'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $w = Get-WordInstance; $text = Get-Prop $argumentos 'text'
        if (-not $text) { throw 'Falta el parametro text' }
        $doc.Comments.Add($w.Selection.Range, [string]$text) | Out-Null
        Send-Result $idMensaje @{ commentCount = $doc.Comments.Count }
}

$global:Comandos['comment_list'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $list = @()
        foreach ($c in $doc.Comments) { $list += @{ index = $c.Index; author = $c.Author; text = $c.Range.Text } }
        Send-Result $idMensaje @{ comments = $list; count = $list.Count }
}

$global:Comandos['comment_delete'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $index = Get-Prop $argumentos 'index'
        if ($null -eq $index) {
            while ($doc.Comments.Count -gt 0) { $doc.Comments.Item(1).Delete() }
            Send-Result $idMensaje @{ deleted = 'all' }
        } else {
            if ($doc.Comments.Count -eq 0) { throw 'No hay comentarios' }
            $doc.Comments.Item([int]$index).Delete()
            Send-Result $idMensaje @{ deleted = [int]$index; remaining = $doc.Comments.Count }
        }
}
