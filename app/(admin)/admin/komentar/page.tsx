import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { CommentsModerator } from '@/components/admin/comments-moderator'
import { CommentsExportButton } from '@/components/admin/comments-export-button'
import { MessageSquare } from 'lucide-react'

export const metadata: Metadata = { title: 'Moderasi Komentar' }

export default async function CommentsPage() {
  const supabase = await createClient()

  const { data: pending } = await supabase
    .from('comments')
    .select('*, articles(title, slug, status)')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })

  const { data: approved } = await supabase
    .from('comments')
    .select('*, articles(title, slug, status)')
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(20)

  const pendingCount = pending?.length ?? 0
  const approvedCount = approved?.length ?? 0

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-50">
            <MessageSquare size={20} className="text-green-600" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-neutral-900 font-heading">Moderasi Komentar</h1>
            <p className="text-sm text-neutral-500 mt-0.5">
              {pendingCount} menunggu • {approvedCount} disetujui
            </p>
          </div>
        </div>
        <CommentsExportButton />
      </div>

      <CommentsModerator pending={pending ?? []} approved={approved ?? []} />
    </div>
  )
}
