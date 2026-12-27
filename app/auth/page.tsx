import type { Metadata } from 'next'
import { AuthView } from '@/components/auth/auth-view'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in or create your Tabula account to start and join structured discussion labs.',
}

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; redirect?: string; error?: string }>
}) {
  const params = await searchParams
  return (
    <AuthView
      initialMode={params.mode === 'signup' ? 'signup' : 'signin'}
      redirectTo={params.redirect ?? '/dashboard'}
      errorCode={params.error}
    />
  )
}
