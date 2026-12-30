import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { generateSlug } from '@/lib/utils/slug'

const branchSchema = z.object({
  name: z.string().min(2, 'Nama cabang minimal 2 karakter').max(120, 'Nama cabang maksimal 120 karakter'),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/, 'Slug hanya boleh huruf kecil, angka, dan tanda hubung').optional(),
  region: z.string().max(100).optional().nullable(),
})

export async function GET() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('branches')
    .select('id, name, slug, region, is_active, created_at')
    .eq('is_active', true)
    .order('name', { ascending: true })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ data: data ?? [] })
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden - Super admin only' }, { status: 403 })
  }

  const body = await req.json()
  const parsed = branchSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues.map((i) => i.message).join('. ') }, { status: 400 })
  }

  const slug = parsed.data.slug || generateSlug(parsed.data.name)

  const { data, error } = await supabase
    .from('branches')
    .insert({
      name: parsed.data.name,
      slug,
      region: parsed.data.region ?? null,
      is_active: true,
    })
    .select()
    .single()

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'Slug cabang sudah digunakan.' }, { status: 409 })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ data }, { status: 201 })
}
