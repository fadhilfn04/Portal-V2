'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Eye, Heart, Clock, ChevronUp, ChevronDown, CheckCircle2, XCircle, Archive, Trash2 } from 'lucide-react'
import { formatDateShort } from '@/lib/utils/format-date'
import { ArticleRowActions } from '@/components/admin/article-row-actions'
import { RejectionReasonModal } from '@/components/admin/rejection-reason-modal'
import { toast } from 'sonner'
import { cn } from '@/lib/utils/cn'

interface Article {
  id: string
  title: string
  excerpt: string | null
  cover_image: string | null
  category_name: string | null
  category_color: string | null
  status: string
  is_featured: boolean
  view_count: number
  like_count: number
  reading_time: number
  published_at: string | null
  created_at: string
  slug: string
  rejection_reason: string | null
}

type SortColumn = 'title' | 'status' | 'created_at' | 'updated_at'
type SortOrder = 'asc' | 'desc'

interface ArticleListTableProps {
  articles: Article[]
  sortColumn?: SortColumn
  sortOrder?: SortOrder
  selectedIds?: string[]
  onSelectionChange?: (ids: string[]) => void
}

const STATUS_BADGE: Record<string, { label: string; class: string }> = {
  published:      { label: 'Terbit',              class: 'bg-green-100 text-green-700' },
  pending_review: { label: 'Menunggu Persetujuan', class: 'bg-amber-100 text-amber-700' },
  rejected:       { label: 'Ditolak',             class: 'bg-red-100 text-red-700 cursor-pointer hover:bg-red-200' },
  draft:          { label: 'Draf',                class: 'bg-neutral-100 text-neutral-500' },
  archived:       { label: 'Diarsipkan',          class: 'bg-neutral-100 text-neutral-500' },
}

export function ArticleListTable({
  articles,
  sortColumn = 'created_at',
  sortOrder = 'desc',
  selectedIds: externalSelectedIds = [],
  onSelectionChange,
}: ArticleListTableProps) {
  const searchParams = useSearchParams()
  const [rejectionModal, setRejectionModal] = useState<{
    isOpen: boolean
    reason: string | null
    articleTitle: string
  }>({ isOpen: false, reason: null, articleTitle: '' })

  // Use external selection state if provided, otherwise use internal state
  const [internalSelectedIds, setInternalSelectedIds] = useState<string[]>([])
  const selectedIds = externalSelectedIds.length > 0 || onSelectionChange ? externalSelectedIds : internalSelectedIds

  // Bulk actions state
  const [isProcessing, setIsProcessing] = useState(false)

  const updateSelection = (newIds: string[]) => {
    if (onSelectionChange) {
      onSelectionChange(newIds)
    } else {
      setInternalSelectedIds(newIds)
    }
  }

  const showRejectionReason = (article: Article) => {
    setRejectionModal({
      isOpen: true,
      reason: article.rejection_reason,
      articleTitle: article.title,
    })
  }

  const buildSortHref = (column: SortColumn) => {
    const params = new URLSearchParams(searchParams.toString())

    if (sortColumn === column) {
      // Toggle order if clicking the same column
      params.set('order', sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      // Set new column and reset to ascending
      params.set('sort', column)
      params.set('order', 'asc')
    }
    // Reset to page 1 when changing sort
    params.delete('page')

    return `/admin/artikel?${params.toString()}`
  }

  const renderSortHeader = (column: SortColumn, label: string, className?: string) => (
    <th className={className}>
      <Link
        href={buildSortHref(column)}
        className="flex items-center gap-1 text-xs font-semibold text-neutral-500 uppercase tracking-wider hover:text-neutral-700 transition-colors"
        tabIndex={0}
        role="columnheader"
        aria-sort={sortColumn === column ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
      >
        {label}
        {sortColumn === column && (
          sortOrder === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />
        )}
      </Link>
    </th>
  )

  // Bulk action handlers
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      updateSelection(articles.map(a => a.id))
    } else {
      updateSelection([])
    }
  }

  const handleSelectOne = (id: string, checked: boolean) => {
    if (checked) {
      updateSelection([...selectedIds, id])
    } else {
      updateSelection(selectedIds.filter(sid => sid !== id))
    }
  }

  const handleBulkAction = async (action: 'published' | 'draft' | 'archived' | 'delete') => {
    if (selectedIds.length === 0) return

    const confirmMessage = {
      published: `Terbitkan ${selectedIds.length} artikel yang dipilih?`,
      draft: `Kembalikan ${selectedIds.length} artikel ke draf?`,
      archived: `Arsipkan ${selectedIds.length} artikel yang dipilih?`,
      delete: `Hapus ${selectedIds.length} artikel yang dipilih? Tindakan ini tidak dapat dibatalkan.`,
    }[action]

    if (action === 'delete') {
      if (!confirm(confirmMessage)) return
    }

    setIsProcessing(true)
    try {
      const promises = selectedIds.map(id =>
        fetch(`/api/articles/${id}`, {
          method: action === 'delete' ? 'DELETE' : 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: action !== 'delete' ? JSON.stringify({ status: action }) : undefined,
        })
      )

      const results = await Promise.allSettled(promises)
      const failures = results.filter(r => r.status === 'rejected')

      if (failures.length === 0) {
        const messages = {
          published: 'Artikel berhasil diterbitkan.',
          draft: 'Artikel dikembalikan ke draf.',
          archived: 'Artikel diarsipkan.',
          delete: 'Artikel berhasil dihapus.',
        }
        toast.success(messages[action])

        if (action !== 'delete') {
          // Refresh page after successful bulk action
          window.location.reload()
        } else {
          window.location.reload()
        }
      } else {
        toast.error(`${failures.length} artikel gagal diproses.`)
      }
    } catch (err) {
      toast.error('Gagal memproses artikel.')
    } finally {
      setIsProcessing(false)
      updateSelection([])
    }
  }

  const allSelected = articles.length > 0 && selectedIds.length === articles.length
  const someSelected = selectedIds.length > 0 && !allSelected

  return (
    <>
      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <div className="bg-brand-50 border border-brand-200 px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-brand-900">
              {selectedIds.length} artikel dipilih
            </span>
            <button
              onClick={() => updateSelection([])}
              className="text-sm text-brand-600 hover:text-brand-800 underline"
            >
              Batal pilih
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleBulkAction('published')}
              disabled={isProcessing}
              className="flex items-center gap-2 px-3 py-1.5 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white text-xs font-medium rounded-lg transition-colors"
              title="Terbitkan"
            >
              <CheckCircle2 size={14} />
              Terbitkan
            </button>
            <button
              onClick={() => handleBulkAction('draft')}
              disabled={isProcessing}
              className="flex items-center gap-2 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 disabled:bg-amber-400 text-white text-xs font-medium rounded-lg transition-colors"
              title="Kembalikan ke Draf"
            >
              Kembalikan ke Draf
            </button>
            <button
              onClick={() => handleBulkAction('archived')}
              disabled={isProcessing}
              className="flex items-center gap-2 px-3 py-1.5 bg-neutral-600 hover:bg-neutral-700 disabled:bg-neutral-400 text-white text-xs font-medium rounded-lg transition-colors"
              title="Arsipkan"
            >
              <Archive size={14} />
              Arsipkan
            </button>
            <button
              onClick={() => handleBulkAction('delete')}
              disabled={isProcessing}
              className="flex items-center gap-2 px-3 py-1.5 bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white text-xs font-medium rounded-lg transition-colors"
              title="Hapus"
            >
              <Trash2 size={14} />
              Hapus
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-100">
              {/* Checkbox column */}
              <th className="px-4 py-3 w-10">
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(input) => {
                    if (input) input.indeterminate = someSelected
                  }}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  className="rounded border-neutral-300 cursor-pointer"
                  aria-label="Pilih semua artikel"
                />
              </th>
              {renderSortHeader('title', 'Artikel', 'text-left px-5 py-3 w-1/2')}
              <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wider hidden md:table-cell">Kategori</th>
              {renderSortHeader('status', 'Status', 'text-left px-4 py-3 hidden lg:table-cell')}
              <th className="text-left px-4 py-3 text-xs font-semibold text-neutral-500 uppercase tracking-wider hidden lg:table-cell">Statistik</th>
              {renderSortHeader('created_at', 'Tanggal', 'text-left px-4 py-3 hidden xl:table-cell')}
              <th className="px-4 py-3 w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-50">
            {articles.map((article) => {
              const badge = STATUS_BADGE[article.status] ?? STATUS_BADGE.draft
              const isSelected = selectedIds.includes(article.id)

              return (
                <tr
                  key={article.id}
                  className={cn(
                    "hover:bg-neutral-25 group transition-colors",
                    isSelected && "bg-brand-50/50"
                  )}
                >
                  {/* Checkbox */}
                  <td className="px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => handleSelectOne(article.id, e.target.checked)}
                      className="rounded border-neutral-300 cursor-pointer"
                      aria-label={`Pilih ${article.title}`}
                    />
                  </td>

                  {/* Title + thumbnail */}
                  <td className="px-5 py-3.5">
                    <div className="flex items-start gap-3">
                      {article.cover_image && (
                        <div className="hidden sm:block relative w-14 h-10 rounded-lg overflow-hidden shrink-0 bg-neutral-100">
                          <img
                            src={article.cover_image}
                            alt={article.title}
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-neutral-800 line-clamp-2 leading-snug">
                          {article.title}
                        </p>
                        {article.excerpt && (
                          <p className="text-xs text-neutral-500 line-clamp-1 mt-0.5">{article.excerpt}</p>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Category */}
                  <td className="px-4 py-3.5 hidden md:table-cell">
                    {article.category_name ? (
                      <span
                        className="inline-block whitespace-nowrap px-2.5 py-0.5 text-xs font-semibold rounded-full"
                        style={{ backgroundColor: `${article.category_color ?? '#1a3c6e'}18`, color: article.category_color ?? '#1a3c6e' }}
                      >
                        {article.category_name}
                      </span>
                    ) : (
                      <span className="text-neutral-300 text-xs">—</span>
                    )}
                  </td>

                  {/* Status */}
                  <td className="px-4 py-3.5 hidden lg:table-cell">
                    <span
                      className={cn('px-2 py-0.5 text-xs font-semibold rounded-full', badge.class)}
                      onClick={() => article.status === 'rejected' && showRejectionReason(article)}
                    >
                      {badge.label}
                    </span>
                    {article.is_featured && (
                      <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 rounded-full uppercase">
                        Unggulan
                      </span>
                    )}
                  </td>

                  {/* Stats */}
                  <td className="px-4 py-3.5 hidden lg:table-cell">
                    <div className="flex items-center gap-3 text-xs text-neutral-400">
                      <span className="flex items-center gap-1">
                        <Eye size={12} /> {article.view_count.toLocaleString('id-ID')}
                      </span>
                      <span className="flex items-center gap-1">
                        <Heart size={12} /> {article.like_count}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock size={12} /> {article.reading_time}m
                      </span>
                    </div>
                  </td>

                  {/* Date */}
                  <td className="px-4 py-3.5 hidden xl:table-cell text-xs text-neutral-400">
                    {formatDateShort(article.published_at ?? article.created_at)}
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-3.5">
                    <ArticleRowActions
                      articleId={article.id}
                      slug={article.slug}
                      status={article.status}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Rejection Reason Modal */}
      <RejectionReasonModal
        isOpen={rejectionModal.isOpen}
        onClose={() => setRejectionModal({ isOpen: false, reason: null, articleTitle: '' })}
        reason={rejectionModal.reason}
        articleTitle={rejectionModal.articleTitle}
      />
    </>
  )
}
