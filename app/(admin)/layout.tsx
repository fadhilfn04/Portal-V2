import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AdminShell } from '@/components/admin/admin-shell'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, avatar_url, is_approved')
    .eq('id', user.id)
    .single()

  if (!profile || !['admin', 'super_admin', 'editor'].includes(profile.role)) {
    redirect('/login?error=no-access')
  }

  if (profile.role === 'admin' && !profile.is_approved) {
    redirect('/login?error=not-approved')
  }

  const displayName = profile.full_name ?? user.email ?? 'Admin'
  const avatarInitial = displayName.charAt(0).toUpperCase()

  return (
    <AdminShell
      userRole={profile.role}
      displayName={displayName}
      avatarInitial={avatarInitial}
    >
      {children}
    </AdminShell>
  )
}
