# LinkRMG — Bangladesh RMG Ecosystem Platform

> **Brand Tagline:** Connecting Bangladesh's RMG Ecosystem  
> **Brand Name:** LinkRMG  
> **Mission:** Unifying garment manufacturers, international buyers, textile mills, trims suppliers, and apparel professionals through a verified digital business network.

---

## 1. Project Overview

**LinkRMG** is a full-stack B2B marketplace and supply-chain intelligence web platform designed specifically for Bangladesh's Ready-Made Garments (RMG) industry. It bridges the critical information gap between global buyers seeking compliant factories and Bangladeshi apparel manufacturers looking for international order opportunities.

### Key Capabilities
- **Verified Factory Intelligence:** Detailed manufacturing capabilities, equipment inventory (single needle, overlock, flatlock, circular knit, laser, ozone), monthly capacities, MOQs, and third-party compliance credentials (LEED Platinum, BSCI Grade A, WRAP, GOTS, OEKO-TEX Standard 100, HIGG Index).
- **Multi-Facet Search & Side-by-Side Comparison:** Interactive filtering across districts (Gazipur, Narayanganj, Savar/DEPZ, Chattogram, Dhaka), manufacturing types (Knitwear, Woven, Denim, Outerwear, Sweaters, Activewear), and comparative evaluation of up to 4 factories simultaneously.
- **Structured RFQ Marketplace:** Buyers publish confidential product requirements with tech-pack parameters; verified factories submit formal FOB price quotes and confirmed lead times.
- **Direct B2B Inquiries:** Real-time business communication between buyers, factory owners, and upstream suppliers.
- **Upstream Supplier Marketplace:** Connecting fabric & yarn mills, buttons/zipper manufacturers, packaging suppliers, and ISO/IEC 17025 accredited testing laboratories (SGS, Intertek, TexLab).
- **RMG Careers & Job Portal:** Direct recruitment portal for specialized apparel roles (Senior Merchandisers, QA Managers, CAD Pattern Engineers, IE specialists).
- **Admin Verification Desk (Section 10):** Multi-step governance workflow where administrators review submitted documentation and audit reports to approve, reject, or request corrections with permanent audit logs.

---

## 2. Technology Stack

- **Frontend:** React 18+ with TypeScript & Vite
- **Styling:** Tailwind CSS with custom industrial color system (Forest Green `#123b2e`, Lime `#c9ef75`, Charcoal `#17251f`)
- **Icons:** Lucide React
- **Data Visualizations:** Recharts (Interactive factory monthly capacity breakdowns)
- **Database & Storage:** Supabase (PostgreSQL) with Row-Level Security (RLS) policies + Reactive Local Persistence Layer for out-of-the-box offline evaluation
- **Routing:** React Router v6
- **Forms & Validation:** React Hook Form + Zod

---

## 3. Database Architecture (PostgreSQL / Supabase)

The complete SQL schema and Row Level Security (RLS) policies are located at:  
[`supabase/migrations/20261024000001_initial_schema.sql`](file:///c:/Users/DFIT/Desktop/ROKY%20FILE/Project%20LinkRMG/New%20LinkRMG/supabase/migrations/20261024000001_initial_schema.sql)

### Core Entities Implemented:
1. `profiles`: User account data, roles, contact numbers, and company affiliation.
2. `factories`: Factory name, slug, location, district, industrial area, worker count, and compliance audit score.
3. `factory_capabilities`: Product category, monthly capacity (pcs), MOQ, and standard lead times.
4. `factory_machinery`: Machine types, models (Juki, Brother, Pegasus, Shima Seiki), quantities, and operational status.
5. `certifications`: Audit types (BSCI, LEED, GOTS, WRAP, OEKO-TEX), issuing bodies, dates, and verification status.
6. `suppliers`: Raw material and service vendors (Fabric & Yarn, Trims, Machinery, Testing Labs).
7. `supplier_products`: Catalog items, descriptions, MOQs, units, and lead times.
8. `buyer_requests` (RFQs): Sourcing requests, quantity, target FOB price, destination market, delivery date.
9. `quotations`: Formal bids submitted by factories on open RFQs with quoted FOB price and commercial terms.
10. `inquiries`: Direct messaging threads between buyers, factories, and suppliers.
11. `saved_factories`: Buyer shortlist bookmarks.
12. `jobs`: Career openings posted by factories (Merchandising, QA, CAD, IE).
13. `job_applications`: Resumes and cover letters submitted by apparel professionals.
14. `notifications`: In-app event alerts for inquiries, quotations, verification updates, and jobs.
15. `reviews`: Moderated reviews and ratings.
16. `audit_logs`: Immutable administrative action history.

---

## 4. Getting Started Locally

### Prerequisites
- Node.js LTS (v18 or v20+)
- npm (v9+)

### Installation Steps

1. **Clone or Navigate to the Project:**
   ```bash
   cd "New LinkRMG"
   ```

2. **Install Dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

   *Note: If you don't supply Supabase credentials right away, Loomatrix runs in **Zero-Config Evaluation Mode** using authentic Bangladesh RMG seed records (Gazipur, Narayanganj, Savar, Chattogram) and local persistence.*

4. **Run the Development Server:**
   ```bash
   npm run dev
   ```
   Open your browser at `http://localhost:5173`.

5. **Build for Production:**
   ```bash
   npm run build
   ```

---

## 5. Evaluation Personas & Administrator Accounts

LinkRMG includes 1-click demo personas on `/login` for non-administrative marketplace roles:

| Role | Persona Name | Company | Dashboard / Features |
| :--- | :--- | :--- | :--- |
| **Buyer / Importer** | Sophie Miller | Nordic Apparel Sourcing S.A. | [`/dashboard/buyer`](src/pages/dashboard/BuyerDashboard.tsx) — Saved factories, Post RFQs, View received quotes, Send inquiries |
| **Factory Owner** | Zahid Rahman | GreenThread Eco Apparel Ltd. | [`/dashboard/factory`](src/pages/dashboard/FactoryDashboard.tsx) — Manage capacities, machinery inventory, respond to RFQs |
| **Supplier** | Alamgir Chowdhury | Bengal Fasteners & Accessories | [`/dashboard/supplier`](src/pages/dashboard/SupplierDashboard.tsx) — Publish catalog, manage raw materials, receive orders |
| **RMG Professional** | Tanvir Ahmed | Senior Apparel Merchandiser | [`/jobs`](src/pages/JobsPage.tsx) — Search openings, upload CV, track applications |

### Administrator Access (`/admin` & `/dashboard/admin`)
Demo admin accounts and 1-click admin bypasses are disabled. Full backend & console administration is restricted to the configured primary administrators:
- `rokyislam2001@gmail.com`
- `mtiash6@gmail.com`

**Local / SQLite Setup:**
1. Set passwords in a gitignored `.env.local` file (or OS environment variables):
   ```env
   ADMIN_ROKY_PASSWORD=your-strong-password
   ADMIN_MTIASH_PASSWORD=your-strong-password
   ```
   Or run the interactive CLI setup script:
   ```bash
   npm run admin:setup
   ```
2. Start the full-stack server (`npm run dev` or `npm run server`) and sign in at `/admin` or `/login`.

**Supabase Setup:**
1. Apply both migrations in [`supabase/migrations/`](supabase/migrations/):
   - `20261024000001_initial_schema.sql`
   - `20261209000001_admin_accounts.sql`
2. Invite or register `rokyislam2001@gmail.com` and `mtiash6@gmail.com` in Supabase Authentication (the migration trigger automatically provisions/promotes both emails to `role = 'admin'`).

---

## 6. Verification Workflow (Section 10)

Loomatrix differentiates between self-reported and independently verified information:
1. **Submission:** A new factory registers and adds machinery, capacity, and certificates (status set to `pending`).
2. **Desk Audit:** An Administrator reviews audit certificate expiry dates and equipment lists on the [`Admin Verification Console`](file:///c:/Users/DFIT/Desktop/ROKY%20FILE/Project%20LinkRMG/New%20LinkRMG/src/pages/dashboard/AdminDashboard.tsx).
3. **Decision:** The admin approves (`verified`), requests revision (`needs_correction`), or rejects (`rejected`).
4. **Audit Trail:** The action, reason, and timestamp are written to the immutable `audit_logs` table, and the factory owner receives an automated in-app notification.

---

## 7. Connecting to a Remote Supabase Instance

To connect Loomatrix to your live Supabase cloud project:
1. Create a project at [supabase.com](https://supabase.com).
2. Run the SQL script from [`supabase/migrations/20261024000001_initial_schema.sql`](file:///c:/Users/DFIT/Desktop/ROKY%20FILE/Project%20LinkRMG/New%20LinkRMG/supabase/migrations/20261024000001_initial_schema.sql) in the Supabase SQL Editor.
3. Update `.env`:
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```
4. Restart Vite (`npm run dev`).

---

## 8. Deployment Instructions

### Vercel Deployment
1. Install the Vercel CLI: `npm i -g vercel`
2. Run `vercel` in the project root.
3. Set the build command to `npm run build` and output directory to `dist`.
4. Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

---

## 9. Implemented Features & Next-Stage Roadmap

### Implemented Features:
- [x] Responsive B2B UI with modern forest green palette and accessible contrast.
- [x] Database-backed live platform metrics (no fabricated statistics).
- [x] Searchable Factory Directory with grid/list toggles, multi-facet filtering, and pagination.
- [x] Side-by-side comparison modal for up to 4 factories simultaneously.
- [x] Comprehensive Factory Profile with interactive Recharts capacity breakdown, machinery list, and certifications.
- [x] Structured RFQ marketplace with destination markets and quote submission.
- [x] Direct buyer-to-factory and buyer-to-supplier inquiry messaging.
- [x] Supplier Directory covering fabrics, trims, machinery, and testing laboratories.
- [x] RMG Careers portal with job postings and application submissions.
- [x] Industry Insights with sourced trade and sustainability analysis.
- [x] Admin Verification Workflow with status changes and permanent audit logs.
- [x] 1-Click persona switching for frictionless pair-programming and client demoing.

### Future Roadmap:
- [ ] Bangla localization toggle (i18n).
- [ ] Direct PDF export for factory capability audit sheets.
- [ ] Automated webhook integrations for external ERPs (FastReact / SAP).
