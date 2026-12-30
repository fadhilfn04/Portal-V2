import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { articleSchema } from '@/lib/validations/article'
import { generateSlug } from '@/lib/utils/slug'
import { calculateReadingTime } from '@/lib/utils/reading-time'
import { getSettings } from '@/lib/utils/settings'
import { autoBroadcast } from '@/lib/utils/whatsapp'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const page = Number(searchParams.get('page') ?? 1)
  const limit = Number(searchParams.get('limit') ?? 12)
  const status = searchParams.get('status') ?? 'published'
  const category = searchParams.get('category')
  const featured = searchParams.get('featured')

  const supabase = await createClient()
  const offset = (page - 1) * limit

  // Authorization check: only logged-in users can filter by non-published status
  let effectiveStatus = status
  let scopedBranchId: string | null = null
  if (status !== 'published') {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      // Unauthenticated users can only see published articles
      effectiveStatus = 'published'
    } else {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, branch_id')
        .eq('id', user.id)
        .single()

      // Only admin, super_admin, and editor can view non-published articles
      if (!profile || !['admin', 'super_admin', 'editor'].includes(profile.role)) {
        effectiveStatus = 'published'
      } else if (profile.role !== 'super_admin' && profile.branch_id) {
        scopedBranchId = profile.branch_id
      }
    }
  }

  let query = supabase
    .from('articles_with_author')
    .select('*', { count: 'exact' })
    .eq('status', effectiveStatus)
    .order('published_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (scopedBranchId) query = query.eq('branch_id', scopedBranchId)
  if (category) query = query.eq('category_slug', category)
  if (featured === 'true') query = query.eq('is_featured', true)

  const { data, count, error } = await query

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({
    data,
    total: count ?? 0,
    page,
    per_page: limit,
    total_pages: Math.ceil((count ?? 0) / limit),
  })
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, id, branch_id')
    .eq('id', user.id)
    .single()

  if (!profile || !['admin', 'super_admin', 'editor'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()
  const parsed = articleSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 })
  }

  const { tags, ...articleData } = parsed.data
  const slug = articleData.slug || generateSlug(articleData.title)
  const readingTime = calculateReadingTime(articleData.content)

  // Non-super_admin cannot publish directly — route through approval
  const effectiveStatus =
    articleData.status === 'published' && profile.role !== 'super_admin'
      ? 'pending_review'
      : articleData.status

  // Insert article
  const { data: article, error } = await supabase
    .from('articles')
    .insert({
      ...articleData,
      slug,
      status: effectiveStatus,
      reading_time: readingTime,
      author_id: profile.id,
      branch_id: profile.branch_id ?? null,
      published_at: effectiveStatus === 'published'
        ? articleData.published_at || new Date().toISOString()
        : null,
      approved_at: effectiveStatus === 'published' && profile.role === 'super_admin'
        ? new Date().toISOString()
        : null,
      approved_by: effectiveStatus === 'published' && profile.role === 'super_admin'
        ? profile.id
        : null,
    })
    .select()
    .single()

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'Slug sudah digunakan. Gunakan judul atau slug yang berbeda.' }, { status: 409 })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Insert tags
  if (tags.length > 0) {
    await supabase.from('article_tags').insert(
      tags.map((tag) => ({ article_id: article.id, tag }))
    )
  }

  // Audit log
  await supabase.from('audit_logs').insert({
    user_id: profile.id,
    action: 'create',
    resource_type: 'article',
    resource_id: article.id,
    details: { title: article.title, status: article.status },
  })

  // Auto-broadcast if article is published and WhatsApp is enabled
  if (article.status === 'published') {
    const settings = await getSettings()
    if (settings.enable_whatsapp) {
      await autoBroadcast(article, profile.id, settings.whatsapp_gateway)
        .catch((err) => console.error('[broadcast] error:', err))
    }
  }

  return NextResponse.json({ data: article }, { status: 201 })
}
