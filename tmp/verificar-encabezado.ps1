$ErrorActionPreference = 'Stop'
$app = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$doc = $app.ActiveDocument
"DifferentFirstPage=" + $doc.PageSetup.DifferentFirstPageHeaderFooter
"OddAndEven=" + $doc.PageSetup.OddAndEvenPagesHeaderFooter
"Sections=" + $doc.Sections.Count
$h = $doc.Sections.Item(1).Headers.Item(1)
"HeaderText='" + ($h.Range.Text -replace "`r", '<CR>') + "'"
"Align=" + $h.Range.ParagraphFormat.Alignment
"RightIndent=" + $h.Range.ParagraphFormat.RightIndent
"Fields=" + $h.Range.Fields.Count
if ($h.Range.Fields.Count -gt 0) { "Code=" + $h.Range.Fields.Item(1).Code.Text.Trim() }
"TabStops=" + $h.Range.ParagraphFormat.TabStops.Count
for ($i = 1; $i -le $h.Range.ParagraphFormat.TabStops.Count; $i++) {
  $t = $h.Range.ParagraphFormat.TabStops.Item($i)
  "  tab $i pos=$($t.Position) align=$($t.Alignment)"
}
"Saved=" + $doc.Saved
