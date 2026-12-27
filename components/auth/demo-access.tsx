'use client'

import { Loader2, PlayCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth-context'
import { DEMO_ACCOUNT, DEMO_ROOM_SLUG } from '@/lib/demo'
import { createClient } from '@/lib/supabase/client'

/** Where the demo account lands: the seeded demo lab, or the dashboard if it is missing. */
export async function demoRoomPath(): Promise<string> {
  const supabase = createClient()
  const { data } = await supabase
    .from('rooms')
    .select('id')
    .eq('slug', DEMO_ROOM_SLUG)
    .maybeSingle()

  return data?.id ? `/rooms/${data.id}` : '/dashboard'
}

type DemoSignInButtonProps = {
  label?: string
  className?: string
  size?: 'default' | 'sm' | 'lg'
  variant?: 'default' | 'outline' | 'secondary' | 'ghost'
}

export function DemoSignInButton({
  label = 'Try the demo lab',
  className,
  size = 'lg',
  variant = 'default',
}: DemoSignInButtonProps) {
  const { signIn } = useAuth()
  const router = useRouter()
  const [pending, setPending] = useState(false)

  async function handleClick() {
    if (pending) return
    setPending(true)

    const result = await signIn(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password)
    if (result.error) {
      setPending(false)
      toast.error(result.error)
      return
    }

    // Stay busy through navigation so a second click cannot sign in twice.
    router.push(await demoRoomPath())
  }

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      className={className}
      onClick={handleClick}
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : (
        <PlayCircle aria-hidden="true" />
      )}
      {pending ? 'Opening the demo…' : label}
    </Button>
  )
}
