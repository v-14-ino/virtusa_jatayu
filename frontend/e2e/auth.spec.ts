import { expect, test, type Page } from '@playwright/test';

async function loginAs(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/^Password/i).fill(password);
  await page.locator('form button[type="submit"]').click();
}

test('unauthenticated user is redirected to /login', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('button', { name: 'Sign In' }).first()).toBeVisible();
});

test('learner login redirects to / and shows sidebar', async ({ page }) => {
  await loginAs(page, 'alex@example.com', 'Learner@123');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('aside').getByRole('link', { name: /Profile/i })).toBeVisible();
  await expect(page.locator('aside').getByRole('link', { name: /Report/i })).toBeVisible();
});

test('logout returns to /login', async ({ page }) => {
  await loginAs(page, 'alex@example.com', 'Learner@123');
  await expect(page).toHaveURL(/\/$/);
  await page.locator('aside').getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('trainer login redirects to /trainer', async ({ page }) => {
  await loginAs(page, 'trainer@smartlms.local', 'Trainer@123');
  await expect(page).toHaveURL(/\/trainer$/);
  await expect(page.getByRole('heading', { name: 'Trainer Workspace' })).toBeVisible();
});

test('admin login redirects to /admin', async ({ page }) => {
  await loginAs(page, 'admin@smartlms.local', 'Admin@123');
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: /Admin Workspace/i })).toBeVisible();
});
