import { expect, test } from '@playwright/test';
import { openFresh, trackErrors } from './helpers';

const PAGES: [string, string][] = [
  ['نظرة عامة', 'نظرة عامة تشغيلية'],
  ['إدارة الشكاوى', 'إدارة الشكاوى'],
  ['المشكلات التشغيلية المكتشفة', 'المشكلات التشغيلية المكتشفة'],
  ['خريطة العلاقات', 'خريطة العلاقات بين الشكاوى'],
  ['الخريطة التشغيلية', 'الخريطة التشغيلية'],
  ['التوصيات الذكية', 'التوصيات الذكية'],
  ['متابعة المعالجة', 'متابعة المعالجة وقياس الأثر'],
  ['التقارير ومؤشرات الأداء', 'التقارير ومؤشرات الأداء'],
  ['الإعدادات والتكامل', 'الإعدادات والتكامل'],
];

test('document is Arabic RTL and every sidebar page renders without errors', async ({ page }) => {
  const errors = trackErrors(page);
  await openFresh(page);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  const nav = page.getByRole('navigation');
  for (const [link, heading] of PAGES) {
    await nav.getByRole('link', { name: new RegExp(`^${link}`) }).click();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  }
  await page.getByRole('link', { name: 'عن وَصْل' }).click();
  await expect(page.getByTestId('team')).toContainText('جوري ماجد بغلف');
  expect(errors).toEqual([]);
});

test('reports separate initial targets from measured engine metrics', async ({ page }) => {
  await openFresh(page, '/reports');
  await expect(page.getByText('المستهدفات الأولية للمشروع')).toBeVisible();
  await expect(page.getByTestId('targets')).toContainText('50%');
  await expect(page.getByTestId('eval-table')).toContainText('Precision');
});

test('role restrictions: a call-centre agent cannot approve recommendations', async ({ page }) => {
  await openFresh(page, '/recommendations?issue=ISS-006');
  await expect(page.getByTestId('approve').first()).toBeEnabled();
  await page.getByTestId('profile').click();
  await page.getByRole('button', { name: /موظف خدمات المستفيدين/ }).click();
  await expect(page.getByTestId('approve').first()).toBeDisabled();
});

test('global search finds a complaint by id', async ({ page }) => {
  await openFresh(page);
  await page.getByLabel('البحث العام').fill('CRM-26-0001');
  const results = page.getByTestId('search-results');
  await expect(results).toContainText('CRM-26-0001');
  await results.getByRole('button').first().click();
  await expect(page).toHaveURL(/complaints\?open=CRM-26-0001/);
});
