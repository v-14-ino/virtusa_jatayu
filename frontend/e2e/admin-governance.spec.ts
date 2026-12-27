import { expect, test } from '@playwright/test';

test('admin workspace renders KPI overview, course filter pills, and audit logs', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('admin@smartlms.local');
  await page.getByLabel(/^Password/i).fill('Admin@123');
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/admin$/);

  const kpiLabels = [
    'Users Total',
    'Trainers (Active / Inactive)',
    'Learners (Active / Inactive)',
    'Courses (Pending / Approved / Rejected)',
    'Courses Visible',
    'Enrollments Total',
  ];
  let visibleCount = 0;
  for (const label of kpiLabels) {
    await expect(page.getByText(label)).toBeVisible();
    visibleCount += 1;
  }
  expect(visibleCount).toBeGreaterThanOrEqual(4);

  await page.getByRole('button', { name: /Courses/i }).first().click();
  await expect(page.getByRole('button', { name: 'All', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pending', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approved', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rejected', exact: true })).toBeVisible();

  await page.getByRole('button', { name: /Audit Logs/i }).click();
  await expect(page.locator('table tbody tr').first()).toBeVisible();
});
