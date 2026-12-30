'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { ArticleListTable } from './article-list-table'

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

interface ArticleListClientWrapperProps {
  articles: Article[]
  sortColumn?: SortColumn
  sortOrder?: SortOrder
}

export function ArticleListClientWrapper({
  articles,
  sortColumn = 'created_at',
  sortOrder = 'desc',
}: ArticleListClientWrapperProps) {
  const router = useRouter()
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const supabase = createClient()

    const scheduleRefresh = () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current)
      refreshTimerRef.current = setTimeout(() => {
        router.refresh()
      }, 250)
    }

    const channel = supabase
      .channel('admin-articles-live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'articles' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'articles' },
        (payload) => {
          const next = payload.new as { title?: string; status?: string } | null
          const prev = payload.old as { status?: string } | null
          if (next?.status && next.status !== prev?.status) {
            if (next.status === 'published') {
              toast.success('Artikel telah disetujui dan terbit!', {
                description: next.title,
              })
            } else if (next.status === 'rejected') {
              toast.error('Artikel ditolak oleh super admin', {
                description: next.title,
              })
            }
          }
          scheduleRefresh()
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'articles' },
        scheduleRefresh
      )
      .subscribe()

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current)
      void supabase.removeChannel(channel)
    }
  }, [router])

  return (
    <ArticleListTable
      articles={articles}
      sortColumn={sortColumn}
      sortOrder={sortOrder}
      selectedIds={selectedIds}
      onSelectionChange={setSelectedIds}
    />
  )
}
