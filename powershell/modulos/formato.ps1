# Modulo: formato
# Formato: fuente, parrafo, estilos, encabezados, idioma.
# Cada comando se registra en $global:Comandos y recibe ($idMensaje, $argumentos):
#   $idMensaje = identificador del mensaje JSON
#   $argumentos  = objeto args del mensaje
# Archivo 100% ASCII (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).

$global:Comandos['selection_font'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $f = $w.Selection.Font
        $reset = Get-Prop $argumentos 'reset'
        if ($reset) {
            $w.Selection.ClearFormatting()
        }
        $name = Get-Prop $argumentos 'name'
        if ($name) { $f.Name = [string]$name }
        $size = Get-Prop $argumentos 'size'
        if ($null -ne $size) { $f.Size = [double]$size }
        $bold = Get-Prop $argumentos 'bold'
        if ($null -ne $bold) { $f.Bold = [int]([bool]$bold) }
        $italic = Get-Prop $argumentos 'italic'
        if ($null -ne $italic) { $f.Italic = [int]([bool]$italic) }
        $underline = Get-Prop $argumentos 'underline'
        if ($null -ne $underline) {
            $u = $wdUnderlineSingle
            switch ($underline) {
                'none' { $u = $wdUnderlineNone }
                'single' { $u = $wdUnderlineSingle }
                'double' { $u = $wdUnderlineDouble }
                'words' { $u = $wdUnderlineWords }
                'wavy' { $u = $wdUnderlineWavy }
                default { $u = $wdUnderlineSingle }
            }
            $f.Underline = $u
        }
        $color = Get-Prop $argumentos 'color'
        if ($color) { $f.Color = (Convert-Color $color) }
        # Tipografia academica: superindice, subindice, tachado, mayusculas
        $super = Get-Prop $argumentos 'superscript'
        if ($null -ne $super) { $f.Superscript = $(if ([bool]$super) { $wdToggleOn } else { $wdToggleOff }) }
        $sub = Get-Prop $argumentos 'subscript'
        if ($null -ne $sub) { $f.Subscript = $(if ([bool]$sub) { $wdToggleOn } else { $wdToggleOff }) }
        $strike = Get-Prop $argumentos 'strikethrough'
        if ($null -ne $strike) { $f.StrikeThrough = $(if ([bool]$strike) { $wdToggleOn } else { $wdToggleOff }) }
        $dStrike = Get-Prop $argumentos 'doubleStrikethrough'
        if ($null -ne $dStrike) { $f.DoubleStrikeThrough = $(if ([bool]$dStrike) { $wdToggleOn } else { $wdToggleOff }) }
        $smallCaps = Get-Prop $argumentos 'smallCaps'
        if ($null -ne $smallCaps) { $f.SmallCaps = $(if ([bool]$smallCaps) { $wdToggleOn } else { $wdToggleOff }) }
        $allCaps = Get-Prop $argumentos 'allCaps'
        if ($null -ne $allCaps) { $f.AllCaps = $(if ([bool]$allCaps) { $wdToggleOn } else { $wdToggleOff }) }
        $hidden = Get-Prop $argumentos 'hidden'
        if ($null -ne $hidden) { $f.Hidden = $(if ([bool]$hidden) { $wdToggleOn } else { $wdToggleOff }) }
        $spacing = Get-Prop $argumentos 'spacing'
        if ($null -ne $spacing) { $f.Spacing = [single]$spacing }
        $highlight = Get-Prop $argumentos 'highlight'
        if ($highlight) {
            # Font.HighlightColorIndex es un WdColorIndex (0-16), no RGB
            $hi = 0
            switch ($highlight) {
                'none' { $hi = 0 }
                'black' { $hi = 1 }
                'blue' { $hi = 2 }
                'turquoise' { $hi = 3 }
                'brightGreen' { $hi = 4 }
                'pink' { $hi = 5 }
                'red' { $hi = 6 }
                'yellow' { $hi = 7 }
                'white' { $hi = 8 }
                'darkBlue' { $hi = 9 }
                'teal' { $hi = 10 }
                'green' { $hi = 11 }
                'violet' { $hi = 12 }
                'darkRed' { $hi = 13 }
                'darkYellow' { $hi = 14 }
                'gray50' { $hi = 15 }
                'gray25' { $hi = 16 }
                default { $hi = 7 }
            }
            $hiHex = ''
            switch ($highlight) {
                'none' { $hiHex = '' }
                'black' { $hiHex = '#000000' }
                'blue' { $hiHex = '#0000FF' }
                'turquoise' { $hiHex = '#00FFFF' }
                'brightGreen' { $hiHex = '#00FF00' }
                'pink' { $hiHex = '#FF00FF' }
                'red' { $hiHex = '#FF0000' }
                'yellow' { $hiHex = '#FFFF00' }
                'white' { $hiHex = '#FFFFFF' }
                'darkBlue' { $hiHex = '#000080' }
                'teal' { $hiHex = '#008080' }
                'green' { $hiHex = '#008000' }
                'violet' { $hiHex = '#800080' }
                'darkRed' { $hiHex = '#800000' }
                'darkYellow' { $hiHex = '#808000' }
                'gray50' { $hiHex = '#808080' }
                'gray25' { $hiHex = '#C0C0C0' }
                default { $hiHex = '#FFFF00' }
            }
            $hiSet = $false
            # Intento 1: HighlightColorIndex (no existe en algunas builds de Word)
            try {
                $f.HighlightColorIndex = $hi
                $hiSet = $true
            } catch { }
            # Intento 2: Shading.BackgroundPatternColor (funciona en todas las builds)
            if (-not $hiSet) {
                try {
                    if ($highlight -eq 'none') {
                        $w.Selection.Range.Shading.BackgroundPatternColor = -16777216 # wdColorAutomatic
                    }
                    else {
                        $w.Selection.Range.Shading.BackgroundPatternColor = (Convert-Color $hiHex)
                    }
                    $hiSet = $true
                } catch { }
            }
            if (-not $hiSet) { throw "No se pudo aplicar el resaltado: $highlight" }
        }
        Send-Result $idMensaje @{
            name = $f.Name
            size = $f.Size
            bold = $f.Bold
            italic = $f.Italic
            underline = $f.Underline
            color = (Convert-HexColor $f.Color)
        }
}

$global:Comandos['selection_font_get'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje; $f = $w.Selection.Font
        Send-Result $idMensaje @{ name = $f.Name; size = $f.Size; bold = $f.Bold; italic = $f.Italic; underline = $f.Underline; color = (Convert-HexColor $f.Color) }
}

$global:Comandos['selection_paragraph'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje
        $pf = $w.Selection.ParagraphFormat
        $alignment = Get-Prop $argumentos 'alignment'
        if ($alignment) {
            $al = $wdAlignLeft
            switch ($alignment) {
                'left' { $al = $wdAlignLeft }
                'center' { $al = $wdAlignCenter }
                'right' { $al = $wdAlignRight }
                'justify' { $al = $wdAlignJustify }
                default { $al = $wdAlignLeft }
            }
            $pf.Alignment = $al
        }
        $spacing = Get-Prop $argumentos 'lineSpacing'
        if ($spacing) {
            $sr = $wdLineSingle
            switch ($spacing) {
                'single' { $sr = $wdLineSingle }
                '1.5' { $sr = $wdLine15 }
                'double' { $sr = $wdLineDouble }
                'atLeast' { $sr = $wdLineAtLeast }
                'exactly' { $sr = $wdLineExactly }
                'multiple' { $sr = $wdLineMultiple }
                default { $sr = $wdLineSingle }
            }
            $pf.LineSpacingRule = $sr
            $lineValue = Get-Prop $argumentos 'lineSpacingValue'
            if ($null -ne $lineValue -and ($sr -eq $wdLineExactly -or $sr -eq $wdLineAtLeast -or $sr -eq $wdLineMultiple)) {
                $pf.LineSpacing = [single]$lineValue
            }
        }
        $before = Get-Prop $argumentos 'spaceBefore'
        if ($null -ne $before) { $pf.SpaceBefore = [single]$before }
        $after = Get-Prop $argumentos 'spaceAfter'
        if ($null -ne $after) { $pf.SpaceAfter = [single]$after }
        $indentLeft = Get-Prop $argumentos 'indentLeft'
        if ($null -ne $indentLeft) { $pf.LeftIndent = [single]$indentLeft }
        $indentRight = Get-Prop $argumentos 'indentRight'
        if ($null -ne $indentRight) { $pf.RightIndent = [single]$indentRight }
        $firstLine = Get-Prop $argumentos 'firstLineIndent'
        if ($null -ne $firstLine) { $pf.FirstLineIndent = [single]$firstLine }
        # Control tipografico: evita titulos huerfanos al final de la pagina
        $keepNext = Get-Prop $argumentos 'keepNext'
        if ($null -ne $keepNext) { $pf.KeepWithNext = [bool]$keepNext }
        $keepTogether = Get-Prop $argumentos 'keepTogether'
        if ($null -ne $keepTogether) { $pf.KeepTogether = [bool]$keepTogether }
        $pageBreakBefore = Get-Prop $argumentos 'pageBreakBefore'
        if ($null -ne $pageBreakBefore) { $pf.PageBreakBefore = [bool]$pageBreakBefore }
        $widowControl = Get-Prop $argumentos 'widowControl'
        if ($null -ne $widowControl) { $pf.WidowControl = [bool]$widowControl }
        Send-Result $idMensaje @{
            alignment = $pf.Alignment
            lineSpacingRule = $pf.LineSpacingRule
            spaceBefore = $pf.SpaceBefore
            spaceAfter = $pf.SpaceAfter
        }
}

$global:Comandos['paragraph_get'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje; $pf = $w.Selection.ParagraphFormat
        Send-Result $idMensaje @{ alignment = $pf.Alignment; lineSpacing = $pf.LineSpacing; spaceBefore = $pf.SpaceBefore; spaceAfter = $pf.SpaceAfter; leftIndent = $pf.LeftIndent; rightIndent = $pf.RightIndent; firstLineIndent = $pf.FirstLineIndent }
}

$global:Comandos['paragraph_format_at_cursor'] = {
    param($idMensaje, $argumentos)		# Aplica formato al parrafo donde esta el cursor (expande el rango al parrafo completo).
		$w = Get-WordInstance

        $rng = $w.Selection.Range
        try { [void]$rng.Expand(10) } catch { }  # wdParagraph = 10
        $pf = $rng.ParagraphFormat
        $alignment = Get-Prop $argumentos 'alignment'
        if ($alignment) {
            $map = @{ left = 0; center = 1; right = 2; justify = 3 }
            try { $pf.Alignment = $map[$alignment] } catch { }
        }
        $firstLineIndent = Get-Prop $argumentos 'firstLineIndent'
        if ($null -ne $firstLineIndent) { try { $pf.FirstLineIndent = [single]$firstLineIndent } catch { } }
        $leftIndent = Get-Prop $argumentos 'leftIndent'
        if ($null -ne $leftIndent) { try { $pf.LeftIndent = [single]$leftIndent } catch { } }
        Send-Result $idMensaje @{ formatted = $true; paragraphs = $rng.Paragraphs.Count }
}

$global:Comandos['paragraph_list'] = {
    param($idMensaje, $argumentos)

        # Auditoria de parrafos: estilo, alineacion, sangrias e interlineado
        $doc = Get-Doc
        $from = Get-Prop $argumentos 'from'
        if ($null -eq $from) { $from = 1 }
        $limit = Get-Prop $argumentos 'limit'
        if ($null -eq $limit) { $limit = 200 }
        $includeText = Get-Prop $argumentos 'includeText'
        if ($null -eq $includeText) { $includeText = $true }
        $list = @()
        $i = 0
        foreach ($p in $doc.Paragraphs) {
            $i++
            if ($i -lt [int]$from) { continue }
            if ($list.Count -ge [int]$limit) { break }
            $txt = ''
            if ($includeText) {
                $t = Try-Com { ($p.Range.Text -replace '[\r\x07]+$', '') }
                if ($t) { $txt = $t.Trim() }
                if ($txt.Length -gt 100) { $txt = $txt.Substring(0, 100) }
            }
            $pf = Try-Com { $p.Range.ParagraphFormat }
            $styleName = Try-Com { $p.Range.Style.NameLocal }
            if (-not $styleName) { $styleName = (Try-Com { $p.Range.Style }) }
            $list += @{
                index = $i
                style = $styleName
                outlineLevel = (Try-Com { $p.OutlineLevel })
                alignment = (Try-Com { $pf.Alignment })
                lineSpacingRule = (Try-Com { $pf.LineSpacingRule })
                firstLineIndent = (Try-Com { $pf.FirstLineIndent })
                leftIndent = (Try-Com { $pf.LeftIndent })
                text = $txt
            }
        }
        Send-Result $idMensaje @{ paragraphs = $list; count = $list.Count; total = $i }
}

$global:Comandos['style_apply'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $styleName = $argumentos.style
        if (-not $styleName) { throw 'Falta el parametro style' }		$w = Get-WordInstance

        $style = Resolve-StyleName $doc ([string]$styleName)
        $w.Selection.Style = $style
        Send-Result $idMensaje @{ applied = $style.NameLocal }
}

$global:Comandos['style_create'] = {
    param($idMensaje, $argumentos)

        # Crea un estilo de parrafo personalizado
        $doc = Get-Doc
        $styleName = Get-Prop $argumentos 'style'
        if (-not $styleName) { throw 'Falta el parametro style' }
        $baseOn = Get-Prop $argumentos 'baseOn'
        if (-not $baseOn) { $baseOn = 'Normal' }
        $type = 1  # wdStyleTypeParagraph
        $existing = $null
        foreach ($s in $doc.Styles) { if ((Convert-ToAscii $s.NameLocal) -eq (Convert-ToAscii ([string]$styleName))) { $existing = $s; break } }
        if ($existing) { $st = $existing } else { $st = Invoke-Com { $doc.Styles.Add([string]$styleName, $type) } }
        $base = Resolve-StyleName $doc ([string]$baseOn)
        Try-Com { $st.BaseStyle = $base }
        $font = Get-Prop $argumentos 'font'
        if ($font) {
            $fn = Get-Prop $font 'name'; if ($fn) { Try-Com { $st.Font.Name = [string]$fn } }
            $fs = Get-Prop $font 'size'; if ($null -ne $fs) { Try-Com { $st.Font.Size = [single]$fs } }
            $fb = Get-Prop $font 'bold'; if ($null -ne $fb) { Try-Com { $st.Font.Bold = [bool]$fb } }
            $fi = Get-Prop $font 'italic'; if ($null -ne $fi) { Try-Com { $st.Font.Italic = [bool]$fi } }
        }
        $para = Get-Prop $argumentos 'paragraph'
        if ($para) {
            $pf = $st.ParagraphFormat
            $al = Get-Prop $para 'alignment'
            if ($al) { $m = @{ left = 0; center = 1; right = 2; justify = 3 }; if ($m.ContainsKey($al)) { Try-Com { $pf.Alignment = $m[$al] } } }
            $ls = Get-Prop $para 'lineSpacing'
            if ($ls) {
                $sr = $wdLineSingle
                switch ($ls) {
                    'single' { $sr = $wdLineSingle }; '1.5' { $sr = $wdLine15 }; 'double' { $sr = $wdLineDouble }
                    'atLeast' { $sr = $wdLineAtLeast }; 'exactly' { $sr = $wdLineExactly }; 'multiple' { $sr = $wdLineMultiple }
                }
                Try-Com { $pf.LineSpacingRule = $sr }
            }
            $sb = Get-Prop $para 'spaceBefore'; if ($null -ne $sb) { Try-Com { $pf.SpaceBefore = [single]$sb } }
            $sa = Get-Prop $para 'spaceAfter'; if ($null -ne $sa) { Try-Com { $pf.SpaceAfter = [single]$sa } }
            $il = Get-Prop $para 'indentLeft'; if ($null -ne $il) { Try-Com { $pf.LeftIndent = [single]$il } }
            $fl = Get-Prop $para 'firstLineIndent'; if ($null -ne $fl) { Try-Com { $pf.FirstLineIndent = [single]$fl } }
        }
        Send-Result $idMensaje @{ created = $true; name = $st.NameLocal }
}

$global:Comandos['style_get'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $styleName = Get-Prop $argumentos 'style'
        if (-not $styleName) { throw 'Falta el parametro style' }
        $st = Resolve-StyleName $doc ([string]$styleName)
        $f = $st.Font
        $p = $st.ParagraphFormat
        Send-Result $idMensaje @{
            name = $st.NameLocal
            fontName = (Try-Com { $f.Name })
            fontSize = (Try-Com { $f.Size })
            bold = (Try-Com { $f.Bold })
            italic = (Try-Com { $f.Italic })
            alignment = (Try-Com { $p.Alignment })
            lineSpacingRule = (Try-Com { $p.LineSpacingRule })
            spaceBefore = (Try-Com { $p.SpaceBefore })
            spaceAfter = (Try-Com { $p.SpaceAfter })
            leftIndent = (Try-Com { $p.LeftIndent })
            firstLineIndent = (Try-Com { $p.FirstLineIndent })
        }
}

$global:Comandos['style_list'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $list = @()
        # Solo NameLocal: leer .Name en bucle tarda mas de 70 s y agotaria el
        # tiempo del cliente MCP (ver Resolve-StyleName en comun.ps1).
        foreach ($s in $doc.Styles) { $list += @{ name = $s.NameLocal; type = $s.Type } }
        Send-Result $idMensaje @{ styles = $list; count = $list.Count }
}

$global:Comandos['style_modify'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $styleName = $argumentos.style
        if (-not $styleName) { throw 'Falta el parametro style' }		$w = Get-WordInstance

        $style = Resolve-StyleName $doc ([string]$styleName)
        # Modificar propiedades de fuente
        $font = Get-Prop $argumentos 'font'
        if ($font) {
            $f = $style.Font
            $fontName = Get-Prop $font 'name'
            if ($fontName) { $f.Name = [string]$fontName }
            $fontSize = Get-Prop $font 'size'
            if ($null -ne $fontSize) { $f.Size = [double]$fontSize }
            $fontBold = Get-Prop $font 'bold'
            if ($null -ne $fontBold) { $f.Bold = [int]([bool]$fontBold) }
            $fontItalic = Get-Prop $font 'italic'
            if ($null -ne $fontItalic) { $f.Italic = [int]([bool]$fontItalic) }
            $fontColor = Get-Prop $font 'color'
            if ($fontColor) { $f.Color = (Convert-Color $fontColor) }
            $fontUnderline = Get-Prop $font 'underline'
            if ($fontUnderline) {
                $u = $wdUnderlineSingle
                switch ($fontUnderline) {
                    'none' { $u = $wdUnderlineNone }
                    'single' { $u = $wdUnderlineSingle }
                    'double' { $u = $wdUnderlineDouble }
                }
                $f.Underline = $u
            }
        }
        # Modificar propiedades de parrafo
        $para = Get-Prop $argumentos 'paragraph'
        if ($para) {
            $pf = $style.ParagraphFormat
            $alignment = Get-Prop $para 'alignment'
            if ($alignment) {
                $al = $wdAlignLeft
                switch ($alignment) {
                    'left' { $al = $wdAlignLeft }
                    'center' { $al = $wdAlignCenter }
                    'right' { $al = $wdAlignRight }
                    'justify' { $al = $wdAlignJustify }
                }
                $pf.Alignment = $al
            }
            $lineSpacing = Get-Prop $para 'lineSpacing'
            if ($lineSpacing) {
                $sr = $wdLineSingle
                switch ($lineSpacing) {
                    'single' { $sr = $wdLineSingle }
                    '1.5' { $sr = $wdLine15 }
                    'double' { $sr = $wdLineDouble }
                    'atLeast' { $sr = $wdLineAtLeast }
                    'exactly' { $sr = $wdLineExactly }
                    'multiple' { $sr = $wdLineMultiple }
                }
                $pf.LineSpacingRule = $sr
                $lineValue = Get-Prop $para 'lineSpacingValue'
                if ($null -ne $lineValue) { $pf.LineSpacing = [single]$lineValue }
            }
            $spaceBefore = Get-Prop $para 'spaceBefore'
            if ($null -ne $spaceBefore) { $pf.SpaceBefore = [single]$spaceBefore }
            $spaceAfter = Get-Prop $para 'spaceAfter'
            if ($null -ne $spaceAfter) { $pf.SpaceAfter = [single]$spaceAfter }
            $indentLeft = Get-Prop $para 'indentLeft'
            if ($null -ne $indentLeft) { $pf.LeftIndent = [single]$indentLeft }
            $indentRight = Get-Prop $para 'indentRight'
            if ($null -ne $indentRight) { $pf.RightIndent = [single]$indentRight }
            $firstLineIndent = Get-Prop $para 'firstLineIndent'
            if ($null -ne $firstLineIndent) { $pf.FirstLineIndent = [single]$firstLineIndent }
        }
        Send-Result $idMensaje @{ modified = $style.NameLocal }
}

$global:Comandos['font_list'] = {
    param($idMensaje, $argumentos)

        $w = Invoke-Safe { Get-WordInstance } $idMensaje; $list = @(); $fonts = $w.FontNames
        $count = [Math]::Min($fonts.Count, 200)
        for ($i = 1; $i -le $count; $i++) { $list += $fonts.Item($i) }
        Send-Result $idMensaje @{ fonts = $list; count = $fonts.Count }
}

$global:Comandos['header_format'] = {
    param($idMensaje, $argumentos)

        # Configura la numeracion de pagina por seccion
        $doc = Get-Doc
        $section = Get-Prop $argumentos 'section'
        if ($null -eq $section) { $section = 1 }
        $sec = $doc.Sections.Item([int]$section)
        $ps = $sec.PageSetup
        $first = Get-Prop $argumentos 'differentFirstPage'
        if ($null -ne $first) { Try-Com { $ps.DifferentFirstPageHeaderFooter = [bool]$first } }
        $style = Get-Prop $argumentos 'numberStyle'
        if ($style) {
            $map = @{
                'arabic' = $wdPageNumberStyleArabic
                'upperRoman' = $wdPageNumberStyleUpperRoman
                'lowerRoman' = $wdPageNumberStyleLowerRoman
                'upperLetter' = $wdPageNumberStyleUpperLetter
                'lowerLetter' = $wdPageNumberStyleLowerLetter
            }
            if (-not $map.ContainsKey($style)) { throw "Estilo de numeracion no valido: $style" }
            foreach ($hType in @(1, 2, 3)) {
                Try-Com { $sec.Headers.Item($hType).PageNumbers.NumberStyle = $map[$style] }
            }
        }
        $restart = Get-Prop $argumentos 'restart'
        if ($null -ne $restart) {
            $start = Get-Prop $argumentos 'start'
            if ($null -eq $start) { $start = 1 }
            foreach ($hType in @(1, 2, 3)) {
                try {
                    $pn = $sec.Headers.Item($hType).PageNumbers
                    $pn.RestartNumberingAtSection = [bool]$restart
                    if ($restart) { $pn.StartingNumber = [int]$start }
                } catch { }
            }
        }
        $align = Get-Prop $argumentos 'alignment'
        if ($align) {
            $am = @{ left = 0; center = 1; right = 2 }
            if (-not $am.ContainsKey($align)) { throw "Alineacion no valida: $align" }
            foreach ($hType in @(1, 2, 3)) {
                Try-Com { $sec.Headers.Item($hType).Range.ParagraphFormat.Alignment = $am[$align] }
            }
        }
        Send-Result $idMensaje @{
            section = $section
            numberStyle = $style
            restart = $restart
            start = (Get-Prop $argumentos 'start')
            differentFirstPage = (Try-Com { $ps.DifferentFirstPageHeaderFooter })
        }
}

$global:Comandos['header_page_number'] = {
    param($idMensaje, $argumentos)

        # Limpia el encabezado primario de la seccion 1, alinea a la derecha e inserta el campo PAGE.
        $doc = Get-Doc
        $sec = $doc.Sections.Item(1)
        $hdr = $sec.Headers.Item(1)  # wdHeaderFooterPrimary = 1
        $rng = $hdr.Range
        $rng.Text = ''
        $rng.ParagraphFormat.Alignment = 2  # wdAlignParagraphRight
        [void]$doc.Fields.Add($rng, 33, '', $true)  # wdFieldPage = 33
        Send-Result $idMensaje @{ ok = $true; header = $hdr.Range.Text }
}

$global:Comandos['line_numbers'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $ps = $doc.Sections.Item(1).PageSetup
        $active = Get-Prop $argumentos 'active'
        if ($null -eq $active) { $active = $true }
        $countBy = Get-Prop $argumentos 'countBy'
        if ($null -eq $countBy) { $countBy = 1 }
        $start = Get-Prop $argumentos 'start'
        if ($null -eq $start) { $start = 1 }
        if ($active) {
            Try-Com { $ps.LineNumbering.Active = $true }
            Try-Com { $ps.LineNumbering.CountBy = [int]$countBy }
            Try-Com { $ps.LineNumbering.StartingNumber = [int]$start }
            Try-Com { $ps.LineNumbering.RestartMode = 0 }
        } else {
            Try-Com { $ps.LineNumbering.Active = $false }
        }
        Send-Result $idMensaje @{ active = $active; countBy = $countBy; start = $start }
}

$global:Comandos['column_set'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $count = Get-Prop $argumentos 'count'
        if ($null -eq $count) { $count = 1 }
        if ($count -lt 1 -or $count -gt 5) { throw 'El numero de columnas debe estar entre 1 y 5' }
        $ps = $doc.Sections.Item(1).PageSetup
        $equal = Get-Prop $argumentos 'equalWidth'
        if ($null -eq $equal) { $equal = $true }
        Invoke-Com { $ps.TextColumns.SetCount([int]$count) }
        if (-not $equal) {
            $sp = Get-Prop $argumentos 'spacing'
            if ($null -ne $sp) { Try-Com { $ps.TextColumns.Spacing = [single]$sp } }
        }
        Send-Result $idMensaje @{ columns = $count }
}

$global:Comandos['autocorrect_set'] = {
    param($idMensaje, $argumentos)

        # Activa/desactiva el corrector automatico de Word.
        # Al escribir texto programmaticamente conviene DESACTIVARLO para no
        # alterar citas, comillas, guiones ni rangos de anos.
        $w = Invoke-Com { Get-WordInstance }
        $enabled = Get-Prop $argumentos 'enable'
        if ($null -eq $enabled) { $enabled = $false }
        $state = @{}
        $ac = $null
        try { $ac = $w.AutoCorrect } catch { }
        if ($null -ne $ac) {
            $props = @(
                'ReplaceText', 'CorrectSentenceCaps', 'CorrectInitialCaps',
                'ReplaceOrdinals', 'ReplaceFractions', 'ReplaceSymbols',
                'ReplaceHyperlinks', 'ReplacePlainTextEmphasis', 'ReplaceQuotes',
                'ApplyBoldUnderline', 'ApplyBulletedLists', 'ApplyNumberedLists',
                'ApplyBorder', 'AutoFormatAsYouTypeApplyTables'
            )
            foreach ($p in $props) {
                try {
                    $setter = $ac.PSObject.Methods['set_' + $p]
                    if ($setter) { $setter.Invoke($ac, @([bool]$enabled)) }
                    $state[$p] = $enabled
                } catch { }
            }
        }
        $af = $null
        try { $af = $w.AutoFormatAsYouTypeReplaceQuotes } catch { }
        foreach ($p2 in @(
            'AutoFormatAsYouTypeReplaceQuotes', 'AutoFormatAsYouTypeReplaceOrdinals',
            'AutoFormatAsYouTypeReplaceFractions', 'AutoFormatAsYouTypeReplaceHyperlinks',
            'AutoFormatAsYouTypeApplyTables', 'AutoFormatAsYouTypeApplyBulletedLists',
            'AutoFormatAsYouTypeApplyNumberedLists', 'AutoFormatAsYouTypeApplyBorders'
        )) {
            try {
                $setter2 = $af.PSObject.Methods['set_' + $p2]
                if ($setter2) { $setter2.Invoke($af, @([bool]$enabled)) }
            } catch { }
        }
        Send-Result $idMensaje @{ autocorrect = $enabled; applied = $state.Count }
}

$global:Comandos['language_set'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $lang = Get-Prop $argumentos 'language'
        $langId = 3082  # espanol por defecto
        switch ($lang) {
            'es' { $langId = 3082 }
            'es-BO' { $langId = 16394 }
            'es-AR' { $langId = 11274 }
            'es-MX' { $langId = 2058 }
            'es-CL' { $langId = 13322 }
            'es-CO' { $langId = 9226 }
            'es-PE' { $langId = 10250 }
            'en' { $langId = 1033 }
            'en-GB' { $langId = 2057 }
            'pt-BR' { $langId = 1046 }
            'fr' { $langId = 1036 }
            'de' { $langId = 1031 }
            'it' { $langId = 1040 }
        }
        $scope = Get-Prop $argumentos 'scope'
        if (-not $scope -or $scope -eq 'document') {
            Invoke-Com { $doc.Content.LanguageID = $langId }
            Send-Result $idMensaje @{ language = $lang; languageId = $langId; scope = 'document' }
        } else {
            $w = Invoke-Com { Get-WordInstance }
            Invoke-Com { $w.Selection.LanguageID = $langId }
            Send-Result $idMensaje @{ language = $lang; languageId = $langId; scope = 'selection' }
        }
}
