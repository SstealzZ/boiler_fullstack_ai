import { createBrowserRouter, type RouteObject } from 'react-router-dom'

import { App } from '@/app/App'
import { DashboardPage } from '@/app/pages/dashboard-page'
import { HomePage } from '@/app/pages/home-page'
import { ItemsPage } from '@/app/pages/items-page'
import { LoginPage } from '@/app/pages/login-page'
import { RegisterPage } from '@/app/pages/register-page'
import { RedirectIfAuthenticated } from '@/components/auth/redirect-if-authenticated'
import { RequireAuth } from '@/components/auth/require-auth'

/** Route table for the application. */
const routes: RouteObject[] = [
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'items', element: <ItemsPage /> },
      {
        path: 'login',
        element: (
          <RedirectIfAuthenticated>
            <LoginPage />
          </RedirectIfAuthenticated>
        ),
      },
      {
        path: 'register',
        element: (
          <RedirectIfAuthenticated>
            <RegisterPage />
          </RedirectIfAuthenticated>
        ),
      },
      {
        element: <RequireAuth />,
        children: [{ path: 'dashboard', element: <DashboardPage /> }],
      },
    ],
  },
]

/** Browser router built from the route table. */
export const router = createBrowserRouter(routes)
