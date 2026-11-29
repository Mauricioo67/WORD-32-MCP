$ErrorActionPreference = 'Stop'
$app = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$doc = $app.ActiveDocument
$paras = $doc.Paragraphs

for ($i = 1; $i -lt $paras.Count; $i++) {
  $p = $paras.Item($i)
  $txt = $p.Range.Text.Trim()
  if ($txt -match '^Tabla\s+(A?\d+)$') {
    $num = $Matches[1]
    # Numero: negrita, sin cursiva
    $p.Range.Font.Bold = -1
    $p.Range.Font.Italic = 0
    $p.Format.KeepWithNext = -1
    # Titulo: sin negrita, cursiva
    $q = $paras.Item($i + 1)
    $q.Range.Font.Bold = 0
    $q.Range.Font.Italic = -1
    $q.Format.KeepWithNext = -1
    "Tabla {0}: numero bold={1} | titulo ital={2} | '{3}'" -f $num, $p.Range.Font.Bold, $q.Range.Font.Italic, $q.Range.Text.Trim()
  }
}

$doc.Save()
"Guardado. Saved=" + $doc.Saved
"Paginas=" + $doc.ComputeStatistics(2)
