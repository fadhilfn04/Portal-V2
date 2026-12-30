'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, Building2, CheckCheck, ClipboardCheck, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { formatRelative } from '@/lib/utils/format-date'
import { cn } from '@/lib/utils/cn'

interface NotificationItem {
  id: string
  title: string
  status: string
  branch_name: string | null
  author_name: string | null
  created_at: string
  updated_at: string
}

interface NotificationsResponse {
  pending_count: number
  items: NotificationItem[]
}

const READ_AT_KEY = 'peduatel_admin_notif_read_at'

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  pending_review: { label: 'Menunggu Review', className: 'bg-amber-100 text-amber-800' },
  published: { label: 'Terbit', className: 'bg-green-100 text-green-800' },
  draft: { label: 'Draf', className: 'bg-neutral-100 text-neutral-700' },
}

export function AdminNotifications() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [lastReadAt, setLastReadAt] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const seenStatusesRef = useRef<Map<string, string> | null>(null)

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        setLastReadAt(localStorage.getItem(READ_AT_KEY))
      } catch {
        // Ignore storage errors
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  // Subscribe to Supabase Realtime for instant article inserts/status updates
  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel('admin-article-notifications')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'articles' },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['admin-notifications'] })
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'articles' },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['admin-notifications'] })
        }
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [queryClient])

  const { data } = useQuery<NotificationsResponse>({
    queryKey: ['admin-notifications'],
    queryFn: async () => {
      const res = await fetch('/api/admin/notifications', { cache: 'no-store' })
      if (!res.ok) throw new Error('Failed to fetch notifications')
      return res.json()
    },
    staleTime: 0,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  })

  // Trigger a toast when a brand-new article arrives OR transitions to pending_review
  useEffect(() => {
    if (!data?.items) return

    if (seenStatusesRef.current === null) {
      seenStatusesRef.current = new Map(data.items.map((item) => [item.id, item.status]))
      return
    }

    const alerts = data.items.filter((item) => {
      const prevStatus = seenStatusesRef.current!.get(item.id)
      if (!prevStatus) return true
      return prevStatus !== 'pending_review' && item.status === 'pending_review'
    })

    // Sync map with latest statuses
    data.items.forEach((item) => {
      seenStatusesRef.current!.set(item.id, item.status)
    })

    alerts.forEach((item) => {
      const source = item.branch_name ?? item.author_name ?? 'Cabang'
      toast.info(
        item.status === 'pending_review'
          ? `Berita menunggu review dari ${source}`
          : `Berita baru dari ${source}`,
        {
          description: item.title,
          duration: 6000,
          action: {
            label: item.status === 'pending_review' ? 'Tinjau' : 'Lihat',
            onClick: () => {
              router.push(
                item.status === 'pending_review'
                  ? '/admin/approval'
                  : `/admin/artikel/${item.id}/edit`
              )
            },
          },
        }
      )
    })
  }, [data, router])

  const items = data?.items ?? []
  const unreadCount = items.filter((item) => {
    if (item.status === 'pending_review') {
      if (!lastReadAt) return true
      const eventTime = item.updated_at || item.created_at
      return new Date(eventTime) > new Date(lastReadAt)
    }
    return false
  }).length
  const badgeCount = unreadCount > 0 ? unreadCount : 0

  const markAllRead = () => {
    const now = new Date().toISOString()
    setLastReadAt(now)
    try {
      localStorage.setItem(READ_AT_KEY, now)
    } catch {
      // Ignore storage errors
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          badgeCount > 0
            ? `Notifikasi berita (${badgeCount} belum dibaca)`
            : 'Notifikasi berita'
        }
        aria-haspopup="true"
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100 hover:text-brand-600 transition-colors"
      >
        <Bell size={19} />
        {badgeCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white leading-none shadow-sm">
            {badgeCount > 9 ? '9+' : badgeCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Daftar notifikasi berita cabang"
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-neutral-200 bg-white shadow-xl overflow-hidden z-[120]"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-150 bg-neutral-50">
            <div>
              <p className="text-sm font-bold text-neutral-900">Notifikasi Berita</p>
              <p className="text-xs text-neutral-500">
                {data?.pending_count ?? 0} menunggu persetujuan
              </p>
            </div>
            {badgeCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
              >
                <CheckCheck size={14} />
                Tandai dibaca
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-neutral-100">
            {items.length === 0 ? (
              <div className="py-10 text-center text-sm text-neutral-500">
                Belum ada berita baru.
              </div>
            ) : (
              items.map((item) => {
                const statusInfo = STATUS_LABELS[item.status] ?? {
                  label: item.status,
                  className: 'bg-neutral-100 text-neutral-700',
                }
                const targetHref =
                  item.status === 'pending_review'
                    ? '/admin/approval'
                    : `/admin/artikel/${item.id}/edit`

                return (
                  <Link
                    key={item.id}
                    href={targetHref}
                    onClick={() => setOpen(false)}
                    className="flex items-start gap-3 px-4 py-3 hover:bg-neutral-50 transition-colors"
                  >
                    <div
                      className={cn(
                        'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                        item.status === 'pending_review'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-brand-50 text-brand-600'
                      )}
                    >
                      {item.status === 'pending_review' ? (
                        <ClipboardCheck size={16} />
                      ) : (
                        <FileText size={16} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-neutral-800 line-clamp-2 leading-snug">
                        {item.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500">
                        {item.branch_name && (
                          <span className="inline-flex items-center gap-1 font-medium text-brand-700">
                            <Building2 size={11} />
                            {item.branch_name}
                          </span>
                        )}
                        {!item.branch_name && item.author_name && (
                          <span>{item.author_name}</span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span suppressHydrationWarning>
                          {formatRelative(item.created_at)}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold',
                          statusInfo.className
                        )}
                      >
                        {statusInfo.label}
                      </span>
                    </div>
                  </Link>
                )
              })
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-neutral-150 bg-neutral-50 px-4 py-2.5 text-center">
            <Link
              href="/admin/approval"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-brand-600 hover:text-brand-700 hover:underline"
            >
              Lihat Halaman Persetujuan →
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
