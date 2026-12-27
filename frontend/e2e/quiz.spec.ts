import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

test.afterAll(() => {
  try {
    execFileSync(
      'docker',
      [
        'compose',
        '-f',
        '../docker-compose.yml',
        'exec',
        '-T',
        'db',
        'psql',
        '-U',
        'lms_user',
        '-d',
        'smart_lms',
        '-c',
        "DELETE FROM assessment_attempts WHERE learner_id=1; UPDATE enrollments SET assessment_score=85 WHERE learner_id=1 AND course_id=1; DELETE FROM audit_logs WHERE id > 35 AND action IN ('quiz.passed', 'quiz.failed');",
      ],
      { stdio: 'ignore' }
    );
  } catch {
    // Cleanup failures must not mask test outcomes.
  }
});

test('learner passes Statistics quiz and skill stays verified', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('alex@example.com');
  await page.getByLabel(/^Password/i).fill('Learner@123');
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto('/report');
  const statsRow = page.getByRole('row', {
    name: /Statistics for Data Analysis/i,
  });
  await expect(statsRow).toBeVisible();
  await statsRow.getByRole('button', { name: 'Take Quiz' }).click();

  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText(/Pass threshold:\s*\d+%/i)).toBeVisible();
  await expect(drawer.getByRole('radiogroup')).toHaveCount(3);

  await drawer.getByRole('radio', { name: 'median' }).check();
  await drawer
    .getByRole('radio', { name: 'statistical significance against the null' })
    .check();
  await drawer.getByRole('radio', { name: 'spread around the mean' }).check();

  const submitButton = drawer.getByRole('button', { name: 'Submit Quiz' });
  await expect(submitButton).toBeEnabled();
  await submitButton.click();

  await expect(drawer.getByText(/3\s*\/\s*3/)).toBeVisible();
  await expect(drawer.getByText('100%', { exact: true })).toBeVisible();
  await expect(drawer.getByText(/Passed/i).first()).toBeVisible();
  await expect(drawer.getByText(/Skill verified/i)).toBeVisible();

  await drawer.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(drawer).not.toBeVisible();

  await expect(
    statsRow.getByLabel(/Status for Statistics for Data Analysis/i)
  ).toHaveValue('Completed');
  await expect(
    statsRow.getByLabel(/Assessment score for Statistics for Data Analysis/i)
  ).toHaveValue('100');

  await page.goto('/');
  await expect(page.getByText('Statistics').first()).toBeVisible();
  await expect(page.getByText(/Verified/i).first()).toBeVisible();
});

test('unavailable quiz shows message and does not open slide-over', async ({
  page,
}) => {
  test.skip(
    true,
    'Alex has no non-quiz enrollment row; backend A1 test_get_quiz_unavailable covers available=false'
  );
  await page.goto('/report');
});
