import { expect, type Page } from '@playwright/test';

export const MINA_HYPOTHESIS = 'خلل محتمل في تنظيم حركة النقل تسبب في تأخر الوصول إلى السكن والإعاشة وزيادة مدة انتظار الحجاج.';

/** Fresh app with seeded state (clears persisted demo state). */
export async function openFresh(page: Page, path = '/') {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto(`/#${path}`);
  await expect(page.locator('main')).toBeVisible();
}

/** Collects uncaught page errors and console errors (ignoring the optional API health probe). */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/Failed to load resource/.test(t)) return; // /api/health is optional when no server runs
    errors.push(t);
  });
  return errors;
}
