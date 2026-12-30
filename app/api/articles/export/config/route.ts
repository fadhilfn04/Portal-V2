import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import * as XLSX from 'xlsx'

type ExportArticleRow = Record<string, unknown> & { _rowNo?: number }

// Column mapping: key -> { dbField, label, formatter }
const COLUMN_MAP: Record<string, { dbField: string; label: string; format?: (val: unknown, article: ExportArticleRow) => string | number }> = {
  no: { dbField: 'no', label: 'No', format: (_val, article) => article._rowNo ?? '' },
  title: { dbField: 'title', label: 'Judul' },
  slug: { dbField: 'slug', label: 'Slug' },
  category: { dbField: 'category_name', label: 'Kategori', format: (val) => (typeof val === 'string' && val) ? val : '—' },
  author: { dbField: 'author_name', label: 'Penulis', format: (val) => (typeof val === 'string' && val) ? val : '—' },
  status: {
    dbField: 'status',
    label: 'Status',
    format: (val) => {
      const labels: Record<string, string> = {
        published: 'Terbit',
        pending_review: 'Menunggu Persetujuan',
        rejected: 'Ditolak',
        draft: 'Draf',
        archived: 'Diarsipkan',
      }
      const status = typeof val === 'string' ? val : ''
      return labels[status] || status
    }
  },
  published_at: {
    dbField: 'published_at',
    label: 'Tanggal Terbit',
    format: (val) => typeof val === 'string' && val ? new Date(val).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }) : '—'
  },
  created_at: {
    dbField: 'created_at',
    label: 'Tanggal Dibuat',
    format: (val) => typeof val === 'string' && val ? new Date(val).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) : '—'
  },
  updated_at: {
    dbField: 'updated_at',
    label: 'Tanggal Diperbarui',
    format: (val) => typeof val === 'string' && val ? new Date(val).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) : '—'
  },
  views: { dbField: 'view_count', label: 'Views', format: (val) => typeof val === 'number' ? val : 0 },
  likes: { dbField: 'like_count', label: 'Likes', format: (val) => typeof val === 'number' ? val : 0 },
  comments: { dbField: 'comment_count', label: 'Komentar', format: (val) => typeof val === 'number' ? val : 0 },
  reading_time: { dbField: 'reading_time', label: 'Menit Baca', format: (val) => typeof val === 'number' ? val : 0 },
  is_featured: { dbField: 'is_featured', label: 'Unggulan', format: (val) => val ? 'Ya' : 'Tidak' },
  excerpt: { dbField: 'excerpt', label: 'Ringkasan', format: (val) => typeof val === 'string' ? val : '' },
  tags: {
    dbField: 'tags',
    label: 'Tags',
    format: (val) => Array.isArray(val) ? val.join(', ') : ''
  },
}

// Column widths for Excel
const COLUMN_WIDTHS: Record<string, number> = {
  no: 5,
  title: 40,
  slug: 30,
  category: 20,
  author: 25,
  status: 20,
  published_at: 15,
  created_at: 20,
  updated_at: 20,
  views: 8,
  likes: 8,
  comments: 10,
  reading_time: 10,
  is_featured: 10,
  excerpt: 50,
  tags: 30,
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)

  // Configuration params
  const scope = searchParams.get('scope') ?? 'all_filtered'
  const ids = searchParams.get('ids')
  const columnsParam = searchParams.get('columns') ?? ''

  // Filter params (for all_filtered or all scope)
  const status = searchParams.get('status')
  const q = searchParams.get('q')?.trim()
  const dateFrom = searchParams.get('dateFrom')
  const dateTo = searchParams.get('dateTo')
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

  // Parse selected columns
  const selectedColumns = columnsParam ? (columnsParam.split(',') as (keyof typeof COLUMN_MAP)[]) : []

  if (selectedColumns.length === 0) {
    return NextResponse.json({ error: 'No columns selected' }, { status: 400 })
  }

  // Build base query
  let query = supabase
    .from('articles_with_author')
    .select('*')
    .order(sort, { ascending: order === 'asc' })

  // Apply filters based on scope
  if (scope === 'all_filtered') {
    // Apply all filters
    if (status) query = query.eq('status', status)
    if (q) query = query.ilike('title', `%${q}%`)
    if (dateFrom) query = query.gte('created_at', new Date(dateFrom).toISOString())
    if (dateTo) {
      const endDate = new Date(dateTo)
      endDate.setHours(23, 59, 59, 999)
      query = query.lte('created_at', endDate.toISOString())
    }
  } else if (scope === 'selected') {
    // Only selected IDs
    if (ids) {
      const idList = ids.split(',')
      query = query.in('id', idList)
    }
  }
  // For 'current_page' or 'all', no additional filters beyond those passed in params

  const { data: articles, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  if (!articles || articles.length === 0) {
    return NextResponse.json({ error: 'No articles found' }, { status: 404 })
  }

  // Format data for Excel with selected columns
  const excelData = (articles as ExportArticleRow[]).map((article, index: number) => {
    const row: Record<string, string | number> = {}
    article._rowNo = index + 1 // Add row number for no column

    selectedColumns.forEach((colKey) => {
      const colConfig = COLUMN_MAP[colKey]
      if (colConfig) {
        const rawVal = article[colConfig.dbField]
        const value = colConfig.format
          ? colConfig.format(rawVal, article)
          : (rawVal as string | number | null | undefined) ?? ''

        row[colConfig.label] = value
      }
    })

    return row
  })

  // Create workbook
  const worksheet = XLSX.utils.json_to_sheet(excelData)

  // Set column widths based on selected columns
  const widths = selectedColumns.map((colKey) => ({
    wch: COLUMN_WIDTHS[colKey] || 15
  }))
  worksheet['!cols'] = widths

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Artikel')

  // Generate buffer
  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' })

  // Generate filename with date and record count
  const date = new Date().toISOString().split('T')[0]
  const filename = `artikel-${articles.length}-${date}.xlsx`

  // Return file
  return new NextResponse(Buffer.from(buffer as Uint8Array), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length.toString(),
    },
  })
}
