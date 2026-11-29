# Modulo: imagenes
# Imagenes, formas, graficos y marcas de agua.
# Cada comando se registra en $global:Comandos y recibe ($idMensaje, $argumentos):
#   $idMensaje = identificador del mensaje JSON
#   $argumentos  = objeto args del mensaje
# Archivo 100% ASCII (PowerShell 5.1 lee los .ps1 sin BOM como ANSI).

$global:Comandos['image_insert'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $path = $argumentos.path
        if (-not $path) { throw 'Falta el parametro path' }
        if (-not (Test-Path $path)) { throw "La imagen no existe: $path" }
        $w = Get-WordInstance
        $shape = $doc.InlineShapes.AddPicture($path, $false, $true, $w.Selection.Range)
        $width = Get-Prop $argumentos 'width'
        $height = Get-Prop $argumentos 'height'
        if ($null -ne $width) { $shape.Width = [single]$width }
        if ($null -ne $height) { $shape.Height = [single]$height }
        Send-Result $idMensaje @{
            width = $shape.Width
            height = $shape.Height
            type = $shape.Type
        }
}

$global:Comandos['image_list'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $list = @()
        $i = 1
        foreach ($sh in $doc.InlineShapes) {
            $list += @{
                index = $i; type = $sh.Type; width = $sh.Width; height = $sh.Height
                altText = (Try-Com { $sh.AlternativeText })
            }
            $i++
        }
        $floating = @()
        $j = 1
        foreach ($sh in $doc.Shapes) {
            $floating += @{
                index = $j; name = $sh.Name; type = $sh.Type
                width = $sh.Width; height = $sh.Height
                altText = (Try-Com { $sh.AlternativeText })
            }
            $j++
        }
        Send-Result $idMensaje @{ inline = $list; floating = $floating; inlineCount = $list.Count; floatingCount = $floating.Count }
}

$global:Comandos['image_delete'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc
        $index = Get-Prop $argumentos 'index'
        $floating = Get-Prop $argumentos 'floating'
        if ($null -ne $floating -and $floating) {
            $i = 1
            foreach ($sh in $doc.Shapes) {
                if ($i -eq [int]$index) { Invoke-Com { $sh.Delete() }; Send-Result $idMensaje @{ deleted = $true }; break }
                $i++
            }
        } else {
            $i = 1
            foreach ($sh in $doc.InlineShapes) {
                if ($i -eq [int]$index) { Invoke-Com { $sh.Delete() }; Send-Result $idMensaje @{ deleted = $true }; break }
                $i++
            }
        }
        Send-Result $idMensaje @{ deleted = $false; error = 'Indice de imagen fuera de rango' }
}

$global:Comandos['image_move'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $index = Get-Prop $argumentos 'index'; if ($null -eq $index) { $index = 1 }
        if ($doc.InlineShapes.Count -eq 0) { throw 'No hay imagenes' }
        if ([int]$index -lt 1 -or [int]$index -gt $doc.InlineShapes.Count) { throw "Imagen invalida: $index" }
        $shape = $doc.InlineShapes.Item([int]$index)
        $left = Get-Prop $argumentos 'left'; $top = Get-Prop $argumentos 'top'; $width = Get-Prop $argumentos 'width'; $height = Get-Prop $argumentos 'height'
        if ($null -ne $left) { $shape.Left = [single]$left }; if ($null -ne $top) { $shape.Top = [single]$top }
        if ($null -ne $width) { $shape.Width = [single]$width }; if ($null -ne $height) { $shape.Height = [single]$height }
        Send-Result $idMensaje @{ left = $shape.Left; top = $shape.Top; width = $shape.Width; height = $shape.Height }
}

$global:Comandos['shape_insert'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $w = Get-WordInstance
        $shapeType = Get-Prop $argumentos 'shapeType'; if (-not $shapeType) { $shapeType = 'rectangle' }
        $width = Get-Prop $argumentos 'width'; if ($null -eq $width) { $width = 100 }
        $height = Get-Prop $argumentos 'height'; if ($null -eq $height) { $height = 50 }
        $left = Get-Prop $argumentos 'left'; if ($null -eq $left) { $left = $w.Selection.Range.Information(1) }
        $top = Get-Prop $argumentos 'top'; if ($null -eq $top) { $top = $w.Selection.Range.Information(2) }
        $sType = 1; switch ($shapeType) { 'rectangle' { $sType = 1 }; 'oval' { $sType = 9 }; 'line' { $sType = 20 } }
        $shape = $doc.Shapes.Add($sType, [single]$left, [single]$top, [single]$width, [single]$height)
        $fillColor = Get-Prop $argumentos 'fillColor'
        if ($fillColor) { try { $shape.Fill.ForeColor.RGB = (Convert-Color $fillColor) } catch { } }
        $text = Get-Prop $argumentos 'text'; if ($text) { $shape.TextFrame.TextRange.Text = [string]$text }
        Send-Result $idMensaje @{ shapeIndex = $shape.Name }
}

$global:Comandos['chart_insert'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $w = Get-WordInstance
        $type = Get-Prop $argumentos 'type'
        if (-not $type) { $type = 'column' }
        $map = @{
            'column' = $xlColumnClustered; 'bar' = $xlBarClustered; 'line' = $xlLineMarkers
            'pie' = $xlPie; 'area' = $xlArea; 'doughnut' = $xlDoughnut; 'scatter' = $xlXYScatterLines
            'radar' = $xlRadar
        }
        if (-not $map.ContainsKey($type)) { throw "Tipo de grafico no valido: $type" }
        $categories = @(Get-Prop $argumentos 'categories')
        $seriesRaw = Get-Prop $argumentos 'series'
        if ($null -eq $categories -or $categories.Count -eq 0) { throw 'Falta el parametro categories' }
        if ($null -eq $seriesRaw -or $seriesRaw.Count -eq 0) { throw 'Falta el parametro series' }
        $rng = $w.Selection.Range
        # AddChart2 tiene marshaling ambiguo en PowerShell (Int32->String):
        # se invoca por reflexion pasando todos los parametros como Variant.
        $shape = $null
        try {
            $shape = [System.__ComObject].InvokeMember(
                'AddChart2', 'InvokeMethod', $null, $doc.InlineShapes,
                @([int]201, [int]$map[$type], $rng, [bool]$true))
        } catch {
            $shape = Try-Com { $doc.InlineShapes.AddChart([int]$map[$type], $rng) }
        }
        if ($null -eq $shape) { throw 'No se pudo insertar el grafico' }
        $chart = $shape.Chart
        $data = $chart.ChartData
        Try-Com { $data.Activate() }
        Start-Sleep -Milliseconds 500
        $wb = $data.Workbook
        $ws = $wb.Worksheets.Item(1)
        # Limpiar la hoja de datos por defecto (5x4) y escribir la nuestra
        $ws.Cells.Clear() | Out-Null
        $ws.Cells.Item(1, 1).Value2 = ''
        $col = 2
        foreach ($s in $seriesRaw) {
            $ws.Cells.Item(1, $col).Value2 = [string]$s.name
            $r = 2
            foreach ($v in $s.values) {
                $ws.Cells.Item($r, $col).Value2 = $v
                $r++
            }
            $col++
        }
        $r = 2
        foreach ($c in $categories) {
            $ws.Cells.Item($r, 1).Value2 = [string]$c
            $r++
        }
        $maxRow = $categories.Count + 1
        $maxCol = $seriesRaw.Count + 1
        $srcRange = $ws.Range($ws.Cells.Item(1, 1), $ws.Cells.Item($maxRow, $maxCol))
        Try-Com { $ws.ListObjects.Item(1).Resize($srcRange) }
        # SetSourceData espera una DIRECCION (string), no un Range
        $addr = $srcRange.Address($true, $true, 1, $true)
        Try-Com { $chart.SetSourceData($addr) }
        $title = Get-Prop $argumentos 'title'
        if ($title) { Try-Com { $chart.HasTitle = $true; $chart.ChartTitle.Text = $title } }
        Try-Com { $wb.Application.Quit() }
        Send-Result $idMensaje @{ inserted = $true; type = $type; title = $title }
}

$global:Comandos['alt_text_set'] = {
    param($idMensaje, $argumentos)

        # Texto alternativo para accesibilidad (requisito APA 7)
        $doc = Get-Doc
        $text = Get-Prop $argumentos 'text'
        if (-not $text) { throw 'Falta el parametro text' }
        $index = Get-Prop $argumentos 'index'
        $floating = Get-Prop $argumentos 'floating'
        $applied = 0
        if ($null -ne $floating -and $floating) {
            $i = 1
            foreach ($sh in $doc.Shapes) {
                if ($null -eq $index -or $i -eq [int]$index) { Try-Com { $sh.AlternativeText = [string]$text }; $applied++ }
                $i++
            }
        } else {
            $i = 1
            foreach ($sh in $doc.InlineShapes) {
                if ($null -eq $index -or $i -eq [int]$index) { Try-Com { $sh.AlternativeText = [string]$text }; $applied++ }
                $i++
            }
        }
        Send-Result $idMensaje @{ applied = $applied; text = $text }
}

$global:Comandos['watermark_add'] = {
    param($idMensaje, $argumentos)

        $doc = Get-Doc; $text = Get-Prop $argumentos 'text'; if (-not $text) { $text = 'CONFIDENTIAL' }
        $fontSize = Get-Prop $argumentos 'fontSize'; if ($null -eq $fontSize) { $fontSize = 48 }
        $sec = $doc.Sections.Item(1); $header = $sec.Headers.Item($wdHeaderPrimary)
     
        $header.Range.Select(); $w = Get-WordInstance
        $shape = $w.Selection.ShapeRange.AddTextEffect(0, [string]$text, 'Arial', [single]$fontSize, $false, $false, 96, 96)
        $color = Get-Prop $argumentos 'color'; if ($color) { try { $shape.Fill.ForeColor.RGB = (Convert-Color $color) } catch { } }
        $shape.Fill.Visible = $true; $shape.Line.Visible = $false; $shape.Rotation = 315
        Send-Result $idMensaje @{ added = $true; text = $text }
}
