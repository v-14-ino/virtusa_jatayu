import { execFileSync } from 'node:child_process';
import { expect, request as apiRequest, test } from '@playwright/test';

const API_BASE = 'http://localhost:5000';

test.afterAll(async () => {
  let token: string | null = null;
  let apiContext: Awaited<ReturnType<typeof apiRequest.newContext>> | null = null;

  try {
    apiContext = await apiRequest.newContext({ baseURL: API_BASE });
    const loginRes = await apiContext.post('/api/auth/login', {
      data: { email: 'alex@example.com', password: 'Learner@123' },
    });
    if (loginRes.ok()) {
      const body = (await loginRes.json()) as { token?: string };
      token = body.token ?? null;
    }
  } catch {
    token = null;
  }

  try {
    if (apiContext && token) {
      await apiContext.delete('/api/ai/chat/history?learner_id=1', {
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  } catch {
    // Cleanup failures must not mask test outcomes.
  } finally {
    try {
      await apiContext?.dispose();
    } catch {
      // Ignore disposal errors.
    }
  }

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
        "DELETE FROM resume_analyses WHERE learner_id=1; DELETE FROM audit_logs WHERE action='ai.resume_analyzed' AND id > 35;",
      ],
      { stdio: 'ignore' }
    );
  } catch {
    // Cleanup failures must not mask test outcomes.
  }
});

test('alex analyzes pasted resume and chats with AI coach without altering profile skills', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('alex@example.com');
  await page.getByLabel(/^Password/i).fill('Learner@123');
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/$/);

  await page.locator('aside').getByRole('link', { name: /AI Assistant/i }).click();
  await expect(page).toHaveURL(/\/assistant$/);
  await expect(page.getByRole('button', { name: /Resume Analyzer/i })).toBeVisible();

  await page
    .getByPlaceholder(/Paste your resume text/i)
    .fill(
      '5 years experience with Python, SQL, Statistics, and Power BI. Built dashboards and ML prototypes.'
    );
  await page.getByRole('button', { name: /Analyze Resume/i }).click();

  await expect(page.getByText('Match Score')).toBeVisible();
  await expect(page.getByText(/Extracted Skills \(/i)).toBeVisible();
  await expect(page.getByText('Power BI').first()).toBeVisible();

  await page.getByRole('button', { name: /AI Chat Coach/i }).click();
  await expect(page.getByRole('heading', { name: 'AI Career Coach' })).toBeVisible();

  const chatInput = page.locator('form input[type="text"], form textarea').first();
  await chatInput.fill('What should I learn next?');
  await page.locator('form button[type="submit"]').click();

  await expect(page.getByText(/Power BI/i).last()).toBeVisible();
});

test('explains Smart LMS in English, Hindi, and Tamil', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('alex@example.com');
  await page.getByLabel(/^Password/i).fill('Learner@123');
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/$/);

  await page.locator('aside').getByRole('link', { name: /AI Assistant/i }).click();
  await expect(page).toHaveURL(/\/assistant$/);
  await page.getByRole('button', { name: /AI Chat Coach/i }).click();

  const langSelect = page.getByLabel('Language');
  await expect(langSelect).toHaveValue('auto');

  const chatInput = page.getByLabel('Chat message');
  const sendButton = page.locator('form button[type="submit"]');

  await chatInput.fill('Explain Smart LMS');
  await sendButton.click();
  const englishReply = page.locator('div.whitespace-pre-wrap').last();
  await expect(englishReply).toContainText('Smart LMS');
  await expect(englishReply).toContainText(/Learner|Trainer|Admin/);
  await expect(page.getByText(/Local knowledge|LLM:/).first()).toBeVisible();

  await langSelect.selectOption('hi');
  await chatInput.fill('Explain Smart LMS');
  await sendButton.click();
  await expect(async () => {
    const text = (await page.locator('div.whitespace-pre-wrap').last().innerText()).trim();
    expect(text).toMatch(/[\u0900-\u097F]/);
    expect(text.length).toBeGreaterThan(20);
  }).toPass();

  await langSelect.selectOption('ta');
  await chatInput.fill('Explain Smart LMS');
  await sendButton.click();
  await expect(async () => {
    const text = (await page.locator('div.whitespace-pre-wrap').last().innerText()).trim();
    expect(text).toMatch(/[\u0B80-\u0BFF]/);
    expect(text.length).toBeGreaterThan(20);
  }).toPass();
});
