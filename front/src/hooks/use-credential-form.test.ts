import { type FormEvent } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { toast } from 'sonner'

import i18n from '@/i18n/config'
import { ApiError } from '@/lib/api'
import { buildLoginSchema } from '@/lib/schemas/auth'

import { useCredentialForm } from '@/hooks/use-credential-form'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

const submitEvent = { preventDefault: vi.fn() } as unknown as FormEvent<HTMLFormElement>

function renderCredentialForm(onSubmit: (values: { email: string; password: string }) => Promise<void>) {
  return renderHook(() =>
    useCredentialForm({
      schema: buildLoginSchema(i18n.getFixedT('en')),
      onSubmit,
      errorMessage: 'Unable to sign in.',
    }),
  )
}

async function fillAndSubmit(
  result: { current: ReturnType<typeof useCredentialForm> },
  email: string,
  password: string,
) {
  await act(async () => {
    result.current.setEmail(email)
    result.current.setPassword(password)
  })
  await act(async () => {
    await result.current.handleSubmit(submitEvent)
  })
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useCredentialForm', () => {
  it('sets field errors and skips onSubmit when input is invalid', async () => {
    const onSubmit = vi.fn()

    const { result } = renderCredentialForm(onSubmit)
    await fillAndSubmit(result, 'not-an-email', 'short')

    expect(result.current.errors.email).toBeTruthy()
    expect(result.current.errors.password).toBeTruthy()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(result.current.isSubmitting).toBe(false)
  })

  it('calls onSubmit with parsed values and clears errors on valid input', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)

    const { result } = renderCredentialForm(onSubmit)
    await fillAndSubmit(result, 'user@test.dev', 'password1')

    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith({ email: 'user@test.dev', password: 'password1' })
    expect(result.current.errors).toEqual({})
    expect(result.current.formError).toBeNull()
    expect(result.current.isSubmitting).toBe(false)
  })

  it('translates an ApiError code and falls back for other errors', async () => {
    const unauthorized = i18n.getFixedT('en')('errors.auth.unauthorized')
    const apiFailure = new ApiError('auth.unauthorized', 401, '/auth/login')
    const onSubmit = vi.fn().mockRejectedValueOnce(apiFailure).mockRejectedValueOnce(new Error('boom'))

    const { result } = renderCredentialForm(onSubmit)

    await fillAndSubmit(result, 'user@test.dev', 'password1')
    expect(result.current.formError).toBe(unauthorized)
    expect(vi.mocked(toast.error)).toHaveBeenCalledWith(unauthorized)
    expect(result.current.isSubmitting).toBe(false)

    await fillAndSubmit(result, 'user@test.dev', 'password1')
    expect(result.current.formError).toBe('Unable to sign in.')
    expect(vi.mocked(toast.error)).toHaveBeenCalledWith('Unable to sign in.')
  })
})
