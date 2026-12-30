'use client'

import { useEffect, useRef } from 'react'

interface ViewTrackerProps {
  articleId: string
}

export function ViewTracker({ articleId }: ViewTrackerProps) {
  const sentRef = useRef<string | null>(null)

  useEffect(() => {
    if (sentRef.current === articleId) return
    sentRef.current = articleId

    void fetch(`/api/views/${articleId}`, {
      method: 'POST',
      keepalive: true,
    }).catch(() => {
      // Best-effort analytics; never interrupt reading experience
    })
  }, [articleId])

  return null
}
