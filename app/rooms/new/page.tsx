import type { Metadata } from 'next'
import { ProtectedRoute } from '@/components/layout/protected-route'
import { CreateRoomStudio } from '@/components/rooms/create-room-studio'

export const metadata: Metadata = {
  title: 'Create a Discussion Lab',
  description:
    'Frame a new Tabula discussion lab: title, framing question, context brief, ground rules, tags, access, and an optional opening thesis.',
}

export default function CreateRoomPage() {
  return (
    <ProtectedRoute>
      <CreateRoomStudio />
    </ProtectedRoute>
  )
}
