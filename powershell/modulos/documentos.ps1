# Modulo: documentos
# Documentos: crear, abrir, guardar, propiedades, comparar.
# Cada comando se registra en $global:Comandos y recibe ($idMensaje, $argumentos):
#   $idMensaje = identificador del mensaje JSON
#   $argumentos  = objeto args del mensaje
# Archivo 100% ASCII (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).

$global:Comandos['document_create'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        try { if (-not $w.Visible) { $w.Visible = $true } } catch { }
        $doc = $w.Documents.Add()
        # Se guarda de inmediato en el directorio del agente: el documento se
        # crea donde el cliente invoco al servidor, no en la carpeta por
        # defecto de Word. Sin ruta se usa Documento1.docx, Documento2.docx...
        $destino = Resolve-McpRuta (Get-Prop $argumentos 'path')
        if (-not $destino) {
            $carpetaBase = (Get-Location).Path
            $n = 1
            while (Test-Path -LiteralPath (Join-Path $carpetaBase ('Documento' + $n + '.docx'))) { $n++ }
            $destino = Join-Path $carpetaBase ('Documento' + $n + '.docx')
        }
        $ext = [System.IO.Path]::GetExtension($destino)
        if (-not $ext) { $destino = $destino + '.docx'; $ext = '.docx' }
        $fmt = $wdFormatXMLDocument
        switch ($ext.ToLower()) {
            '.doc'  { $fmt = $wdFormatDocument }
            '.txt'  { $fmt = $wdFormatText }
            '.rtf'  { $fmt = $wdFormatRTF }
            '.html' { $fmt = $wdFormatHTML }
            '.pdf'  { $fmt = $wdFormatPDF }
            default { $fmt = $wdFormatXMLDocument }
        }
        $carpeta = [System.IO.Path]::GetDirectoryName($destino)
        if ($carpeta -and -not (Test-Path -LiteralPath $carpeta)) {
            New-Item -ItemType Directory -Path $carpeta -Force | Out-Null
        }
        Invoke-Com { $doc.SaveAs2([string]$destino, $fmt) }
        $doc.Activate()
        Send-Result $idMensaje @{ name = $doc.Name; path = $doc.FullName }
}

$global:Comandos['document_open'] = {
    param($idMensaje, $argumentos)

        $path = Resolve-McpRuta $argumentos.path
        if (-not $path) { throw 'Falta el parametro path' }
        if (-not (Test-Path -LiteralPath $path)) { throw "El archivo no existe: $path" }
        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        try { if (-not $w.Visible) { $w.Visible = $true } } catch { }
        # ConfirmConversions=false, ReadOnly=false, AddToRecentFiles=false (evita dialogos)
        $doc = $w.Documents.Open($path, $false, $false, $false)
        $doc.Activate()
        Send-Result $idMensaje @{ name = $doc.Name; path = $doc.FullName }
}

$global:Comandos['document_save'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $path = Resolve-McpRuta (Get-Prop $argumentos 'path')
        if ($path) {
            $ext = [IO.Path]::GetExtension($path).ToLower()
            $fmt = $wdFormatXMLDocument
            switch ($ext) {
                '.doc'  { $fmt = $wdFormatDocument }
                '.txt'  { $fmt = $wdFormatText }
                '.rtf'  { $fmt = $wdFormatRTF }
                '.html' { $fmt = $wdFormatHTML }
                '.pdf'  { $fmt = $wdFormatPDF }
                default { $fmt = $wdFormatXMLDocument }
            }
            $doc.SaveAs2([string]$path, $fmt)
        }
        else {
            if ([string]::IsNullOrEmpty($doc.Path)) {
                throw 'El documento nunca se ha guardado. Proporciona un path (p. ej. C:utaarchivo.docx)'
            }
            $doc.Save()
        }
        Send-Result $idMensaje @{ name = $doc.Name; path = $doc.FullName; format = $ext }
}

$global:Comandos['document_close'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $save = Get-Prop $argumentos 'save'
        $saveAction = if ($save) { $wdSaveChanges } else { $wdDoNotSave }
        $name = $doc.Name
        $doc.Close($saveAction)
        Send-Result $idMensaje @{ closed = $name }
}

$global:Comandos['document_list'] = {
    param($idMensaje, $argumentos)

        Send-Result $idMensaje (Get-OpenDocuments)
}

$global:Comandos['document_info'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        Send-Result $idMensaje @{
            name = $doc.Name
            path = $doc.FullName
            words = $doc.ComputeStatistics($wdStatWords)
            pages = $doc.ComputeStatistics($wdStatPages)
            characters = $doc.ComputeStatistics($wdStatChars)
            charactersWithSpaces = $doc.ComputeStatistics($wdStatCharsWS)
            paragraphs = $doc.ComputeStatistics($wdStatParagraphs)
            lines = $doc.ComputeStatistics($wdStatLines)
            tables = $doc.Tables.Count
            images = $doc.InlineShapes.Count
            sections = $doc.Sections.Count
        }
}

$global:Comandos['document_get_text'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $text = $doc.Content.Text
        $maxLen = Get-Prop $argumentos 'maxLength'
        $truncated = $false
        if ($null -ne $maxLen -and $text.Length -gt $maxLen) {
            $text = $text.Substring(0, [int]$maxLen)
            $truncated = $true
        }
        Send-Result $idMensaje @{ text = $text; length = $text.Length; truncated = $truncated }
}

$global:Comandos['document_set_text'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $text = $argumentos.text
        if ($null -eq $text) { throw 'Falta el parametro text' }
        $doc.Content.Text = [string]$text
        Send-Result $idMensaje @{ length = ([string]$text).Length }
}

$global:Comandos['document_headers_footers'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $header = Get-Prop $argumentos 'header'
        $footer = Get-Prop $argumentos 'footer'
        $sec = $doc.Sections.Item(1)
        if ($null -ne $header) { $sec.Headers.Item($wdHeaderPrimary).Range.Text = [string]$header }
        if ($null -ne $footer) { $sec.Footers.Item($wdHeaderPrimary).Range.Text = [string]$footer }
        Send-Result $idMensaje @{
            header = $sec.Headers.Item($wdHeaderPrimary).Range.Text
            footer = $sec.Footers.Item($wdHeaderPrimary).Range.Text
        }
}

$global:Comandos['document_properties'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $title = Get-Prop $argumentos 'title'; $author = Get-Prop $argumentos 'author'; $subject = Get-Prop $argumentos 'subject'; $keywords = Get-Prop $argumentos 'keywords'
        if ($title) { try { $doc.BuiltInDocumentProperties('Title').Value = [string]$title } catch { } }
        if ($author) { try { $doc.BuiltInDocumentProperties('Author').Value = [string]$author } catch { } }
        if ($subject) { try { $doc.BuiltInDocumentProperties('Subject').Value = [string]$subject } catch { } }
        if ($keywords) { try { $doc.BuiltInDocumentProperties('Keywords').Value = [string]$keywords } catch { } }
        $props = @{}
        try { $p = $doc.BuiltInDocumentProperties('Title'); if ($p) { $props.title = [string]$p.Value } } catch { }
        try { $p = $doc.BuiltInDocumentProperties('Author'); if ($p) { $props.author = [string]$p.Value } } catch { }
        try { $p = $doc.BuiltInDocumentProperties('Subject'); if ($p) { $props.subject = [string]$p.Value } } catch { }
        try { $p = $doc.BuiltInDocumentProperties('Keywords'); if ($p) { $props.keywords = [string]$p.Value } } catch { }
        Send-Result $idMensaje $props
}

$global:Comandos['document_print'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $from = Get-Prop $argumentos 'fromPage'; $to = Get-Prop $argumentos 'toPage'
        if ($null -ne $from -and $null -ne $to) { $doc.PrintOut($false, $false, 0, $false, '', '', [int]$from, [int]$to) }
        else { $doc.PrintOut() }
        Send-Result $idMensaje @{ printed = $true }
}

$global:Comandos['document_new_from_template'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje; $path = Resolve-McpRuta $argumentos.path
        if (-not $path) { throw 'Falta el parametro path' }
        if (-not (Test-Path -LiteralPath $path)) { throw "La plantilla no existe: $path" }
        try { if (-not $w.Visible) { $w.Visible = $true } } catch { }
        $doc = $w.Documents.Add($path); $doc.Activate()
        Send-Result $idMensaje @{ name = $doc.Name; path = $doc.FullName }
}

$global:Comandos['document_merge'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $path = Resolve-McpRuta (Get-Prop $argumentos 'path')
        if (-not $path) { throw 'Falta el parametro path' }
        if (-not (Test-Path -LiteralPath $path)) { throw "El archivo no existe: $path" }
        $end = $doc.Content
        $end.Collapse(0)
        Invoke-Com { $end.InsertFile([string]$path) }
        Send-Result $idMensaje @{ merged = $true; source = $path }
}

$global:Comandos['document_compare'] = {
    param($idMensaje, $argumentos)

        # Compara el documento activo con otro archivo
        $doc = Get-Doc
        $path = Resolve-McpRuta (Get-Prop $argumentos 'path')
        if (-not $path) { throw 'Falta el parametro path' }
        if (-not (Test-Path -LiteralPath $path)) { throw "El archivo no existe: $path" }
        $w = Invoke-Com { Get-WordInstance }
        $revised = $null
        try { $revised = $w.Documents.Open($path, $false, $true) } catch { throw "No se pudo abrir $path : $($_.Exception.Message)" }
        $gran = Get-Prop $argumentos 'granularity'
        if (-not $gran) { $gran = 'word' }
        $g = if ($gran -eq 'char') { $wdGranularityCharLevel } else { $wdGranularityWordLevel }
        $result = $null
        try {
            $result = Invoke-Com { $w.CompareDocuments($doc, $revised, $wdCompareDestinationNew, $g) }
        } finally {
            Try-Com { $revised.Close($false) }
        }
        $changes = Try-Com { $result.Revisions.Count }
        Send-Result $idMensaje @{ compared = $true; changes = $changes }
}

$global:Comandos['document_snapshot'] = {
    param($idMensaje, $argumentos)

        # Crea una copia del documento sin alterar en que se esta trabajando
        $doc = Get-Doc
        $path = Get-Prop $argumentos 'path'
        if (-not $path) {
            $base = Join-Path (Get-Location) 'word-mcp-snapshot.docx'
            $path = $base
        }
        $path = Resolve-McpRuta $path
        $full = $doc.FullName
        $exists = (-not [string]::IsNullOrWhiteSpace($full)) -and (Test-Path $full)
        if ($exists) {
            Copy-Item -LiteralPath $full -Destination $path -Force
            Send-Result $idMensaje @{ snapshot = $path; mode = 'copied'; original = $full }
        } else {
            Invoke-Com { $doc.SaveAs2([string]$path, $wdFormatXMLDocument) }
            Send-Result $idMensaje @{ snapshot = $path; mode = 'saved'; original = $null }
        }
}

$global:Comandos['page_setup'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $ps = $doc.Sections.Item(1).PageSetup
        $orientation = Get-Prop $argumentos 'orientation'
        if ($orientation) { switch ($orientation) { 'portrait' { $ps.Orientation = 0 }; 'landscape' { $ps.Orientation = 1 } } }
        $mt = Get-Prop $argumentos 'marginTop'; if ($null -ne $mt) { $ps.TopMargin = [single]$mt }
        $mb = Get-Prop $argumentos 'marginBottom'; if ($null -ne $mb) { $ps.BottomMargin = [single]$mb }
        $ml = Get-Prop $argumentos 'marginLeft'; if ($null -ne $ml) { $ps.LeftMargin = [single]$ml }
        $mr = Get-Prop $argumentos 'marginRight'; if ($null -ne $mr) { $ps.RightMargin = [single]$mr }
        Send-Result $idMensaje @{ orientation = if ($ps.Orientation -eq 0) { 'portrait' } else { 'landscape' }; marginTop = $ps.TopMargin; marginBottom = $ps.BottomMargin; marginLeft = $ps.LeftMargin; marginRight = $ps.RightMargin }
}

$global:Comandos['section_break'] = {
    param($idMensaje, $argumentos)

        $w = Get-WordInstance
        $type = Get-Prop $argumentos 'type'		$wdSectionNewPage = 2
		$wdSectionContinuous = 1
		$breakType = $wdSectionNewPage


        if ($type -eq 'continuous') { $breakType = $wdSectionContinuous }
        $w.Selection.InsertBreak(13, $breakType) | Out-Null
        Send-Result $idMensaje @{ inserted = 'section_break'; type = $type }
}

$global:Comandos['insert_page_break'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $w.Selection.InsertBreak($wdPageBreak)
        Send-Result $idMensaje @{ inserted = 'page_break' }
}

$global:Comandos['password_protect'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $password = Get-Prop $argumentos 'password'
        if (-not $password) { throw 'Falta el parametro password' }
        $doc.Password = [string]$password; $doc.Save()
        Send-Result $idMensaje @{ protected = $true }
}
