$ErrorActionPreference = 'Stop'
$app = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$doc = $app.ActiveDocument

"== ESTILOS APA (nombres localizados) =="
foreach ($name in @('APA Cuerpo','APA Titulo 1','APA Titulo 2','APA Tabla','APA Referencia','APA Portada','APA Codigo','APA Resumen')) {
  $s = $doc.Styles.Item($name)
  $pf = $s.ParagraphFormat
  "{0,-15} font={1} sz={2} bold={3} ital={4} align={5} lineRule={6} lineSp={7} before={8} after={9} first={10} left={11} hanging={12} keepNext={13} widow={14}" -f `
    $name, $s.Font.Name, $s.Font.Size, $s.Font.Bold, $s.Font.Italic, $pf.Alignment, $pf.LineSpacingRule, $pf.LineSpacing, $pf.SpaceBefore, $pf.SpaceAfter, $pf.FirstLineIndent, $pf.LeftIndent, ($pf.FirstLineIndent -lt 0), $pf.KeepWithNext, $pf.WidowControl
}

"== ENCABEZADO: posicion del numero =="
$hdr = $doc.Sections.Item(1).Headers.Item(1)
$r = $hdr.Range
$raw = $r.Text
"RawLength=$($raw.Length) Visible='" + ($raw -replace "`r", '<CR>' -replace "`t", '<TAB>') + "'"
"Align=$($r.ParagraphFormat.Alignment)  RightIndent=$($r.ParagraphFormat.RightIndent)  LeftIndent=$($r.ParagraphFormat.LeftIndent)"
$tabs = $r.ParagraphFormat.TabStops
"TabStops=$($tabs.Count)"
for ($i = 1; $i -le $tabs.Count; $i++) { "  tab pos=$($tabs.Item($i).Position) align=$($tabs.Item($i).Alignment) leader=$($tabs.Item($i).Leader)" }
"PageSetup.RightMargin=$($doc.PageSetup.RightMargin) PageWidth=$($doc.PageSetup.PageWidth)"

"== ESTRUCTURA: titulos y captions =="
$paras = $doc.Paragraphs
for ($i = 1; $i -le $paras.Count; $i++) {
  $p = $paras.Item($i)
  $txt = $p.Range.Text.Trim()
  if ($txt -eq '') { continue }
  $st = $p.Style.NameLocal
  if ($st -match 'Titulo|Tabla|Resumen|Portada' -or $txt -match '^(Tabla|Anexo)\s') {
    if ($txt.Length -gt 62) { $txt = $txt.Substring(0,62) + '...' }
    "  [{0,3}] {1,-14} bold={2,-2} ital={3,-2} align={4} | {5}" -f $i, $st, $p.Range.Font.Bold, $p.Range.Font.Italic, $p.Format.Alignment, $txt
  }
}

"== CUERPO: muestra de parrafos APA Cuerpo =="
$n = 0
for ($i = 1; $i -le $paras.Count -and $n -lt 6; $i++) {
  $p = $paras.Item($i)
  if ($p.Style.NameLocal -eq 'APA Cuerpo' -and $p.Range.Text.Trim().Length -gt 40) {
    $n++
    $t = $p.Range.Text.Trim(); if ($t.Length -gt 50) { $t = $t.Substring(0,50) + '...' }
    "  [{0}] first={1} left={2} align={3} lineSp={4} sz={5} | {6}" -f $i, $p.Format.FirstLineIndent, $p.Format.LeftIndent, $p.Format.Alignment, $p.Format.LineSpacing, $p.Range.Font.Size, $t
  }
}

"== TABLAS: encabezado repetido y ajuste =="
for ($i = 1; $i -le $doc.Tables.Count; $i++) {
  $t = $doc.Tables.Item($i)
  $hr = $t.Rows.Item(1).HeadingFormat
  $w = $t.PreferredWidth; $wt = $t.PreferredWidthType
  $row1sz = $t.Rows.Item(1).Range.Font.Size
  $bodysz = if ($t.Rows.Count -gt 1) { $t.Rows.Item(2).Range.Font.Size } else { 0 }
  "  T{0}: hdrRepeat={1} prefWidth={2} type={3} hdrSz={4} bodySz={5} rightIndent={6}" -f $i, $hr, $w, $wt, $row1sz, $bodysz, $t.Rows.Item(1).Range.ParagraphFormat.RightIndent
}
"FIN2"
