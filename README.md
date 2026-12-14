# LeanTrack

A minimalist, iPhone-installable Progressive Web App (PWA) for tracking daily calories, protein, water, workouts burned, and body composition reports (InBody / DEXA / smart scale) with Supabase cloud sync.

**Live App:** [leantrack-diet.vercel.app](https://leantrack-diet.vercel.app) · *(iPhone: open in Safari → Share → Add to Home Screen)*

## Features

- **Installable iPhone PWA**: Opens full-screen from Safari (**Share → Add to Home Screen**) with no Apple Developer account required.
- **Body Composition Calibration**: Import InBody / DEXA / smart scale scans (via photo/PDF, pasted text, or manual entry) and calculate **Katch-McArdle BMR** from Lean Body Mass, **TDEE**, safe calorie deficit, muscle-sparing protein targets, and goal date projections.
- **Meal & Calorie Logging**:
  - **AI Photo & Text Estimator** (bring your own free Google AI Studio Gemini API key in the **Sync** tab, or configure `GOOGLE_GENERATIVE_AI_API_KEY` / Vercel AI Gateway on the server).
  - **Food Search** combining built-in everyday staples + Open Food Facts.
  - **Saved Favorites** & **Manual** logging.
- **Calories Burned & Daily Score (`0–100`)**: Log workouts with MET presets scaled to your weight, track Net Calories (`Eaten − Burned`), and get a daily status score.
- **AI Day Coach**: Ask context-aware questions about your remaining calories, protein, and workouts for any day.
- **Automatic System & Manual Light/Dark Theme**: Follows OS `prefers-color-scheme` with a manual force toggle in **Sync → Appearance**.
- **Multi-User Ready**: Powered by Supabase Auth + Row Level Security (RLS) so each account only accesses its own data.

## Tech Stack

- **Next.js 16** (App Router, TypeScript, Tailwind CSS)
- **Supabase** (`@supabase/ssr`, Postgres + RLS + Auth)
- **Vercel AI SDK** (`ai`, `@ai-sdk/google`, `@ai-sdk/gateway`)

## Self-Hosting Setup

### 1. Create a Supabase Project

Run both SQL migrations in your Supabase **SQL Editor** in order:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_workouts.sql`

In **Authentication → URL Configuration**, set **Site URL** to your deployed URL (e.g., `https://your-app.vercel.app`) and add `https://your-app.vercel.app/**` to **Redirect URLs**.

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
# Optional server-side AI key (users can also paste their own Gemini key in Sync):
GOOGLE_GENERATIVE_AI_API_KEY=
```

### 3. Run Locally

```bash
npm install
npm run dev
```

### 4. Deploy to Vercel

Deploy the repository to Vercel and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in **Project Settings → Environment Variables**.
