import { expect, test } from '@playwright/test';

test('learner sees AI Assistant after Report, Power BI gap/roadmap, and downloads PDF report', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('alex@example.com');
  await page.getByLabel(/^Password/i).fill('Learner@123');
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/$/);

  const navLinks = page.locator('aside nav a');
  await expect(navLinks.filter({ hasText: 'Report' })).toBeVisible();
  await expect(navLinks.filter({ hasText: 'AI Assistant' })).toBeVisible();
  const labels = await navLinks.allInnerTexts();
  const reportIndex = labels.findIndex((text) => text.includes('Report'));
  const assistantIndex = labels.findIndex((text) => text.includes('AI Assistant'));
  expect(reportIndex).toBeGreaterThanOrEqual(0);
  expect(assistantIndex).toBe(reportIndex + 1);

  await page.goto('/gaps');
  await expect(page.getByText('Power BI').first()).toBeVisible();

  await page.goto('/roadmap');
  await expect(page.getByText('Power BI Fundamentals').first()).toBeVisible();

  await page.goto('/report');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download PDF Report/i }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/smartlms_report_1\.pdf/);
});
