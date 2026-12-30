'use client'

import { useEffect, useState } from 'react'
import { RotateCcw, Type } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

type FontSizePreset = 'normal' | 'large' | 'xlarge'

const STORAGE_KEY = 'peduatel_article_font_size'

const PRESETS: Record<FontSizePreset, { label: string; fontSize: string; lineHeight: number }> = {
  normal: { label: 'Normal', fontSize: '18px', lineHeight: 1.85 },
  large: { label: 'Besar', fontSize: '21px', lineHeight: 1.85 },
  xlarge: { label: 'Sangat Besar', fontSize: '24px', lineHeight: 1.8 },
}

const ORDER: FontSizePreset[] = ['normal', 'large', 'xlarge']

interface ArticleReaderProps {
  html: string
}

export function ArticleReader({ html }: ArticleReaderProps) {
  const [size, setSize] = useState<FontSizePreset>('normal')

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY) as FontSizePreset | null
        if (saved && saved in PRESETS) {
          setSize(saved)
        }
      } catch {
        // Ignore storage errors (e.g. private browsing)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  const applySize = (next: FontSizePreset) => {
    setSize(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Ignore storage errors
    }
  }

  const currentIndex = ORDER.indexOf(size)
  const canDecrease = currentIndex > 0
  const canIncrease = currentIndex < ORDER.length - 1
  const currentPreset = PRESETS[size]

  return (
    <div>
      {/* Accessible reading controls */}
      <div
        role="group"
        aria-label="Pengaturan ukuran teks artikel"
        className="mb-7 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3"
      >
        <div className="flex items-center gap-2 text-sm font-medium text-neutral-700">
          <Type size={16} className="text-brand-600 shrink-0" aria-hidden="true" />
          <span>Ukuran Teks:</span>
          <span className="font-bold text-brand-700" aria-live="polite">
            {currentPreset.label}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => canDecrease && applySize(ORDER[currentIndex - 1])}
            disabled={!canDecrease}
            aria-label="Perkecil ukuran teks"
            className={cn(
              'inline-flex h-10 min-w-12 items-center justify-center rounded-xl border px-3 text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300',
              canDecrease
                ? 'border-neutral-300 bg-white text-neutral-800 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700'
                : 'cursor-not-allowed border-neutral-200 bg-neutral-100 text-neutral-400'
            )}
          >
            A-
          </button>

          <button
            type="button"
            onClick={() => canIncrease && applySize(ORDER[currentIndex + 1])}
            disabled={!canIncrease}
            aria-label="Perbesar ukuran teks"
            className={cn(
              'inline-flex h-10 min-w-12 items-center justify-center rounded-xl border px-3 text-base font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300',
              canIncrease
                ? 'border-brand-300 bg-brand-600 text-white hover:bg-brand-700'
                : 'cursor-not-allowed border-neutral-200 bg-neutral-100 text-neutral-400'
            )}
          >
            A+
          </button>

          {size !== 'normal' && (
            <button
              type="button"
              onClick={() => applySize('normal')}
              aria-label="Kembalikan ukuran teks ke normal"
              title="Kembalikan ke ukuran normal"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-700 transition-colors hover:border-brand-400 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Normal</span>
            </button>
          )}
        </div>
      </div>

      {/* Article body */}
      <div
        className="prose-peduatel transition-[font-size] duration-200"
        style={{
          fontSize: currentPreset.fontSize,
          lineHeight: currentPreset.lineHeight,
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  )
}
