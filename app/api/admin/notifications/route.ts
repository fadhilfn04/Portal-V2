import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  // Only super_admin receives global branch article notifications
  if (profile?.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const [pendingRes, recentRes] = await Promise.all([
    supabase
      .from('articles_with_author')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending_review'),
    supabase
      .from('articles_with_author')
      .select('id, title, status, branch_name, author_name, created_at, updated_at')
      .in('status', ['pending_review', 'draft', 'published'])
      .order('updated_at', { ascending: false })
      .limit(10),
  ])

  if (pendingRes.error || recentRes.error) {
    return NextResponse.json(
      { error: pendingRes.error?.message ?? recentRes.error?.message ?? 'Gagal memuat notifikasi' },
      { status: 500 }
    )
  }

  return NextResponse.json({
    pending_count: pendingRes.count ?? 0,
    items: recentRes.data ?? [],
  })
}
