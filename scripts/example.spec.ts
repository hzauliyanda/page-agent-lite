import { test } from '@playwright/test';

test('Example Script', async ({ page }) => {
  await page.goto('https://example.com');

  // This is an example script to test the executor
  // Replace with your own recorded script

  await page.waitForTimeout(1000);
});
