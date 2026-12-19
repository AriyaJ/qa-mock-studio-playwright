import { Download, Locator, Page } from '@playwright/test';

export class MockFilePage {
  readonly page: Page;
  readonly typeSelect: Locator;
  readonly languageSelect: Locator;
  readonly fileNameInput: Locator;
  readonly pagesInput: Locator;
  readonly pdfContentSelect: Locator;
  readonly sheetsInput: Locator;
  readonly rowsInput: Locator;
  readonly enableSizeCheckbox: Locator;
  readonly sizeValueInput: Locator;
  readonly sizeUnitSelect: Locator;
  readonly sizePreset100kb: Locator;
  readonly sizePreset1mb: Locator;
  readonly sizePreset150mb: Locator;
  readonly generateBtn: Locator;
  readonly infoText: Locator;
  readonly errorBanner: Locator;
  readonly statusBanner: Locator;

  constructor(page: Page) {
    this.page = page;
    this.typeSelect = page.getByTestId('file-type-select');
    this.languageSelect = page.getByTestId('file-language-select');
    this.fileNameInput = page.getByTestId('file-name-input');
    this.pagesInput = page.getByTestId('file-pages-input');
    this.pdfContentSelect = page.getByTestId('file-pdf-content-select');
    this.sheetsInput = page.getByTestId('file-sheets-input');
    this.rowsInput = page.getByTestId('file-rows-input');
    this.enableSizeCheckbox = page.getByTestId('file-enable-size');
    this.sizeValueInput = page.getByTestId('file-size-value');
    this.sizeUnitSelect = page.getByTestId('file-size-unit');
    this.sizePreset100kb = page.getByTestId('file-size-preset-100kb');
    this.sizePreset1mb = page.getByTestId('file-size-preset-1mb');
    this.sizePreset150mb = page.getByTestId('file-size-preset-150mb');
    this.generateBtn = page.getByTestId('btn-generate-file');
    this.infoText = page.getByTestId('file-info');
    this.errorBanner = page.getByTestId('file-error');
    this.statusBanner = page.getByTestId('file-status');
  }

  async setTargetSize(value: string, unit: 'KB' | 'MB'): Promise<void> {
    if (!(await this.enableSizeCheckbox.isChecked())) {
      await this.enableSizeCheckbox.check();
    }
    await this.sizeValueInput.fill(value);
    await this.sizeUnitSelect.selectOption(unit);
  }

  async disableTargetSize(): Promise<void> {
    if (await this.enableSizeCheckbox.isChecked()) {
      await this.enableSizeCheckbox.uncheck();
    }
  }

  async generateAndDownload(): Promise<Download> {
    const downloadPromise = this.page.waitForEvent('download', { timeout: 60000 });
    await this.generateBtn.click();
    return downloadPromise;
  }
}
