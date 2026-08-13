'use client'

import { useState } from 'react'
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
  const [selectedIds, setSelectedIds] = useState<string[]>([])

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
