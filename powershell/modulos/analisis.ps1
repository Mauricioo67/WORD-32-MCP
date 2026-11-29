# Modulo: analisis
# Analisis del documento, revisiones y macros.
# Cada comando se registra en $global:Comandos y recibe ($idMensaje, $argumentos):
#   $idMensaje = identificador del mensaje JSON
#   $argumentos  = objeto args del mensaje
# Archivo 100% ASCII (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).

$global:Comandos['document_inspect'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $removed = @()
        # Eliminar propiedades personales y comentarios de revision
        Try-Com { $doc.RemoveDocumentInformation(4); $removed += 'properties' }   # wdRDIProperties = 4
        Try-Com { $doc.RemoveDocumentInformation(8); $removed += 'personalInfo' } # wdRDIRemovePersonalInformation = 8
        Try-Com { $doc.RemoveDocumentInformation(99); $removed += 'hidden' }      # wdRDIAll = 99
        Send-Result $idMensaje @{ cleaned = $true; removed = $removed }
}

$global:Comandos['readability_stats'] = {
    param($idMensaje, $argumentos)

        # Estadisticas de legibilidad (Flesch, Flesch-Kincaid, etc.)
        $doc = Get-Doc
        $stats = @{}
        # Los nombres de ReadabilityStatistics vienen en el idioma de Word
        # (Palabras, Caracteres, Oraciones...). Se normalizan sin acentos para
        # devolver siempre claves estables en ingles.
        $nameMap = @{
            'palabras' = 'Words'; 'palabra' = 'Words'; 'words' = 'Words'; 'word count' = 'Words'
            'caracteres' = 'Characters'; 'caracter' = 'Characters'; 'characters' = 'Characters'
            'caracteres con espacios' = 'CharactersWithSpaces'; 'characters with spaces' = 'CharactersWithSpaces'
            'parrafos' = 'Paragraphs'; 'parrafo' = 'Paragraphs'; 'paragraphs' = 'Paragraphs'
            'oraciones' = 'Sentences'; 'oracion' = 'Sentences'; 'sentences' = 'Sentences'
            'lineas' = 'Lines'; 'linea' = 'Lines'; 'lines' = 'Lines'
            'oraciones por parrafo' = 'SentencesPerParagraph'
            'palabras por oracion' = 'WordsPerSentence'
            'caracteres por palabra' = 'CharactersPerWord'
            'facilidad de lectura' = 'ReadingEase'; 'lectura' = 'ReadingEase'
        }
        try {
            $rs = $doc.Content.ReadabilityStatistics
            $count = Try-Com { $rs.Count }
            if ($null -eq $count) { $count = 0 }
            for ($i = 1; $i -le [int]$count; $i++) {
                $item = Try-Com { $rs.Item($i) }
                if ($null -eq $item) { continue }
                $nm = Try-Com { $item.Name }
                $vl = Try-Com { $item.Value }
                if (-not $nm -or $null -eq $vl) { continue }
                $key = Convert-ToAscii ([string]$nm)
                $key = $key.Trim()
                if ($nameMap.ContainsKey($key)) { $stats[$nameMap[$key]] = $vl }
                else { $stats[[string]$nm] = $vl }
            }
        } catch { }
        # Respaldo con ComputeStatistics (siempre disponible)
        if (-not $stats.ContainsKey('Words')) {
            $wv = Try-Com { $doc.ComputeStatistics($wdStatWords) }
            if ($null -ne $wv) { $stats['Words'] = $wv }
        }
        if (-not $stats.ContainsKey('Characters')) {
            $cv = Try-Com { $doc.ComputeStatistics($wdStatChars) }
            if ($null -ne $cv) { $stats['Characters'] = $cv }
        }
        if (-not $stats.ContainsKey('Paragraphs')) {
            $pv = Try-Com { $doc.ComputeStatistics($wdStatParagraphs) }
            if ($null -ne $pv) { $stats['Paragraphs'] = $pv }
        }
        if ($stats.Count -eq 0) { throw 'No se pudieron obtener las estadisticas de legibilidad' }
        # Si Word no expone Flesch / Flesch-Kincaid (depende de la build),
        # se calcula una estimacion a partir de palabras, oraciones y silabas.
        if (-not $stats.ContainsKey('ReadingEase')) {
            $txt = ''
            try { $txt = $doc.Content.Text } catch { }
            $syl = Get-SyllableEstimate $txt
            $words = 0; $sentences = 1
            if ($stats.ContainsKey('Words')) { $words = [double]$stats['Words'] }
            if ($stats.ContainsKey('Sentences') -and [double]$stats['Sentences'] -gt 0) { $sentences = [double]$stats['Sentences'] }
            if ($words -gt 0) {
                $wps = $words / $sentences
                $spw = $syl / $words
                $stats['ReadingEaseEst'] = [Math]::Round(206.835 - (1.015 * $wps) - (84.6 * $spw), 2)
                $stats['FleschKincaidGradeEst'] = [Math]::Round((0.39 * $wps) + (11.8 * $spw) - 15.59, 2)
                $stats['SyllablesEst'] = $syl
                $stats['Estimate'] = $true
            }
        }
        Send-Result $idMensaje @{ readability = $stats }
}

$global:Comandos['document_outline'] = {
    param($idMensaje, $argumentos)

        # Lista la jerarquia de encabezados con su nivel y pagina
        $doc = Get-Doc
        $items = @()
        $i = 1
        foreach ($p in $doc.Paragraphs) {
            $i++
            $lvl = $null
            try { $lvl = $p.OutlineLevel } catch { }
            if ($null -ne $lvl -and $lvl -lt $wdOutlineLevelBodyText) {
                $txt = Try-Com { ($p.Range.Text -replace '[\r\x07]+$', '').Trim() }
                if (-not $txt) { continue }
                $pg = Try-Com { $p.Range.Information($wdActiveEndPageNumber) }
                $items += @{ paragraph = $i; level = [int]$lvl; page = $pg; text = $txt }
            }
            if ($items.Count -ge 300) { break }
        }
        Send-Result $idMensaje @{ outline = $items; count = $items.Count }
}

$global:Comandos['spell_check'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $errors = @()
        try {
            $errors = @($doc.SpellingErrors)
        } catch { }
        $list = @()
        $i = 0
        foreach ($e in $errors) {
            if ($i -ge 100) { break }
            $list += @{ text = $e.Text }
            $i++
        }
        Send-Result $idMensaje @{ errorCount = $errors.Count; errors = $list }
}

$global:Comandos['revision_track'] = {
    param($idMensaje, $argumentos)
		$doc = Get-Doc

        $track = Get-Prop $argumentos 'track'; if ($null -ne $track) { $doc.TrackRevisions = [bool]$track }
        Send-Result $idMensaje @{ tracking = $doc.TrackRevisions }
}

$global:Comandos['revision_list'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $list = @()
        $i = 1
        foreach ($r in $doc.Revisions) {
            if ($i -gt 200) { break }
            $author = Try-Com { $r.Author }
            $text = Try-Com { ($r.Range.Text -replace '[\r\x07]+$', '') }
            if ($text -and $text.Length -gt 120) { $text = $text.Substring(0, 120) }
            $list += @{ index = $i; type = $r.Type; author = $author; text = $text; date = (Try-Com { $r.Date }) }
            $i++
        }
        Send-Result $idMensaje @{ revisions = $list; count = $list.Count; trackChanges = $doc.TrackRevisions }
}

$global:Comandos['revision_accept_all'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $n = $doc.Revisions.Count
        if ($n -gt 0) { Invoke-Com { $doc.AcceptAllRevisions() } }
        Send-Result $idMensaje @{ accepted = $n; remaining = $doc.Revisions.Count }
}

$global:Comandos['revision_reject_all'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $n = $doc.Revisions.Count
        if ($n -gt 0) { Invoke-Com { $doc.RejectAllRevisions() } }
        Send-Result $idMensaje @{ rejected = $n; remaining = $doc.Revisions.Count }
}

$global:Comandos['macro_list'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje; $list = @()
        try {
            $project = $w.VBE.VBProject
            foreach ($comp in $project.VBComponents) {
                for ($i = 1; $i -le $comp.CodeModule.CountOfLines; $i++) {
                    $line = $comp.CodeModule.Lines($i, 1)
                    if ($line -match 'Sub\s+(\w+)') { $list += @{ name = $Matches[1]; component = $comp.Name } }
                }
            }
        } catch { Send-Error $idMensaje "No se pueden listar macros"; return }
        Send-Result $idMensaje @{ macros = $list; count = $list.Count }
}

$global:Comandos['macro_run'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje; $name = Get-Prop $argumentos 'name'
        if (-not $name) { throw 'Falta el parametro name' }
        try { $w.Run([string]$name); Send-Result $idMensaje @{ ran = $true; name = [string]$name } }
        catch { throw "Error al ejecutar macro: $($_.Exception.Message)" }
}
