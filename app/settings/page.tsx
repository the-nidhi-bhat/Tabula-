import type { Metadata } from 'next'
import { ProtectedRoute } from '@/components/layout/protected-route'
import { SettingsView } from '@/components/settings/settings-view'

export const metadata: Metadata = {
  title: 'Settings',
  description: 'Update your Tabula display name, handle, bio, avatar, and preferred lab view.',
}

export default function SettingsPage() {
  return (
    <ProtectedRoute>
      <SettingsView />
    </ProtectedRoute>
  )
}
