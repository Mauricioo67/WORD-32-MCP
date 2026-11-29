$ErrorActionPreference = 'Stop'
$app = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$doc = $app.ActiveDocument
"DOC: " + $doc.Name
"Paginas: " + $doc.ComputeStatistics(2)
"Palabras: " + $doc.ComputeStatistics(0)

$ps = $doc.PageSetup
"== PAGINA =="
"Margenes pt: Top=$($ps.TopMargin) Bottom=$($ps.BottomMargin) Left=$($ps.LeftMargin) Right=$($ps.RightMargin)"
"Tamano: $($ps.PageWidth) x $($ps.PageHeight)  HeaderDist=$($ps.HeaderDistance) FooterDist=$($ps.FooterDistance)"

"== ESTILOS USADOS =="
$counts = @{}
$paras = $doc.Paragraphs
$total = [Math]::Min($paras.Count, 600)
for ($i = 1; $i -le $total; $i++) {
  $p = $paras.Item($i)
  $sn = $p.Style.NameLocal
  if ($counts.ContainsKey($sn)) { $counts[$sn]++ } else { $counts[$sn] = 1 }
}
"Parrafos escaneados: $total (de $($paras.Count))"
$counts.GetEnumerator() | Sort-Object -Property Value -Descending | ForEach-Object { "  {0,-22} {1}" -f $_.Key, $_.Value }

"== DETALLE DE ESTILOS CLAVE =="
foreach ($name in @('Normal','APACuerpo','APATitulo1','APATitulo2','APATitulo3','APATabla','APAReferencia','APAPortada','APACodigo','Tablaconcuadrcula')) {
  try {
    $s = $doc.Styles.Item($name)
    $pf = $s.ParagraphFormat
    "{0,-18} font={1} sz={2} bold={3} align={4} lineRule={5} lineSp={6} before={7} after={8} first={9} left={10} keepNext={11}" -f `
      $name, $s.Font.Name, $s.Font.Size, $s.Font.Bold, $pf.Alignment, $pf.LineSpacingRule, $pf.LineSpacing, $pf.SpaceBefore, $pf.SpaceAfter, $pf.FirstLineIndent, $pf.LeftIndent, $pf.KeepWithNext
  } catch { "$name -> NO EXISTE" }
}

"== ENCABEZADO (numero de pagina) =="
$hdr = $doc.Sections.Item(1).Headers.Item(1)
"LinkToPrevious=$($hdr.LinkToPrevious) Exists=$($hdr.Exists)"
"Hdr alineacion=$($hdr.Range.ParagraphFormat.Alignment) texto='$($hdr.Range.Text.Trim())'"
$fields = $hdr.Range.Fields
"Campos en encabezado: $($fields.Count)"
for ($i = 1; $i -le $fields.Count; $i++) { "  field $i type=$($fields.Item($i).Type) code='$($fields.Item($i).Code.Text.Trim())'" }

"== PARRAFOS DEL CUERPO (muestra) =="
foreach ($i in 1..14) {
  $p = $doc.Paragraphs.Item($i)
  $t = $p.Range.Text.Trim()
  if ($t.Length -gt 45) { $t = $t.Substring(0,45) + '...' }
  "  [{0}] style={1} align={2} first={3} lineRule={4} lineSp={5} font={6} sz={7} | {8}" -f `
    $i, $p.Style.NameLocal, $p.Format.Alignment, $p.Format.FirstLineIndent, $p.Format.LineSpacingRule, $p.Format.LineSpacing, $p.Range.Font.Name, $p.Range.Font.Size, $t
}

"== TABLAS =="
for ($i = 1; $i -le $doc.Tables.Count; $i++) {
  $t = $doc.Tables.Item($i)
  $styleName = ''
  try { $styleName = $t.Style.NameLocal } catch { $styleName = '(sin estilo)' }
  $bTop = $t.Borders.Item(-1).LineStyle
  $bLeft = $t.Borders.Item(-2).LineStyle
  $bBot = $t.Borders.Item(-3).LineStyle
  $bRight = $t.Borders.Item(-4).LineStyle
  $bHor = $t.Borders.Item(-5).LineStyle
  $bVer = $t.Borders.Item(-6).LineStyle
  $row1Font = $t.Rows.Item(1).Range.Font.Name
  $row1Sz = $t.Rows.Item(1).Range.Font.Size
  $row1Bold = $t.Rows.Item(1).Range.Font.Bold
  "  T{0} filas={1} cols={2} style='{3}' bordes(T/L/B/R/H/V)={4}/{5}/{6}/{7}/{8}/{9} hdrFont={10} {11} bold={12} autofit={13}" -f `
    $i, $t.Rows.Count, $t.Columns.Count, $styleName, $bTop, $bLeft, $bBot, $bRight, $bHor, $bVer, $row1Font, $row1Sz, $row1Bold, $t.AllowAutoFit
}

"== REFERENCIAS =="
for ($i = 1; $i -le $doc.Paragraphs.Count; $i++) {
  $p = $doc.Paragraphs.Item($i)
  if ($p.Range.Text.Trim() -eq 'Referencias') {
    "  'Referencias' en parrafo $i style=$($p.Style.NameLocal) align=$($p.Format.Alignment) bold=$($p.Range.Font.Bold)"
    for ($j = $i + 1; $j -le [Math]::Min($i + 3, $doc.Paragraphs.Count); $j++) {
      $q = $doc.Paragraphs.Item($j)
      $qt = $q.Range.Text.Trim(); if ($qt.Length -gt 55) { $qt = $qt.Substring(0,55) + '...' }
      "    ref style=$($q.Style.NameLocal) left=$($q.Format.LeftIndent) first=$($q.Format.FirstLineIndent) lineSp=$($q.Format.LineSpacing) | $qt"
    }
    break
  }
}

"== COLORES / JUSTIFICADO EN CUERPO =="
$just = 0; $leftAligned = 0
for ($i = 1; $i -le [Math]::Min($doc.Paragraphs.Count, 600); $i++) {
  $p = $doc.Paragraphs.Item($i)
  $a = $p.Format.Alignment
  if ($a -eq 3) { $just++ } elseif ($a -eq 0) { $leftAligned++ }
}
"Justificados=$just  Izquierda=$leftAligned (en 600 parrafos)"
"FIN"
