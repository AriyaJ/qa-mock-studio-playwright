import fs from 'node:fs';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber } from 'pdf-lib';

export function isValidThaiId(id: string): boolean {
  const clean = id.replace(/-/g, '').trim();
  if (!/^[1-8]\d{12}$/.test(clean)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(clean[i]) * (13 - i);
  }
  const expected = (11 - (sum % 11)) % 10;
  return Number(clean[12]) === expected;
}

export function countGraphemes(text: string): number {
  const seg = new Intl.Segmenter('th', { granularity: 'grapheme' });
  return Array.from(seg.segment(text)).length;
}

export function parsePngDimensions(buf: Buffer): { width: number; height: number } {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!buf.subarray(0, 8).equals(sig)) {
    throw new Error('Invalid PNG signature.');
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

export function parseJpegDimensions(buf: Buffer): { width: number; height: number } {
  if (buf[0] !== 0xff || buf[1] !== 0xd8) {
    throw new Error('Invalid JPEG SOI marker.');
  }
  let offset = 2;
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff) {
      throw new Error(`Invalid JPEG marker byte at offset ${offset}.`);
    }
    const marker = buf[offset + 1];
    if (marker === 0xd9 || marker === 0xda) break;
    const segLen = buf.readUInt16BE(offset + 2);
    // SOF0 / SOF1 / SOF2 markers hold height and width
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return {
        height: buf.readUInt16BE(offset + 5),
        width: buf.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + segLen;
  }
  throw new Error('Could not find SOF frame dimensions in JPEG.');
}

export function parseWebpDimensions(buf: Buffer): { width: number; height: number } {
  if (buf.subarray(0, 4).toString('ascii') !== 'RIFF' || buf.subarray(8, 12).toString('ascii') !== 'WEBP') {
    throw new Error('Invalid WebP RIFF header.');
  }
  const fourCC = buf.subarray(12, 16).toString('ascii');
  if (fourCC === 'VP8X') {
    const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width: w, height: h };
  }
  if (fourCC === 'VP8L') {
    const b0 = buf[21];
    const b1 = buf[22];
    const b2 = buf[23];
    const b3 = buf[24];
    const w = 1 + (((b1 & 0x3f) << 8) | b0);
    const h = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    return { width: w, height: h };
  }
  if (fourCC === 'VP8 ') {
    // Lossy VP8 frame header starts at offset 20 + 6
    const w = buf.readUInt16LE(26) & 0x3fff;
    const h = buf.readUInt16LE(28) & 0x3fff;
    return { width: w, height: h };
  }
  throw new Error(`Unsupported WebP chunk: ${fourCC}`);
}

export function parseSvgDimensions(svgText: string): { width: number; height: number } {
  const wm = svgText.match(/width="(\d+)"/);
  const hm = svgText.match(/height="(\d+)"/);
  if (!wm || !hm) {
    throw new Error('SVG missing width/height attributes.');
  }
  return { width: Number(wm[1]), height: Number(hm[1]) };
}

export async function verifyPdfFile(
  filePath: string,
  expectedPages: number,
  expectedExactBytes?: number
): Promise<number> {
  const stat = fs.statSync(filePath);
  if (expectedExactBytes !== undefined && stat.size !== expectedExactBytes) {
    throw new Error(`Expected PDF size ${expectedExactBytes} bytes, got ${stat.size} bytes.`);
  }
  const bytes = fs.readFileSync(filePath);
  if (bytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw new Error('Downloaded file does not start with %PDF-.');
  }
  const doc = await PDFDocument.load(bytes);
  const actualPages = doc.getPageCount();
  if (actualPages !== expectedPages) {
    throw new Error(`Expected ${expectedPages} PDF page(s), got ${actualPages}.`);
  }
  return stat.size;
}

export async function verifyPdfThaiGlyphWidths(filePath: string): Promise<void> {
  const bytes = fs.readFileSync(filePath);
  const doc = await PDFDocument.load(bytes);
  let cidFontDict: PDFDict | null = null;
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFDict) {
      const subtype = obj.get(PDFName.of('Subtype'));
      if (subtype instanceof PDFName && subtype.decodeText() === 'CIDFontType2') {
        cidFontDict = obj;
        break;
      }
    }
  }
  if (!cidFontDict) {
    throw new Error('PDF is missing embedded CIDFontType2 dictionary.');
  }
  const wObj = cidFontDict.lookup(PDFName.of('W'));
  if (!(wObj instanceof PDFArray)) {
    throw new Error('PDF CIDFontType2 is missing /W widths array.');
  }
  const startGlyph = wObj.lookup(0);
  const widthList = wObj.lookup(1);
  if (!(startGlyph instanceof PDFNumber) || startGlyph.asNumber() !== 0) {
    throw new Error('PDF /W widths array must start at glyph ID 0.');
  }
  if (!(widthList instanceof PDFArray) || widthList.size() !== 777) {
    throw new Error(
      `PDF /W widths list expected 777 entries for Sarabun-Regular, got ${
        widthList instanceof PDFArray ? widthList.size() : 'non-array'
      }.`
    );
  }
  for (const glyphId of [736, 739, 750, 761, 762]) {
    const entry = widthList.lookup(glyphId);
    if (!(entry instanceof PDFNumber) || entry.asNumber() !== 0) {
      throw new Error(
        `Thai GSUB combining glyph ${glyphId} expected width 0, got ${
          entry instanceof PDFNumber ? entry.asNumber() : String(entry)
        }.`
      );
    }
  }
}

export async function verifyExcelFile(
  filePath: string,
  expectedSheets: number,
  expectedRows: number,
  expectedExactBytes?: number
): Promise<number> {
  const stat = fs.statSync(filePath);
  if (expectedExactBytes !== undefined && stat.size !== expectedExactBytes) {
    throw new Error(`Expected XLSX size ${expectedExactBytes} bytes, got ${stat.size} bytes.`);
  }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  if (wb.worksheets.length !== expectedSheets) {
    throw new Error(`Expected ${expectedSheets} sheet(s), got ${wb.worksheets.length}.`);
  }
  for (const ws of wb.worksheets) {
    if (ws.rowCount !== expectedRows + 1) {
      throw new Error(`Sheet "${ws.name}": expected ${expectedRows + 1} total rows (incl header), got ${ws.rowCount}.`);
    }
    for (let r = 2; r <= expectedRows + 1; r++) {
      const phone = ws.getRow(r).getCell(3).value;
      const thaiId = ws.getRow(r).getCell(4).value;
      if (typeof phone !== 'string' || !/^0[689]\d{8}$/.test(phone)) {
        throw new Error(`Sheet "${ws.name}" row ${r}: invalid phone format/type: ${JSON.stringify(phone)}`);
      }
      if (typeof thaiId !== 'string' || !isValidThaiId(thaiId)) {
        throw new Error(`Sheet "${ws.name}" row ${r}: invalid Thai ID: ${JSON.stringify(thaiId)}`);
      }
    }
  }
  return stat.size;
}

export async function verifyDocxFile(
  filePath: string,
  expectedPages: number,
  expectedExactBytes?: number
): Promise<number> {
  const stat = fs.statSync(filePath);
  if (expectedExactBytes !== undefined && stat.size !== expectedExactBytes) {
    throw new Error(`Expected DOCX size ${expectedExactBytes} bytes, got ${stat.size} bytes.`);
  }
  const bytes = fs.readFileSync(filePath);
  const zip = await JSZip.loadAsync(bytes);
  const docXml = await zip.file('word/document.xml')?.async('string');
  if (!docXml) {
    throw new Error('DOCX missing word/document.xml.');
  }
  const pageBreaks = (docXml.match(/w:type="page"/g) ?? []).length;
  if (pageBreaks !== expectedPages - 1) {
    throw new Error(`Expected ${expectedPages - 1} page break(s) for ${expectedPages} pages, got ${pageBreaks}.`);
  }
  return stat.size;
}
