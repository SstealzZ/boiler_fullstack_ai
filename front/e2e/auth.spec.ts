import { test, expect } from '@playwright/test'

/**
 * Auth flow E2E.
 *
 * Requires a running backend + Postgres and a pre-seeded user. Skipped unless
 * both `AUTH_E2E_USER` and `AUTH_E2E_PASSWORD` are set, mirroring the backend's
 * `DATABASE_URL` auto-skip philosophy so `bun run e2e` stays green on a
 * frontend-only checkout.
 */
const E2E_USER = process.env.AUTH_E2E_USER
const E2E_PASSWORD = process.env.AUTH_E2E_PASSWORD

test.skip(
  !E2E_USER || !E2E_PASSWORD,
  'set AUTH_E2E_USER and AUTH_E2E_PASSWORD to run the auth flow e2e',
)

test('a registered user can sign in and reach the protected dashboard', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByLabel('Email').fill(E2E_USER as string)
  await page.getByLabel('Password').fill(E2E_PASSWORD as string)
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByText(`Signed in as ${E2E_USER}`)).toBeVisible()
})
