import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Newspaper, Eye, Heart, MessageSquare, Plus,
  TrendingUp, Clock, CheckCircle2, AlertCircle, Send, Tag,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { formatRelative } from '@/lib/utils/format-date'

export const metadata: Metadata = { title: 'Dashboard Admin' }

async function getDashboardStats() {
  const supabase = await createClient()

  const [
    articlesRes, viewsRes, likesRes, commentsRes,
    pendingCommentsRes, recentArticlesRes,
  ] = await Promise.all([
    supabase.from('articles').select('id', { count: 'exact' }).eq('status', 'published'),
    supabase.from('articles').select('view_count').eq('status', 'published'),
    supabase.from('articles').select('like_count').eq('status', 'published'),
    supabase.from('comments').select('id', { count: 'exact' }).eq('status', 'approved'),
    supabase.from('comments').select('id', { count: 'exact' }).eq('status', 'pending'),
    supabase.from('articles_with_author')
      .select()
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .limit(5),
  ])

  const totalViews = (viewsRes.data ?? []).reduce((sum, a) => sum + (a.view_count ?? 0), 0)
  const totalLikes = (likesRes.data ?? []).reduce((sum, a) => sum + (a.like_count ?? 0), 0)

  return {
    totalArticles: articlesRes.count ?? 0,
    totalViews,
    totalLikes,
    totalComments: commentsRes.count ?? 0,
    pendingComments: pendingCommentsRes.count ?? 0,
    recentArticles: recentArticlesRes.data ?? [],
  }
}

const STATS = (data: Awaited<ReturnType<typeof getDashboardStats>>) => [
  {
    label: 'Artikel Terbit',
    value: data.totalArticles.toLocaleString('id-ID'),
    icon: Newspaper,
    color: '#1a3c6e',
    bg: '#f0f5ff',
    href: '/admin/artikel',
  },
  {
    label: 'Total Dibaca',
    value: data.totalViews > 999
      ? `${(data.totalViews / 1000).toFixed(1)}k`
      : data.totalViews.toLocaleString('id-ID'),
    icon: Eye,
    color: '#0284c7',
    bg: '#f0f9ff',
    href: '/admin/analitik',
  },
  {
    label: 'Total Suka',
    value: data.totalLikes.toLocaleString('id-ID'),
    icon: Heart,
    color: '#e31837',
    bg: '#fff1f2',
    href: '/admin/analitik',
  },
  {
    label: 'Komentar Disetujui',
    value: data.totalComments.toLocaleString('id-ID'),
    icon: MessageSquare,
    color: '#059669',
    bg: '#f0fdf4',
    href: '/admin/komentar',
  },
]

export default async function AdminDashboardPage() {
  const stats = await getDashboardStats()
  const statCards = STATS(stats)

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-neutral-900 font-heading">Dashboard</h1>
          <p className="text-sm text-neutral-500 mt-0.5">Selamat datang di panel administrasi Portal PeduaTel</p>
        </div>
        <Link
          href="/admin/artikel/baru"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm shrink-0"
        >
          <Plus size={16} />
          Artikel Baru
        </Link>
      </div>

      {/* Pending comments alert */}
      {stats.pendingComments > 0 && (
        <div className="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
          <AlertCircle size={18} className="text-amber-600 shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-amber-800">
              {stats.pendingComments} komentar menunggu persetujuan
            </p>
            <p className="text-xs text-amber-600">Tinjau dan moderasi komentar dari pengunjung</p>
          </div>
          <Link
            href="/admin/komentar"
            className="text-xs font-semibold text-amber-700 hover:text-amber-900 border border-amber-300 px-3 py-1.5 rounded-lg hover:bg-amber-100 transition-colors"
          >
            Tinjau Sekarang
          </Link>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="group flex flex-col p-5 bg-white rounded-2xl border border-neutral-150 hover:border-neutral-200 hover:shadow-md transition-all"
          >
            <div className="flex items-center justify-between mb-4">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: stat.bg }}
              >
                <stat.icon size={20} style={{ color: stat.color }} />
              </div>
              <TrendingUp size={14} className="text-neutral-300 group-hover:text-success-500 transition-colors" />
            </div>
            <p className="text-2xl font-extrabold text-neutral-900 font-heading leading-none mb-1">
              {stat.value}
            </p>
            <p className="text-xs text-neutral-500">{stat.label}</p>
          </Link>
        ))}
      </div>

      {/* Recent articles */}
      <div className="bg-white rounded-2xl border border-neutral-150">
        <div className="flex items-center justify-between p-5 border-b border-neutral-100">
          <h2 className="text-base font-bold text-neutral-900 font-heading">Artikel Terbaru</h2>
          <Link
            href="/admin/artikel"
            className="text-xs font-semibold text-brand-600 hover:text-brand-700 transition-colors"
          >
            Lihat Semua →
          </Link>
        </div>
        <div className="divide-y divide-neutral-50">
          {stats.recentArticles.map((article: {
            id: string
            title: string
            slug: string
            status: string
            category_name: string | null
            category_color: string | null
            view_count: number
            like_count: number
            published_at: string | null
            created_at: string
          }) => (
            <div key={article.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
              {/* Top row: status + article info */}
              <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                <div className="shrink-0 mt-0.5 sm:mt-0">
                  {article.status === 'published' ? (
                    <CheckCircle2 size={18} className="text-success-500" />
                  ) : (
                    <Clock size={18} className="text-neutral-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-neutral-800 line-clamp-2 sm:truncate">
                    {article.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500 mt-1">
                    {article.category_name && (
                      <span
                        className="font-semibold whitespace-nowrap"
                        style={{ color: article.category_color ?? '#1a3c6e' }}
                      >
                        {article.category_name}
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="whitespace-nowrap">
                      {article.published_at ? formatRelative(article.published_at) : '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom row on mobile / right side on desktop: stats + actions */}
              <div className="flex items-center justify-between gap-4 pl-7 sm:pl-0 sm:justify-end shrink-0">
                <div className="flex items-center gap-3.5 text-xs text-neutral-500 shrink-0">
                  <span className="flex items-center gap-1">
                    <Eye size={12} />
                    {article.view_count}
                  </span>
                  <span className="flex items-center gap-1">
                    <Heart size={12} />
                    {article.like_count}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/artikel/${article.slug}`}
                    target="_blank"
                    className="px-3 py-1.5 text-xs font-medium text-neutral-600 border border-neutral-200 rounded-lg hover:bg-neutral-50 transition-colors"
                  >
                    Lihat
                  </Link>
                  <Link
                    href={`/admin/artikel/${article.id}/edit`}
                    className="px-3 py-1.5 text-xs font-medium text-brand-700 border border-brand-200 bg-brand-50 rounded-lg hover:bg-brand-100 transition-colors"
                  >
                    Edit
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Tulis Artikel', href: '/admin/artikel/baru', icon: Plus, color: 'bg-brand-600 hover:bg-brand-700 text-white' },
          { label: 'Moderasi Komentar', href: '/admin/komentar', icon: MessageSquare, color: 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800' },
          { label: 'Broadcast WA', href: '/admin/broadcast', icon: Send, color: 'bg-green-700 hover:bg-green-800 text-white' },
          { label: 'Kelola Kategori', href: '/admin/kategori', icon: Tag, color: 'bg-neutral-100 hover:bg-neutral-200 text-neutral-800' },
        ].map((action) => (
          <Link
            key={action.label}
            href={action.href}
            className={`flex items-center gap-3 p-4 rounded-xl font-semibold text-sm transition-colors ${action.color}`}
          >
            <action.icon size={18} className="shrink-0" />
            <span>{action.label}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}
