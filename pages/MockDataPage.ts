import { Download, Locator, Page } from '@playwright/test';

export interface RecordView {
  fullName: string;
  phone: string;
  thaiId: string;
  email: string;
  birthDate: string;
  address: string;
  paragraph: string;
  charCountText: string;
}

export class MockDataPage {
  readonly page: Page;
  readonly languageSelect: Locator;
  readonly countInput: Locator;
  readonly prefixToggle: Locator;
  readonly phoneHyphenToggle: Locator;
  readonly idHyphenToggle: Locator;
  readonly fullNameLenEnable: Locator;
  readonly fullNameMinInput: Locator;
  readonly fullNameMaxInput: Locator;
  readonly emailLenEnable: Locator;
  readonly emailMinInput: Locator;
  readonly emailMaxInput: Locator;
  readonly addressLenEnable: Locator;
  readonly addressMinInput: Locator;
  readonly addressMaxInput: Locator;
  readonly dynamicCountToggle: Locator;
  readonly bvaEdgeToggle: Locator;
  readonly lengthModeSelect: Locator;
  readonly exactLengthInput: Locator;
  readonly minLengthInput: Locator;
  readonly maxLengthInput: Locator;
  readonly modeNote: Locator;
  readonly generateBtn: Locator;
  readonly copyJsonBtn: Locator;
  readonly exportJsonBtn: Locator;
  readonly exportCsvBtn: Locator;
  readonly errorBanner: Locator;
  readonly statusBanner: Locator;
  readonly resultsList: Locator;

  constructor(page: Page) {
    this.page = page;
    this.languageSelect = page.getByTestId('data-language-select');
    this.countInput = page.getByTestId('data-count-input');
    this.prefixToggle = page.getByTestId('data-prefix-toggle');
    this.phoneHyphenToggle = page.getByTestId('data-phone-hyphen-toggle');
    this.idHyphenToggle = page.getByTestId('data-id-hyphen-toggle');
    this.fullNameLenEnable = page.getByTestId('fullname-length-enable');
    this.fullNameMinInput = page.getByTestId('fullname-min-length');
    this.fullNameMaxInput = page.getByTestId('fullname-max-length');
    this.emailLenEnable = page.getByTestId('email-length-enable');
    this.emailMinInput = page.getByTestId('email-min-length');
    this.emailMaxInput = page.getByTestId('email-max-length');
    this.addressLenEnable = page.getByTestId('address-length-enable');
    this.addressMinInput = page.getByTestId('address-min-length');
    this.addressMaxInput = page.getByTestId('address-max-length');
    this.dynamicCountToggle = page.getByTestId('field-dynamic-count-toggle');
    this.bvaEdgeToggle = page.getByTestId('field-bva-edge-toggle');
    this.lengthModeSelect = page.getByTestId('paragraph-length-mode');
    this.exactLengthInput = page.getByTestId('paragraph-exact-length');
    this.minLengthInput = page.getByTestId('paragraph-min-length');
    this.maxLengthInput = page.getByTestId('paragraph-max-length');
    this.modeNote = page.getByTestId('paragraph-mode-note');
    this.generateBtn = page.getByTestId('btn-generate-data');
    this.copyJsonBtn = page.getByTestId('btn-copy-json');
    this.exportJsonBtn = page.getByTestId('btn-export-json');
    this.exportCsvBtn = page.getByTestId('btn-export-csv');
    this.errorBanner = page.getByTestId('data-error');
    this.statusBanner = page.getByTestId('data-status');
    this.resultsList = page.getByTestId('data-results-list');
  }

  async readRecord(index = 0): Promise<RecordView> {
    const card = this.page.getByTestId(`data-record-card-${index}`);
    return {
      fullName: (await card.getByTestId('data-record-name').textContent())?.trim() ?? '',
      phone: (await card.getByTestId('data-record-phone').textContent())?.trim() ?? '',
      thaiId: (await card.getByTestId('data-record-thai-id').textContent())?.trim() ?? '',
      email: (await card.getByTestId('data-record-email').textContent())?.trim() ?? '',
      birthDate: (await card.getByTestId('data-record-birthdate').textContent())?.trim() ?? '',
      address: (await card.getByTestId('data-record-address').textContent())?.trim() ?? '',
      paragraph: (await card.getByTestId('data-record-paragraph').textContent()) ?? '',
      charCountText: (await card.getByTestId('data-record-char-count').textContent())?.trim() ?? '',
    };
  }

  async recordCount(): Promise<number> {
    return this.resultsList.locator('[data-testid^="data-record-card-"]').count();
  }

  async exportJson(): Promise<Download> {
    const downloadPromise = this.page.waitForEvent('download');
    await this.exportJsonBtn.click();
    return downloadPromise;
  }

  async exportCsv(): Promise<Download> {
    const downloadPromise = this.page.waitForEvent('download');
    await this.exportCsvBtn.click();
    return downloadPromise;
  }
}
