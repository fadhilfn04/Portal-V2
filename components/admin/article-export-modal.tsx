'use client'

import { useState, useEffect } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Download, Loader2, Check, X, FileSpreadsheet } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils/cn'

// Available export columns with human-readable labels
const EXPORT_COLUMNS = [
  { key: 'no', label: 'No', fixed: true },
  { key: 'title', label: 'Judul', fixed: false },
  { key: 'slug', label: 'Slug', fixed: false },
  { key: 'category', label: 'Kategori', fixed: false },
  { key: 'author', label: 'Penulis', fixed: false },
  { key: 'status', label: 'Status', fixed: false },
  { key: 'published_at', label: 'Tanggal Terbit', fixed: false },
  { key: 'created_at', label: 'Tanggal Dibuat', fixed: false },
  { key: 'updated_at', label: 'Tanggal Diperbarui', fixed: false },
  { key: 'views', label: 'Views', fixed: false },
  { key: 'likes', label: 'Likes', fixed: false },
  { key: 'comments', label: 'Komentar', fixed: false },
  { key: 'reading_time', label: 'Menit Baca', fixed: false },
  { key: 'is_featured', label: 'Unggulan', fixed: false },
  { key: 'excerpt', label: 'Ringkasan', fixed: false },
  { key: 'tags', label: 'Tags', fixed: false },
] as const

const DEFAULT_SELECTED_COLUMNS: ExportColumnKey[] = [
  'no', 'title', 'category', 'author', 'status', 'published_at',
  'created_at', 'views', 'likes', 'comments', 'reading_time', 'tags'
]

type RecordScope = 'current_page' | 'selected' | 'all_filtered' | 'all'
type ExportColumnKey = (typeof EXPORT_COLUMNS)[number]['key']

interface ArticleExportModalProps {
  isOpen: boolean
  onClose: () => void
  // Current table state
  currentPageCount: number
  filteredTotal: number
  totalRecords: number
  selectedIds: string[]
  hasFilters: boolean
  // Current filter params
  filterParams: {
    status?: string
    q?: string
    dateFrom?: string
    dateTo?: string
    sort?: string
    order?: string
  }
}

export function ArticleExportModal({
  isOpen,
  onClose,
  currentPageCount,
  filteredTotal,
  totalRecords,
  selectedIds,
  hasFilters,
  filterParams,
}: ArticleExportModalProps) {
  const [recordScope, setRecordScope] = useState<RecordScope>('all_filtered')
  const [selectedColumns, setSelectedColumns] = useState<Set<ExportColumnKey>>(
    () => new Set(DEFAULT_SELECTED_COLUMNS)
  )
  const [isExporting, setIsExporting] = useState(false)

  // Reset state when modal opens (deferred to avoid sync setState in effect)
  useEffect(() => {
    if (!isOpen) return
    const frame = requestAnimationFrame(() => {
      setRecordScope('all_filtered')
      setSelectedColumns(new Set(DEFAULT_SELECTED_COLUMNS))
    })
    return () => cancelAnimationFrame(frame)
  }, [isOpen])

  const toggleColumn = (key: ExportColumnKey) => {
    const newSelected = new Set(selectedColumns)
    if (newSelected.has(key)) {
      // Don't allow deselecting fixed columns
      if (!EXPORT_COLUMNS.find(c => c.key === key)?.fixed) {
        newSelected.delete(key)
      }
    } else {
      newSelected.add(key)
    }
    setSelectedColumns(newSelected)
  }

  const selectAllColumns = () => {
    setSelectedColumns(new Set(EXPORT_COLUMNS.map(c => c.key)))
  }

  const clearAllColumns = () => {
    // Keep fixed columns
    const fixedColumns = EXPORT_COLUMNS
      .filter(c => c.fixed)
      .map(c => c.key)
    setSelectedColumns(new Set(fixedColumns))
  }

  const getRecordCount = () => {
    switch (recordScope) {
      case 'current_page':
        return currentPageCount
      case 'selected':
        return selectedIds.length
      case 'all_filtered':
        return filteredTotal
      case 'all':
        return totalRecords
      default:
        return 0
    }
  }

  const getRecordScopeLabel = () => {
    switch (recordScope) {
      case 'current_page':
        return 'Halaman ini'
      case 'selected':
        return `${selectedIds.length} artikel dipilih`
      case 'all_filtered':
        return hasFilters ? `Semua yang cocok (${filteredTotal})` : 'Semua artikel'
      case 'all':
        return `Semua artikel (${totalRecords})`
    }
  }

  const isExportDisabled = () => {
    // No columns selected
    if (selectedColumns.size === 0) return true

    // Selected scope but no records selected
    if (recordScope === 'selected' && selectedIds.length === 0) return true

    // No matching records
    if (getRecordCount() === 0) return true

    return false
  }

  const getValidationMessage = () => {
    if (selectedColumns.size === 0) {
      return 'Pilih minimal satu kolom'
    }
    if (recordScope === 'selected' && selectedIds.length === 0) {
      return 'Pilih minimal satu artikel'
    }
    if (getRecordCount() === 0) {
      return 'Tidak ada artikel untuk diekspor'
    }
    return ''
  }

  const handleExport = async () => {
    if (isExportDisabled()) {
      toast.error(getValidationMessage())
      return
    }

    setIsExporting(true)
    try {
      // Build request payload
      const params = new URLSearchParams()

      // Add record scope
      params.set('scope', recordScope)

      // Add selected IDs if scope is 'selected'
      if (recordScope === 'selected') {
        params.set('ids', selectedIds.join(','))
      }

      // Add columns
      params.set('columns', Array.from(selectedColumns).join(','))

      // Add existing filters for all_filtered or all scopes
      if (recordScope === 'all_filtered' || recordScope === 'all') {
        if (filterParams.status) params.set('status', filterParams.status)
        if (filterParams.q) params.set('q', filterParams.q)
        if (filterParams.dateFrom) params.set('dateFrom', filterParams.dateFrom)
        if (filterParams.dateTo) params.set('dateTo', filterParams.dateTo)
        if (filterParams.sort) params.set('sort', filterParams.sort)
        if (filterParams.order) params.set('order', filterParams.order)
      }

      const response = await fetch(`/api/articles/export/config?${params.toString()}`)

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Gagal mengekspor artikel')
      }

      // Get filename from Content-Disposition header
      const contentDisposition = response.headers.get('Content-Disposition')
      let filename = 'artikel.xlsx'
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="(.+)"/)
        if (match) filename = match[1]
      }

      // Download file
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      toast.success(`${getRecordCount()} artikel berhasil diekspor!`)
      onClose()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengekspor artikel')
    } finally {
      setIsExporting(false)
    }
  }

  const isFixedColumn = (key: ExportColumnKey) => {
    return EXPORT_COLUMNS.find(c => c.key === key)?.fixed
  }

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && !isExporting && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 z-50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg bg-white rounded-2xl shadow-xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] max-h-[90vh] overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-neutral-100 shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50">
                <FileSpreadsheet size={20} className="text-brand-600" />
              </div>
              <div>
                <Dialog.Title className="text-lg font-bold text-neutral-900 font-heading">
                  Ekspor Artikel
                </Dialog.Title>
                <Dialog.Description className="text-xs text-neutral-500 mt-0.5">
                  Pilih data dan kolom yang ingin diekspor
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                disabled={isExporting}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition-colors disabled:opacity-40"
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Record Selection */}
            <section>
              <h3 className="text-sm font-semibold text-neutral-900 mb-3">Artikel yang diekspor</h3>
              <div className="space-y-2">
                <label
                  className={cn(
                    'flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors',
                    recordScope === 'current_page'
                      ? 'border-brand-300 bg-brand-50'
                      : 'border-neutral-200 hover:bg-neutral-50'
                  )}
                >
                  <input
                    type="radio"
                    name="scope"
                    checked={recordScope === 'current_page'}
                    onChange={() => setRecordScope('current_page')}
                    disabled={isExporting}
                    className="w-4 h-4 text-brand-600 border-neutral-300 focus:ring-brand-500"
                  />
                  <div className="flex-1">
                    <span className="text-sm font-medium text-neutral-700">
                      Halaman ini
                    </span>
                    <span className="text-xs text-neutral-500 ml-2">
                      ({currentPageCount} artikel)
                    </span>
                  </div>
                </label>

                <label
                  className={cn(
                    'flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors',
                    recordScope === 'selected'
                      ? 'border-brand-300 bg-brand-50'
                      : 'border-neutral-200 hover:bg-neutral-50'
                  )}
                >
                  <input
                    type="radio"
                    name="scope"
                    checked={recordScope === 'selected'}
                    onChange={() => setRecordScope('selected')}
                    disabled={isExporting}
                    className="w-4 h-4 text-brand-600 border-neutral-300 focus:ring-brand-500"
                  />
                  <div className="flex-1">
                    <span className="text-sm font-medium text-neutral-700">
                      Artikel yang dipilih
                    </span>
                    <span className={cn('text-xs ml-2', selectedIds.length > 0 ? 'text-neutral-500' : 'text-red-500')}>
                      ({selectedIds.length} dipilih)
                    </span>
                  </div>
                </label>

                <label
                  className={cn(
                    'flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors',
                    recordScope === 'all_filtered'
                      ? 'border-brand-300 bg-brand-50'
                      : 'border-neutral-200 hover:bg-neutral-50'
                  )}
                >
                  <input
                    type="radio"
                    name="scope"
                    checked={recordScope === 'all_filtered'}
                    onChange={() => setRecordScope('all_filtered')}
                    disabled={isExporting}
                    className="w-4 h-4 text-brand-600 border-neutral-300 focus:ring-brand-500"
                  />
                  <div className="flex-1">
                    <span className="text-sm font-medium text-neutral-700">
                      {hasFilters ? 'Semua yang cocok dengan filter' : 'Semua artikel'}
                    </span>
                    <span className="text-xs text-neutral-500 ml-2">
                      ({filteredTotal} artikel)
                    </span>
                  </div>
                </label>

                <label
                  className={cn(
                    'flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors',
                    recordScope === 'all'
                      ? 'border-brand-300 bg-brand-50'
                      : 'border-neutral-200 hover:bg-neutral-50'
                  )}
                >
                  <input
                    type="radio"
                    name="scope"
                    checked={recordScope === 'all'}
                    onChange={() => setRecordScope('all')}
                    disabled={isExporting}
                    className="w-4 h-4 text-brand-600 border-neutral-300 focus:ring-brand-500"
                  />
                  <div className="flex-1">
                    <span className="text-sm font-medium text-neutral-700">
                      Semua artikel tanpa filter
                    </span>
                    <span className="text-xs text-neutral-500 ml-2">
                      ({totalRecords} artikel)
                    </span>
                  </div>
                </label>
              </div>

              {/* Filter summary */}
              {hasFilters && (recordScope === 'all_filtered' || recordScope === 'all') && (
                <div className="mt-2 p-2 bg-neutral-50 rounded-lg text-xs text-neutral-600">
                  <span className="font-medium">Filter aktif:</span> {recordScope === 'all_filtered' ? 'Diterapkan' : 'Diabaikan'}
                </div>
              )}
            </section>

            {/* Column Selection */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-neutral-900">Kolom yang diekspor</h3>
                <span className="text-xs text-neutral-500">
                  {selectedColumns.size} dipilih
                </span>
              </div>
              <div className="flex items-center gap-2 mb-3">
                <button
                  type="button"
                  onClick={selectAllColumns}
                  disabled={isExporting}
                  className="text-xs text-brand-600 hover:text-brand-700 font-medium"
                >
                  Pilih Semua
                </button>
                <span className="text-neutral-300">•</span>
                <button
                  type="button"
                  onClick={clearAllColumns}
                  disabled={isExporting}
                  className="text-xs text-neutral-500 hover:text-neutral-700"
                >
                  Hapus Semua
                </button>
              </div>
              <div className="border border-neutral-200 rounded-xl divide-y divide-neutral-100 max-h-64 overflow-y-auto">
                {EXPORT_COLUMNS.map((column) => {
                  const isSelected = selectedColumns.has(column.key)
                  const isFixed = column.fixed

                  return (
                    <label
                      key={column.key}
                      className={cn(
                        'flex items-center gap-3 p-3 cursor-pointer transition-colors',
                        isSelected && 'bg-neutral-50'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleColumn(column.key)}
                        disabled={isExporting || isFixed}
                        className={cn(
                          'w-4 h-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500',
                          isFixed && 'opacity-50 cursor-not-allowed'
                        )}
                      />
                      <span className={cn(
                        'text-sm',
                        isSelected ? 'text-neutral-900 font-medium' : 'text-neutral-600',
                        isFixed && 'text-neutral-400'
                      )}>
                        {column.label}
                        {isFixed && <span className="ml-1 text-xs">(wajib)</span>}
                      </span>
                      {isSelected && (
                        <Check size={14} className="ml-auto text-brand-600" />
                      )}
                    </label>
                  )
                })}
              </div>
            </section>
          </div>

          {/* Footer with Summary */}
          <div className="border-t border-neutral-100 p-5 shrink-0 space-y-4">
            {/* Export Summary */}
            <div className="bg-neutral-50 rounded-xl p-4 text-sm">
              <h4 className="font-semibold text-neutral-900 mb-2">Ringkasan Ekspor</h4>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-neutral-500">Artikel:</span>
                  <span className="ml-2 font-medium text-neutral-900">
                    {getRecordCount()}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500">Kolom:</span>
                  <span className="ml-2 font-medium text-neutral-900">
                    {selectedColumns.size}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500">Format:</span>
                  <span className="ml-2 font-medium text-neutral-900">Excel (.xlsx)</span>
                </div>
                <div>
                  <span className="text-neutral-500">Scope:</span>
                  <span className="ml-2 font-medium text-neutral-900">
                    {getRecordScopeLabel()}
                  </span>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3">
              <Dialog.Close asChild>
                <button
                  type="button"
                  disabled={isExporting}
                  className="flex-1 px-4 py-2.5 text-sm font-medium text-neutral-700 border border-neutral-200 rounded-xl hover:bg-neutral-50 transition-colors disabled:opacity-40"
                >
                  Batal
                </button>
              </Dialog.Close>
              <button
                onClick={handleExport}
                disabled={isExportDisabled() || isExporting}
                className={cn(
                  'flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl transition-colors',
                  isExportDisabled() || isExporting
                    ? 'bg-neutral-100 text-neutral-400 cursor-not-allowed'
                    : 'bg-brand-600 text-white hover:bg-brand-700'
                )}
              >
                {isExporting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Mengekspor…
                  </>
                ) : (
                  <>
                    <Download size={16} />
                    Ekspor Excel
                  </>
                )}
              </button>
            </div>

            {/* Validation Message */}
            {isExportDisabled() && getValidationMessage() && (
              <p className="text-xs text-red-500 text-center">
                {getValidationMessage()}
              </p>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
