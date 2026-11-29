# Modulo: tablas
# Tablas y celdas.
# Cada comando se registra en $global:Comandos y recibe ($idMensaje, $argumentos):
#   $idMensaje = identificador del mensaje JSON
#   $argumentos  = objeto args del mensaje
# Archivo 100% ASCII (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).

$global:Comandos['table_insert'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $w = Get-WordInstance
        $rows = [int]$argumentos.rows
        $cols = [int]$argumentos.cols
        if ($rows -lt 1 -or $cols -lt 1) { throw 'rows y cols deben ser >= 1' }
        $tbl = $doc.Tables.Add($w.Selection.Range, $rows, $cols)
        try { $tbl.AutoFitBehavior(0) } catch { }
        $style = Get-Prop $argumentos 'style'
        if ($style) {
            $resolved = $null
            try { $resolved = Resolve-StyleName $doc ([string]$style) } catch { }
            if ($resolved) {
                # Asignar por NOMBRE LOCAL (string): asignar el objeto COM a Table.Style
                # puede invalidar la tabla (rows=0) en algunas builds de Word.
                try { $tbl.Style = [string]$resolved.NameLocal } catch { }
            }
            # Verificacion de integridad: si la asignacion dano la tabla, recrearla sin estilo
            if ($tbl.Rows.Count -eq 0) {
                try {
                    $tbl.Delete()
                    $tbl = $doc.Tables.Add($w.Selection.Range, $rows, $cols)
                    try { $tbl.AutoFitBehavior(0) } catch { }
                } catch { }
            }
        }
        Send-Result $idMensaje @{ rows = $tbl.Rows.Count; cols = $tbl.Columns.Count }
}

$global:Comandos['table_get'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $tbl = $doc.Tables.Item([int]$tblIndex)
        $rows = $tbl.Rows.Count
        $cols = $tbl.Columns.Count
        $grid = @()
        for ($r = 1; $r -le $rows; $r++) {
            $rowArr = @()
            for ($c = 1; $c -le $cols; $c++) {
                $cellText = $tbl.Cell($r, $c).Range.Text
                $cellText = $cellText -replace '[\r\x07]+$', ''
                $rowArr += $cellText
            }
            $grid += , $rowArr
        }
        Send-Result $idMensaje @{ rows = $rows; cols = $cols; data = $grid }
}

$global:Comandos['table_delete'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $doc.Tables.Item([int]$tblIndex).Delete()
        Send-Result $idMensaje @{ deleted = $true }
}

$global:Comandos['table_set_cell'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $tbl = $doc.Tables.Item([int]$tblIndex)
        $row = [int]$argumentos.row
        $col = [int]$argumentos.col
        if ($row -lt 1 -or $row -gt $tbl.Rows.Count) { throw "Fila invalida: $row (maximo: $($tbl.Rows.Count))" }
        if ($col -lt 1 -or $col -gt $tbl.Columns.Count) { throw "Columna invalida: $col (maximo: $($tbl.Columns.Count))" }
        $text = [string]$argumentos.text
        # Intentar escribir directamente
        try {
            $tbl.Cell($row, $col).Range.Text = $text
        } catch {
            # Si falla, inicializar la celda y reintentar
            try {
                [void]$tbl.Cell($row, $col).Range.Text
                $tbl.Cell($row, $col).Range.Text = $text
            } catch {
                throw "No se pudo escribir en la celda ($row, $col): $($_.Exception.Message)"
            }
        }
        Send-Result $idMensaje @{ row = $row; col = $col }
}

$global:Comandos['table_add_row'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $tbl = $doc.Tables.Item([int]$tblIndex)
        $beforeRow = Get-Prop $argumentos 'beforeRow'
        if ($null -ne $beforeRow) { $tbl.Rows.Add([int]$beforeRow) | Out-Null } else { $tbl.Rows.Add() | Out-Null }
        Send-Result $idMensaje @{ rows = $tbl.Rows.Count; cols = $tbl.Columns.Count }
}

$global:Comandos['table_add_column'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $tbl = $doc.Tables.Item([int]$tblIndex)
        $beforeCol = Get-Prop $argumentos 'beforeCol'
        if ($null -ne $beforeCol) { $tbl.Columns.Add([int]$beforeCol) | Out-Null } else { $tbl.Columns.Add() | Out-Null }
        Send-Result $idMensaje @{ rows = $tbl.Rows.Count; cols = $tbl.Columns.Count }
}

$global:Comandos['table_delete_row'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $tbl = $doc.Tables.Item([int]$tblIndex); $row = [int]$argumentos.row
        if ($row -lt 1 -or $row -gt $tbl.Rows.Count) { throw "Fila invalida: $row (maximo: $($tbl.Rows.Count))" }
        $tbl.Rows.Item($row).Delete()
        Send-Result $idMensaje @{ rows = $tbl.Rows.Count; cols = $tbl.Columns.Count }
}

$global:Comandos['table_delete_column'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $tbl = $doc.Tables.Item([int]$tblIndex); $col = [int]$argumentos.col
        if ($col -lt 1 -or $col -gt $tbl.Columns.Count) { throw "Columna invalida: $col (maximo: $($tbl.Columns.Count))" }
        $tbl.Columns.Item($col).Delete()
        Send-Result $idMensaje @{ rows = $tbl.Rows.Count; cols = $tbl.Columns.Count }
}

$global:Comandos['table_format'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $tbl = $doc.Tables.Item([int]$tblIndex)
        $borderStyle = Get-Prop $argumentos 'borderStyle'
        if ($borderStyle) {
            $bs = 1; switch ($borderStyle) { 'none' { $bs = 0 }; 'single' { $bs = 1 }; 'double' { $bs = 3 }; 'dashed' { $bs = 4 }; 'dotted' { $bs = 2 }; 'thick' { $bs = 6 } }
            foreach ($b in $tbl.Borders) { try { $b.LineStyle = $bs; $b.LineWidth = 1 } catch { } }
        }
        $bgColor = Get-Prop $argumentos 'backgroundColor'
        if ($bgColor) { $tbl.Shading.BackgroundPatternColor = (Convert-Color $bgColor) }
        Send-Result $idMensaje @{ rows = $tbl.Rows.Count; cols = $tbl.Columns.Count }
}

$global:Comandos['table_apa_format'] = {
    param($idMensaje, $argumentos)

        # Formato APA 7: solo bordes horizontales (superior de la tabla, bajo el encabezado y al pie).
        $doc = Get-Doc; $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $tbl = $doc.Tables.Item([int]$tblIndex)
		$wdBorderNone = 0
		$wdBorderSingle = 1
		$wdBorderTop = -1
		$wdBorderBottom = -3
		$wdBorderRight = -4
		$wdLineWidth050pt = 4
		$wdLineWidth100pt = 8
		# Quitar todos los bordes
		foreach ($b in $tbl.Borders) { try { $b.LineStyle = $wdBorderNone } catch { } }
		# Borde superior e inferior de la tabla (lineas APA)
		try { $tbl.Borders.Item($wdBorderTop).LineStyle = $wdBorderSingle; $tbl.Borders.Item($wdBorderTop).LineWidth = $wdLineWidth100pt } catch { }

        try { $tbl.Borders.Item($wdBorderBottom).LineStyle = $wdBorderSingle; $tbl.Borders.Item($wdBorderBottom).LineWidth = $wdLineWidth100pt } catch { }
        # Linea bajo la fila de encabezado
        try {
            $hdrBottom = $tbl.Rows.Item(1).Range.Borders.Item($wdBorderBottom)
            $hdrBottom.LineStyle = $wdBorderSingle
            $hdrBottom.LineWidth = $wdLineWidth050pt
        } catch { }
        # Tipografia APA: Times New Roman 12 en toda la tabla, encabezado centrado y en negrita
        try { $tbl.Range.Font.Name = 'Times New Roman'; $tbl.Range.Font.Size = 12 } catch { }
        try { $tbl.Range.ParagraphFormat.SpaceAfter = 0; $tbl.Range.ParagraphFormat.LineSpacingRule = 2 } catch { }
        try { $tbl.Rows.Item(1).Range.Font.Bold = $true; $tbl.Rows.Item(1).Range.ParagraphFormat.Alignment = 1 } catch { }
        Send-Result $idMensaje @{ formatted = $true; table = $tblIndex }
}

$global:Comandos['table_autofit'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $tbl = $doc.Tables.Item([int]$tblIndex)
        $mode = Get-Prop $argumentos 'mode'
        if (-not $mode) { $mode = 'content' }
        $map = @{ 'content' = 1; 'window' = 2; 'fixed' = 0 }
        if (-not $map.ContainsKey($mode)) { throw "Modo no valido: $mode" }
        Invoke-Com { $tbl.AutoFitBehavior($map[$mode]) }
        Send-Result $idMensaje @{ autofit = $mode; table = $tblIndex }
}

$global:Comandos['table_sort'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $tbl = $doc.Tables.Item([int]$tblIndex)
        $col = Get-Prop $argumentos 'column'
        if ($null -eq $col) { $col = 1 }
        if ($col -lt 1 -or $col -gt $tbl.Columns.Count) { throw "Columna invalida: $col" }
        $descending = Get-Prop $argumentos 'descending'
        if ($null -eq $descending) { $descending = $false }
        $excludeHeader = Get-Prop $argumentos 'excludeHeader'
        if ($null -eq $excludeHeader) { $excludeHeader = $true }
        $tbl.Sort([int]$col, $(if ($descending) { 2 } else { 1 }), $(if ($excludeHeader) { 1 } else { 0 }))
        Send-Result $idMensaje @{ sorted = $true; column = $col; descending = $descending }
}

$global:Comandos['cell_merge'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $doc.Tables.Item([int]$tblIndex).Cell([int]$argumentos.row1, [int]$argumentos.col1).Merge($doc.Tables.Item([int]$tblIndex).Cell([int]$argumentos.row2, [int]$argumentos.col2))
        Send-Result $idMensaje @{ merged = $true }
}

$global:Comandos['cell_format'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $tblIndex = Get-Prop $argumentos 'table'
        if ($null -eq $tblIndex) { $tblIndex = $doc.Tables.Count }
        if ($doc.Tables.Count -eq 0) { throw 'El documento no tiene tablas' }
        $cell = $doc.Tables.Item([int]$tblIndex).Cell([int]$argumentos.row, [int]$argumentos.col)
        $bgColor = Get-Prop $argumentos 'backgroundColor'
        if ($bgColor) { $cell.Shading.BackgroundPatternColor = (Convert-Color $bgColor) }
        $alignment = Get-Prop $argumentos 'alignment'
        if ($alignment) {
            $al = $wdAlignLeft; switch ($alignment) { 'left' { $al = 0 }; 'center' { $al = 1 }; 'right' { $al = 2 }; 'justify' { $al = 3 } }
            $cell.Range.ParagraphFormat.Alignment = $al
        }
        $width = Get-Prop $argumentos 'width'; if ($null -ne $width) { $cell.Width = [single]$width }
        $height = Get-Prop $argumentos 'height'; if ($null -ne $height) { $cell.Height = [single]$height }
        $fontBold = Get-Prop $argumentos 'bold'; if ($null -ne $fontBold) { $cell.Range.Font.Bold = [int]([bool]$fontBold) }
        $fontSize = Get-Prop $argumentos 'fontSize'; if ($null -ne $fontSize) { $cell.Range.Font.Size = [double]$fontSize }
        Send-Result $idMensaje @{ row = [int]$argumentos.row; col = [int]$argumentos.col }
}
