import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { HeroSection } from '@/components/home/hero-section'
import { LatestNewsSection } from '@/components/home/latest-news-section'
import { RegionalNewsSection } from '@/components/home/regional-news-section'
import { PopularArticlesSection } from '@/components/home/popular-articles-section'
import { EventsCalendarSection } from '@/components/home/events-calendar-section'
import { CtaSection } from '@/components/home/cta-section'
import type { ArticleListItem } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Beranda',
}

export const revalidate = 300 // 5 minutes

async function getHomepageData() {
  const supabase = await createClient()

  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`
  const lastDay = new Date(year, month, 0).getDate()
  const endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`

  const [featuredRes, latestRes, popularRes, regionalRes, eventsRes] = await Promise.all([
    // Hero: most recent featured
    supabase
      .from('articles_with_author')
      .select()
      .eq('status', 'published')
      .eq('is_featured', true)
      .order('published_at', { ascending: false })
      .limit(4),

    // Latest news
    supabase
      .from('articles_with_author')
      .select()
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .limit(7),

    // Popular by views
    supabase
      .from('articles_with_author')
      .select()
      .eq('status', 'published')
      .order('view_count', { ascending: false })
      .limit(6),

    // Regional news (fetch extra so we can deduplicate against Latest News)
    supabase
      .from('articles_with_author')
      .select()
      .eq('status', 'published')
      .eq('category_slug', 'berita-daerah')
      .order('published_at', { ascending: false })
      .limit(12),

    // Calendar events for current month (articles with event_date set)
    supabase
      .from('articles_with_author')
      .select('id,title,slug,is_featured,category_name,category_slug,category_color,event_date,event_end_date,event_time,event_end_time,event_location')
      .eq('status', 'published')
      .not('event_date', 'is', null)
      .gte('event_date', startDate)
      .lte('event_date', endDate)
      .order('event_date', { ascending: true }),
  ])

  const latest = (latestRes.data as ArticleListItem[]) ?? []
  const latestIds = new Set(latest.map((a) => a.id))
  const regionalAll = (regionalRes.data as ArticleListItem[]) ?? []
  const regionalUnique = regionalAll.filter((a) => !latestIds.has(a.id)).slice(0, 4)

  return {
    featured: (featuredRes.data?.[0] as ArticleListItem) ?? null,
    featuredSecondary: (featuredRes.data?.slice(1) as ArticleListItem[]) ?? [],
    latest,
    popular: (popularRes.data as ArticleListItem[]) ?? [],
    regional: regionalUnique,
    events: (eventsRes.data as ArticleListItem[]) ?? [],
  }
}

export default async function HomePage() {
  const { featured, featuredSecondary, latest, popular, regional, events } =
    await getHomepageData()

  return (
    <>
      {/* 1 — Hero: Featured article + secondary list */}
      <HeroSection featured={featured} secondary={featuredSecondary} />

      {/* 2 — Berita Terbaru */}
      <LatestNewsSection articles={latest} />

      {/* 3 — Paling Banyak Dibaca */}
      <PopularArticlesSection articles={popular} />

      {/* 4 — Kalender Kegiatan */}
      <EventsCalendarSection initialEvents={events} />

      {/* 5 — Berita Daerah */}
      <RegionalNewsSection articles={regional} />

      {/* 6 — WhatsApp CTA */}
      <CtaSection />
    </>
  )
}
