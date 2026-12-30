'use client'

import { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { AdminSidebar } from '@/components/admin/sidebar'
import { AdminNotifications } from '@/components/admin/admin-notifications'

interface AdminShellProps {
  userRole?: string
  displayName: string
  avatarInitial: string
  children: React.ReactNode
}

export function AdminShell({
  userRole,
  displayName,
  avatarInitial,
  children,
}: AdminShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  return (
    <div className="flex h-screen bg-neutral-100 overflow-hidden">
      {/* Desktop sidebar */}
      <div className="hidden lg:flex h-full shrink-0">
        <AdminSidebar userRole={userRole} />
      </div>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[190] bg-black/50 lg:hidden"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed inset-y-0 left-0 z-[200] flex lg:hidden shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi admin"
            >
              <AdminSidebar
                userRole={userRole}
                onNavigate={() => setMobileOpen(false)}
              />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup menu navigasi"
                className="ml-2 mt-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-neutral-800 shadow-lg hover:bg-neutral-100"
              >
                <X size={18} />
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0 overflow-auto">
        {/* Top bar */}
        <header className="sticky top-0 z-50 flex items-center justify-between gap-3 h-14 px-4 sm:px-6 bg-white border-b border-neutral-200 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-700 hover:bg-neutral-100 transition-colors"
            >
              <Menu size={20} />
            </button>
            <span className="lg:hidden text-sm font-bold text-brand-700 font-heading truncate">
              PeduaTel Admin
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {userRole === 'super_admin' && <AdminNotifications />}
            <span className="text-sm text-neutral-600 hidden sm:inline">
              Halo, <span className="font-semibold text-neutral-900">{displayName}</span>
            </span>
            <span className="text-xs font-semibold text-neutral-800 sm:hidden max-w-[100px] truncate">
              {displayName}
            </span>
            <div className="h-8 w-8 rounded-full bg-brand-600 flex items-center justify-center text-white text-sm font-bold shrink-0">
              {avatarInitial}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">{children}</main>
      </div>
    </div>
  )
}
