import fs from 'fs';
import path from 'path';
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType,
  Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType,
  PageBreak, Footer, Header, PageNumber, NumberFormat, convertInchesToTwip,
} from 'docx';

const MD_PATH = path.resolve('..', 'comparacion-mariadb-postgresql.md');
const OUT_PATH = path.resolve('..', 'Comparacion_MariaDB_PostgreSQL.docx');

const COLORS = {
  primary: '1F3864',   // azul oscuro títulos
  secondary: '2E5E8C', // azul medio
  headerBg: '2E5E8C',  // fondo celda encabezado tabla
  zebra: 'F2F6FB',     // fila alterna
  quote: '595959',
  codeText: 'C7254E',
  codeBg: 'F5F5F5',
};

// ---------- Inline markdown -> TextRun[] ----------
function inlineRuns(text, { bold = false, italics = false, size, color } = {}) {
  const runs = [];
  // Split by **bold**
  const parts = text.split(/\*\*(.+?)\*\*/g);
  parts.forEach((part, i) => {
    const isBold = i % 2 === 1 ? true : bold;
    if (!part) return;
    // split code segments
    const codeParts = part.split(/`([^`]+)`/g);
    codeParts.forEach((cp, j) => {
      if (!cp) return;
      const isCode = j % 2 === 1;
      // italics for non-code: *text*
      const italParts = isCode ? [cp] : cp.split(/(?<!\*)\*([^*\n]+)\*(?!\*)/g);
      italParts.forEach((ip, k) => {
        if (!ip) return;
        const isItal = !isCode && k % 2 === 1 ? true : italics;
        if (isCode) {
          runs.push(new TextRun({
            text: ip, font: 'Consolas', size: Math.max((size || 22) - 2, 16),
            color: COLORS.codeText, shading: { type: ShadingType.CLEAR, fill: COLORS.codeBg },
            bold: isBold,
          }));
        } else {
          runs.push(new TextRun({
            text: ip, bold: isBold, italics: isItal,
            size: size || 22, color: color || undefined,
          }));
        }
      });
    });
  });
  return runs;
}

// ---------- Block parsers ----------
function makeCellParagraph(text) {
  return new Paragraph({ children: inlineRuns(text, { size: 20 }), spacing: { before: 20, after: 20 } });
}

function buildTable(headerCells, dataRows) {
  const borderStyle = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
  const borders = { top: borderStyle, bottom: borderStyle, left: borderStyle, right: borderStyle,
    insideHorizontal: borderStyle, insideVertical: borderStyle };

  const headerRow = new TableRow({
    tableHeader: true,
    children: headerCells.map((c) => new TableCell({
      shading: { type: ShadingType.CLEAR, fill: COLORS.headerBg },
      children: [new Paragraph({
        children: inlineRuns(c, { bold: true, size: 20, color: 'FFFFFF' }),
        spacing: { before: 30, after: 30 },
      })],
    })),
  });

  const rows = dataRows.map((r, idx) => new TableRow({
    children: r.map((c) => new TableCell({
      shading: idx % 2 === 1 ? { type: ShadingType.CLEAR, fill: COLORS.zebra } : undefined,
      children: [makeCellParagraph(c)],
    })),
  }));

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders,
    rows: [headerRow, ...rows],
  });
}

function parseTableBlock(lines) {
  const rows = lines.map((l) => l.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map((s) => s.trim()));
  const header = rows[0];
  const data = rows.slice(2); // row 1 is the |---|---| separator
  return buildTable(header, data);
}

const lines = fs.readFileSync(MD_PATH, 'utf8').split(/\r?\n/);

const bodyChildren = [];
let i = 0;
let coverDone = false;

// Cover page content is generated separately; skip H1 + initial blockquote in body loop.
const coverMeta = [];

while (i < lines.length) {
  const line = lines[i];

  // Table block
  if (line.trim().startsWith('|')) {
    const block = [];
    while (i < lines.length && lines[i].trim().startsWith('|')) { block.push(lines[i].trim()); i++; }
    if (block.length >= 2) bodyChildren.push(parseTableBlock(block), new Paragraph({ spacing: { after: 120 } }));
    continue;
  }

  // Headings
  const h = line.match(/^(#{1,4})\s+(.*)$/);
  if (h) {
    const level = h[1].length;
    const text = h[2].replace(/\*\*/g, '');
    if (level === 1) {
      // handled by cover; capture as title
      i++; continue;
    }
    const headingMap = { 2: HeadingLevel.HEADING_1, 3: HeadingLevel.HEADING_2, 4: HeadingLevel.HEADING_3 };
    bodyChildren.push(new Paragraph({
      heading: headingMap[level],
      children: [new TextRun({ text })],
      spacing: { before: level === 2 ? 280 : 200, after: 120 },
      keepNext: true,
    }));
    i++; continue;
  }

  // Horizontal rule -> skip (visual separation handled by headings)
  if (/^---+\s*$/.test(line)) { i++; continue; }

  // Blockquote
  if (line.startsWith('> ')) {
    const text = line.replace(/^>\s?/, '');
    if (!coverDone) {
      coverMeta.push(text);
      i++; continue;
    }
    bodyChildren.push(new Paragraph({
      children: inlineRuns(text, { italics: true, color: COLORS.quote }),
      indent: { left: convertInchesToTwip(0.3) },
      spacing: { before: 80, after: 80 },
      border: { left: { style: BorderStyle.SINGLE, size: 12, color: COLORS.secondary, space: 8 } },
    }));
    i++; continue;
  }

  // Bullet list
  const bullet = line.match(/^\s*[-*]\s+(.*)$/);
  if (bullet) {
    bodyChildren.push(new Paragraph({
      children: inlineRuns(bullet[1]),
      bullet: { level: 0 },
      spacing: { before: 40, after: 40 },
    }));
    i++; continue;
  }

  // Numbered list
  const numbered = line.match(/^\s*(\d+)\.\s+(.*)$/);
  if (numbered) {
    bodyChildren.push(new Paragraph({
      children: inlineRuns(`${numbered[1]}. ${numbered[2]}`),
      indent: { left: convertInchesToTwip(0.3) },
      spacing: { before: 40, after: 40 },
    }));
    i++; continue;
  }

  // Empty line
  if (!line.trim()) { i++; continue; }

  // Normal paragraph
  bodyChildren.push(new Paragraph({
    children: inlineRuns(line.trim()),
    spacing: { before: 60, after: 120 },
    alignment: AlignmentType.JUSTIFIED,
  }));
  i++;
}
coverDone = true;

// ---------- Cover page ----------
const coverChildren = [
  new Paragraph({ spacing: { before: 2400 } }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 300 },
    children: [new TextRun({ text: 'Comparación a profundidad', size: 56, bold: true, color: COLORS.primary })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 300 },
    children: [new TextRun({ text: 'MariaDB vs. PostgreSQL', size: 72, bold: true, color: COLORS.primary })],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 200 },
    children: [new TextRun({ text: 'Documento técnico de investigación', size: 30, italics: true, color: COLORS.secondary })],
  }),
  ...coverMeta.map((t) => new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 120 },
    children: inlineRuns(t.replace(/\*\*/g, ''), { size: 22, color: '595959' }),
  })),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 1600 },
    children: [new TextRun({ text: 'Septiembre de 2026', size: 26, bold: true })],
  }),
  new Paragraph({ children: [new PageBreak()] }),
];

// ---------- Static index ----------
const indexChildren = [
  new Paragraph({
    heading: HeadingLevel.HEADING_1,
    children: [new TextRun({ text: 'Contenido' })],
    spacing: { before: 200, after: 240 },
  }),
  ...lines
    .filter((l) => /^##\s+/.test(l))
    .map((l) => l.replace(/^##\s+/, ''))
    .map((t) => new Paragraph({
      children: [new TextRun({ text: t, size: 24 })],
      spacing: { before: 60, after: 60 },
      indent: { left: convertInchesToTwip(0.25) },
    })),
  new Paragraph({ children: [new PageBreak()] }),
];

// ---------- Header / Footer ----------
const pageHeader = new Header({
  children: [new Paragraph({
    alignment: AlignmentType.RIGHT,
    children: [new TextRun({ text: 'Comparación MariaDB vs. PostgreSQL', size: 16, color: '808080', italics: true })],
    border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: 'D9D9D9', space: 4 } },
  })],
});

const pageFooter = new Footer({
  children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [
      new TextRun({ text: 'Página ', size: 18, color: '808080' }),
      new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '808080' }),
      new TextRun({ text: ' de ', size: 18, color: '808080' }),
      new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: '808080' }),
    ],
  })],
});

// ---------- Document ----------
const doc = new Document({
  creator: 'Buffy (Codebuff)',
  title: 'Comparación a profundidad: MariaDB vs. PostgreSQL',
  description: 'Documento técnico comparativo entre MariaDB 12.3 LTS y PostgreSQL 18',
  styles: {
    default: {
      document: {
        run: { font: 'Calibri', size: 22 },
        paragraph: { spacing: { line: 276 } },
      },
      heading1: {
        run: { font: 'Calibri', size: 32, bold: true, color: COLORS.primary },
        paragraph: { spacing: { before: 280, after: 140 }, keepNext: true },
      },
      heading2: {
        run: { font: 'Calibri', size: 26, bold: true, color: COLORS.secondary },
        paragraph: { spacing: { before: 220, after: 110 }, keepNext: true },
      },
      heading3: {
        run: { font: 'Calibri', size: 24, bold: true, color: '404040' },
        paragraph: { spacing: { before: 180, after: 90 }, keepNext: true },
      },
    },
  },
  sections: [{
    properties: {
      page: { margin: { top: convertInchesToTwip(1), bottom: convertInchesToTwip(1), left: convertInchesToTwip(1), right: convertInchesToTwip(1) } },
    },
    headers: { default: pageHeader },
    footers: { default: pageFooter },
    children: [...coverChildren, ...indexChildren, ...bodyChildren],
  }],
});

const buffer = await Packer.toBuffer(doc);
fs.writeFileSync(OUT_PATH, buffer);
console.log('OK ->', OUT_PATH, `(${(buffer.length / 1024).toFixed(1)} KB)`);
