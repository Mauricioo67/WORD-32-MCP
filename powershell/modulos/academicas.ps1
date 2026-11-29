# Modulo: academicas
# Academicas: citas, bibliografia, notas al pie, referencias cruzadas.
# Cada comando se registra en $global:Comandos y recibe ($idMensaje, $argumentos):
#   $idMensaje = identificador del mensaje JSON
#   $argumentos  = objeto args del mensaje
# Archivo 100% ASCII (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).

$global:Comandos['citation_insert'] = {
    param($idMensaje, $argumentos)

        # Inserta una cita en el formato del gestor de fuentes
        $doc = Get-Doc; $w = Get-WordInstance
        $tag = Get-Prop $argumentos 'tag'
        if (-not $tag) { throw 'Falta el parametro tag' }
        $rng = $w.Selection.Range
        $fieldCode = " CITATION $tag \l 3082 "
        Send-Result $idMensaje @{ inserted = $true; tag = $tag }
}

$global:Comandos['bibliography_insert'] = {
    param($idMensaje, $argumentos)

        # Inserta la bibliografia automatica (estilo APA) al final
        $doc = Get-Doc
        $style = Get-Prop $argumentos 'style'		if (-not $style) { $style = 'APA' }

        $end = $doc.Content
        $end.Collapse(0)  # wdCollapseEnd
        $fieldCode = ' BIBLIOGRAPHY '
        Invoke-Com { $doc.Fields.Add($end, -1, $fieldCode, $true) } | Out-Null
        # Intentar fijar el estilo de la bibliografia
        Try-Com { $doc.Bibliography.BibliographyStyle = $style }
        Send-Result $idMensaje @{ inserted = $true; style = $style }
}

$global:Comandos['source_add'] = {
    param($idMensaje, $argumentos)

        # Registra una fuente en el gestor de citas de Word
        $tag = Get-Prop $argumentos 'tag'
        if (-not $tag) { throw 'Falta el parametro tag' }
        $xml = Get-Prop $argumentos 'xml'
        if (-not $xml) { throw 'Falta el parametro xml (fuente en formato XML de Word)' }
        $doc = Get-Doc
        $w = Invoke-Com { Get-WordInstance }
        # Registrar en el documento actual y en la lista maestra de Word
        $addedDoc = Try-Com { $doc.Bibliography.Sources.Add($xml) }
        $addedApp = Try-Com { $w.Bibliography.Sources.Add($xml) }
        $total = Try-Com { $doc.Bibliography.Sources.Count }
        if ($null -eq $total) { $total = Try-Com { $w.Bibliography.Sources.Count } }
        Send-Result $idMensaje @{ added = ($null -ne $addedDoc -or $null -ne $addedApp); tag = $tag; total = $total }
}

$global:Comandos['source_list'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $w = Invoke-Com { Get-WordInstance }
        $list = @()
        $src = $null
        try { $src = $doc.Bibliography.Sources } catch { }
        if ($null -eq $src) { try { $src = $w.Bibliography.Sources } catch { } }
        if ($null -ne $src) {
            foreach ($s in $src) {
                $t = Try-Com { $s.Tag }
                $ti = Try-Com { $s.Field('Title') }
                $list += @{ tag = $t; title = $ti }
            }
        }
        Send-Result $idMensaje @{ sources = $list; count = $list.Count }
}

$global:Comandos['footnote_insert'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $w = Get-WordInstance
        $text = Get-Prop $argumentos 'text'
        if (-not $text) { throw 'Falta el parametro text' }
        $ref = Try-Com { $w.Selection.Range }
        if ($null -eq $ref) { $ref = $doc.Content }
        # Add(Range, Reference, Text): el texto va en el 3er parametro
        $missing = [System.Type]::Missing
        $fn = Invoke-Com { $doc.Footnotes.Add($ref, $missing, [string]$text) }
        Send-Result $idMensaje @{ inserted = $true; count = $doc.Footnotes.Count; index = $fn.Index }
}

$global:Comandos['footnote_delete'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $idx = Get-Prop $argumentos 'index'
        if ($null -eq $idx) { throw 'Falta el parametro index' }
        $found = $null
        foreach ($f in $doc.Footnotes) { if ($f.Index -eq [int]$idx) { $found = $f; break } }
        if (-not $found) { throw "Nota al pie no encontrada: $idx" }
        Invoke-Com { $found.Reference.Delete() }
        Send-Result $idMensaje @{ deleted = $true; count = $doc.Footnotes.Count }
}

$global:Comandos['footnote_list'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $list = @()
        foreach ($f in $doc.Footnotes) {
            $t = $f.Range.Text -replace '[\r\x07]+$', ''
            $list += @{ index = $f.Index; text = $t }
        }
        Send-Result $idMensaje @{ footnotes = $list; count = $list.Count }
}

$global:Comandos['cross_reference_insert'] = {
    param($idMensaje, $argumentos)

        # Inserta "ver Figura 1" / "ver pag. 3" mediante campos REF o PAGEREF
        $doc = Get-Doc; $w = Invoke-Com { Get-WordInstance }
        $mode = Get-Prop $argumentos 'mode'
        if (-not $mode) { $mode = 'reference' }
        $target = Get-Prop $argumentos 'target'
        $bookmark = Get-Prop $argumentos 'bookmark'
        if (-not $bookmark) {
            if (-not $target) { throw 'Falta el parametro target (texto del epigrafe) o bookmark' }
            $needle = ([string]$target).ToLowerInvariant()
            $bookmark = $null
            $foundPara = $null
            # Los marcadores _Ref son ocultos: hay que mostrarlos para reutilizarlos
            $wasHidden = Try-Com { $doc.Bookmarks.ShowHidden }
            Try-Com { $doc.Bookmarks.ShowHidden = $true }
            foreach ($p in $doc.Paragraphs) {
                $txt = Try-Com { ($p.Range.Text -replace '[\r\x07]+$', '').Trim() }
                if (-not $txt) { continue }
                if ($txt.ToLowerInvariant().Contains($needle)) {
                    $foundPara = $p
                    foreach ($b in $p.Range.Bookmarks) { $bookmark = $b.Name; break }
                    if ($bookmark) { break }
                }
            }
            if ($null -ne $wasHidden) { Try-Com { $doc.Bookmarks.ShowHidden = [bool]$wasHidden } }
            if (-not $foundPara) { throw "No se encontro ningun epigrafe que contenga: $target" }
            # InsertCaption de Word NO crea marcadores (solo lo hace la UI al
            # insertar una referencia cruzada): se crea uno sobre el epigrafe.
            if (-not $bookmark) {
                $slug = ([string]$target) -replace '[^A-Za-z0-9]', ''
                if (-not $slug) { $slug = 'Ref' }
                if ($slug.Length -gt 24) { $slug = $slug.Substring(0, 24) }
                $bookmark = "_Ref$slug"
                # Buscar un nombre libre (el marcador del epigrafe se reutiliza
                # en la busqueda anterior; aqui solo se crea si no existe)
                $suffix = 0
                while ($null -ne (Try-Com { $doc.Bookmarks.Item($bookmark) })) {$suffix++
                    if ($suffix -gt 99) { $suffix = 0; $slug = "$slug`_x" }
                    $bookmark = "_Ref${slug}_$suffix"
                }
                # El marcador debe cubrir SOLO la etiqueta y el numero
                # ("Tabla 1"), no todo el epigrafe: asi la referencia cruzada
                # en linea muestra "Tabla 1" como exige APA 7.
                $capText = Try-Com { ($foundPara.Range.Text -replace '[\r\x07]+$', '') }
                $prefixLen = $null
                if ($capText) {
                    $m = [regex]::Match($capText, '^\s*(\S+)?\s*(\d+)')
                    if ($m.Success -and $m.Index -eq 0) { $prefixLen = $m.Length }
                }
                $bmRng = $foundPara.Range
                $endPos = $bmRng.End
                if ($endPos -gt $bmRng.Start) { $endPos = $endPos - 1 }
                if ($null -ne $prefixLen -and $prefixLen -gt 0) {
                    $useEnd = $bmRng.Start + $prefixLen
                    if ($useEnd -lt $endPos) { $endPos = $useEnd }
                }
                $bmRng.SetRange($bmRng.Start, $endPos)
                Invoke-Com { $doc.Bookmarks.Add($bookmark, $bmRng) } | Out-Null
            }
        }
        $rng = $w.Selection.Range
        # Word rechaza un campo REF contenido dentro del propio marcador
        # ("autorreferencia no valida"). Si el cursor cae dentro, se coloca
        # justo despues del marcador.
        $bmRange = Try-Com { $doc.Bookmarks.Item($bookmark).Range }
        if ($null -ne $bmRange) {
            $bmStart = Try-Com { $bmRange.Start }
            $bmEnd = Try-Com { $bmRange.End }
            if ($null -ne $bmStart -and $null -ne $bmEnd -and $rng.Start -ge $bmStart -and $rng.Start -le $bmEnd) {
                $rng.SetRange($bmEnd, $bmEnd)
            }
        }
        if ($mode -eq 'page') {
            $fieldCode = " PAGEREF $bookmark \h "
        } else {
            $fieldCode = " REF $bookmark \h "
        }
        $shown = Try-Com { $added.Result.Text }
        $hasError = $false
        if ($shown -and $shown.ToString().StartsWith([char]0x00A1)) { $hasError = $true }
        Send-Result $idMensaje @{ inserted = $true; bookmark = $bookmark; mode = $mode; text = $shown; fieldError = $hasError }
}

$global:Comandos['cross_reference_list'] = {
    param($idMensaje, $argumentos)

        # Lista epigrafes (Tabla/Figura) y marcadores disponibles como destino
        $doc = Get-Doc
        $items = @()
        foreach ($p in $doc.Paragraphs) {
            $txt = Try-Com { ($p.Range.Text -replace '[\r\x07]+$', '').Trim() }
            if (-not $txt) { continue }
            $hasLabel = $false
            foreach ($lab in @('Tabla', 'Cuadro', 'Figura', 'Grafico', 'Table', 'Figure')) {
                if ($txt.StartsWith($lab)) { $hasLabel = $true; break }
            }
            if (-not $hasLabel) { continue }
            $bm = @()
            foreach ($b in $p.Range.Bookmarks) { $bm += $b.Name }
            $pg = Try-Com { $p.Range.Information($wdActiveEndPageNumber) }
            $items += @{ text = $txt; page = $pg; bookmarks = $bm }
        }
        $markers = @()
        # Los marcadores _Ref que crea Word son ocultos: hay que mostrarlos
        $wasShowing = Try-Com { $doc.Bookmarks.ShowHidden }
        Try-Com { $doc.Bookmarks.ShowHidden = $true }
        foreach ($b in $doc.Bookmarks) { $markers += $b.Name }
        if ($null -ne $wasShowing) { Try-Com { $doc.Bookmarks.ShowHidden = [bool]$wasShowing } }
        Send-Result $idMensaje @{ captions = $items; captionCount = $items.Count; bookmarks = $markers }
}
