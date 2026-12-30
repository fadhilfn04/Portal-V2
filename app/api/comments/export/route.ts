import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import * as XLSX from 'xlsx'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status')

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

  if (!profile || !['admin', 'super_admin'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  // Build query - fetch ALL matching comments
  let query = supabase
    .from('comments')
    .select('*, articles(title, slug)')
    .order('created_at', { ascending: false })

  // Apply status filter
  if (status && status !== 'all') {
    query = query.eq('status', status)
  }

  const { data: comments, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  if (!comments || comments.length === 0) {
    return NextResponse.json({ error: 'No comments found' }, { status: 404 })
  }

  // Status label mapping
  const STATUS_LABELS: Record<string, string> = {
    approved: 'Disetujui',
    pending: 'Menunggu',
    rejected: 'Ditolak',
  }

  // Format data for Excel
  const excelData = (comments as Array<{
    name: string | null
    email: string | null
    content: string | null
    status: string
    ip_address: string | null
    created_at: string
    articles?: { title?: string } | null
  }>).map((comment, index: number) => ({
    'No': index + 1,
    'Nama': comment.name || '',
    'Email': comment.email || '',
    'Komentar': comment.content || '',
    'Status': STATUS_LABELS[comment.status] || comment.status,
    'Artikel': comment.articles?.title || '—',
    'Tanggal': new Date(comment.created_at).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }),
    'IP Address': comment.ip_address || '',
  }))

  // Create workbook
  const worksheet = XLSX.utils.json_to_sheet(excelData)

  // Set column widths
  worksheet['!cols'] = [
    { wch: 5 },   // No
    { wch: 25 },  // Nama
    { wch: 30 },  // Email
    { wch: 60 },  // Komentar
    { wch: 15 },  // Status
    { wch: 40 },  // Artikel
    { wch: 20 },  // Tanggal
    { wch: 15 },  // IP Address
  ]

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Komentar')

  // Generate buffer
  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' })

  // Generate filename with date
  const date = new Date().toISOString().split('T')[0] // YYYY-MM-DD
  const filename = `komentar-${date}.xlsx`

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
