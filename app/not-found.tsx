import { ArrowLeft, Compass } from 'lucide-react'
import Link from 'next/link'
import { EditorialHeader } from '@/components/layout/editorial-header'
import { PageContainer } from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <EditorialHeader />
      <main className="flex flex-1 items-center py-16">
        <PageContainer width="narrow" className="text-center">
          <p className="meta-label">Error 404</p>
          <p
            aria-hidden="true"
            className="mt-4 font-serif text-[7rem] font-medium italic leading-none tracking-[-0.04em] text-foreground/15 sm:text-[10rem]"
          >
            404
          </p>
          <h1 className="-mt-4 font-serif text-4xl font-medium leading-tight tracking-[-0.02em] text-balance sm:text-5xl">
            This page is a blank margin
          </h1>
          <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-pretty text-muted-foreground">
            The address you followed does not lead to a lab, a thread, or a page. The reading room is
            still right where you left it.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button nativeButton={false} render={<Link href="/" />} size="lg" className="h-10">
              <ArrowLeft aria-hidden="true" />
              Back to the reading room
            </Button>
            <Button
              variant="outline"
              size="lg"
              nativeButton={false}
              render={<Link href="/dashboard" />}
              className="h-10"
            >
              <Compass aria-hidden="true" />
              Explore labs
            </Button>
          </div>
        </PageContainer>
      </main>
    </div>
  )
}
