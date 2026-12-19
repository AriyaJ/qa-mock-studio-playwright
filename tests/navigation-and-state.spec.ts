import { expect, test } from '@playwright/test';
import { MockDataPage } from '../pages/MockDataPage';
import { MockFilePage } from '../pages/MockFilePage';
import { MockImagePage } from '../pages/MockImagePage';
import { MockStudioPage } from '../pages/MockStudioPage';

test.describe('Navigation & Tab Isolation (Edge Cases)', () => {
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
    await dataPage.seedInput.fill('persist-seed-42');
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
    await expect(dataPage.seedInput).toHaveValue('persist-seed-42');
    await expect(dataPage.countInput).toHaveValue('7');

    await studio.openTab('image');
    await expect(imgPage.widthInput).toHaveValue('800');
    await expect(imgPage.textInput).toHaveValue('Persisted Banner');

    await studio.openTab('file');
    await expect(filePage.fileNameInput).toHaveValue('persisted-doc');
    await expect(filePage.pagesInput).toHaveValue('5');
  });
});
