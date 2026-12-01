# 🦈 Blåhaj Study

A cozy, mobile-first study app (React + Tailwind) with a plush-shark buddy. It's organized by
**course**, and each course has **Concepts** (notes + concept cards), a **Formula Vault**,
**Problem Solving** practice and **Games**. Also: LaTeX math everywhere, a class schedule with reminders,
Chat with Blåhaj, a wardrobe, and installable-app (PWA) support.

## Run it

```bash
npm install
npm run dev           # http://localhost:5173
npm run build         # production build → dist/ (deploy this to Vercel)
npm run build:single  # everything inlined into one HTML file → dist-single/index.html
```

Optional env (`.env`, Vercel → Project → Environment Variables):

| Variable | What it does |
|---|---|
| `VITE_BLAHAJ_CHAT_ENDPOINT` | Override the chat brain URL. Default: `/api/chat` (the Vercel function in `api/chat.js`) in production builds. |
| `GEMINI_API_KEY` | *(server)* Google AI Studio key: free tier, no card. First choice for `/api/chat`. |
| `GROQ_API_KEY` | *(server)* Groq key (free tier). Used if there's no Gemini key. |
| `LLM_BASE_URL`, `LLM_API_KEY` | *(server)* any other OpenAI-compatible provider (takes priority when both are set). |
| `AI_GATEWAY_API_KEY` | *(server)* Vercel AI Gateway key. With no key at all, the function tries AI Gateway via the project's OIDC token (Vercel requires a card on file for that). |
| `BLAHAJ_MODEL` | *(server, optional)* model id on the chosen provider (defaults: `gemini-flash-latest`, `llama-3.3-70b-versatile`, `anthropic/claude-haiku-5.5`). |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | For the next step (Supabase adapter). |

## Project structure

```
src/
├── App.jsx                       # shell: tabs, modals, reminders, snacks, greeting
├── hooks/
│   ├── useStudyData.js           # courses, notes, cards, formulas, problems (optimistic CRUD)
│   ├── useProfile.js             # nickname, program, snacks, wardrobe, notify  → profiles table
│   ├── useSchedule.js            # classes + "now / next" status, useNow()
│   ├── usePomodoro.js · useMascot.js · usePrefs.js (device-only: roam / tips)
├── services/
│   ├── studyService.js           # ← the one line to swap localStorage → Supabase (full interface documented)
│   ├── storage/localStorageAdapter.js · supabaseAdapter.example.js
│   └── chat/chatService.js · localBrain.js · context.js · mathEval.js
api/chat.js                       # Vercel function: smart-mode chat (auth-checked, streams the reply)
├── data/programs.js              # programs → starter courses (cards, formulas, worked problems; all LaTeX validated)
├── data/wardrobe.js              # wardrobe items + unlock costs
├── utils/voice.js                # Blåhaj's line pools + no-repeat buffer + {name}
├── utils/guideTips.js · notify.js · scheduleParser.js · extractText.js · draftGenerator.js
├── assets/appIcons.js            # icon data URIs (192 / 512 PNG, SVG)
└── components/
    ├── MathText.jsx              # KaTeX: $…$ inline, $$…$$ block, safe plain-text fallback
    ├── ConceptsTab · FlashcardsTab · NotesTab · FormulaVault · ProblemsTab
    ├── GameTab · FeedTheShark · MemoryMatch · SharkGateSwim
    ├── BlahajMascot (plush SVG + PlushBlahaj physics) · BlahajOutfits · outfitContext · RoamingBlahaj
    ├── ChatDrawer · WardrobeModal · SettingsModal (profile + InstallGuide) · ProgramPicker
    ├── ScheduleModal · TodayCard · ClassBanner · ImportStudio · Sidebar · PomodoroWidget
public/  manifest.webmanifest · sw.js · icons/ (icon.svg, 192, 512, maskable-512, apple-touch, favicon)
```

## Features

### Math (KaTeX)
`MathText` renders `$\sigma = \frac{My}{I}$` inline and `$$\sigma' = \sigma - u$$` as a block in cards,
notes (preview mode), formulas, problems, games, speech bubbles and chat. Invalid LaTeX never throws:
it shows the source in a code style. `\$` stays a dollar sign, and "$5 and $10" isn't treated as math.
A small Vite plugin keeps only KaTeX's woff2 fonts (modern browsers), keeping the bundle small.

### Courses
- Courses = rows in `topics`. You can add, rename (pencil), change the icon, and delete (cascades).
  Each program suggests courses (Civil: Structural Analysis, Mechanics of Materials, Geotechnical, Fluid Mechanics, …).
- **Concepts:** concept cards and notes. ★ star key items (they sort first). Filters: All / ★ Starred /
  🔥 **Exam Cram** (still-learning only). Notes have an edit ↔ rendered-preview toggle.
- **Formula Vault:** LaTeX + live preview, variables as `symbol: meaning` lines, notes, ★ pin, search,
  quick-glance mode, Copy LaTeX.
- **Problems:** givens, question, formula hint, step-by-step solution toggle, final answer, and
  To do / Needs practice / Solved status with a progress bar. Add your own.

### Schedule & reminders
- Your schedule screenshot stays as a zoomable reference card (zoom controls + double-tap). It's stored
  as a ~1400px JPEG. No OCR download any more, so nothing hangs.
- Add classes fast with multi-day chips (Tue + Thu → 2 blocks), or paste text from your student portal
  (parsed on-device: `MWF 7:30-9:00 AM`, `TTh 1:00 PM - 2:30 PM`, `Rm 402`, …). Placeholders follow your program.
- Reminders from saved classes: a banner (≤30 min / in class, with subject + room), Blåhaj lines at T-30,
  T-15, T-5 and start (once each per day, even in Quiet mode), a badge above the roaming shark, and
  optional **browser notifications** (Notification API, via the service worker when installed).

### Blåhaj's voice, name & chat
- `utils/voice.js` has 40+ context pools (greetings by time of day, cards, notes, formulas, problems, games,
  schedule, petting, …). A history buffer means he **never repeats any of his last 5 lines**.
- The nickname is set in onboarding or Profile & settings (saved in the profile) and fills `{name}` in his lines.
- **Chat with Blåhaj (Nerd Shark):** Blåhaj wears study glasses in chat, thinks (bobbing + pencil) while
  answering and cheers on good answers. Replies render Markdown + LaTeX (`$…$`, `$$…$$`, also `\(…\)`/`\[…\]`).
  - **Smart mode** (signed in, deployed on Vercel): `chatService` sends the conversation plus a compact study
    snapshot (`services/chat/context.js`: active course cards/formulas/problems/notes, related items from other
    courses, schedule, progress; ≈12 KB max) to `POST /api/chat`. The function checks the Supabase session,
    rate-limits (12/min, 300/day per user), adds the Nerd Shark persona server-side, calls the configured
    provider (Gemini / Groq / any OpenAI-compatible / AI Gateway) and streams the text back. If the provider
    refuses (bad key, no billing, quota), `GET /api/chat` reports `ai:false` for 5 min and the app quietly uses
    the offline brain. No AI key ever reaches the browser.
  - **Always local** (instant + exact): quizzes, step-by-step hints in progress, *My progress*, *Next class* and
    calculations (`2*pi*60`, `sqrt(3)*230`).
  - **Offline brain** (signed out, offline, or AI unavailable): small talk (fillers like “not yet,” are
    ignored), identity / “what can you do?”, “what’s saved?” tours of courses and material, explain-a-concept, step-by-step hints
    for saved problems, search across your notes/cards/formulas/problems, quizzes with fuzzy grading.

### Roaming, wagging, bubbles & pointing (`RoamingBlahaj.jsx`)
- **Spots:** side **peeks** (40% of him visible, head first, from the screen edge or from behind the
  desktop sidebar; tap him and he pops out), **perches** on the top edge of study cards, open-water
  **glides**, **corners**, and spots **near** the active study area. Picked by weight, never the same
  kind twice in a row, every ~9–15 s (not while napping, pointing or being petted).
- **Safety:** every spot is scored against visible controls and page titles (14px margin), including
  where his speech bubble would appear. He only rests on clear spots and is click-through while
  swimming or faded. Perches re-roam after a scroll.
- **Swim feel:** he faces his travel direction and turns to face you on arrival. The back half of the
  body is drawn as a separate clipped copy that sways around a mid-body pivot, while the tail wags from
  its base with a slight lag: brisk while swimming, lively when happy, a cozy sway when idle or peeking.
- **Bubble trail:** while swimming, tiny translucent bubbles spawn behind his tail (sampled from his
  live position every 120 ms, max 14, `pointer-events: none`). None when resting, docked or reduced-motion.
- **Pointing:** guide tips can carry a target (`mascot.guide(key, text, { target: 'formulas' })`). He swims
  beside or perches on the `[data-guide="…"]` element, faces it, leans toward it and stretches his pointing fin.
  Docked, he leans and points from the header card. Targets: `cards`, `add-card`, `notes`, `new-note`,
  `formulas`, `add-formula`, `problems`, `add-problem`, `tab-*`, `sub-notes`, `timer`, `schedule`,
  `class-banner`, `wardrobe`. Every ~75 s he may suggest another section and point at it.
- **Dock / Roam** button in the header card. `window.dispatchEvent(new Event('blahaj:roam'))` makes him move now.

### Wardrobe
Three slots: Tops (Sailor Shirt, Cozy Hoodie, Lab Coat, Safety Vest), Hats (Sailor Cap, Hard Hat,
Flower Crown, Grad Cap) and Accessories (Bow Tie, Heart Sticker, Round Glasses, Red Scarf). The 3 free
items are unlocked from the start. Every snack from any game counts toward lifetime `profiles.snacks`.
Unlocks are milestones (nothing is spent). Outfits are SVG layers shared by every Blåhaj on screen through `OutfitContext`.

### Installable app (PWA)
`manifest.webmanifest` (`display: standalone`), 192/512 + maskable icons with generous padding, an
apple-touch-icon, iOS/Android meta tags, and a small service worker (offline shell + notifications).
Profile & settings → **Install as an app** shows the native install button when the browser offers one,
plus step-by-step instructions for Android, iPhone/iPad and computers. Install works on the deployed
HTTPS site, not inside embedded previews.

## Cloud accounts & sync (Supabase)

### Setup (≈5 minutes)
1. Create a project at supabase.com.
2. **SQL Editor → New query →** paste **`supabase/schema.sql`** → Run. It creates the tables, RLS,
   the sign-up trigger and the schedule-picture bucket, and it's safe to re-run.
3. **Project Settings → API:** copy the Project URL and the `anon` public key into `.env`
   (see `.env.example`) and into Vercel → Project → Settings → Environment Variables:
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Redeploy.
4. **Authentication → URL Configuration:** set **Site URL** to your Vercel URL and add it to
   **Redirect URLs** (used by confirmation and password-reset emails).
5. Optional: Authentication → Providers → Email → turn off "Confirm email" for instant sign-ups while testing.

Without those env vars the app runs exactly as before, on-device only.

### Tables (`supabase/schema.sql`)
| table | holds |
|---|---|
| `user_profiles` | `id` (= auth user), `display_name`, `program`, `custom_program`, `snacks`, `unlocked_items[]`, `equipped_outfit / hat / accessory`, `notify` |
| `courses` | `id, user_id, title, emoji, created_at` + per-course game stats (`fish_fed`, `best_streak`, `gate_best_streak`, `match_best_ms`) |
| `study_items` | every note / flashcard / formula / problem: `kind, title, front_or_prompt, back_or_answer, hint_or_notes, pinned, mastered` + `extra jsonb` for a problem's `given / solution / status` |
| `schedule_classes` | `subject, room, days text[] ('Mon'…), start_time, end_time`: one row can cover Tue + Thu |

- **RLS** is on for every table, with separate select / insert / update / delete policies
  (`auth.uid() = user_id`, or `= id` for profiles). Study items can only be created inside a course you own.
- **Sign-up trigger** (`on_auth_user_created`): creates the profile from the sign-up form's metadata
  (`display_name`, `program`) and seeds **one starter course** for that program (Civil → Mechanics of
  Materials, …; none or unknown → General Education) with a note, flashcards, formulas and worked problems.
  Seeding errors never block a sign-up. The seed is generated from `src/data/programs.js` by
  `npm run gen:schema`, so the database and the app always share the same content.
- Verified against real Postgres (PGlite): runs twice cleanly, seeds per program, and blocks cross-user
  reads and writes, inserts into someone else's course, bad days and end-before-start times.

### How saving works (`services/storage/supabaseAdapter.js`)
- **Local-first:** after sign-in, the adapter loads your rows once into a mirror (also cached on the
  device), so the app opens instantly and even offline. Every change updates the mirror right away
  (optimistic UI), then goes into an ordered **outbox** that's sent to Supabase in the background.
- **Offline:** network failures stay queued (persisted), retry every 15 s and as soon as the browser is
  back online. Consecutive edits to the same row are merged while queued. Rows use client-generated
  UUIDs, so things created offline keep their ids.
- **Rejected writes** (e.g. RLS) are dropped, shown as "Couldn't save", and the mirror is re-fetched to reconcile.
- **Other devices:** returning to the tab after a minute re-fetches and live-reloads any changes.
- **Indicator:** "Saving…" → "Saved ♡" → "Synced" / "Offline · N to sync" (sidebar footer, mobile header, settings).
- **Mapping:** app objects ⇄ `study_items` columns are documented at the top of the adapter. Schedule rows
  with several days appear in the app as one entry per day; editing one day of a multi-day class splits it off.

### Auth flow (`Root.jsx`, `components/AuthScreen.jsx`)
- Signed out → cozy log in / sign up (name + program on sign-up), forgot password (email link → set new
  password), email-confirmation notice with resend, friendly error messages, loading states.
  Blåhaj closes his eyes while you type your password.
- Signed in → the app on the cloud backend. Name or email is shown in the sidebar; **Profile & settings → Account**
  has the email, save state, **Sign out** (warns if offline changes haven't synced yet) and a one-tap
  **Upload this device's study data** for courses made before signing in.
- "Use without an account (this device only)" keeps the old on-device mode, with a Sign in button in settings.

### Testing without a real project
`npm run build:mock` builds with `test/fakeSupabase.js` (an in-browser fake with auth, RLS-style
ownership, the seed trigger, storage and an `window.__sbOffline` switch). Open `dist-mock/index.html`.
