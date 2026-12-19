import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { MockImagePage } from '../pages/MockImagePage';
import { MockStudioPage } from '../pages/MockStudioPage';
import {
  parseJpegDimensions,
  parsePngDimensions,
  parseSvgDimensions,
  parseWebpDimensions,
} from '../utils/fileVerifiers';

test.describe('Mock Image Generator (Positive, Negative, Edge)', () => {
  test('[Positive] generates 600x600 images in PNG, JPEG, WebP, and SVG with verified dimensions', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const imgPage = new MockImagePage(page);
    await studio.goto();
    await studio.openTab('image');

    await imgPage.preset600.click();
    await expect(imgPage.widthInput).toHaveValue('600');
    await expect(imgPage.heightInput).toHaveValue('600');
    await imgPage.textInput.fill('ทดสอบ 600x600');

    const formats = ['png', 'jpeg', 'webp', 'svg'] as const;
    for (const fmt of formats) {
      await imgPage.formatSelect.selectOption(fmt);
      const download = await imgPage.generateAndDownload();
      const filePath = await download.path();
      const buf = fs.readFileSync(filePath!);

      const dims =
        fmt === 'png'
          ? parsePngDimensions(buf)
          : fmt === 'jpeg'
            ? parseJpegDimensions(buf)
            : fmt === 'webp'
              ? parseWebpDimensions(buf)
              : parseSvgDimensions(buf.toString('utf8'));

      expect(dims).toEqual({ width: 600, height: 600 });
    }
  });

  test('[Positive] generates exact target file size for PNG, JPEG, WebP (500 KB) and SVG (200 KB)', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const imgPage = new MockImagePage(page);
    await studio.goto();
    await studio.openTab('image');

    await imgPage.preset600.click();
    await imgPage.styleSelect.selectOption('pattern');

    for (const fmt of ['png', 'jpeg', 'webp'] as const) {
      await imgPage.formatSelect.selectOption(fmt);
      await imgPage.setTargetSize('500', 'KB');
      const download = await imgPage.generateAndDownload();
      const filePath = await download.path();
      const buf = fs.readFileSync(filePath!);
      expect(buf.length).toBe(500 * 1024);

      const dims =
        fmt === 'png'
          ? parsePngDimensions(buf)
          : fmt === 'jpeg'
            ? parseJpegDimensions(buf)
            : parseWebpDimensions(buf);
      expect(dims).toEqual({ width: 600, height: 600 });
    }

    await imgPage.formatSelect.selectOption('svg');
    await imgPage.setTargetSize('200', 'KB');
    const svgDl = await imgPage.generateAndDownload();
    const svgBuf = fs.readFileSync((await svgDl.path())!);
    expect(svgBuf.length).toBe(200 * 1024);
    expect(parseSvgDimensions(svgBuf.toString('utf8'))).toEqual({ width: 600, height: 600 });
  });

  test('[Positive] supports resolution presets and preview rendering', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const imgPage = new MockImagePage(page);
    await studio.goto();
    await studio.openTab('image');

    await imgPage.preset1280.click();
    await expect(imgPage.widthInput).toHaveValue('1280');
    await expect(imgPage.heightInput).toHaveValue('720');
    await imgPage.styleSelect.selectOption('avatar');
    await imgPage.textInput.fill('QA');
    await imgPage.previewBtn.click();

    await expect(imgPage.previewImg).toBeVisible();
    await expect(imgPage.infoText).toContainText('1280 × 720 px');
  });

  test('[Negative] blocks target file size over 150 MB (151 MB and 153601 KB)', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const imgPage = new MockImagePage(page);
    await studio.goto();
    await studio.openTab('image');

    await imgPage.setTargetSize('151', 'MB');
    await imgPage.downloadBtn.click();
    await expect(imgPage.errorBanner).toBeVisible();
    await expect(imgPage.errorBanner).toContainText('150 MB');

    await imgPage.setTargetSize('153601', 'KB');
    await imgPage.downloadBtn.click();
    await expect(imgPage.errorBanner).toContainText('150 MB');
  });

  test('[Negative] rejects invalid dimensions and target size smaller than minimum PNG', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const imgPage = new MockImagePage(page);
    await studio.goto();
    await studio.openTab('image');

    await imgPage.widthInput.fill('0');
    await imgPage.downloadBtn.click();
    await expect(imgPage.errorBanner).toContainText('width');

    await imgPage.widthInput.fill('9000');
    await imgPage.downloadBtn.click();
    await expect(imgPage.errorBanner).toContainText('8192');

    await imgPage.preset1920.click();
    await imgPage.formatSelect.selectOption('png');
    await imgPage.setTargetSize('0.1', 'KB');
    await imgPage.downloadBtn.click();
    await expect(imgPage.errorBanner).toContainText('too small');
  });

  test('[Edge] handles 1x1 px, extreme aspect ratio, 150.1 MB block, and exact 150 MB PNG download', async ({ page }) => {
    test.setTimeout(120000);
    const studio = new MockStudioPage(page);
    const imgPage = new MockImagePage(page);
    await studio.goto();
    await studio.openTab('image');

    // 1x1 PNG
    await imgPage.widthInput.fill('1');
    await imgPage.heightInput.fill('1');
    await imgPage.formatSelect.selectOption('png');
    const tinyDl = await imgPage.generateAndDownload();
    const tinyBuf = fs.readFileSync((await tinyDl.path())!);
    expect(parsePngDimensions(tinyBuf)).toEqual({ width: 1, height: 1 });

    // Extreme aspect ratio
    await imgPage.widthInput.fill('1200');
    await imgPage.heightInput.fill('50');
    const wideDl = await imgPage.generateAndDownload();
    const wideBuf = fs.readFileSync((await wideDl.path())!);
    expect(parsePngDimensions(wideBuf)).toEqual({ width: 1200, height: 50 });

    // Boundary 150.1 MB rejected
    await imgPage.preset256.click();
    await imgPage.setTargetSize('150.1', 'MB');
    await imgPage.downloadBtn.click();
    await expect(imgPage.errorBanner).toContainText('150 MB');

    // Boundary 150 MB accepted (exact 157,286,400 bytes)
    await imgPage.sizePreset150mb.click();
    const maxDl = await imgPage.generateAndDownload();
    const maxPath = await maxDl.path();
    const stat = fs.statSync(maxPath!);
    expect(stat.size).toBe(150 * 1024 * 1024);
    fs.unlinkSync(maxPath!);
  });
});
