'use client'

import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils/cn'

interface CommentsExportButtonProps {
  status?: 'approved' | 'pending' | 'rejected' | 'all'
}

export function CommentsExportButton({ status = 'all' }: CommentsExportButtonProps) {
  const [loading, setLoading] = useState(false)

  const handleExport = async () => {
    setLoading(true)
    try {
      // Build query params for export
      const params = new URLSearchParams()
      if (status && status !== 'all') {
        params.set('status', status)
      }

      const response = await fetch(`/api/comments/export?${params.toString()}`)

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Gagal mengekspor komentar')
      }

      // Get filename from Content-Disposition header
      const contentDisposition = response.headers.get('Content-Disposition')
      let filename = 'komentar.xlsx'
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

      toast.success('Komentar berhasil diekspor!')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengekspor komentar')
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={handleExport}
      disabled={loading}
      className={cn(
        'flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors',
        loading
          ? 'bg-neutral-100 text-neutral-400'
          : 'bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-50'
      )}
    >
      {loading ? (
        <>
          <Loader2 size={14} className="animate-spin" />
          Mengekspor…
        </>
      ) : (
        <>
          <Download size={14} />
          Ekspor Excel
        </>
      )}
    </button>
  )
}
