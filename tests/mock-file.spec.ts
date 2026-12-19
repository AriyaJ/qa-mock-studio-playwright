import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { MockFilePage } from '../pages/MockFilePage';
import { MockStudioPage } from '../pages/MockStudioPage';
import { verifyDocxFile, verifyExcelFile, verifyPdfFile } from '../utils/fileVerifiers';

test.describe('Mock File Generator (Positive, Negative, Edge)', () => {
  test('[Positive] generates Thai PDF with exact 3 pages (structure-only mode)', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const filePage = new MockFilePage(page);
    await studio.goto();
    await studio.openTab('file');

    await filePage.typeSelect.selectOption('pdf');
    await filePage.languageSelect.selectOption('th');
    await filePage.fileNameInput.fill('thai-report');
    await filePage.pagesInput.fill('3');
    await filePage.pdfContentSelect.selectOption('paragraphs');
    await filePage.disableTargetSize();

    const dl = await filePage.generateAndDownload();
    expect(dl.suggestedFilename()).toBe('thai-report.pdf');
    await verifyPdfFile((await dl.path())!, 3);
  });

  test('[Positive] generates PDF with 2 pages AND exact 500 KB file size', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const filePage = new MockFilePage(page);
    await studio.goto();
    await studio.openTab('file');

    await filePage.typeSelect.selectOption('pdf');
    await filePage.languageSelect.selectOption('mixed');
    await filePage.pagesInput.fill('2');
    await filePage.pdfContentSelect.selectOption('table');
    await filePage.setTargetSize('500', 'KB');

    const dl = await filePage.generateAndDownload();
    await verifyPdfFile((await dl.path())!, 2, 500 * 1024);
  });

  test('[Positive] generates Word (.docx) with 4 pages AND exact 500 KB file size', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const filePage = new MockFilePage(page);
    await studio.goto();
    await studio.openTab('file');

    await filePage.typeSelect.selectOption('docx');
    await filePage.languageSelect.selectOption('th');
    await filePage.fileNameInput.fill('word-4p');
    await filePage.pagesInput.fill('4');
    await filePage.setTargetSize('500', 'KB');

    const dl = await filePage.generateAndDownload();
    expect(dl.suggestedFilename()).toBe('word-4p.docx');
    await verifyDocxFile((await dl.path())!, 4, 500 * 1024);
  });

  test('[Positive] generates Excel (.xlsx) preserving leading zeros & Thai ID across 2 sheets x 15 rows at 500 KB', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const filePage = new MockFilePage(page);
    await studio.goto();
    await studio.openTab('file');

    await filePage.typeSelect.selectOption('xlsx');
    await filePage.languageSelect.selectOption('th');
    await filePage.fileNameInput.fill('qa-users');
    await filePage.sheetsInput.fill('2');
    await filePage.rowsInput.fill('15');
    await filePage.setTargetSize('500', 'KB');

    const dl = await filePage.generateAndDownload();
    expect(dl.suggestedFilename()).toBe('qa-users.xlsx');
    await verifyExcelFile((await dl.path())!, 2, 15, 500 * 1024);
  });

  test('[Negative] blocks 151 MB target size and invalid page/sheet/row counts', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const filePage = new MockFilePage(page);
    await studio.goto();
    await studio.openTab('file');

    await filePage.typeSelect.selectOption('pdf');
    await filePage.setTargetSize('151', 'MB');
    await filePage.generateBtn.click();
    await expect(filePage.errorBanner).toContainText('150 MB');

    await filePage.disableTargetSize();
    await filePage.pagesInput.fill('0');
    await filePage.generateBtn.click();
    await expect(filePage.errorBanner).toContainText('between 1 and 200');

    await filePage.pagesInput.fill('201');
    await filePage.generateBtn.click();
    await expect(filePage.errorBanner).toContainText('between 1 and 200');

    await filePage.typeSelect.selectOption('xlsx');
    await filePage.sheetsInput.fill('21');
    await filePage.generateBtn.click();
    await expect(filePage.errorBanner).toContainText('between 1 and 20');

    await filePage.sheetsInput.fill('2');
    await filePage.rowsInput.fill('5001');
    await filePage.generateBtn.click();
    await expect(filePage.errorBanner).toContainText('between 1 and 5000');
  });

  test('[Negative] blocks target size smaller than minimum valid PDF size', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const filePage = new MockFilePage(page);
    await studio.goto();
    await studio.openTab('file');

    await filePage.typeSelect.selectOption('pdf');
    await filePage.pagesInput.fill('10');
    await filePage.setTargetSize('1', 'KB');
    await filePage.generateBtn.click();
    await expect(filePage.errorBanner).toContainText('too small');
  });

  test('[Edge] handles 1-page PDF/DOCX, 1x1 Excel, 150.1 MB block, and exact 150 MB PDF download', async ({ page }) => {
    test.setTimeout(120000);
    const studio = new MockStudioPage(page);
    const filePage = new MockFilePage(page);
    await studio.goto();
    await studio.openTab('file');

    // 1 page PDF
    await filePage.typeSelect.selectOption('pdf');
    await filePage.pagesInput.fill('1');
    await filePage.disableTargetSize();
    const pdf1 = await filePage.generateAndDownload();
    await verifyPdfFile((await pdf1.path())!, 1);

    // 1 page DOCX
    await filePage.typeSelect.selectOption('docx');
    await filePage.pagesInput.fill('1');
    const docx1 = await filePage.generateAndDownload();
    await verifyDocxFile((await docx1.path())!, 1);

    // 1 sheet x 1 row XLSX
    await filePage.typeSelect.selectOption('xlsx');
    await filePage.sheetsInput.fill('1');
    await filePage.rowsInput.fill('1');
    const xlsx1 = await filePage.generateAndDownload();
    await verifyExcelFile((await xlsx1.path())!, 1, 1);

    // Boundary 150.1 MB rejected
    await filePage.typeSelect.selectOption('pdf');
    await filePage.pagesInput.fill('1');
    await filePage.setTargetSize('150.1', 'MB');
    await filePage.generateBtn.click();
    await expect(filePage.errorBanner).toContainText('150 MB');

    // Boundary 150 MB PDF accepted & verified via header + exact byte count + EOF trailer
    await filePage.sizePreset150mb.click();
    const maxDl = await filePage.generateAndDownload();
    const maxPath = await maxDl.path();
    const stat = fs.statSync(maxPath!);
    expect(stat.size).toBe(150 * 1024 * 1024);

    const fd = fs.openSync(maxPath!, 'r');
    const head = Buffer.alloc(5);
    const tail = Buffer.alloc(16);
    fs.readSync(fd, head, 0, 5, 0);
    fs.readSync(fd, tail, 0, 16, stat.size - 16);
    fs.closeSync(fd);
    expect(head.toString('ascii')).toBe('%PDF-');
    expect(tail.toString('ascii')).toContain('%%EOF');
    fs.unlinkSync(maxPath!);
  });
});
