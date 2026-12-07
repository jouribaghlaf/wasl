import { expect, test } from '@playwright/test';
import { MINA_HYPOTHESIS, openFresh } from './helpers';

test.describe('new complaint analysis (manual flow)', () => {
  test('Mina complaint creates a cross-category shared issue with the expected hypothesis', async ({ page }) => {
    await openFresh(page, '/');
    await page.getByRole('button', { name: 'محاكاة ورود شكوى جديدة من CRM' }).click();
    await page.getByRole('button', { name: /سيناريو منى/ }).click();
    await page.getByTestId('intake-submit').click();
    await expect(page.getByTestId('intake-analyzing')).toBeVisible();
    const result = page.getByTestId('intake-result');
    await expect(result).toBeVisible({ timeout: 15_000 });
    await expect(result).toHaveAttribute('data-decision', 'new_issue');
    await expect(page.getByTestId('hypothesis')).toHaveText(MINA_HYPOTHESIS);
    // the text-similar complaint from another context must not be linked
    await expect(page.getByTestId('excluded-similar')).toBeVisible();
  });

  test('ambiguous complaint is routed to human review, not auto-linked', async ({ page }) => {
    await openFresh(page, '/');
    await page.getByRole('button', { name: 'محاكاة ورود شكوى جديدة من CRM' }).click();
    await page.getByRole('button', { name: /غامضة/ }).click();
    await page.getByTestId('intake-submit').click();
    const result = page.getByTestId('intake-result');
    await expect(result).toBeVisible({ timeout: 15_000 });
    await expect(result).not.toHaveAttribute('data-decision', 'new_issue');
    await expect(result).not.toHaveAttribute('data-decision', 'attach');
  });

  test('form validation blocks an empty complaint', async ({ page }) => {
    await openFresh(page, '/');
    await page.getByRole('button', { name: 'محاكاة ورود شكوى جديدة من CRM' }).click();
    await page.getByTestId('intake-submit').click();
    await expect(page.getByTestId('intake-form')).toBeVisible();
    await expect(page.getByTestId('intake-analyzing')).toHaveCount(0);
  });
});
