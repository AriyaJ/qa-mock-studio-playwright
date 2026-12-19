import { Locator, Page } from '@playwright/test';

export type StudioTab = 'data' | 'image' | 'file';

export class MockStudioPage {
  readonly page: Page;
  readonly tabData: Locator;
  readonly tabImage: Locator;
  readonly tabFile: Locator;
  readonly panelData: Locator;
  readonly panelImage: Locator;
  readonly panelFile: Locator;
  readonly langEnBtn: Locator;
  readonly langThBtn: Locator;
  readonly themeToggleBtn: Locator;

  constructor(page: Page) {
    this.page = page;
    this.tabData = page.getByTestId('tab-mock-data');
    this.tabImage = page.getByTestId('tab-mock-image');
    this.tabFile = page.getByTestId('tab-mock-file');
    this.panelData = page.getByTestId('panel-mock-data');
    this.panelImage = page.getByTestId('panel-mock-image');
    this.panelFile = page.getByTestId('panel-mock-file');
    this.langEnBtn = page.getByTestId('ui-lang-en');
    this.langThBtn = page.getByTestId('ui-lang-th');
    this.themeToggleBtn = page.getByTestId('theme-toggle');
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
    await this.panelData.waitFor({ state: 'visible' });
  }

  async openTab(tab: StudioTab): Promise<void> {
    if (tab === 'data') {
      await this.tabData.click();
      await this.panelData.waitFor({ state: 'visible' });
    } else if (tab === 'image') {
      await this.tabImage.click();
      await this.panelImage.waitFor({ state: 'visible' });
    } else {
      await this.tabFile.click();
      await this.panelFile.waitFor({ state: 'visible' });
    }
  }
}
