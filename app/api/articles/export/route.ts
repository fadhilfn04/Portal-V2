import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import * as XLSX from 'xlsx'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status')
  const q = searchParams.get('q')?.trim()
  const sort = searchParams.get('sort') ?? 'created_at'
  const order = searchParams.get('order') ?? 'desc'

  const supabase = await createClient()

  // Authorization check
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (!profile || !['admin', 'super_admin', 'editor'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Build query - fetch ALL matching articles (no pagination for export)
  let query = supabase
    .from('articles_with_author')
    .select('*')
    .order(sort, { ascending: order === 'asc' })

  // Apply filters
  if (status) query = query.eq('status', status)
  if (q) query = query.ilike('title', `%${q}%`)

  const { data: articles, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  if (!articles || articles.length === 0) {
    return NextResponse.json({ error: 'No articles found' }, { status: 404 })
  }

  // Status label mapping
  const STATUS_LABELS: Record<string, string> = {
    published: 'Terbit',
    pending_review: 'Menunggu Persetujuan',
    rejected: 'Ditolak',
    draft: 'Draf',
    archived: 'Diarsipkan',
  }

  // Format data for Excel
  const excelData = (articles as Array<{
    title: string | null
    category_name: string | null
    author_name: string | null
    status: string
    published_at: string | null
    created_at: string
    updated_at: string
    view_count: number
    like_count: number
    comment_count: number
    reading_time: number
    is_featured: boolean
    tags: string[] | null
  }>).map((article, index: number) => ({
    'No': index + 1,
    'Judul': article.title || '',
    'Kategori': article.category_name || '—',
    'Penulis': article.author_name || '—',
    'Status': STATUS_LABELS[article.status] || article.status,
    'Ditampilkan': article.published_at ? new Date(article.published_at).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }) : '—',
    'Dibuat': new Date(article.created_at).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }),
    'Diperbarui': new Date(article.updated_at).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }),
    'Views': article.view_count || 0,
    'Likes': article.like_count || 0,
    'Komentar': article.comment_count || 0,
    'Menit Baca': article.reading_time || 0,
    'Unggulan': article.is_featured ? 'Ya' : 'Tidak',
    'Tags': Array.isArray(article.tags) ? article.tags.join(', ') : '',
  }))

  // Create workbook
  const worksheet = XLSX.utils.json_to_sheet(excelData)

  // Set column widths
  worksheet['!cols'] = [
    { wch: 5 },   // No
    { wch: 40 },  // Judul
    { wch: 20 },  // Kategori
    { wch: 25 },  // Penulis
    { wch: 20 },  // Status
    { wch: 15 },  // Ditampilkan
    { wch: 20 },  // Dibuat
    { wch: 20 },  // Diperbarui
    { wch: 8 },   // Views
    { wch: 8 },   // Likes
    { wch: 10 },  // Komentar
    { wch: 10 },  // Menit Baca
    { wch: 10 },  // Unggulan
    { wch: 30 },  // Tags
  ]

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Artikel')

  // Generate buffer
  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' })

  // Generate filename with date
  const date = new Date().toISOString().split('T')[0] // YYYY-MM-DD
  const filename = `artikel-${date}.xlsx`

  // Return file
  return new NextResponse(Buffer.from(buffer as Uint8Array), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': (buffer as Buffer).length.toString(),
    },
  })
}
