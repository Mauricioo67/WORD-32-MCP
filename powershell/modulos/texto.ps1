# Modulo: texto
# Texto y seleccion: escribir, buscar, mover el cursor.
# Cada comando se registra en $global:Comandos y recibe ($idMensaje, $argumentos):
#   $idMensaje = identificador del mensaje JSON
#   $argumentos  = objeto args del mensaje
# Archivo 100% ASCII (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).

$global:Comandos['text_insert'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $text = $argumentos.text
        if ($null -eq $text) { throw 'Falta el parametro text' }
        $w.Selection.TypeText([string]$text)
        $newLine = Get-Prop $argumentos 'newLine'
        if ($newLine) { $w.Selection.TypeParagraph() }
        Send-Result $idMensaje @{ inserted = ([string]$text).Length; newLine = [bool]$newLine }
}

$global:Comandos['text_insert_paragraph'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $text = $argumentos.text
        if ($null -eq $text) { throw 'Falta el parametro text' }
        $w.Selection.TypeText([string]$text)
        $w.Selection.TypeParagraph()
        Send-Result $idMensaje @{ inserted = ([string]$text).Length }
}

$global:Comandos['text_find_replace'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $find = $argumentos.find
        $replace = $argumentos.replace
        if ($null -eq $find) { throw 'Falta el parametro find' }
        if ($null -eq $replace) { throw 'Falta el parametro replace' }
        $matchCase = Get-Prop $argumentos 'matchCase'
        $wholeWord = Get-Prop $argumentos 'wholeWord'
        $wildcards = Get-Prop $argumentos 'wildcards'
        $rng = $doc.Content
        $rng.Find.ClearFormatting()
        $rng.Find.Replacement.ClearFormatting()
        # Execute(FindText, MatchCase, MatchWholeWord, MatchWildcards, MatchSoundsLike,
        #         MatchAllWordForms, Forward, Wrap, Format, ReplaceWith, Replace)
        $done = $rng.Find.Execute([string]$find, [bool]$matchCase, [bool]$wholeWord, [bool]$wildcards, $false, $false, $true, 1, $false, [string]$replace, $wdReplaceAll)
        Send-Result $idMensaje @{
            replaced = [bool]$done
            find = [string]$find
            wholeWord = [bool]$wholeWord
            wildcards = [bool]$wildcards
        }
}

$global:Comandos['text_to_table'] = {
    param($idMensaje, $argumentos)

        # Convierte parrafos en tabla usando un separador (por defecto tabulador)
        $doc = Get-Doc
        $separator = Get-Prop $argumentos 'separator'
        if (-not $separator) { $separator = "`t" }
        $rows = Get-Prop $argumentos 'rows'
        $cols = Get-Prop $argumentos 'cols'
        if ($null -eq $rows -or $null -eq $cols) { throw 'Falta el parametro rows/cols o selection=true para autodetectar' }
        $w = Invoke-Com { Get-WordInstance }
        $rng = $w.Selection.Range
        Invoke-Com { $rng.ConvertToTable([string]$separator, [int]$rows, [int]$cols) } | Out-Null
        Send-Result $idMensaje @{ converted = $true; rows = $rows; cols = $cols }
}

$global:Comandos['find_all'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $find = Get-Prop $argumentos 'find'
        if (-not $find) { throw 'Falta el parametro find' }
        $caseSensitive = Get-Prop $argumentos 'caseSensitive'
        if ($null -eq $caseSensitive) { $caseSensitive = $false }
        $wholeWord = Get-Prop $argumentos 'wholeWord'
        if ($null -eq $wholeWord) { $wholeWord = $false }
        $rng = $doc.Content
        $f = $rng.Find
        $f.ClearFormatting()
        $f.Text = [string]$find
        $f.Forward = $true
        $f.Wrap = 0  # wdFindStop
        $f.MatchCase = [bool]$caseSensitive
        $f.MatchWholeWord = [bool]$wholeWord
        $f.MatchWildcards = $false
        $matches = @()
        $limit = 1000
        while ($f.Execute() -and $matches.Count -lt $limit) {
            $matches += @{ start = $rng.Start; end = $rng.End; text = $rng.Text }
            $rng.SetRange($rng.End, $doc.Content.End)
        }
        Send-Result $idMensaje @{ count = $matches.Count; matches = $matches }
}

$global:Comandos['find_next'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $find = $argumentos.find
        if ($null -eq $find) { throw 'Falta el parametro find' }
        $matchCase = Get-Prop $argumentos 'matchCase'
        $forward = Get-Prop $argumentos 'forward'
        if ($null -eq $forward) { $forward = $true }
        $rng = $w.Selection.Range
        $rng.Find.ClearFormatting()
        $found = $rng.Find.Execute([string]$find, [bool]$matchCase, $false, $false, $false, $false, $forward, 1, $false, '', 0)
        if ($found) { $rng.Select(); Send-Result $idMensaje @{ found = $true; text = $rng.Text } }
        else { Send-Result $idMensaje @{ found = $false } }
}

$global:Comandos['find_previous'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $find = $argumentos.find
        if ($null -eq $find) { throw 'Falta el parametro find' }
        $matchCase = Get-Prop $argumentos 'matchCase'
        $rng = $w.Selection.Range
        $rng.Find.ClearFormatting()
        $found = $rng.Find.Execute([string]$find, [bool]$matchCase, $false, $false, $false, $false, $false, 1, $false, '', 0)
        if ($found) { $rng.Select(); Send-Result $idMensaje @{ found = $true; text = $rng.Text } }
        else { Send-Result $idMensaje @{ found = $false } }
}

$global:Comandos['selection_get_text'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        Send-Result $idMensaje @{ text = $w.Selection.Text }
}

$global:Comandos['selection_select_all'] = {
    param($idMensaje, $argumentos)

        Select-All
        Send-Result $idMensaje @{ selected = $true }
}

$global:Comandos['selection_get_info'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $sel = $w.Selection
        Send-Result $idMensaje @{
            page = $sel.Information($wdInfoActivePage)
            section = $sel.Information($wdInfoActiveSection)
            start = $sel.Start
            end = $sel.End
            hasSelection = ($sel.End -gt $sel.Start)
        }
}

$global:Comandos['selection_move'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $direction = Get-Prop $argumentos 'direction'
        $unit = Get-Prop $argumentos 'unit'
        $count = Get-Prop $argumentos 'count'
        if ($null -eq $count) { $count = 1 }
        $extend = Get-Prop $argumentos 'extend'
        $extendMode = if ($extend) { $wdExtend } else { $wdMove }
        # Unidades validas segun la direccion (enums de Word)
        $u = $wdCharacter
        switch ($unit) {
            'character' { $u = $wdCharacter }
            'word' { $u = $wdWord }
            'sentence' { $u = $wdSentence }
            'paragraph' { $u = $wdParagraph }
            'line' { $u = $wdLine }
            'screen' { $u = $wdScreen }
            'page' { $u = $wdPage }
            'section' { $u = $wdSection }
            'column' { $u = $wdColumn }
            'row' { $u = $wdRow }
            'cell' { $u = $wdCell }
            default { $u = $wdCharacter }
        }
        $vertical = @('up', 'down')
        $horizontal = @('left', 'right')
        if ($vertical -contains $direction -and @(4, 5, 7, 11) -notcontains $u) {
            throw "Unidad invalida para $direction. Usa: paragraph, line, screen o window"
        }
        if ($horizontal -contains $direction -and @(1, 2, 3, 9, 12) -notcontains $u) {
            throw "Unidad invalida para $direction. Usa: character, word, sentence, column o cell"
        }
        $moved = 0
        switch ($direction) {
            'up' { $moved = $w.Selection.MoveUp($u, [int]$count, $extendMode) }
            'down' { $moved = $w.Selection.MoveDown($u, [int]$count, $extendMode) }
            'left' { $moved = $w.Selection.MoveLeft($u, [int]$count, $extendMode) }
            'right' { $moved = $w.Selection.MoveRight($u, [int]$count, $extendMode) }
            'forward' { $moved = $w.Selection.MoveStart($u, [int]$count) }
            'back' { $moved = $w.Selection.MoveEnd($u, [int]$count) }
            'home' { [void]$w.Selection.HomeKey($wdStory); $moved = 1 }
            'end' { [void]$w.Selection.EndKey($wdStory); $moved = 1 }
            default { throw "Direccion invalida: $direction" }
        }
        Send-Result $idMensaje @{ moved = $moved; page = $w.Selection.Information($wdInfoActivePage) }
}

$global:Comandos['selection_go_to'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $what = Get-Prop $argumentos 'what'
        $which = Get-Prop $argumentos 'which'
        if ($null -eq $which) { $which = 1 }
        $q = $wdGoToPage
        switch ($what) {
            'page' { $q = $wdGoToPage }
            'line' { $q = $wdGoToLine }
            'table' { $q = $wdGoToTable }
            'bookmark' {
                $bmName = Get-Prop $argumentos 'name'
                $doc = Get-Doc
                if ($bmName -and $doc.Bookmarks.Exists($bmName)) {
                    $doc.Bookmarks.Item($bmName).Select()
                }
                else { throw "Bookmark no encontrado: $bmName" }
                $q = $null
            }
            default { $q = $wdGoToPage }
        }
        if ($q) {
            $cnt = 1
            if ($null -ne $argumentos.count) { $cnt = [int]$argumentos.count }
            [void]$w.Selection.GoTo($q, [int]$which, $cnt)
        }
        Send-Result $idMensaje @{
            page = $w.Selection.Information($wdInfoActivePage)
            section = $w.Selection.Information($wdInfoActiveSection)
        }
}

$global:Comandos['selection_copy'] = {
    param($idMensaje, $argumentos)
    $w = Invoke-Safe { Get-WordInstance } $idMensaje; $w.Selection.Copy(); Send-Result $idMensaje @{ copied = $true }
}

$global:Comandos['selection_cut'] = {
    param($idMensaje, $argumentos)
    $w = Invoke-Safe { Get-WordInstance } $idMensaje; $w.Selection.Cut(); Send-Result $idMensaje @{ cut = $true }
}

$global:Comandos['selection_paste'] = {
    param($idMensaje, $argumentos)
    $w = Invoke-Safe { Get-WordInstance } $idMensaje; $w.Selection.Paste(); Send-Result $idMensaje @{ pasted = $true }
}

$global:Comandos['selection_delete'] = {
    param($idMensaje, $argumentos)
    $w = Invoke-Safe { Get-WordInstance } $idMensaje; $w.Selection.Delete() | Out-Null; Send-Result $idMensaje @{ deleted = $true }
}

$global:Comandos['insert_formatted_paragraph'] = {
    param($idMensaje, $argumentos)

        # Inserta un parrafo completo con estilo y formato de fuente/parrafo en un solo paso.
        $doc = Get-Doc; $w = Get-WordInstance
        $text = [string]$argumentos.text
        $styleName = Get-Prop $argumentos 'style'
        $bold = Get-Prop $argumentos 'bold'
        $italic = Get-Prop $argumentos 'italic'
        $alignment = Get-Prop $argumentos 'alignment'
        $firstLineIndent = Get-Prop $argumentos 'firstLineIndent'
        $leftIndent = Get-Prop $argumentos 'leftIndent'
        $newLine = Get-Prop $argumentos 'newLine'
        if ($null -eq $newLine) { $newLine = $true }
        $rng = $w.Selection.Range
        $startPos = $rng.Start
        if ($newLine) { $rng.Text = $text + "`r" } else { $rng.Text = $text }
        # El rango queda invalidado tras asignar .Text: se crea uno nuevo sobre el
        # texto insertado para aplicar el estilo de forma fiable.
        if ($styleName) {
            try {
                $styleObj = Resolve-StyleName $doc ([string]$styleName)
                $endPos = $startPos + $text.Length
                if ($endPos -gt $startPos) {
                    $styleRng = $doc.Range($startPos, $endPos)
                } else {
                    $styleRng = $doc.Range($startPos, $startPos)
                }
                try { $styleRng.set_Style($styleObj) } catch { $styleRng.Style = $styleObj }
            } catch { }
        }
        if ($null -ne $bold) { try { $rng.Font.Bold = [bool]$bold } catch { } }
        if ($null -ne $italic) { try { $rng.Font.Italic = [bool]$italic } catch { } }
        $pf = $rng.ParagraphFormat
        if ($alignment) {
            $map = @{ left = 0; center = 1; right = 2; justify = 3 }
            try { $pf.Alignment = $map[$alignment] } catch { }
        }
        # LeftIndent ANTES de FirstLineIndent: permite sangria francesa (negativa) sin error COM
        if ($null -ne $leftIndent) { try { $pf.LeftIndent = [single]$leftIndent } catch { } }
        if ($null -ne $firstLineIndent) { try { $pf.FirstLineIndent = [single]$firstLineIndent } catch { } }
        try { $w.Selection.SetRange($rng.End, $rng.End) } catch { }
        Send-Result $idMensaje @{ inserted = $true; chars = $text.Length }
}

$global:Comandos['page_get_text'] = {
    param($idMensaje, $argumentos)

        # Extrae el texto de un rango de paginas
        $doc = Get-Doc
        $from = Get-Prop $argumentos 'fromPage'
        if ($null -eq $from) { $from = 1 }
        $to = Get-Prop $argumentos 'toPage'
        if ($null -eq $to) { $to = $from }
        $totalPages = Invoke-Com { $doc.ComputeStatistics($wdStatPages) }
        if ([int]$from -gt $totalPages) { throw "La pagina $from no existe (el documento tiene $totalPages)" }
        if ([int]$to -gt $totalPages) { $to = $totalPages }
        $startRange = Invoke-Com { $doc.GoTo($wdGoToPage, $wdGoToAbsolute, [int]$from) }
        $startPos = $startRange.Start
        if ([int]$to -ge [int]$totalPages) {
            $endPos = $doc.Content.End
        } else {
            $nextRange = Invoke-Com { $doc.GoTo($wdGoToPage, $wdGoToAbsolute, ([int]$to + 1)) }
            $endPos = $nextRange.Start
        }
        $rng = $doc.Range($startPos, $endPos)
        $txt = Invoke-Com { $rng.Text }
        $maxLen = Get-Prop $argumentos 'maxLength'
        $truncated = $false
        if ($null -ne $maxLen -and $txt.Length -gt $maxLen) {
            $txt = $txt.Substring(0, [int]$maxLen)
            $truncated = $true
        }
        Send-Result $idMensaje @{ text = $txt; fromPage = $from; toPage = $to; length = $txt.Length; truncated = $truncated }
}

$global:Comandos['cursor_after_last_table'] = {
    param($idMensaje, $argumentos)

        # Coloca el cursor justo despues de la ultima tabla del documento
        $doc = Get-Doc
        $w = Get-WordInstance
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $rng = $doc.Tables.Item($doc.Tables.Count).Range
        $w.Selection.SetRange($rng.End, $rng.End)
        Send-Result $idMensaje @{ afterTable = $true; tables = $doc.Tables.Count }
}
