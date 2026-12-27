import type { Metadata } from 'next'
import { DashboardView } from '@/components/dashboard/dashboard-view'
import { ProtectedRoute } from '@/components/layout/protected-route'

export const metadata: Metadata = {
  title: 'Dashboard',
  description: 'Browse public Tabula labs, return to labs you host, and pick up threads you joined.',
}

export default function DashboardPage() {
  return (
    <ProtectedRoute>
      <DashboardView />
    </ProtectedRoute>
  )
}
