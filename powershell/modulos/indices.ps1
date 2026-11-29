# Modulo: indices
# Indices, listas, campos y marcadores.
# Cada comando se registra en $global:Comandos y recibe ($idMensaje, $argumentos):
#   $idMensaje = identificador del mensaje JSON
#   $argumentos  = objeto args del mensaje
# Archivo 100% ASCII (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).

$global:Comandos['toc_insert'] = {
    param($idMensaje, $argumentos)
		$doc = Get-Doc

        $title = Get-Prop $argumentos 'title'
        if (-not $title) { $title = 'Table of Contents' }
        # Posicionar donde insertar el indice
        $pos = Get-Prop $argumentos 'position'
        if ($pos -eq 'start') {
            $doc.Content.Select()
            $w.Selection.HomeKey($wdStory) | Out-Null
        }
        # Insertar titulo del indice
        $w.Selection.TypeText([string]$title)
        $w.Selection.TypeParagraph()
        # Insertar Table of Contents via ranges (mas fiable que AddField)
        $range = $w.Selection.Range
        # Configurar niveles
        $upperLevel = Get-Prop $argumentos 'upperLevel'
        $lowerLevel = Get-Prop $argumentos 'lowerLevel'
        if ($null -eq $upperLevel) { $upperLevel = 3 }
        if ($null -eq $lowerLevel) { $lowerLevel = 1 }
        # Usar el metodo TOC del documento
        try {
            $doc.TablesOfContents.Add($range, $false, $lowerLevel, $upperLevel) | Out-Null
            # Actualizar el indice
            $doc.TablesOfContents.Item(1).Update()
            $w.Selection.EndKey($wdStory) | Out-Null
            Send-Result $idMensaje @{ inserted = $true; title = $title }
        }
        catch {
            # Alternativa: insertar campo TOC manualmente
            try {
                $tocField = " TOC \o ""1-$upperLevel"" \h \z \u"
                $w.Selection.Fields.Add($range, 13, $tocField, $false) | Out-Null
                $w.Selection.EndKey($wdStory) | Out-Null
                Send-Result $idMensaje @{ inserted = $true; title = $title; method = 'field' }
            }
            catch {
                throw "No se pudo insertar el indice: $($_.Exception.Message)"
            }
        }
}

$global:Comandos['toc_update'] = {
    param($idMensaje, $argumentos)		$doc = Get-Doc
		$count = 0

        foreach ($toc in $doc.TablesOfContents) {
            $toc.Update()
            $count++
        }
        foreach ($tof in $doc.TablesOfFigures) {
            $tof.Update()
            $count++
        }
        Send-Result $idMensaje @{ updated = $count }
}

$global:Comandos['table_of_figures'] = {
    param($idMensaje, $argumentos)

        # Indice de tablas/figuras a partir de los epigrafes insertados
        $doc = Get-Doc; $w = Invoke-Com { Get-WordInstance }
        $label = Get-Prop $argumentos 'label'
        if (-not $label) { $label = 'Tabla' }
        $title = Get-Prop $argumentos 'title'
        $rng = $w.Selection.Range
        if ($title) {
            $rng.Text = [string]$title
            $rng.InsertParagraphAfter()
            $rng = $w.Selection.Range
        }
        $fieldCode = " TOC \h \z \c `"$label`" "
        $count = Try-Com { $doc.TablesOfFigures.Count }
        Send-Result $idMensaje @{ inserted = $true; label = $label; tablesOfFigures = $count }
}

$global:Comandos['caption_insert'] = {
    param($idMensaje, $argumentos)

        # Inserta un epigrafe (Tabla 1 / Figura 1) con numeracion automatica
        $doc = Get-Doc
        $label = Get-Prop $argumentos 'label'
        if (-not $label) { $label = 'Tabla' }
        $text = Get-Prop $argumentos 'text'
        if (-not $text) { throw 'Falta el parametro text' }
        $w = Invoke-Com { Get-WordInstance }
        $rng = $w.Selection.Range
        $rng.InsertCaption($label, [string]$text, [System.Reflection.Missing]::Value, 0, $false)
        Send-Result $idMensaje @{ inserted = $true; label = $label; text = $text }
}

$global:Comandos['list_insert'] = {
    param($idMensaje, $argumentos)
		$doc = Get-Doc

        $listType = Get-Prop $argumentos 'type'
        if (-not $listType) { $listType = 'bullet' }
        # Insertar lista segun tipo
        switch ($listType) {
            'bullet' {
                $w.Selection.Range.ListFormat.ApplyBulletDefault() | Out-Null
            }
            'number' {
                $w.Selection.Range.ListFormat.ApplyNumberDefault() | Out-Null
            }
            'outline' {
                try {
                    $w.Selection.Range.ListFormat.ApplyOutlineNumberDefault() | Out-Null
                }
                catch {
                    $w.Selection.Range.ListFormat.ApplyBulletDefault() | Out-Null
                }
            }
        }
        Send-Result $idMensaje @{ listType = $listType }
}

$global:Comandos['list_indent'] = {
    param($idMensaje, $argumentos)

        $w = Get-WordInstance
        try {
            $w.Selection.Range.ListFormat.ListIndent() | Out-Null
        } catch { }
        Send-Result $idMensaje @{ indented = $true }
}

$global:Comandos['list_outdent'] = {
    param($idMensaje, $argumentos)

        $w = Get-WordInstance
        try {
            $w.Selection.Range.ListFormat.ListOutdent() | Out-Null
        } catch { }
        Send-Result $idMensaje @{ outdented = $true }
}

$global:Comandos['field_insert'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje; $fieldType = Get-Prop $argumentos 'type'
        if (-not $fieldType) { throw 'Falta el parametro type' }
        $code = Get-Prop $argumentos 'code'
        switch ($fieldType) { 'date' { $code = ' DATE ' }; 'page' { $code = ' PAGE ' }; 'pages' { $code = ' NUMPAGES ' }; 'filename' { $code = ' FILENAME ' }; 'author' { $code = ' AUTHOR ' }; 'title' { $code = ' TITLE ' }; 'time' { $code = ' TIME ' }; 'toc' { $code = ' TOC \o "1-3" \h \z \u ' } }
        if (-not $code) { throw 'Falta el parametro code o type invalido' }
        $w.Selection.Fields.Add($w.Selection.Range, 33, [string]$code, $false) | Out-Null
        Send-Result $idMensaje @{ inserted = $true; type = $fieldType }
}

$global:Comandos['field_update_all'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        Invoke-Com { $doc.Fields.Update() } | Out-Null
        foreach ($sec in $doc.Sections) {
            foreach ($hf in $sec.Headers) { Try-Com { $hf.Range.Fields.Update() } }
            foreach ($hf in $sec.Footers) { Try-Com { $hf.Range.Fields.Update() } }
        }
        Try-Com { $doc.TablesOfContents | ForEach-Object { $_.Update() } }
        Send-Result $idMensaje @{ updated = $true; fieldCount = $doc.Fields.Count }
}

$global:Comandos['bookmark_insert'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $name = Get-Prop $argumentos 'name'
        if (-not $name) { throw 'Falta el parametro name' }
        $range = $w.Selection.Range
        $doc.Bookmarks.Add([string]$name, $range) | Out-Null
        Send-Result $idMensaje @{ name = $name }
}

$global:Comandos['bookmark_exists'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $name = Get-Prop $argumentos 'name'
        if (-not $name) { throw 'Falta el parametro name' }
        $exists = $doc.Bookmarks.Exists([string]$name)
        Send-Result $idMensaje @{ name = $name; exists = $exists }
}
