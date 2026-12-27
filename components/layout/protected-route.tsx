'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { EditorialSkeleton } from '@/components/states/editorial-skeleton'
import { PageContainer } from '@/components/layout/page-container'
import { useAuth } from '@/lib/auth-context'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (!loading && !user) {
      const redirect = pathname && pathname !== '/auth' ? `?redirect=${encodeURIComponent(pathname)}` : ''
      router.replace(`/auth${redirect}`)
    }
  }, [loading, user, pathname, router])

  if (loading) {
    return (
      <PageContainer className="py-12">
        <EditorialSkeleton variant="panel" />
      </PageContainer>
    )
  }

  if (!user) return null

  return <>{children}</>
}
