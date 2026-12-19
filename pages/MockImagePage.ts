import { Download, Locator, Page } from '@playwright/test';

export class MockImagePage {
  readonly page: Page;
  readonly widthInput: Locator;
  readonly heightInput: Locator;
  readonly preset256: Locator;
  readonly preset600: Locator;
  readonly preset1280: Locator;
  readonly preset1920: Locator;
  readonly formatSelect: Locator;
  readonly styleSelect: Locator;
  readonly textInput: Locator;
  readonly enableSizeCheckbox: Locator;
  readonly sizeValueInput: Locator;
  readonly sizeUnitSelect: Locator;
  readonly sizePreset500kb: Locator;
  readonly sizePreset1mb: Locator;
  readonly sizePreset150mb: Locator;
  readonly previewBtn: Locator;
  readonly downloadBtn: Locator;
  readonly previewImg: Locator;
  readonly infoText: Locator;
  readonly errorBanner: Locator;
  readonly statusBanner: Locator;

  constructor(page: Page) {
    this.page = page;
    this.widthInput = page.getByTestId('img-width-input');
    this.heightInput = page.getByTestId('img-height-input');
    this.preset256 = page.getByTestId('img-preset-256');
    this.preset600 = page.getByTestId('img-preset-600');
    this.preset1280 = page.getByTestId('img-preset-1280');
    this.preset1920 = page.getByTestId('img-preset-1920');
    this.formatSelect = page.getByTestId('img-format-select');
    this.styleSelect = page.getByTestId('img-style-select');
    this.textInput = page.getByTestId('img-text-input');
    this.enableSizeCheckbox = page.getByTestId('img-enable-size');
    this.sizeValueInput = page.getByTestId('img-size-value');
    this.sizeUnitSelect = page.getByTestId('img-size-unit');
    this.sizePreset500kb = page.getByTestId('img-size-preset-500kb');
    this.sizePreset1mb = page.getByTestId('img-size-preset-1mb');
    this.sizePreset150mb = page.getByTestId('img-size-preset-150mb');
    this.previewBtn = page.getByTestId('btn-preview-image');
    this.downloadBtn = page.getByTestId('btn-download-image');
    this.previewImg = page.getByTestId('img-preview');
    this.infoText = page.getByTestId('img-info');
    this.errorBanner = page.getByTestId('img-error');
    this.statusBanner = page.getByTestId('img-status');
  }

  async setTargetSize(value: string, unit: 'KB' | 'MB'): Promise<void> {
    if (!(await this.enableSizeCheckbox.isChecked())) {
      await this.enableSizeCheckbox.check();
    }
    await this.sizeValueInput.fill(value);
    await this.sizeUnitSelect.selectOption(unit);
  }

  async generateAndDownload(): Promise<Download> {
    const downloadPromise = this.page.waitForEvent('download', { timeout: 60000 });
    await this.downloadBtn.click();
    return downloadPromise;
  }
}
