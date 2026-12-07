import { expect, test } from '@playwright/test';
import { MINA_HYPOTHESIS, openFresh, trackErrors } from './helpers';

test('full guided demo journey (11 steps) completes within the 90-second budget', async ({ page }) => {
  const errors = trackErrors(page);
  await openFresh(page);
  const t0 = Date.now();

  await page.getByTestId('start-demo').click();
  const bar = page.getByTestId('demo-bar');
  await expect(bar).toBeVisible();
  const title = page.getByTestId('demo-step-title');
  const next = page.getByTestId('demo-next');

  // 1 — complaints recorded as independent cases
  await expect(title).toHaveText('الشكاوى مسجلة كحالات مستقلة');
  await expect(page).toHaveURL(/complaints\?group=MN-112/);
  await expect(page.getByTestId('complaints-table')).toContainText('MN-112');
  // the spotlight dims the platform and leaves the presented part (the complaints table) undimmed
  await expect(page.getByTestId('demo-spotlight')).toHaveAttribute('data-target', 'found');

  // 2 — new complaint arrives from CRM
  await next.click();
  await expect(title).toHaveText('محاكاة ورود شكوى جديدة من CRM');
  await expect(page.getByTestId('intake-form')).toBeVisible();
  await expect(page.getByTestId('demo-spotlight')).toHaveAttribute('data-target', 'found');

  // 3 — analysis runs (staged reveal)
  await next.click();
  await expect(title).toHaveText('بدء التحليل');
  const result = page.getByTestId('intake-result');
  await expect(result).toBeVisible({ timeout: 15_000 });
  await expect(result).toHaveAttribute('data-decision', 'new_issue');

  // 4 — cross-category links + excluded text-similar complaints
  await next.click();
  await expect(title).toHaveText('اكتشاف الارتباط عبر تصنيفات مختلفة');
  await expect(page.getByTestId('hypothesis')).toHaveText(MINA_HYPOTHESIS);
  await expect(page.getByTestId('excluded-similar')).toBeVisible();

  // 5 — the shared operational issue
  await next.click();
  await expect(title).toHaveText('المشكلة التشغيلية المشتركة المحتملة');
  await expect(page).toHaveURL(/#\/issues\/ISS-007/);
  await expect(page.getByTestId('primary-hypothesis')).toContainText(MINA_HYPOTHESIS);

  // 6 — relationship graph
  await next.click();
  await expect(title).toHaveText('خريطة العلاقات');
  await expect(page.getByTestId('relationship-graph').locator('.react-flow__node')).not.toHaveCount(0);

  // 7 — evidence
  await next.click();
  await expect(title).toHaveText('الأدلة التي تبرر الربط');
  await expect(page.getByTestId('evidence-tab')).toBeVisible();
  // supporting (fictional) operational record: bus scheduled 11:00, actual 12:25
  await expect(page.getByTestId('evidence-tab')).toContainText('BUS-0528-112');
  await expect(page.getByTestId('evidence-tab')).toContainText('12:25');

  // 8 — recommendations
  await next.click();
  await expect(title).toHaveText('التوصيات الذكية');
  await expect(page.getByText('التحقق من حالة الحافلات المخصصة للموقع').first()).toBeVisible();

  // 9 — approval (human decision)
  await next.click();
  await expect(title).toHaveText('اعتماد أحد الحلول');
  await expect(page.getByText('معتمدة').first()).toBeVisible();

  // 10 — status updated in the timeline
  await next.click();
  await expect(title).toHaveText('تحديث حالة المشكلة');
  await expect(page.getByTestId('timeline')).toBeVisible();
  await expect(page.getByTestId('timeline')).toContainText('اعتماد');

  // 11 — impact monitoring (simulated)
  await next.click();
  await expect(title).toHaveText('متابعة أثر التدخل (محاكاة)');
  await expect(page).toHaveURL(/monitoring\?issue=ISS-007/);
  await expect(page.getByText('تحت المتابعة').first()).toBeVisible();

  const elapsed = (Date.now() - t0) / 1000;
  test.info().annotations.push({ type: 'demo-seconds', description: elapsed.toFixed(1) });
  expect(elapsed).toBeLessThan(90);
  expect(errors).toEqual([]);
});

test('demo reset restores the seeded state', async ({ page }) => {
  await openFresh(page);
  await page.getByTestId('start-demo').click();
  for (let i = 0; i < 4; i++) await page.getByTestId('demo-next').click();
  await expect(page.getByTestId('demo-step-title')).toHaveText('المشكلة التشغيلية المشتركة المحتملة');
  await page.getByRole('button', { name: 'إعادة ضبط العرض' }).click();
  await page.goto('/#/issues');
  await expect(page.getByTestId('issues-grid')).not.toContainText('ISS-007');
});
