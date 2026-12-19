import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { MockDataPage } from '../pages/MockDataPage';
import { MockStudioPage } from '../pages/MockStudioPage';
import { countGraphemes, isValidThaiId } from '../utils/fileVerifiers';

test.describe('Mock Data Generator (Positive, Negative, Edge)', () => {
  test('[Positive] generates Thai personal data with valid Mod 11 ID, phone, and matched address', async ({ page }) => {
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
      expect(rec.paragraph.length).toBe(120);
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

  test('[Positive] enforces exact length in codeUnits and graphemes modes for Thai', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.languageSelect.selectOption('th');
    await dataPage.countInput.fill('1');
    await dataPage.lengthModeSelect.selectOption('exact');
    await dataPage.exactLengthInput.fill('150');
    await dataPage.countModeSelect.selectOption('codeUnits');
    await dataPage.generateBtn.click();

    const cuRec = await dataPage.readRecord(0);
    expect(cuRec.paragraph.length).toBe(150);

    await dataPage.countModeSelect.selectOption('graphemes');
    await dataPage.exactLengthInput.fill('80');
    await dataPage.generateBtn.click();

    const gRec = await dataPage.readRecord(0);
    expect(countGraphemes(gRec.paragraph)).toBe(80);
  });

  test('[Positive] supports range length mode (Min–Max) with wordSafe cut', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.languageSelect.selectOption('en');
    await dataPage.countInput.fill('5');
    await dataPage.lengthModeSelect.selectOption('range');
    await dataPage.minLengthInput.fill('50');
    await dataPage.maxLengthInput.fill('100');
    await dataPage.cutModeSelect.selectOption('wordSafe');
    await dataPage.generateBtn.click();

    for (let i = 0; i < 5; i++) {
      const rec = await dataPage.readRecord(i);
      expect(rec.paragraph.length).toBeGreaterThanOrEqual(50);
      expect(rec.paragraph.length).toBeLessThanOrEqual(100);
    }
  });

  test('[Positive] produces deterministic output with the same seed and exports valid JSON & CSV', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.seedInput.fill('pw-seed-99');
    await dataPage.countInput.fill('3');
    await dataPage.generateBtn.click();
    const firstRun = await dataPage.readRecord(0);

    await dataPage.languageSelect.selectOption('en');
    await dataPage.generateBtn.click();

    await dataPage.languageSelect.selectOption('th');
    await dataPage.seedInput.fill('pw-seed-99');
    await dataPage.generateBtn.click();
    const secondRun = await dataPage.readRecord(0);
    expect(secondRun).toEqual(firstRun);

    const jsonDownload = await dataPage.exportJson();
    const jsonPath = await jsonDownload.path();
    const parsedJson = JSON.parse(fs.readFileSync(jsonPath!, 'utf8'));
    expect(parsedJson).toHaveLength(3);
    expect(isValidThaiId(parsedJson[0].thaiId)).toBe(true);

    const csvDownload = await dataPage.exportCsv();
    const csvPath = await csvDownload.path();
    const csvRaw = fs.readFileSync(csvPath!);
    // Verify UTF-8 BOM (EF BB BF) for clean Thai display in Excel
    expect(csvRaw[0]).toBe(0xef);
    expect(csvRaw[1]).toBe(0xbb);
    expect(csvRaw[2]).toBe(0xbf);
    const lines = csvRaw.toString('utf8').trim().split(/\r?\n/);
    expect(lines).toHaveLength(4); // header + 3 records
  });

  test('[Negative] rejects invalid record counts (0, -5, 1001)', async ({ page }) => {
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

  test('[Edge] supports 1-character paragraph and confirms Thai codeUnits >= graphemes', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

    await dataPage.languageSelect.selectOption('th');
    await dataPage.countInput.fill('1');
    await dataPage.exactLengthInput.fill('1');
    await dataPage.countModeSelect.selectOption('graphemes');
    await dataPage.generateBtn.click();

    const oneChar = await dataPage.readRecord(0);
    expect(countGraphemes(oneChar.paragraph)).toBe(1);
    expect(oneChar.paragraph.trim().length).toBeGreaterThan(0);

    await dataPage.exactLengthInput.fill('300');
    await dataPage.countModeSelect.selectOption('codeUnits');
    await dataPage.generateBtn.click();
    const longThai = await dataPage.readRecord(0);
    expect(longThai.paragraph.length).toBe(300);
    expect(longThai.paragraph.length).toBeGreaterThanOrEqual(countGraphemes(longThai.paragraph));
  });

  test('[Positive] enforces Min–Max length controls for Full Name, Email, and Address', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    await studio.goto();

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
        expect(rec.fullName.length).toBeGreaterThanOrEqual(15);
        expect(rec.fullName.length).toBeLessThanOrEqual(30);
        expect(rec.email.length).toBeGreaterThanOrEqual(15);
        expect(rec.email.length).toBeLessThanOrEqual(35);
        expect(rec.email).toMatch(/^[a-z0-9]+([._-]?[a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/);
        expect(rec.address.length).toBeGreaterThanOrEqual(40);
        expect(rec.address.length).toBeLessThanOrEqual(80);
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
    await dataPage.countInput.fill('3');
    await dataPage.countModeSelect.selectOption('graphemes');

    await dataPage.fullNameLenEnable.check();
    await dataPage.fullNameMinInput.fill('12');
    await dataPage.fullNameMaxInput.fill('12');
    await dataPage.emailLenEnable.check();
    await dataPage.emailMinInput.fill('6');
    await dataPage.emailMaxInput.fill('6');
    await dataPage.addressLenEnable.check();
    await dataPage.addressMinInput.fill('25');
    await dataPage.addressMaxInput.fill('25');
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
});
