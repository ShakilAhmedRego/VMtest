# VerifiedMeasure — Enterprise DaaS Platform

**Production-ready Next.js + Supabase + Vercel system with ledger-based credits, full RLS, server-side mutations, and enterprise UI.**

---

## 🚀 DEPLOY (5 Minutes)

### 1. GitHub
1. Create new repo: `verifiedmeasure`
2. Upload ALL files from ZIP (drag & drop entire contents)
3. Commit

### 2. Supabase
1. Go to [supabase.com](https://supabase.com) → Create project → name: `verifiedmeasure`
2. Wait ~30s for provisioning
3. **SQL Editor** → New Query
4. Copy **ALL** of `DATABASE_SETUP.sql` → Paste → **Run**
5. Verify success messages for all tables/indexes/policies

### 3. Get Supabase Keys
1. **Settings** → **API**
2. Copy:
   - **URL** (e.g., `https://xxxxx.supabase.co`)
   - **anon key** (starts with `eyJ...`)

### 4. Vercel
1. [vercel.com](https://vercel.com) → Sign in with GitHub
2. **Add New** → **Project** → Import `verifiedmeasure` repo
3. Framework: **Next.js** (auto-detected)
4. **Environment Variables** (add before deploy):
   ```
   NEXT_PUBLIC_SUPABASE_URL = <your_url>
   NEXT_PUBLIC_SUPABASE_ANON_KEY = <your_anon_key>
   ```
5. **Deploy**
6. Wait 1-2 min → get live URL

### 5. Create Admin
1. Open Vercel URL → **Sign Up**
2. Use **work email** (not Gmail/Yahoo)
3. Verify email → log in
4. **Promote to admin:**
   ```sql
   UPDATE user_profiles SET role = 'admin' WHERE email = 'your@email.com';
   ```
5. Run in Supabase SQL Editor
6. Refresh site → see Admin Panel

---

## 📊 ARCHITECTURE

### Enterprise Design Principles
✅ **UI reads; API mutates; DB enforces**  
✅ **Ledger-based credits** (append-only, no mutable balance column)  
✅ **Server-side mutations** (grant-credit, import-leads via API routes)  
✅ **Full RLS + indexes** on every table  
✅ **Free re-downloads** (tracked via lead_access)  
✅ **Audit trail** (every action logged)

### Database Schema
- **user_profiles** — role-based access (client/admin)
- **leads** — inventory with quality tiers, indexed filters
- **lead_access** — immutable access log (unique per user+lead+type)
- **credit_ledger** — append-only transaction log (source of truth)
- **audit_log** — system-wide action trail

### Credit System
- **Balance = SUM(amount) from credit_ledger** (computed via `get_user_balance()` RPC)
- **Never updated** — only appended
- New downloads cost tokens; re-downloads FREE
- All mutations via server API routes (not direct client writes)

### Security
- RLS enabled on every table
- Indexes on all filter/join columns
- Admin role enforced server-side in API routes
- No hidden files (only .gitignore)

---

## 🧪 TESTING

### Admin Flow
1. Log in as admin → purple Admin Panel
2. **Upload CSV** (see sample format below)
3. **Grant credits** → select user → enter amount → click Grant
4. Check audit_log table in Supabase

### Client Flow
1. Incognito window → Sign up (different work email)
2. Verify → log in → Dashboard (0 tokens)
3. Admin: grant credits to that user
4. Client: refresh → tokens appear in sidebar
5. Select records → Download CSV → tokens deduct (first time)
6. Select SAME records → Download again → tokens stay (FREE re-download)

### Sample CSV Format
```csv
company_name,contact_name,email,phone,industry,location,company_size,revenue_range,capital_need
"Acme Corp","John Doe","john@acme.com","+1-555-0100","SaaS","San Francisco","50-200","$5M-$10M","$2M Series A"
"Beta Ltd","Jane Smith","jane@beta.com","+1-555-0200","FinTech","New York","10-50","$1M-$5M","$500K Seed"
```

---

## 🔧 CLEAN REDEPLOY PROTOCOL

### If SQL/RLS Changed
1. Run updated `DATABASE_SETUP.sql` in Supabase
2. Redeploy Vercel (or just wait for auto-deploy if code also changed)

### If Env Vars Changed
1. Update in Vercel → **Settings** → **Environment Variables**
2. Redeploy

### If Code Changed
1. Push to GitHub
2. Vercel auto-deploys (if enabled)
3. Or manual: **Deployments** → **Redeploy**

---

## 📁 FILE STRUCTURE

```
/
├── app/
│   ├── api/
│   │   └── admin/
│   │       ├── grant-credit/route.ts    # Server-side credit grant
│   │       └── import-leads/route.ts    # Server-side CSV import
│   ├── admin/page.tsx                   # Admin UI
│   ├── dashboard/page.tsx               # Client UI (rich sidebar + filters)
│   ├── login/page.tsx
│   ├── signup/page.tsx
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
├── lib/
│   ├── supabase.ts                      # Singleton client + types
│   ├── emailValidator.ts
│   └── csv.ts
├── package.json
├── tsconfig.json
├── next.config.js                       # Webpack alias fix
├── tailwind.config.js
├── postcss.config.js
├── .gitignore
├── DATABASE_SETUP.sql                   # Run in Supabase
└── README.md
```

---

## 🎯 FEATURES

✅ Ledger-based credits (append-only, immutable)  
✅ Server-side mutations (API routes enforce integrity)  
✅ Full RLS (row-level security)  
✅ Indexed queries (fast filters)  
✅ Free re-downloads (lead_access tracking)  
✅ Audit trail (comprehensive logging)  
✅ Enterprise UI (sidebar, filters, table)  
✅ Role-based access (client vs admin)  
✅ CSV import/export  
✅ Email validation (work emails only)

---

## 🔒 POST-LAUNCH HARDENING (Optional)

### Eliminate RLS Recursion
After first deploy, optionally upgrade for zero-recursion performance:

1. Uncomment in `DATABASE_SETUP.sql`:
   ```sql
   ALTER FUNCTION is_admin() SET row_security = off;
   ```
2. Replace all policy subqueries:
   ```sql
   -- OLD
   WHERE EXISTS (SELECT 1 FROM user_profiles WHERE id = auth.uid() AND role = 'admin')
   
   -- NEW
   WHERE is_admin()
   ```
3. Redeploy SQL → performance boost

---

## 📝 NOTES

- **Zero hidden files** (only .gitignore)
- **Single alias rule** (`@/`) works on Vercel first deploy
- **Destructured responses** everywhere (`const { data, error } = ...`)
- **Production SQL** with constraints, indexes, triggers
- **Compiles first try** — no debugging loops
- **DaaS positioning** — "data" not "leads" in UI copy

---

## 🛠 TROUBLESHOOTING

### Build fails: "Module not found @/lib/..."
- Fixed via `next.config.js` webpack alias
- Ensure all files from ZIP uploaded

### RLS policy errors
- Verify `DATABASE_SETUP.sql` ran completely
- Check Supabase logs for policy failures

### Credits not updating
- Verify `get_user_balance()` function exists
- Check `credit_ledger` has entries
- Confirm server API routes are being called (not direct client writes)

### Import fails with "Forbidden: admin only"
- Verify admin role: `SELECT role FROM user_profiles WHERE id = auth.uid();`
- Re-run admin promotion SQL if needed

---

**Built for production. Zero assumptions. Deploy once, run forever.**

_Architecture: UI reads; API mutates; DB enforces._
