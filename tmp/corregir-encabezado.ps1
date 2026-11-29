$ErrorActionPreference = 'Stop'
$app = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$doc = $app.ActiveDocument

foreach ($i in 1..$doc.Sections.Count) {
  $sec = $doc.Sections.Item($i)
  foreach ($ht in 1..3) {
    $h = $sec.Headers.Item($ht)
    if ($h.Exists -and $h.Range.Text.Trim().Length -gt 0) {
      $pf = $h.Range.ParagraphFormat
      $pf.Alignment = 1          # wdAlignParagraphRight
      $pf.LeftIndent = 0
      $pf.RightIndent = 0
      $pf.FirstLineIndent = 0
      $pf.LineSpacingRule = 0    # sencillo, como el encabezado APA
      $h.Range.Font.Name = 'Times New Roman'
      $h.Range.Font.Size = 12
      $h.Range.Font.Bold = 0
      "Seccion $i header $ht corregido: align=$($pf.Alignment) font=$($h.Range.Font.Name) sz=$($h.Range.Font.Size)"
    }
  }
}

$doc.Save()
"Guardado OK. Saved=" + $doc.Saved
"Paginas=" + $doc.ComputeStatistics(2)

$h1 = $doc.Sections.Item(1).Headers.Item(1)
"Verificacion final: align=$($h1.Range.ParagraphFormat.Alignment) texto='$($h1.Range.Text.Trim())' fields=$($h1.Range.Fields.Count)"
