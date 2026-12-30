'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search, Filter, RefreshCw, User, Edit, Trash2, CheckCircle, Send, type LucideIcon } from 'lucide-react'
import { formatDateTime } from '@/lib/utils/format-date'
import { cn } from '@/lib/utils/cn'

type AuditLog = {
  id: string
  action: string
  resource_type: string
  resource_id: string | null
  details: Record<string, unknown> | null
  ip_address: string | null
  created_at: string
  profiles: { full_name: string | null } | null
}

const ACTION_LABELS: Record<string, { label: string; icon: LucideIcon; color: string }> = {
  create: { label: 'Dibuat', icon: CheckCircle, color: 'bg-green-100 text-green-700' },
  update: { label: 'Diubah', icon: Edit, color: 'bg-blue-100 text-blue-700' },
  delete: { label: 'Dihapus', icon: Trash2, color: 'bg-red-100 text-red-700' },
  publish: { label: 'Diterbitkan', icon: Send, color: 'bg-green-100 text-green-700' },
  broadcast: { label: 'Broadcast', icon: Send, color: 'bg-purple-100 text-purple-700' },
}

const RESOURCE_LABELS: Record<string, string> = {
  article: 'Artikel',
  category: 'Kategori',
  comment: 'Komentar',
  broadcast: 'Broadcast',
  profile: 'Pengguna',
}

export function AuditLogsList() {
  const [page, setPage] = useState(1)
  const perPage = 50
  const [filters, setFilters] = useState({
    resource_type: '',
    action: '',
  })

  // Build query params
  const params = new URLSearchParams({
    page: page.toString(),
    limit: perPage.toString(),
  })
  if (filters.resource_type) params.append('resource_type', filters.resource_type)
  if (filters.action) params.append('action', filters.action)

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['audit-logs', page, filters],
    queryFn: async () => {
      const res = await fetch(`/api/audit-logs?${params.toString()}`)
      if (!res.ok) throw new Error('Failed to fetch audit logs')
      return res.json()
    },
  })

  const logs = data?.data ?? []
  const total = data?.total ?? 0
  const totalPages = data?.total_pages ?? 1

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-2xl border border-neutral-150 p-4 flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-sm text-neutral-600">
          <Filter size={16} />
          <span className="font-medium">Filter:</span>
        </div>

        <select
          value={filters.resource_type}
          onChange={(e) => { setFilters({ ...filters, resource_type: e.target.value }); setPage(1) }}
          className="h-9 px-3 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-brand-400"
        >
          <option value="">Semua Resource</option>
          <option value="article">Artikel</option>
          <option value="category">Kategori</option>
          <option value="comment">Komentar</option>
          <option value="broadcast">Broadcast</option>
        </select>

        <select
          value={filters.action}
          onChange={(e) => { setFilters({ ...filters, action: e.target.value }); setPage(1) }}
          className="h-9 px-3 text-sm rounded-lg border border-neutral-200 bg-white focus:outline-none focus:border-brand-400"
        >
          <option value="">Semua Aksi</option>
          <option value="create">Dibuat</option>
          <option value="update">Diubah</option>
          <option value="delete">Dihapus</option>
        </select>

        <button
          onClick={() => refetch()}
          className="ml-auto p-2 rounded-lg hover:bg-neutral-100 transition-colors"
          title="Refresh"
        >
          <RefreshCw size={16} className="text-neutral-500" />
        </button>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-2xl border border-neutral-150 overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <RefreshCw size={24} className="animate-spin text-neutral-300" />
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-neutral-500 font-medium">Belum ada log aktivitas</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                      Waktu
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                      Pengguna
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                      Aksi
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                      Resource
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                      Detail
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {logs.map((log: AuditLog) => {
                    const actionInfo = ACTION_LABELS[log.action] || {
                      label: log.action,
                      icon: Edit,
                      color: 'bg-neutral-100 text-neutral-600'
                    }
                    const ActionIcon = actionInfo.icon
                    const resourceLabel = RESOURCE_LABELS[log.resource_type] || log.resource_type

                    return (
                      <tr key={log.id} className="hover:bg-neutral-50 transition-colors">
                        <td className="px-5 py-4 text-xs text-neutral-500 whitespace-nowrap">
                          {formatDateTime(log.created_at)}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <div className="h-7 w-7 rounded-full bg-gradient-to-br from-brand-200 to-brand-400 flex items-center justify-center shrink-0">
                              <User size={12} className="text-white" />
                            </div>
                            <span className="text-sm font-medium text-neutral-700">
                              {log.profiles?.full_name || 'System'}
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className={cn('inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-lg', actionInfo.color)}>
                            <ActionIcon size={12} />
                            {actionInfo.label}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="text-sm text-neutral-600">{resourceLabel}</span>
                          {log.resource_id && (
                            <span className="text-xs text-neutral-400 ml-1 font-mono">
                              ({log.resource_id.slice(0, 8)}…)
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          {log.details && typeof log.details === 'object' && (
                            <div className="text-xs text-neutral-500">
                              {typeof log.details.title === 'string' && (
                                <span className="line-clamp-1">&ldquo;{log.details.title}&rdquo;</span>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between px-5 py-4 border-t border-neutral-150 bg-neutral-50">
              <p className="text-xs text-neutral-500">
                Menampilkan {((page - 1) * perPage) + 1}–{Math.min(page * perPage, total)} dari {total}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(Math.max(1, page - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  ← Sebelumnya
                </button>
                <span className="text-xs text-neutral-600">
                  Halaman {page} dari {totalPages}
                </span>
                <button
                  onClick={() => setPage(Math.min(totalPages, page + 1))}
                  disabled={page === totalPages}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Berikutnya →
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
