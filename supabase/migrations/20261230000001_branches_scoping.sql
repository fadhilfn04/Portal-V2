-- ============================================================
-- PORTAL PEDUATEL — Multi-Branch (Per-Cabang) Scoping
-- Enables branch-based admin accounts and article isolation
-- ============================================================

-- 1. Branches table
CREATE TABLE IF NOT EXISTS public.branches (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL,
  slug       TEXT NOT NULL UNIQUE,
  region     TEXT,
  is_active  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;

-- 2. Add branch_id to profiles and articles (nullable for super_admin / legacy rows)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL;

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_branch_id ON public.profiles(branch_id) WHERE branch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_articles_branch_id ON public.articles(branch_id) WHERE branch_id IS NOT NULL;

-- 3. RLS policies for branches
DROP POLICY IF EXISTS "Active branches are public" ON public.branches;
DROP POLICY IF EXISTS "Super admins manage branches" ON public.branches;

CREATE POLICY "Active branches are public" ON public.branches
  FOR SELECT USING (is_active = true);

CREATE POLICY "Super admins manage branches" ON public.branches
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

-- 4. Branch-aware RLS policies on articles
DROP POLICY IF EXISTS "Admins and editors see all non-public articles" ON public.articles;
DROP POLICY IF EXISTS "Editors and admins manage articles" ON public.articles;

CREATE POLICY "Super admins manage all articles" ON public.articles
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'super_admin'
    )
  );

CREATE POLICY "Branch admins and editors see own branch articles" ON public.articles
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('admin', 'editor')
        AND (p.branch_id IS NULL OR articles.branch_id = p.branch_id)
    )
  );

CREATE POLICY "Branch admins and editors manage own branch articles" ON public.articles
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('admin', 'editor')
        AND (p.branch_id IS NULL OR articles.branch_id = p.branch_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role IN ('admin', 'editor')
        AND (p.branch_id IS NULL OR articles.branch_id = p.branch_id)
    )
  );

-- 5. Recreate articles_with_author view to expose branch_id, branch_name, branch_slug
DROP VIEW IF EXISTS public.articles_with_author;
CREATE VIEW public.articles_with_author AS
SELECT
  a.*,
  c.name             AS category_name,
  c.slug             AS category_slug,
  c.color            AS category_color,
  p.full_name        AS author_name,
  p.avatar_url       AS author_avatar,
  approver.full_name AS approver_name,
  b.name             AS branch_name,
  b.slug             AS branch_slug,
  ARRAY(
    SELECT tag FROM public.article_tags WHERE article_id = a.id
  ) AS tags
FROM public.articles a
LEFT JOIN public.categories c ON c.id = a.category_id
LEFT JOIN public.profiles p ON p.id = a.author_id
LEFT JOIN public.profiles approver ON approver.id = a.approved_by
LEFT JOIN public.branches b ON b.id = a.branch_id;

-- 6. Seed initial P2TEL branches (safe to re-run)
INSERT INTO public.branches (name, slug, region) VALUES
  ('Kantor Pusat P2TEL', 'pusat', 'Pusat'),
  ('PC Bandung', 'bandung', 'Jawa Barat'),
  ('PC Jakarta', 'jakarta', 'DKI Jakarta'),
  ('PC Solo', 'solo', 'Jawa Tengah'),
  ('PC Jombang', 'jombang', 'Jawa Timur'),
  ('PC Cepu', 'cepu', 'Jawa Tengah'),
  ('PC Baleendah', 'baleendah', 'Jawa Barat'),
  ('PC Balikpapan', 'balikpapan', 'Kalimantan Timur'),
  ('PC Bandar Lampung', 'bandar-lampung', 'Lampung'),
  ('PC Tasikmalaya', 'tasikmalaya', 'Jawa Barat'),
  ('PC Surabaya', 'surabaya', 'Jawa Timur')
ON CONFLICT (slug) DO NOTHING;

COMMENT ON TABLE public.branches IS 'Master daftar cabang P2TEL untuk pembagian akun & artikel per cabang';
COMMENT ON COLUMN public.profiles.branch_id IS 'Cabang tempat admin/editor bertugas (NULL untuk super_admin pusat)';
COMMENT ON COLUMN public.articles.branch_id IS 'Cabang pemilik artikel';
