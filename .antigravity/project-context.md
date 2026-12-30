# Project Context — Portal PeduaTel (`portal-peduatel`)

> Dokumen ini dibuat sebagai acuan arsitektur tetap untuk sesi pengembangan berikutnya. Tidak ada kode aplikasi yang diubah saat pembuatan dokumen ini.
> **Terakhir dipetakan:** 2026-12-30 | **Commit terakhir:** `c1d238e` (`feat: add setting for claude`)

---

## 1. Tech Stack & Konfigurasi

| Aspek | Detail |
|---|---|
| **Nama Paket** | `portal-peduatel` (`0.1.0`, private) |
| **Framework** | Next.js `^16.2.7` (App Router, Turbopack pada `npm run dev`) |
| **UI Library** | React `^19.1.0`, React DOM `^19.1.0` |
| **Bahasa** | TypeScript `^5.8.3` (`strict: true`, path alias `@/*` → `./*`, target `ES2017`) |
| **Styling** | Tailwind CSS `^4.1.8` (`@tailwindcss/postcss`, konfigurasi `@theme` di `app/globals.css`) |
| **Backend / Database / Auth / Storage** | Supabase (`@supabase/supabase-js` `^2.50.0`, `@supabase/ssr` `^0.6.1`) — PostgreSQL + RLS + Storage bucket `article-images` |
| **State & Data Fetching** | `@tanstack/react-query` `^5.80.5` (disediakan di `app/providers.tsx`), `zustand` `^5.0.4` (terpasang, folder `lib/stores/` masih kosong) |
| **Form & Validasi** | `react-hook-form` `^7.57.0`, `@hookform/resolvers` `^5.0.1`, `zod` `^3.25.51` |
| **UI Primitives & Animasi** | Radix UI (`@radix-ui/react-*`), `lucide-react`, `framer-motion`, `class-variance-authority`, `clsx`, `tailwind-merge` |
| **Rich Text Editor** | TipTap `^2.11.7` (`starter-kit`, `character-count`, `image`, `link`, `placeholder`, `text-align`, `underline`) |
| **Notifikasi** | `sonner` `^2.0.3` (dipasang global di `app/layout.tsx`) dan `react-hot-toast` `^2.5.2` (terpasang di `package.json`) |
| **Visualisasi & Utilitas** | `recharts` `^3.8.1`, `xlsx` `^0.18.5` (export Excel), `date-fns` `^4.1.0`, `reading-time`, `slugify` |
| **Linting & Scripts** | `npm run dev`, `build`, `start`, `lint` (`eslint` `^9.28.0` + `eslint-config-next`), `type-check` (`tsc --noEmit`), `db:types` |

### Konfigurasi Environment (`.env.local.example`)
- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Aplikasi:** `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SITE_NAME`
- **WhatsApp Gateway:** `WHATSAPP_GATEWAY_URL`, `WHATSAPP_API_KEY`, `WHATSAPP_SENDER_NUMBER` (mendukung `manual`, `fonnte`, `waha`, `whapi`, `meta`)
- **Opsional:** `NEXT_PUBLIC_GA_ID`

### Konfigurasi Next.js (`next.config.ts`) & Route Guard (`proxy.ts`)
- `next.config.ts`: `images.formats = ['image/avif', 'image/webp']`, `remotePatterns` untuk `*.supabase.co`, `*.supabase.in`, dan `images.unsplash.com`.
- `proxy.ts` (konvensi Next.js 16 pengganti `middleware.ts`): me-refresh session Supabase di semua request non-statis, melindungi route `/admin/*` (wajib login & role `admin`, `super_admin`, atau `editor`), dan me-redirect user yang sudah login dari `/login` ke `/admin`.

---

## 2. Struktur Direktori & Arsitektur

Tidak memakai arsitektur MVC/Repository klasik berbasis class — proyek menggunakan pola **Next.js App Router + Route Handlers (`app/api/**`) + Utility Modules (`lib/**`)**.

```text
portal-peduatel/
├── app/
│   ├── layout.tsx                  # Root layout (Inter, Plus Jakarta Sans, Providers, Sonner Toaster)
│   ├── providers.tsx               # TanStack QueryClientProvider + ReactQueryDevtools
│   ├── globals.css                 # Tailwind v4 @theme design system (Telkom Navy #1a3c6e, Red #e31837)
│   ├── not-found.tsx
│   ├── (public)/                   # Halaman publik (Header + Footer)
│   │   ├── page.tsx                # Homepage
│   │   ├── artikel/                # Daftar artikel & detail (/artikel/[slug])
│   │   ├── kategori/[slug]/        # Filter artikel per kategori
│   │   ├── cari/                   # Pencarian full-text
│   │   └── tentang/                # Tentang PeduaTel
│   ├── (auth)/                     # /login dan /register (registrasi admin menunggu approval)
│   ├── (admin)/admin/              # Panel admin (dilindungi proxy.ts)
│   │   ├── page.tsx                # Dashboard
│   │   ├── artikel/                # List, /baru, /[id]/edit
│   │   ├── approval/               # Persetujuan artikel (super_admin)
│   │   ├── pending-admins/         # Persetujuan registrasi admin baru (super_admin)
│   │   ├── kategori/               # CRUD kategori
│   │   ├── komentar/               # Moderasi komentar & export Excel
│   │   ├── broadcast/              # Broadcast WhatsApp
│   │   ├── whatsapp-subscribers/   # Manajemen subscriber WA
│   │   ├── analitik/               # Grafik statistik (Recharts)
│   │   ├── audit-logs/             # Riwayat aktivitas sistem
│   │   └── pengaturan/             # Site settings
│   └── api/                        # Route Handlers (REST API)
├── components/
│   ├── admin/                      # Tabel, editor, approval modal, export Excel, WA manager, sidebar
│   ├── article/                    # Card, comment form/section, gallery, like, share
│   ├── home/                       # Hero, latest, popular, regional, events calendar, CTA
│   ├── layout/                     # Header, footer
│   ├── shared/                     # CategoryBadge, EmptyState
│   └── ui/                         # Kosong (belum digunakan)
├── lib/
│   ├── supabase/                   # client.ts (browser), server.ts (createClient & createAdminClient)
│   ├── types/index.ts              # Interface TypeScript inti
│   ├── validations/                # Skema Zod (article, comment, whatsapp-subscriber)
│   ├── utils/                      # cn, format-date, reading-time, settings, slug, whatsapp
│   ├── hooks/useDebounce.ts
│   ├── actions/                    # Kosong (Server Actions belum dipakai)
│   └── stores/                     # Kosong (Zustand store belum dipakai)
├── supabase/
│   ├── migrations/                 # 9 file migrasi SQL (Jun–Jul 2026)
│   ├── seed.sql
│   └── setup-admin.sql
├── docs/superpowers/               # Spec & plan fitur WhatsApp subscribers
├── proxy.ts                        # Session refresh & proteksi route /admin
├── ARCHITECTURE.md                 # Spesifikasi desain awal sistem
├── APPROVAL_FLOW_AUDIT_SUMMARY.md  # Hasil audit keamanan approval workflow
└── ARTICLE_APPROVAL_TEST_CHECKLIST.md
```

### Peta Endpoint API (`app/api/`)
- **Articles:** `GET/POST /api/articles`, `GET/PUT/DELETE /api/articles/[id]`, `POST /api/articles/[id]/like`, `POST /api/articles/[id]/review` (approve/reject oleh `super_admin`), `GET /api/articles/export` & `/export/config`
- **Admin Registrations:** `GET /api/admin/admin-registrations`, `POST /api/admin/admin-registrations/[id]/approve`, `POST /api/admin/admin-registrations/[id]/reject`
- **Auth & Register:** `GET /api/auth/callback`, `POST /api/register`
- **Categories:** `GET/POST /api/categories`, `GET/PUT/DELETE /api/categories/[id]`
- **Comments:** `GET/POST /api/comments`, `PUT/DELETE /api/comments/[id]`, `GET /api/comments/export`
- **WhatsApp & Broadcast:** `GET/POST /api/whatsapp-subscribers`, `GET/PUT/DELETE /api/whatsapp-subscribers/[id]`, `POST /api/whatsapp-subscribers/bulk-update`, `POST /api/whatsapp-subscribers/bulk-delete`, `GET /api/whatsapp-subscribers/stats`, `POST/DELETE /api/subscribe`, `GET/POST /api/broadcast`
- **Lainnya:** `GET /api/events`, `POST /api/upload`, `POST /api/views/[id]`, `GET /api/audit-logs`
- *(Catatan: folder `app/api/search/` saat ini kosong.)*

---

## 3. Skema Database & Relasi Inti (Supabase PostgreSQL)

Semua tabel mengaktifkan **Row Level Security (RLS)**.

### Tabel Utama
1. **`profiles`** (1:1 dengan `auth.users` via trigger `on_auth_user_created`):
   - Kolom inti: `id` (PK/FK `auth.users`), `full_name`, `avatar_url`, `bio`, `role` (`super_admin` | `admin` | `editor` | `viewer`), `is_active`, `created_at`, `updated_at`.
   - Ditambahkan migrasi `20260721000004`: `is_approved` (default `false`), `registered_at`, `approved_at`, `approved_by` (FK → `profiles.id`).
2. **`categories`**: `id`, `name`, `slug` (UNIQUE), `description`, `color`, `icon`, `sort_order`, `is_active`.
3. **`articles`**:
   - Konten & SEO: `id`, `title`, `slug` (UNIQUE), `excerpt`, `content`, `content_html`, `cover_image`, `cover_image_alt`, `gallery_images` (`JSONB`, default `[]`), `meta_title`, `meta_description`, `reading_time`.
   - Relasi & Workflow: `category_id` (FK → `categories.id`), `author_id` (FK → `profiles.id`), `status` (`draft` | `pending_review` | `published` | `archived` | `rejected`), `is_featured`, `rejection_reason`, `approved_at`, `approved_by` (FK → `profiles.id`), `published_at`.
   - Metrik & Search: `view_count`, `like_count`, `comment_count`, `search_vector` (`TSVECTOR` bahasa `indonesian`, GIN index).
   - Event/Kalender (nullable): `event_date`, `event_end_date`, `event_time`, `event_end_time`, `event_location` (partial index `idx_articles_event_date`).
4. **`article_tags`** (PK komposit `article_id`, `tag`): FK → `articles.id` ON DELETE CASCADE.
5. **`comments`**: `id`, `article_id` (FK → `articles.id`), `name`, `email`, `content`, `status` (`pending` | `approved` | `rejected`), `ip_address`, `moderated_by` (FK → `profiles.id`), `moderated_at`. Counter `articles.comment_count` dijaga oleh trigger `comments_count_trigger`.
6. **`article_likes`**: `id`, `article_id` (FK → `articles.id`), `ip_address`, `device_fingerprint`, UNIQUE(`article_id`, `ip_address`). Atomic toggle via RPC `toggle_like`.
7. **`article_views`**: `id`, `article_id` (FK → `articles.id`), `ip_address`, `session_id`, `referrer`, `user_agent`, `country`. Counter `articles.view_count` via RPC `increment_view_count`.
8. **`whatsapp_subscribers`**: `id`, `phone_number` (UNIQUE), `name`, `is_active`, `subscribed_at`, `unsubscribed_at`, `source`.
9. **`broadcast_logs`**: `id`, `article_id` (FK → `articles.id`), `message`, `message_template`, `status` (`queued` | `processing` | `sent` | `failed` | `cancelled`), `recipient_count`, `sent_count`, `failed_count`, `gateway`, `gateway_response` (`JSONB`), `error_message`, `scheduled_at`, `sent_at`, `created_by` (FK → `profiles.id`).
10. **`audit_logs`**: `id`, `user_id` (FK → `profiles.id`), `action`, `resource_type`, `resource_id`, `details` (`JSONB`), `ip_address`, `created_at`.
11. **`site_settings`** (key-value): `key` (PK), `value` (`JSONB`), `updated_at`, `updated_by`.

### Views & Storage
- **Views:** `articles_with_author` (join `articles` + `categories` + `profiles` author + `profiles` approver + array `tags`), `monthly_views`, `monthly_articles`.
- **Storage Bucket:** `article-images` (public read, limit 5 MB, jpeg/png/webp/gif, upload oleh user `authenticated`).

### Catatan Migrasi
Daftar migrasi berurutan di `supabase/migrations/`:
1. `20260604000000_initial_schema.sql`
2. `20260608000001_article_gallery.sql`
3. `20260608000003_article_approval.sql`
4. `20260609000001_article_events.sql`
5. `20260609000002_refresh_articles_view.sql`
6. `20260721000001_article_approval_tracking.sql`
7. `20260721000002_enhance_article_rls.sql`
8. `20260721000003_add_rejected_status.sql`
9. `20260721000004_add_admin_approval.sql`
10. `20261230000001_branches_scoping.sql` — Multi-cabang P2TEL (`branches`, `profiles.branch_id`, `articles.branch_id`, RLS per cabang, update view `articles_with_author`, seed cabang awal). *(Perlu dijalankan di Supabase SQL Editor / `supabase db push` sebelum digunakan di produksi.)*

---

## 4. Konvensi Koding

- **Bahasa UI & Pesan Error:** Bahasa Indonesia untuk label UI, pesan validasi Zod, dan pesan error bisnis (`'Hanya super admin yang dapat menyetujui artikel.'`, `'Slug sudah digunakan...'`). Error autentikasi standar memakai bahasa Inggris (`'Unauthorized'`, `'Forbidden'`).
- **Penamaan:**
  - File & komponen: `kebab-case.tsx` / `kebab-case.ts`
  - Tipe/Interface: `PascalCase` (`ArticleWithRelations`, `WhatsAppSubscriber`)
  - Kolom database & field JSON API: `snake_case` (`category_id`, `published_at`, `per_page`, `is_active`)
  - Fungsi/variabel JS/TS: `camelCase` (`generateSlug`, `calculateReadingTime`, `autoBroadcast`)
- **Validasi Request:** Menggunakan Zod (`safeParse`) dari `lib/validations/*` atau skema lokal di route handler (misal `reviewSchema`, `registerSchema`, `whatsappSubscribersQuerySchema`).
- **Pola Auth di Route Handler:**
  1. `const supabase = await createClient()` (dari `lib/supabase/server.ts`)
  2. Cek `supabase.auth.getUser()` → `401` jika kosong
  3. Query `profiles` (`role`) → `403` jika role tidak sesuai
  4. `createAdminClient()` atau client service role dipakai khusus untuk operasi privilegi tinggi (seperti registrasi admin).
- **Format Response API:**
  - Sukses list terpaginasi: `{ data, total, page, per_page, total_pages }`
  - Sukses single resource: `{ data }` (`200` / `201`)
  - Error: `{ error }` (dengan status `400`, `401`, `403`, `409`, `500`) — namun perhatikan ketidakkonsistenan kecil: di `articles` POST `error` berupa `parsed.error.issues` (array), di `whatsapp-subscribers` POST berupa string pesan pertama, dan di `GET` berupa `{ error, details }`. `register` mengembalikan `{ message, userId }`.
- **Audit Logging:** Perubahan penting (create/update/approve/reject artikel) mencatat baris ke tabel `audit_logs`.
- **Side Effect Auto-Broadcast:** Artikel yang berubah menjadi `published` memicu `autoBroadcast()` secara *best-effort* (`.catch(console.error)`) jika `settings.enable_whatsapp === true`.

---

## 5. Dokumentasi Eksisting & Catatan Penting (Temuan Audit Pasif)

### Dokumentasi yang Tersedia
- `ARCHITECTURE.md` — Blueprint awal desain sistem, palette warna, tipografi, dan roadmap. (Beberapa detail sudah sedikit tertinggal dibanding kode aktual, mis. Next.js 15 → 16, `middleware.ts` → `proxy.ts`, status `pending_review`/`rejected`, dan gateway `fonnte`).
- `APPROVAL_FLOW_AUDIT_SUMMARY.md` — Ringkasan audit keamanan approval artikel (2026-07-21) dan perbaikan 2 kerentanan kritis bypass filter status & akses ID artikel non-published.
- `ARTICLE_APPROVAL_TEST_CHECKLIST.md` — Checklist pengujian alur approval artikel.
- `docs/superpowers/specs/2026-06-25-whatsapp-subscribers-management-design.md` & `docs/superpowers/plans/2026-06-25-whatsapp-subscribers.md` — Spesifikasi & rencana implementasi manajemen subscriber WhatsApp.

### Riwayat Commit Terakhir
1. `c1d238e` — `feat: add setting for claude`
2. `a3c79d7` — `feat: add audit logs and Excel export for articles & comments`
3. `fe38dab` — `add fonnte for whatsapp subscriber`
4. `30cdd1f` / `e4e3331` — `fix vercel build error`
5. `985b6c4` — `add admin register and approval superadmin via /register`

### Temuan & Anomali yang Perlu Diperhatikan di Sesi Berikutnya
1. **Approval Admin vs `proxy.ts` (✅ sudah ditangani di `proxy.ts` & `app/(admin)/layout.tsx`):** `proxy.ts` dan `app/(admin)/layout.tsx` kini memvalidasi `profile.is_approved` untuk role `admin` (selaras dengan cek di `login/page.tsx`, sambil mencegah redirect loop di `/login`).
2. **Script `npm run lint` (✅ 0 error):** `package.json` memakai `eslint .` dengan flat config `eslint-config-next/core-web-vitals` & `eslint-config-next/typescript`. Status: **0 TypeScript errors** (`npm run type-check`) & **0 ESLint errors** (`npx eslint . --quiet`); masih ada beberapa warning ringan (unused vars & `<img>`).
3. **Sintaks SQL di `20260721000003_add_rejected_status.sql` (✅ sudah diperbaiki):** Diubah dari `COMMENT ON TEXT CONSTRAINT` menjadi `COMMENT ON CONSTRAINT`.
4. **Sinkronisasi Tipe TypeScript (✅ sudah disinkronkan di `lib/types/index.ts`):** `Profile` (`is_approved`, `registered_at`, `approved_at`, `approved_by`), `Article` (`gallery_images`, `rejection_reason`, `approved_at`, `approved_by`), dan `ArticleWithRelations` (`approver_name`) sudah ditambahkan. File `lib/supabase/database.types.ts` (target script `db:types`) tetap bisa digenerate saat Supabase CLI terhubung.
5. **Direktori Sisa / Kosong:** 3 direktori escape kosong (`app/\(auth\)`, `app/\(public\)`, `supabase/{migrations}`) **sudah dihapus**. Direktori kosong yang memang disiapkan arsitektur awal (`app/api/search`, `components/ui`, `lib/actions`, `lib/stores`) dibiarkan.
6. **Konsistensi `articles_with_author` & RLS:** `20260721000002_enhance_article_rls.sql` mencantumkan `status IN ('draft', 'pending_review', 'archived')` (belum mencantumkan `'rejected'`, walau masih tercakup oleh policy `FOR ALL`). Selain itu `20260721000003` tidak me-recreate view (tidak masalah karena tidak menambah kolom).
