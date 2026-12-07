import { expect, test } from '@playwright/test';
import { openFresh } from './helpers';

/**
 * Captures the documentation screenshots into docs/screenshots (2x scale).
 * Run with: npm run build && npm run screenshots
 */
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

const shot = (name: string) => ({ path: `docs/screenshots/${name}.png`, fullPage: false, animations: 'disabled' as const });

test('documentation screenshots', async ({ page }) => {
  test.setTimeout(180_000);
  await openFresh(page, '/');
  await page.waitForTimeout(800);
  await page.screenshot(shot('01-overview'));

  await page.goto('/#/complaints?group=MN-112');
  await expect(page.getByTestId('complaints-table')).toBeVisible();
  await page.screenshot(shot('02-complaints-before-wasl'));

  // new complaint analysis (Mina scenario)
  await page.getByRole('button', { name: 'محاكاة ورود شكوى جديدة من CRM' }).click();
  await page.getByRole('button', { name: /سيناريو منى/ }).click();
  await page.screenshot(shot('03-new-complaint-form'));
  await page.getByTestId('intake-submit').click();
  await expect(page.getByTestId('intake-result')).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(400);
  await page.screenshot(shot('04-analysis-result'));
  await page.keyboard.press('Escape');

  await page.goto('/#/issues/ISS-007');
  await expect(page.getByTestId('primary-hypothesis')).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot(shot('05-issue-detail'));

  await page.goto('/#/issues/ISS-007?tab=evidence');
  await expect(page.getByTestId('evidence-tab')).toBeVisible();
  await page.screenshot(shot('06-evidence'));

  await page.goto('/#/graph?issue=ISS-007');
  await expect(page.getByTestId('relationship-graph').locator('.react-flow__node').first()).toBeVisible();
  await page.waitForTimeout(1000);
  await page.screenshot(shot('07-relationship-graph'));

  await page.goto('/#/recommendations?issue=ISS-007');
  await expect(page.getByTestId('approve').first()).toBeVisible();
  await page.screenshot(shot('08-recommendations'));
  await page.getByTestId('approve').first().click();
  await page.getByTestId('start').first().click();
  await page.getByTestId('complete').first().click();

  await page.goto('/#/monitoring?issue=ISS-007');
  await page.reload(); // clears transient toasts; state persists in localStorage
  await expect(page.getByText('تحت المتابعة').first()).toBeVisible();
  await page.waitForTimeout(800);
  await page.screenshot(shot('09-monitoring'));

  await page.goto('/#/map');
  await expect(page.getByTestId('ops-map')).toBeVisible();
  await page.screenshot(shot('10-operational-map'));

  await page.goto('/#/reports');
  await expect(page.getByTestId('eval-table')).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot(shot('11-reports'));

  await page.goto('/#/about');
  await page.screenshot(shot('12-about'));
});
