import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'

import { RequireAuth } from '@/components/auth/require-auth'
import { useAuthStore } from '@/lib/auth-store'

function renderGuarded(): void {
  const router = createMemoryRouter(
    [
      {
        element: <RequireAuth />,
        children: [{ path: '/', element: <div>Protected content</div> }],
      },
    ],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />)
}

beforeEach(() => {
  useAuthStore.setState({ user: null, accessToken: null, status: 'loading' })
})

describe('RequireAuth', () => {
  it('renders the protected content when authenticated', () => {
    useAuthStore.setState({
      status: 'authenticated',
      user: { id: '1', email: 'a@b.c' },
      accessToken: 'tok',
    })
    renderGuarded()
    expect(screen.getByText('Protected content')).toBeInTheDocument()
  })

  it('shows a loader while the session status is loading', () => {
    renderGuarded()
    expect(screen.getByText('Loading')).toBeInTheDocument()
    expect(screen.queryByText('Protected content')).not.toBeInTheDocument()
  })

  it('hides the protected content when unauthenticated', () => {
    useAuthStore.setState({ status: 'unauthenticated' })
    renderGuarded()
    expect(screen.queryByText('Protected content')).not.toBeInTheDocument()
  })
})
