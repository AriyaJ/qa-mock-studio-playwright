import { expect, test } from '@playwright/test';
import { MockDataPage } from '../pages/MockDataPage';
import { MockFilePage } from '../pages/MockFilePage';
import { MockImagePage } from '../pages/MockImagePage';
import { MockStudioPage } from '../pages/MockStudioPage';

test.describe('Navigation, UI Language & Theme Controls', () => {
  test('[Edge] displays only active tab panel and preserves state across rapid tab switches', async ({ page }) => {
    const studio = new MockStudioPage(page);
    const dataPage = new MockDataPage(page);
    const imgPage = new MockImagePage(page);
    const filePage = new MockFilePage(page);

    await studio.goto();
    await expect(studio.panelData).toBeVisible();
    await expect(studio.panelImage).toBeHidden();
    await expect(studio.panelFile).toBeHidden();

    // Mutate Tab 1
    await dataPage.countInput.fill('7');

    // Switch to Tab 2 & mutate
    await studio.openTab('image');
    await expect(studio.panelData).toBeHidden();
    await expect(studio.panelImage).toBeVisible();
    await expect(studio.panelFile).toBeHidden();
    await imgPage.widthInput.fill('800');
    await imgPage.textInput.fill('Persisted Banner');

    // Switch to Tab 3 & mutate
    await studio.openTab('file');
    await expect(studio.panelData).toBeHidden();
    await expect(studio.panelImage).toBeHidden();
    await expect(studio.panelFile).toBeVisible();
    await filePage.fileNameInput.fill('persisted-doc');
    await filePage.pagesInput.fill('5');

    // Rapid switches back across tabs and verify all values remain intact
    await studio.openTab('data');
    await expect(dataPage.countInput).toHaveValue('7');

    await studio.openTab('image');
    await expect(imgPage.widthInput).toHaveValue('800');
    await expect(imgPage.textInput).toHaveValue('Persisted Banner');

    await studio.openTab('file');
    await expect(filePage.fileNameInput).toHaveValue('persisted-doc');
    await expect(filePage.pagesInput).toHaveValue('5');
  });

  test('[Positive] switches UI language between EN and Thai across all tabs and persists across reload', async ({ page }) => {
    const studio = new MockStudioPage(page);
    await studio.goto();

    await expect(studio.tabData).toContainText('Mock Data');
    await studio.langThBtn.click();

    await expect(studio.tabData).toContainText('ข้อมูลจำลอง');
    await expect(studio.tabImage).toContainText('สร้างรูปภาพ');
    await expect(studio.tabFile).toContainText('สร้างเอกสาร');
    await expect(page.getByTestId('data-heading')).toContainText('สร้างข้อมูลส่วนบุคคล');

    await studio.openTab('image');
    await expect(page.getByTestId('image-heading')).toContainText('สร้างรูปภาพจำลอง');

    await studio.openTab('file');
    await expect(page.getByTestId('file-heading')).toContainText('สร้างเอกสารจำลอง');

    await page.reload();
    await expect(studio.tabData).toContainText('ข้อมูลจำลอง');
    await expect(page.locator('html')).toHaveAttribute('lang', 'th');

    await studio.langEnBtn.click();
    await expect(studio.tabData).toContainText('Mock Data');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('[Positive] toggles Light and Dark theme and persists across reload', async ({ page }) => {
    const studio = new MockStudioPage(page);
    await studio.goto();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const lightBg = await page.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor);

    await studio.themeToggleBtn.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const darkBg = await page.locator('body').evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(darkBg).not.toBe(lightBg);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await studio.themeToggleBtn.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});
