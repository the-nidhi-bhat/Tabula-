'use client'

import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { PageContainer } from '@/components/layout/page-container'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAuth } from '@/lib/auth-context'
import { DEMO_ACCOUNT } from '@/lib/demo'
import { initialsOf } from '@/lib/format'
import { cn } from '@/lib/utils'

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span
        aria-hidden="true"
        className="inline-flex size-7 items-center justify-center rounded-[3px] bg-foreground font-serif text-[17px] font-medium italic leading-none text-background"
      >
        T
      </span>
      <span className="font-serif text-[21px] font-medium leading-none tracking-[-0.01em] text-foreground">
        Tabula
      </span>
    </span>
  )
}

export function EditorialHeader({ className }: { className?: string }) {
  const { user, profile, loading, signOut } = useAuth()
  const router = useRouter()

  const displayName = profile?.display_name ?? user?.email?.split('@')[0] ?? 'Reader'
  const isDemoAccount = user?.email === DEMO_ACCOUNT.email

  async function handleSignOut() {
    await signOut()
    toast.success('Signed out. Your reading is saved.')
    router.push('/')
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-sm supports-backdrop-filter:bg-background/75',
        className,
      )}
    >
      <PageContainer width="wide" className="flex h-16 items-center justify-between gap-4">
        <Link
          href="/"
          aria-label="Tabula — home"
          className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Wordmark />
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-1.5 sm:gap-3">
          <ThemeToggle />
          <Button
            variant="ghost"
            size="sm"
            nativeButton={false}
            render={<Link href="/dashboard" />}
            className="hidden text-muted-foreground hover:text-foreground sm:inline-flex"
          >
            Explore Rooms
          </Button>

          {loading ? (
            <span className="h-8 w-24 animate-pulse rounded-lg bg-muted" aria-hidden="true" />
          ) : user ? (
            <>
              <Button
                size="sm"
                nativeButton={false}
                render={<Link href="/rooms/new" />}
                className="hidden sm:inline-flex"
              >
                <Plus aria-hidden="true" />
                New Lab
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <button
                      type="button"
                      aria-label={`Account menu for ${displayName}`}
                      className="flex items-center gap-2 rounded-lg border border-transparent px-1.5 py-1 text-sm transition-colors hover:border-border hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  }
                >
                  <Avatar size="sm">
                    {profile?.avatar_url ? (
                      <AvatarImage src={profile.avatar_url} alt="" />
                    ) : null}
                    <AvatarFallback className="font-mono text-[10px]">
                      {initialsOf(displayName)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-[140px] truncate text-left font-medium sm:inline">
                    {displayName}
                  </span>
                  {isDemoAccount ? (
                    <span className="rounded-full border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                      Demo
                    </span>
                  ) : null}
                  <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium text-foreground">{displayName}</span>
                      {profile?.handle ? (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          @{profile.handle}
                        </span>
                      ) : null}
                      {isDemoAccount ? (
                        <span className="mt-1 text-[11px] font-normal leading-snug text-muted-foreground">
                          Shared demo account — anything you post is visible to other visitors.
                        </span>
                      ) : null}
                    </DropdownMenuLabel>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => router.push('/dashboard')}>
                    <LayoutDashboard aria-hidden="true" />
                    Dashboard
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push('/rooms/new')}>
                    <Plus aria-hidden="true" />
                    New Discussion Lab
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push('/settings')}>
                    <Settings aria-hidden="true" />
                    Settings
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
                    <LogOut aria-hidden="true" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={<Link href="/auth" />}
                className="text-muted-foreground hover:text-foreground"
              >
                Sign in
              </Button>
              <Button size="sm" nativeButton={false} render={<Link href="/auth?mode=signup" />}>
                Start a Lab
              </Button>
            </>
          )}
        </nav>
      </PageContainer>
    </header>
  )
}
