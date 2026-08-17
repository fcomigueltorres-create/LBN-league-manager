import { PDFDocument, StandardFonts, rgb, type PDFPage, type PDFFont } from "pdf-lib";

const PAGE_WIDTH = 612; // US Letter
const PAGE_HEIGHT = 792;
const MARGIN = 40;
const ROW_HEIGHT = 18;

export interface SimpleTablePdfOptions {
  title: string;
  subtitle?: string;
  columns: { header: string; width: number }[];
  rows: string[][];
}

/** Renders a minimal, dependency-light tabular PDF (title + header row +
 * data rows, paginated). Good enough for standings/roster exports without
 * pulling in a full PDF templating library. */
export async function generateSimpleTablePdf(options: SimpleTablePdfOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

  let page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;

  function drawHeaderBlock() {
    page.drawText(options.title, {
      x: MARGIN,
      y,
      size: 16,
      font: boldFont,
      color: rgb(0.1, 0.1, 0.1),
    });
    y -= 20;
    if (options.subtitle) {
      page.drawText(options.subtitle, { x: MARGIN, y, size: 10, font, color: rgb(0.35, 0.35, 0.35) });
      y -= 18;
    }
    let x = MARGIN;
    for (const col of options.columns) {
      page.drawText(col.header, { x, y, size: 10, font: boldFont, color: rgb(0, 0, 0) });
      x += col.width;
    }
    y -= 6;
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_WIDTH - MARGIN, y },
      thickness: 1,
      color: rgb(0.7, 0.7, 0.7),
    });
    y -= ROW_HEIGHT;
  }

  function newPage() {
    page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    y = PAGE_HEIGHT - MARGIN;
    drawHeaderBlock();
  }

  drawHeaderBlock();

  for (const row of options.rows) {
    if (y < MARGIN + ROW_HEIGHT) {
      newPage();
    }
    let x = MARGIN;
    row.forEach((cell, i) => {
      const width = options.columns[i]?.width ?? 80;
      drawTruncated(page, cell, x, y, width, font);
      x += width;
    });
    y -= ROW_HEIGHT;
  }

  return doc.save();
}

function drawTruncated(page: PDFPage, text: string, x: number, y: number, maxWidth: number, font: PDFFont) {
  const size = 9;
  let display = text;
  while (display.length > 0 && font.widthOfTextAtSize(display, size) > maxWidth - 4) {
    display = display.slice(0, -1);
  }
  page.drawText(display, { x, y, size, font, color: rgb(0.15, 0.15, 0.15) });
}
