import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { MockDataPage } from '../pages/MockDataPage';
import { MockStudioPage } from '../pages/MockStudioPage';
import { countGraphemes, isValidThaiId } from '../utils/fileVerifiers';

test.describe('Mock Data Generator (Positive, Negative, Edge)', () => {
  test('[Positive] removes Random Seed, Code Units, and Strict Cutting controls', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await expect(page.getByTestId('data-seed-input')).toHaveCount(0);
    await expect(page.getByTestId('paragraph-count-mode')).toHaveCount(0);
    await expect(page.getByTestId('paragraph-cut-mode')).toHaveCount(0);
    await expect(dataPage.modeNote).toBeVisible();
  });

  test('[Positive] generates Thai personal data with valid Mod 11 ID, phone, address, and exact visible chars', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.languageSelect.selectOption('th');
    await dataPage.countInput.fill('3');
    await dataPage.exactLengthInput.fill('120');
    await dataPage.generateBtn.click();

    await expect(dataPage.statusBanner).toContainText('Generated 3 records');
    expect(await dataPage.recordCount()).toBe(3);

    for (let i = 0; i < 3; i++) {
      const rec = await dataPage.readRecord(i);
      expect(rec.fullName).toMatch(/[\u0E00-\u0E7F]/);
      expect(rec.phone).toMatch(/^0[689]\d{8}$/);
      expect(isValidThaiId(rec.thaiId)).toBe(true);
      expect(rec.address).toMatch(/\d{5}$/);
      expect(rec.email).toContain('@');
      expect(rec.birthDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(countGraphemes(rec.paragraph)).toBe(120);
      expect(rec.charCountText).toContain('120');
    }
  });

  test('[Positive] generates English and Mixed records with hyphen formatting', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.languageSelect.selectOption('en');
    await dataPage.countInput.fill('2');
    await dataPage.phoneHyphenToggle.check();
    await dataPage.idHyphenToggle.check();
    await dataPage.generateBtn.click();

    const enRec = await dataPage.readRecord(0);
    expect(enRec.fullName).toMatch(/^[A-Za-z.\s]+$/);
    expect(enRec.phone).toMatch(/^0[689]\d-\d{3}-\d{4}$/);
    expect(enRec.thaiId).toMatch(/^[1-8]-\d{4}-\d{5}-\d{2}-\d$/);
    expect(isValidThaiId(enRec.thaiId)).toBe(true);

    await dataPage.languageSelect.selectOption('mixed');
    await dataPage.countInput.fill('4');
    await dataPage.generateBtn.click();
    const rec0 = await dataPage.readRecord(0);
    const rec1 = await dataPage.readRecord(1);
    expect(rec0.fullName).toMatch(/[\u0E00-\u0E7F]/);
    expect(rec1.fullName).toMatch(/^[A-Za-z.\s]+$/);
  });

  test('[Positive] enforces range length mode (Min–Max) using visible chars & Word-Safe cut', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.languageSelect.selectOption('th');
    await dataPage.countInput.fill('5');
    await dataPage.lengthModeSelect.selectOption('range');
    await dataPage.minLengthInput.fill('50');
    await dataPage.maxLengthInput.fill('100');
    await dataPage.generateBtn.click();

    for (let i = 0; i < 5; i++) {
      const rec = await dataPage.readRecord(i);
      const len = countGraphemes(rec.paragraph);
      expect(len).toBeGreaterThanOrEqual(50);
      expect(len).toBeLessThanOrEqual(100);
    }
  });

  test('[Positive] exports valid JSON and CSV (UTF-8 BOM) with ParagraphLength', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.countInput.fill('3');
    await dataPage.generateBtn.click();

    const jsonDownload = await dataPage.exportJson();
    const jsonPath = await jsonDownload.path();
    const parsedJson = JSON.parse(fs.readFileSync(jsonPath!, 'utf8'));
    expect(parsedJson).toHaveLength(3);
    expect(isValidThaiId(parsedJson[0].thaiId)).toBe(true);
    expect(typeof parsedJson[0].paragraphLength).toBe('number');

    const csvDownload = await dataPage.exportCsv();
    const csvPath = await csvDownload.path();
    const csvRaw = fs.readFileSync(csvPath!);
    expect(csvRaw[0]).toBe(0xef);
    expect(csvRaw[1]).toBe(0xbb);
    expect(csvRaw[2]).toBe(0xbf);
    const lines = csvRaw.toString('utf8').trim().split(/\r?\n/);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('ParagraphLength');
  });

  test('[Negative] rejects invalid record counts (0, -5, 1001, abc)', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    for (const bad of ['0', '-5', '1001', 'abc']) {
      await dataPage.countInput.fill(bad);
      await dataPage.generateBtn.click();
      await expect(dataPage.errorBanner).toBeVisible();
      await expect(dataPage.errorBanner).toContainText('between 1 and 1000');
    }
  });

  test('[Negative] rejects invalid paragraph lengths and Min > Max range', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.exactLengthInput.fill('0');
    await dataPage.generateBtn.click();
    await expect(dataPage.errorBanner).toContainText('between 1 and 50,000');

    await dataPage.exactLengthInput.fill('50001');
    await dataPage.generateBtn.click();
    await expect(dataPage.errorBanner).toContainText('between 1 and 50,000');

    await dataPage.lengthModeSelect.selectOption('range');
    await dataPage.minLengthInput.fill('200');
    await dataPage.maxLengthInput.fill('100');
    await dataPage.generateBtn.click();
    await expect(dataPage.errorBanner).toContainText('cannot be greater than maximum');
  });

  test('[Edge] supports 1 visible Thai character paragraph', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.languageSelect.selectOption('th');
    await dataPage.countInput.fill('1');
    await dataPage.exactLengthInput.fill('1');
    await dataPage.generateBtn.click();

    const oneChar = await dataPage.readRecord(0);
    expect(countGraphemes(oneChar.paragraph)).toBe(1);
    expect(oneChar.paragraph.trim().length).toBeGreaterThan(0);
  });

  test('[Positive] enforces Min–Max length controls for Full Name, Email, and Address', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.bvaEdgeToggle.uncheck();
    await dataPage.fullNameLenEnable.check();
    await dataPage.fullNameMinInput.fill('15');
    await dataPage.fullNameMaxInput.fill('30');
    await dataPage.emailLenEnable.check();
    await dataPage.emailMinInput.fill('15');
    await dataPage.emailMaxInput.fill('35');
    await dataPage.addressLenEnable.check();
    await dataPage.addressMinInput.fill('40');
    await dataPage.addressMaxInput.fill('80');

    for (const lang of ['th', 'en'] as const) {
      await dataPage.languageSelect.selectOption(lang);
      await dataPage.countInput.fill('5');
      await dataPage.generateBtn.click();

      for (let i = 0; i < 5; i++) {
        const rec = await dataPage.readRecord(i);
        expect(countGraphemes(rec.fullName)).toBeGreaterThanOrEqual(15);
        expect(countGraphemes(rec.fullName)).toBeLessThanOrEqual(30);
        expect(rec.email.length).toBeGreaterThanOrEqual(15);
        expect(rec.email.length).toBeLessThanOrEqual(35);
        expect(rec.email).toMatch(/^[a-z0-9]+([._-]?[a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/);
        expect(countGraphemes(rec.address)).toBeGreaterThanOrEqual(40);
        expect(countGraphemes(rec.address)).toBeLessThanOrEqual(80);
      }
    }
  });

  test('[Negative] rejects invalid Field Length Controls bounds and Min > Max', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.fullNameLenEnable.check();
    await dataPage.fullNameMinInput.fill('40');
    await dataPage.fullNameMaxInput.fill('10');
    await dataPage.generateBtn.click();
    await expect(dataPage.errorBanner).toContainText('Full Name minimum length cannot be greater than maximum');

    await dataPage.fullNameMinInput.fill('5');
    await dataPage.fullNameMaxInput.fill('501');
    await dataPage.generateBtn.click();
    await expect(dataPage.errorBanner).toContainText('between 2 and 500');
    await dataPage.fullNameLenEnable.uncheck();

    await dataPage.emailLenEnable.check();
    await dataPage.emailMinInput.fill('5');
    await dataPage.emailMaxInput.fill('40');
    await dataPage.generateBtn.click();
    await expect(dataPage.errorBanner).toContainText('Email minimum length must be an integer between 6 and 254');
    await dataPage.emailLenEnable.uncheck();

    await dataPage.addressLenEnable.check();
    await dataPage.addressMinInput.fill('20');
    await dataPage.addressMaxInput.fill('1001');
    await dataPage.generateBtn.click();
    await expect(dataPage.errorBanner).toContainText('Address maximum length must be an integer between 5 and 1000');
  });

  test('[Edge] enforces exact min === max for Full Name, Email (6 and 120), and Address with Thai graphemes', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.languageSelect.selectOption('th');
    await dataPage.bvaEdgeToggle.uncheck();

    await dataPage.fullNameLenEnable.check();
    await dataPage.fullNameMinInput.fill('12');
    await dataPage.fullNameMaxInput.fill('12');
    await dataPage.emailLenEnable.check();
    await dataPage.emailMinInput.fill('6');
    await dataPage.emailMaxInput.fill('6');
    await dataPage.addressLenEnable.check();
    await dataPage.addressMinInput.fill('25');
    await dataPage.addressMaxInput.fill('25');
    await dataPage.countInput.fill('3');
    await dataPage.generateBtn.click();

    for (let i = 0; i < 3; i++) {
      const rec = await dataPage.readRecord(i);
      expect(countGraphemes(rec.fullName)).toBe(12);
      expect(rec.email.length).toBe(6);
      expect(rec.email).toMatch(/^[a-z0-9]@[a-z0-9]\.[a-z]{2}$/);
      expect(countGraphemes(rec.address)).toBe(25);
    }

    await dataPage.emailMinInput.fill('120');
    await dataPage.emailMaxInput.fill('120');
    await dataPage.generateBtn.click();
    const longRec = await dataPage.readRecord(0);
    expect(longRec.email.length).toBe(120);
    expect(longRec.email.split('@')[0].length).toBeLessThanOrEqual(64);
    expect(longRec.email).toMatch(/^[a-z0-9]+([._-]?[a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/);
  });

  test('[Positive] generates BVA Min-1 and Max+1 at #1 and #2 with dynamic count and full-range coverage', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.languageSelect.selectOption('th');
    await dataPage.fullNameLenEnable.check();
    await dataPage.fullNameMinInput.fill('6');
    await dataPage.fullNameMaxInput.fill('8');

    // Dynamic count auto-adjusts to 5 (2 BVA + 3 range: 6, 7, 8)
    await expect(dataPage.countInput).toHaveValue('5');
    await dataPage.generateBtn.click();

    expect(await dataPage.recordCount()).toBe(5);
    const lengths: number[] = [];
    for (let i = 0; i < 5; i++) {
      const rec = await dataPage.readRecord(i);
      lengths.push(countGraphemes(rec.fullName));
    }
    expect(lengths).toEqual([5, 9, 6, 7, 8]);
    await expect(page.getByTestId('data-record-card-0').getByTestId('data-record-bva-badge')).toContainText('Min−1');
    await expect(page.getByTestId('data-record-card-1').getByTestId('data-record-bva-badge')).toContainText('Max+1');

    // Disabling BVA auto-adjusts count to 3 (exact non-duplicate coverage: 6, 7, 8)
    await dataPage.bvaEdgeToggle.uncheck();
    await expect(dataPage.countInput).toHaveValue('3');
    await dataPage.generateBtn.click();
    const rangeOnly: number[] = [];
    for (let i = 0; i < 3; i++) {
      rangeOnly.push(countGraphemes((await dataPage.readRecord(i)).fullName));
    }
    expect(rangeOnly).toEqual([6, 7, 8]);
  });

  test('[Edge] auto-adjusts wide range 2–50 with BVA to 51 records covering every boundary and value', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.fullNameLenEnable.check();
    await dataPage.fullNameMinInput.fill('2');
    await dataPage.fullNameMaxInput.fill('50');
    await expect(dataPage.countInput).toHaveValue('51');
    await dataPage.generateBtn.click();

    expect(await dataPage.recordCount()).toBe(51);
    expect(countGraphemes((await dataPage.readRecord(0)).fullName)).toBe(1);
    expect(countGraphemes((await dataPage.readRecord(1)).fullName)).toBe(51);
    expect(countGraphemes((await dataPage.readRecord(2)).fullName)).toBe(2);
    expect(countGraphemes((await dataPage.readRecord(50)).fullName)).toBe(50);
  });

  test('[Positive] aligns Length Mode select and Exact Chars input horizontally in EN and TH', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    for (const langBtn of [studio.langEnBtn, studio.langThBtn]) {
      await langBtn.click();
      await dataPage.lengthModeSelect.selectOption('exact');
      const modeBox = await dataPage.lengthModeSelect.boundingBox();
      const exactBox = await dataPage.exactLengthInput.boundingBox();
      expect(modeBox).not.toBeNull();
      expect(exactBox).not.toBeNull();
      expect(Math.abs(modeBox!.y - exactBox!.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(modeBox!.height - exactBox!.height)).toBeLessThanOrEqual(1);
    }
    await studio.langEnBtn.click();
  });

  test('[Positive] displays equal-size 3-column BVA layout matching left card height with scrollbars and #1 numbering', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await page.setViewportSize({ width: 1920, height: 1080 });
    await studio.goto();

    await dataPage.fullNameLenEnable.check();
    await dataPage.fullNameMinInput.fill('20');
    await dataPage.fullNameMaxInput.fill('50');
    await dataPage.generateBtn.click();

    const inRangeSection = page.getByTestId('data-inrange-section');
    const bvaSection = page.getByTestId('data-bva-section');
    await expect(inRangeSection).toBeVisible();
    await expect(bvaSection).toBeVisible();

    const leftBox = await page.getByTestId('panel-mock-data').locator('.config-card').boundingBox();
    const midBox = await inRangeSection.boundingBox();
    const rightBox = await bvaSection.boundingBox();
    expect(leftBox).not.toBeNull();
    expect(midBox).not.toBeNull();
    expect(rightBox).not.toBeNull();

    expect(leftBox!.x).toBeLessThan(midBox!.x);
    expect(midBox!.x).toBeLessThan(rightBox!.x);
    expect(Math.abs(leftBox!.width - midBox!.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(midBox!.width - rightBox!.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(leftBox!.height - midBox!.height)).toBeLessThanOrEqual(1);
    expect(Math.abs(leftBox!.height - rightBox!.height)).toBeLessThanOrEqual(1);
    expect(Math.abs(leftBox!.y - midBox!.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(leftBox!.y - rightBox!.y)).toBeLessThanOrEqual(1);

    const midScroll = await inRangeSection.locator('.records-list').evaluate((el) => ({
      overflowY: getComputedStyle(el).overflowY,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));
    const rightScroll = await bvaSection.locator('.records-list').evaluate((el) => ({
      overflowY: getComputedStyle(el).overflowY,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));
    expect(midScroll.overflowY).toBe('auto');
    expect(midScroll.scrollHeight).toBeGreaterThan(midScroll.clientHeight);
    expect(rightScroll.overflowY).toBe('auto');
    expect(rightScroll.scrollHeight).toBeGreaterThan(rightScroll.clientHeight);

    await expect(inRangeSection.locator('.record-index').nth(0)).toHaveText('#1');
    await expect(inRangeSection.locator('.record-index').nth(1)).toHaveText('#2');
    await expect(bvaSection.locator('.record-index').nth(0)).toHaveText('#1');
    await expect(bvaSection.locator('.record-index').nth(1)).toHaveText('#2');
  });
});
