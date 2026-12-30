'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MoreHorizontal, Edit, ExternalLink, Trash2, Eye, EyeOff, Archive } from 'lucide-react'
import { toast } from 'sonner'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { cn } from '@/lib/utils/cn'

interface ArticleRowActionsProps {
  articleId: string
  slug: string
  status: string
}

export function ArticleRowActions({ articleId, slug, status }: ArticleRowActionsProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleDelete = async () => {
    if (!confirm('Hapus artikel ini? Tindakan ini tidak dapat dibatalkan.')) return
    setLoading(true)
    try {
      const res = await fetch(`/api/articles/${articleId}`, { method: 'DELETE' })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error)
      }
      toast.success('Artikel berhasil dihapus.')
      router.refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus artikel.')
    } finally {
      setLoading(false)
    }
  }

  const handleStatusChange = async (newStatus: 'published' | 'draft' | 'archived') => {
    setLoading(true)
    try {
      const res = await fetch(`/api/articles/${articleId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error)
      }
      const labels: Record<string, string> = {
        published: 'Artikel diterbitkan.',
        draft:     'Artikel dikembalikan ke draf.',
        archived:  'Artikel diarsipkan.',
      }
      toast.success(labels[newStatus])
      router.refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengubah status.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button
          disabled={loading}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 transition-colors disabled:opacity-40"
          aria-label="Menu aksi"
        >
          <MoreHorizontal size={16} />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="w-48 bg-white rounded-xl border border-neutral-150 shadow-lg py-1 overflow-hidden z-50"
          align="end"
          sideOffset={4}
        >
          <DropdownMenu.Item asChild>
            <Link
              href={`/admin/artikel/${articleId}/edit`}
              className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-neutral-700 hover:bg-neutral-50 transition-colors cursor-pointer outline-none"
            >
              <Edit size={15} className="text-neutral-400" />
              Edit Artikel
            </Link>
          </DropdownMenu.Item>

          {status === 'published' && (
            <DropdownMenu.Item asChild>
              <a
                href={`/artikel/${slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-neutral-700 hover:bg-neutral-50 transition-colors cursor-pointer outline-none"
              >
                <ExternalLink size={15} className="text-neutral-400" />
                Lihat di Portal
              </a>
            </DropdownMenu.Item>
          )}

          <DropdownMenu.Separator className="h-px bg-neutral-100 my-1" />

          {/* Submit/Resubmit button - only for draft and rejected */}
          {(status === 'draft' || status === 'rejected') && (
            <DropdownMenu.Item
              onClick={() => handleStatusChange('published')}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-green-700 hover:bg-green-50 transition-colors cursor-pointer outline-none"
            >
              <Eye size={15} className="text-green-500" />
              {status === 'rejected' ? 'Ajukan Ulang' : 'Ajukan'}
            </DropdownMenu.Item>
          )}
          {status === 'published' && (
            <DropdownMenu.Item
              onClick={() => handleStatusChange('draft')}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer outline-none"
            >
              <EyeOff size={15} className="text-amber-500" />
              Kembalikan ke Draf
            </DropdownMenu.Item>
          )}
          {status !== 'archived' && (
            <DropdownMenu.Item
              onClick={() => handleStatusChange('archived')}
              className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-neutral-600 hover:bg-neutral-50 transition-colors cursor-pointer outline-none"
            >
              <Archive size={15} className="text-neutral-400" />
              Arsipkan
            </DropdownMenu.Item>
          )}

          <DropdownMenu.Separator className="h-px bg-neutral-100 my-1" />

          <DropdownMenu.Item
            onClick={handleDelete}
            className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors cursor-pointer outline-none"
          >
            <Trash2 size={15} className="text-red-400" />
            Hapus Artikel
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
