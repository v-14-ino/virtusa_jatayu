import { expect, test } from '@playwright/test';

test('trainer workspace displays header chips, KPI strip, and Alex progress drawer', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('trainer@smartlms.local');
  await page.getByLabel(/^Password/i).fill('Trainer@123');
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/trainer$/);

  await expect(page.getByRole('heading', { name: 'Trainer Workspace' })).toBeVisible();
  await expect(page.getByText(/Data Analytics Trainer/i).first()).toBeVisible();
  await expect(page.getByText(/\d+\s+yrs?\s+experience/i)).toBeVisible();

  await expect(page.getByText('Total Learners')).toBeVisible();
  await expect(page.getByText('Active Learners')).toBeVisible();
  await expect(page.getByText('My Courses').first()).toBeVisible();
  await expect(page.getByText('Approved Qualifications')).toBeVisible();

  const learnerRow = page.getByRole('row', { name: /Alex/i });
  await expect(learnerRow).toBeVisible();
  await learnerRow.getByRole('button', { name: 'View Progress' }).click();

  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText('Data Analyst')).toBeVisible();
  await expect(drawer.getByRole('button', { name: /Download PDF Report/i })).toBeVisible();
});
