import { z } from 'zod'

/**
 * Runtime-typed view of `import.meta.env`, validated once at module load.
 *
 * Fail-fast: invalid configuration throws synchronously on first import so the
 * misconfiguration surfaces at boot rather than as a runtime fetch error.
 */
const envSchema = z.object({
  /** Base URL prefix for every backend request. Defaults to `/api` (dev proxy). */
  VITE_API_URL: z.string().trim().min(1).default('/api'),
  /** Build/deploy mode reported by Vite. */
  MODE: z.enum(['development', 'production', 'test']).default('development'),
  /** True in the Vite dev server, false in built output. */
  DEV: z.boolean().default(true),
  /** True in production builds. */
  PROD: z.boolean().default(false),
})

export type Env = z.infer<typeof envSchema>

/**
 * Validated environment. Import this; never read `import.meta.env` directly.
 *
 * @throws {z.ZodError} when an env var is present but invalid.
 */
export const env: Env = envSchema.parse(import.meta.env)
