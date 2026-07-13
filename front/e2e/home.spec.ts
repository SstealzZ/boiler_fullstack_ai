import { test, expect } from '@playwright/test'

test('home renders the primary heading', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('h1').first()).toBeVisible()
})
