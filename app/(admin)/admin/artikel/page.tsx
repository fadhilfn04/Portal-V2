import type { Metadata } from 'next'
import Link from 'next/link'
import { Plus, Search, Filter } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { ArticleListClientWrapper } from '@/components/admin/article-list-client-wrapper'
import { ArticleExportButton } from '@/components/admin/article-export-button'
import { cn } from '@/lib/utils/cn'

export const metadata: Metadata = { title: 'Kelola Artikel' }

interface Props {
  searchParams: Promise<{ status?: string; q?: string; page?: string; sort?: string; order?: string; perPage?: string; dateFrom?: string; dateTo?: string }>
}

const DEFAULT_ITEMS_PER_PAGE = 15
const ITEMS_PER_PAGE_OPTIONS = [10, 15, 20, 50] as const

const STATUS_TABS = [
  { label: 'Semua', value: '' },
  { label: 'Terbit', value: 'published' },
  { label: 'Menunggu', value: 'pending_review' },
  { label: 'Ditolak', value: 'rejected' },
  { label: 'Draf', value: 'draft' },
  { label: 'Diarsipkan', value: 'archived' },
]

const SORTABLE_COLUMNS = {
  title: 'title',
  status: 'status',
  created_at: 'created_at',
  updated_at: 'updated_at',
} as const

type SortColumn = keyof typeof SORTABLE_COLUMNS
type SortOrder = 'asc' | 'desc'


export default async function ArticleListPage({ searchParams }: Props) {
  const { status, q, page, sort, order, perPage, dateFrom, dateTo } = await searchParams
  const currentPage = Math.max(1, Number(page ?? 1))
  const itemsPerPage = ITEMS_PER_PAGE_OPTIONS.includes(Number(perPage) as (typeof ITEMS_PER_PAGE_OPTIONS)[number])
    ? Number(perPage)
    : DEFAULT_ITEMS_PER_PAGE
  const offset = (currentPage - 1) * itemsPerPage

  // Sorting
  const sortColumn = sort && SORTABLE_COLUMNS[sort as SortColumn] ? sort as SortColumn : 'created_at'
  const sortOrder = (order === 'asc' ? 'asc' : 'desc') as SortOrder

  const supabase = await createClient()

  // Determine branch scoping for non-super_admin users
  const { data: { user } } = await supabase.auth.getUser()
  let scopedBranchId: string | null = null
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, branch_id')
      .eq('id', user.id)
      .single()
    if (profile && profile.role !== 'super_admin' && profile.branch_id) {
      scopedBranchId = profile.branch_id
    }
  }

  // Fetch total count of accessible articles (without filters) for export reference
  let totalQuery = supabase
    .from('articles_with_author')
    .select('*', { count: 'exact', head: true })
  if (scopedBranchId) totalQuery = totalQuery.eq('branch_id', scopedBranchId)
  const { count: totalCount } = await totalQuery
  const totalRecords = totalCount ?? 0

  let query = supabase
    .from('articles_with_author')
    .select('*', { count: 'exact' })
    .order(sortColumn, { ascending: sortOrder === 'asc' })
    .range(offset, offset + itemsPerPage - 1)

  if (scopedBranchId) query = query.eq('branch_id', scopedBranchId)
  if (status) query = query.eq('status', status)
  if (q?.trim()) query = query.ilike('title', `%${q.trim()}%`)

  // Date range filter
  if (dateFrom) {
    query = query.gte('created_at', new Date(dateFrom).toISOString())
  }
  if (dateTo) {
    // Include the entire end day
    const endDate = new Date(dateTo)
    endDate.setHours(23, 59, 59, 999)
    query = query.lte('created_at', endDate.toISOString())
  }

  const { data: articlesRaw, count } = await query
  const articles = articlesRaw ?? []
  const total = count ?? 0
  const totalPages = Math.ceil(total / itemsPerPage)

  const buildHref = (overrides: Record<string, string | null>) => {
    const p = new URLSearchParams()
    if (status) p.set('status', status)
    if (q) p.set('q', q)
    if (dateFrom) p.set('dateFrom', dateFrom)
    if (dateTo) p.set('dateTo', dateTo)
    if (currentPage > 1) p.set('page', String(currentPage))
    if (sort) p.set('sort', sort)
    if (order) p.set('order', order)
    if (perPage) p.set('perPage', String(perPage))
    Object.entries(overrides).forEach(([k, v]) => {
      if (v === null) {
        p.delete(k)
      } else if (v) {
        p.set(k, v)
      }
    })
    const str = p.toString()
    return `/admin/artikel${str ? `?${str}` : ''}`
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-neutral-900 font-heading">Kelola Artikel</h1>
          <p className="text-sm text-neutral-500 mt-0.5">{total} artikel ditemukan</p>
        </div>
        <div className="flex items-center gap-3">
          <ArticleExportButton
            currentPageCount={articles.length}
            filteredTotal={total}
            totalRecords={totalRecords}
            selectedIds={[]}
            hasFilters={!!(status || q || dateFrom || dateTo)}
            filterParams={{
              status: status ?? undefined,
              q: q ?? undefined,
              dateFrom: dateFrom ?? undefined,
              dateTo: dateTo ?? undefined,
              sort: sort ?? undefined,
              order: order ?? undefined,
            }}
          />
          <Link
            href="/admin/artikel/baru"
            className="flex items-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm"
          >
            <Plus size={16} />
            Tulis Artikel
          </Link>
        </div>
      </div>

      {/* Status tabs + Search + Filters */}
      <div className="bg-white rounded-2xl border border-neutral-150">
        <div className="flex items-center justify-between p-4 border-b border-neutral-100 gap-4 flex-wrap">
          {/* Status tabs */}
          <div className="flex items-center gap-1 flex-wrap">
            {STATUS_TABS.map((tab) => (
              <Link
                key={tab.value}
                href={buildHref({ status: tab.value || null, page: null })}
                className={cn(
                  'px-3.5 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  (status ?? '') === tab.value
                    ? 'bg-brand-600 text-white'
                    : 'text-neutral-600 hover:bg-neutral-100'
                )}
              >
                {tab.label}
              </Link>
            ))}
          </div>

          {/* Search */}
          <form className="relative w-full sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none" />
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Cari judul artikel…"
              className="w-full h-9 pl-9 pr-3 text-sm rounded-lg border border-neutral-200 bg-neutral-50 focus:outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:bg-white transition-all"
            />
          </form>
        </div>

        {/* Advanced Filters */}
        <div className="px-4 py-3 bg-neutral-50 border-b border-neutral-100 flex items-center gap-3 flex-wrap text-sm">
          <div className="flex items-center gap-2 text-neutral-600">
            <Filter size={14} />
            <span className="font-medium">Filter Tanggal:</span>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-neutral-500 text-xs">Dari:</label>
            <input
              type="date"
              name="dateFrom"
              defaultValue={dateFrom}
              className="h-8 px-2 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-brand-400"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-neutral-500 text-xs">Sampai:</label>
            <input
              type="date"
              name="dateTo"
              defaultValue={dateTo}
              className="h-8 px-2 text-xs rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-brand-400"
            />
          </div>
          {(dateFrom || dateTo) && (
            <Link
              href={buildHref({ dateFrom: null, dateTo: null })}
              className="text-xs text-brand-600 hover:underline"
            >
              Reset Filter
            </Link>
          )}
        </div>

        {/* Table */}
        {articles.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-neutral-500 font-medium">Tidak ada artikel ditemukan</p>
            <Link href="/admin/artikel/baru" className="mt-3 inline-flex items-center gap-2 text-sm text-brand-600 hover:underline">
              <Plus size={14} /> Tulis artikel pertama
            </Link>
          </div>
        ) : (
          <ArticleListClientWrapper
            articles={articles}
            sortColumn={sortColumn}
            sortOrder={sortOrder}
          />
        )}

        {/* Standardized Pagination & Page Size */}
        <div className={cn(
          "flex items-center justify-between px-5 py-4 border-t border-neutral-100",
          totalPages <= 1 && "justify-end"
        )}>
          {totalPages > 1 && (
            <p className="text-xs text-neutral-400">
              Menampilkan {offset + 1}–{Math.min(offset + itemsPerPage, total)} dari {total}
            </p>
          )}
          <div className="flex items-center gap-3">
            {/* Page Size Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-neutral-400">Tampilkan:</span>
              <div className="flex items-center gap-1">
                {ITEMS_PER_PAGE_OPTIONS.map((option) => (
                  <Link
                    key={option}
                    href={buildHref({ perPage: String(option), page: null })}
                    className={cn(
                      'px-2.5 py-1 text-xs font-medium rounded-md transition-colors',
                      itemsPerPage === option
                        ? 'bg-brand-100 text-brand-700'
                        : 'text-neutral-500 hover:bg-neutral-100'
                    )}
                  >
                    {option}
                  </Link>
                ))}
              </div>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center gap-1 ml-4">
                {currentPage > 1 && (
                  <Link href={buildHref({ page: String(currentPage - 1) })}
                    className="px-3 py-1.5 text-xs font-medium text-neutral-600 border border-neutral-200 rounded-lg hover:bg-neutral-50 transition-colors">
                    ← Sebelumnya
                  </Link>
                )}

                {/* Show page numbers */}
                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                  let p
                  if (totalPages <= 5) {
                    p = i + 1
                  } else if (currentPage <= 3) {
                    p = i + 1
                  } else if (currentPage >= totalPages - 2) {
                    p = totalPages - 4 + i
                  } else {
                    p = currentPage - 2 + i
                  }

                  return (
                    <Link key={p} href={buildHref({ page: String(p) })}
                      className={cn(
                        'flex h-7 w-7 items-center justify-center text-xs font-medium rounded-lg transition-colors',
                        p === currentPage ? 'bg-brand-600 text-white' : 'text-neutral-600 hover:bg-neutral-100'
                      )}>
                      {p}
                    </Link>
                  )
                })}

                {currentPage < totalPages && (
                  <Link href={buildHref({ page: String(currentPage + 1) })}
                    className="px-3 py-1.5 text-xs font-medium text-neutral-600 border border-neutral-200 rounded-lg hover:bg-neutral-50 transition-colors">
                    Berikutnya →
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
