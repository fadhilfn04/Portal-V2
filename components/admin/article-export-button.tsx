'use client'

import { useState } from 'react'
import { Download } from 'lucide-react'
import { cn } from '@/lib/utils/cn'
import { ArticleExportModal } from './article-export-modal'

interface ArticleExportButtonProps {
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

export function ArticleExportButton({
  currentPageCount,
  filteredTotal,
  totalRecords,
  selectedIds,
  hasFilters,
  filterParams,
}: ArticleExportButtonProps) {
  const [isModalOpen, setIsModalOpen] = useState(false)

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className={cn(
          'flex items-center gap-2 px-4 py-2.5 bg-white border border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50 text-neutral-700 text-sm font-semibold rounded-xl transition-all shadow-sm'
        )}
      >
        <Download size={16} />
        Ekspor Excel
      </button>

      <ArticleExportModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currentPageCount={currentPageCount}
        filteredTotal={filteredTotal}
        totalRecords={totalRecords}
        selectedIds={selectedIds}
        hasFilters={hasFilters}
        filterParams={filterParams}
      />
    </>
  )
}
