import type { Metadata } from 'next'
import { History } from 'lucide-react'
import { AuditLogsList } from '@/components/admin/audit-logs-list'

export const metadata: Metadata = { title: 'Log Aktivitas' }

export default async function AuditLogsPage() {
  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50">
          <History size={20} className="text-purple-600" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-neutral-900 font-heading">Log Aktivitas</h1>
          <p className="text-sm text-neutral-500 mt-0.5">Riwayat tindakan admin dan perubahan sistem</p>
        </div>
      </div>

      <AuditLogsList />
    </div>
  )
}
