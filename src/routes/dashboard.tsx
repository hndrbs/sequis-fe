import { createFileRoute, redirect } from '@tanstack/react-router'

import { DashboardPage } from '#/components/dashboard-page'
import { isAuthenticated } from '#/lib/auth'

export const Route = createFileRoute('/dashboard')({
  beforeLoad: () => {
    if (!isAuthenticated()) {
      throw redirect({ to: '/login' })
    }
  },
  component: DashboardPage,
})
