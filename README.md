# Lumen

> Tend a constellation. Complete today's tasks, perform one satisfying nightly ritual, and watch a night sky that is unmistakably *yours* grow more intricate and luminous over time.

Lumen is a gamified productivity web app. Each day you finish your tasks and **hold to light a star**. Stars accumulate into constellations, unlock cosmic phenomena (nebulae, shooting stars, aurora, a moon, a galaxy), and dim gently when you miss a day — the sky remembers, it just fades. Built local-first with a deterministic, seeded renderer so no two skies look alike.

---

## Quick start

```bash
npm install
npm run dev        # start the Vite dev server
npm test           # run the Vitest date/streak/lifecycle unit tests
npm run build      # typecheck (tsc -b) + production build
npm run preview    # preview the production build
npm run lint       # tsc --noEmit typecheck only
```

Open the dev URL printed in the terminal (default `http://localhost:5173`). Lumen is **mobile-first** — for the intended feel, use your browser's device toolbar in portrait, or open it on a phone.

### Try it instantly with demo mode

A fresh install starts with an empty sky. To see the full experience — all evolution stages, bonus stars, a populated leaderboard — open **Settings → Load demo data**. This replays **40 days of history** through the real game engine, landing you at the **Aurora** stage (~37 stars, best streak 22, current streak 16, 4 Stardust), with today intentionally left *unlit* so you can perform the ritual immediately.

---

## The core loop

1. **Add 1–5 tasks** for today (add / edit / complete / delete). Tasks reset daily; unfinished ones can be **carried over with one tap**. You can also **plan up to a week ahead** — the day picker above the list lets you schedule tasks for any of the next 7 days, and they arrive automatically when that day rolls around.
2. When **all** of today's tasks are complete, the **Light the Star** ritual unlocks.
3. **Hold the button (~1.5s)** while energy gathers, then a star ignites — particles, a soft procedural chime, and a line drawing itself to connect the new star into your constellation. *This moment is the product.*
4. One star per day, maximum. Afterward the button becomes a serene **"Return tomorrow"** state showing tonight's sky.

---

## Growth & gamification

### Bonus stars

Certain behaviours ignite a **larger, brighter star** with a stronger animation. Priority is highest-first:

| Star kind    | Trigger                                                        | Look                          |
|--------------|---------------------------------------------------------------|-------------------------------|
| `milestone`  | Reaching a streak milestone (7, 14, 30, 60, 100 days)         | Named star + constellation-wide glow event |
| `golden`     | Completing all tasks **before your self-set golden hour**     | Warm, extra-bright            |
| `full`       | Completing a **full 5/5** day                                 | Warm, extra-bright            |
| `focus`      | Finishing the week's flagged **focus task**                   | Pulsing violet star           |
| `normal`     | A standard completed day                                      | Soft blue                     |

### Constellation evolution stages

Your stage is driven by **total stars** *and* **best streak** — a stage unlocks only when **both** thresholds are met, so progression is always legible. The full rule table is rendered verbatim in the in-app **Sky Atlas** (and you can preview any stage's visuals there, even ones you haven't reached yet).

| # | Stage           | Min stars | Min best streak | Unlocks                                  |
|---|-----------------|-----------|-----------------|------------------------------------------|
| 0 | Spark           | 1         | 0               | Scattered first lights                   |
| 1 | First Lines     | 3         | 0               | Stars begin connecting                   |
| 2 | Constellation   | 7         | 3               | Rich connections — a recognisable figure |
| 3 | Nebula          | 14        | 5               | Colour blooms behind the constellation   |
| 4 | Shooting Stars  | 24        | 7               | Meteors streak on arrival                |
| 5 | Aurora          | 36        | 10              | Ribbons of light drift on the horizon    |
| 6 | Moonrise        | 55        | 14              | A moon rises, cycling through phases      |
| 7 | Galaxy          | 80        | 21              | The sky spirals into a galaxy            |

### Dimming, not punishment

A missed day **dims** the most recent stars slightly and pauses the streak — nothing is ever deleted. You earn one **Stardust** token per 7-day streak, and can spend one to **freeze** (protect) a single missed day from the Sky Atlas history calendar.

---

## Planning ahead & importing tasks

- **Advance scheduling** — the day-picker strip at the top of the task list (Today, Tomorrow, and the next five days) lets you add tasks to any upcoming day. Each task carries its own `day`; on rollover, `openApp()` keeps future-dated tasks and only offers *elapsed* unfinished tasks as carry-over. The ritual still only ever depends on **today's** tasks.
- **Paste import** — Settings → *Import tasks* accepts a pasted list (one per line; bullets/numbers are stripped) and drops them into today.
- **Apple Shortcuts / Reminders bridge** — Lumen reads a URL query on launch, so an Apple Shortcut can push your Reminders in:

  ```
  https://<your-lumen>/?import=Buy%20milk%0ACall%20mum&day=tomorrow
  ```

  Titles are separated by newlines or `|`; `day` accepts `today` (default), `tomorrow`, or `YYYY-MM-DD`. On load Lumen imports the tasks, shows a toast, and strips the query so a refresh won't double-import. Settings shows the exact URL with a copy button. Build a Shortcut that reads Reminders → joins them into text → *Open URL* with that template.

  > **Why not direct Reminders/Notes sync?** Apple Notes has no public API, and Reminders is only reachable from native Apple code (EventKit) or Shortcuts — never from a sandboxed web page. The Shortcuts URL bridge is the no-backend way to get Reminders into a web app. True two-way sync would require a native/Tauri wrapper.

---

## Screens

- **Today** — tonight's sky rendered full-bleed behind the UI, today's task list, the ritual button, and your current/best streak + Stardust.
- **Sky Atlas** — full constellation with pinch/scroll **zoom & pan**, evolution-stage ladder with progress-to-next, and a **history calendar** marking lit days, bonus stars, and frozen days.
- **Friends** — leaderboard (all-time / this-week tabs) plus a read-only **friend sky viewer**.
- **Settings** — golden-hour time, sound toggle, reduce-motion toggle, task import (paste + Shortcuts URL), export/import JSON, load demo, reset.

---

## Architecture

Clean, typed, `any`-free. Pure domain logic is separated from React and from I/O so it can be unit-tested and reasoned about in isolation.

```
src/
  domain/          Pure, framework-free game logic (unit-tested)
    types.ts         Task, DayRecord, Star, Streak, Friend, Comet, Settings, AppState
    dates.ts         Local-timezone date math (ISODate 'YYYY-MM-DD', DST-safe)
    engine.ts        Star kinds, positions, brightness, deriveStars
    growth.ts        The 8 evolution stages + stage resolution/progress
    lifecycle.ts     computeStreak, lightToday, openApp (rollover), freezeDay, addTask
    random.ts        Seeded PRNG (mulberry32 + xfnv1a hash)
    demo.ts          buildDemoState — replays 40 days through the real engine
  storage/         Persistence behind an adapter interface
    StorageAdapter.ts, LocalStorageAdapter.ts, initialState.ts
  social/          Social features behind an adapter interface
    SocialAdapter.ts          Sync interface (offline mock implements it)
    AsyncSocialAdapter.ts     Async interface the UI consumes + mock→async wrapper
    MockSocialAdapter.ts      6 deterministic offline friends
    createSocial.ts           Picks mock vs remote (lazy-loads Supabase)
    remote/                   Supabase-backed adapter (config, client, RemoteSocialAdapter)
  audio/           Procedural Web Audio (charge, ignite, comet, tick) with global mute
  state/           React Context store (StoreProvider / useStore)
  features/        UI, one folder per feature (sky, ritual, today, atlas, friends, settings, inbox)
    inbox/         Task import bridge (Shortcuts URL + paste parser)
  components/       Shared UI (Nav)
supabase/
  schema.sql       Tables + row-level-security + add_friend() RPC for the real backend
```

### Deterministic, unique skies

Star positions are seeded by **user id + day index** via a small PRNG (mulberry32 seeded from an xfnv1a hash). The same user always gets the same sky across sessions, and every user's sky is different. Brightness is derived from how recently each star was lit (dimming floors at 0.3 so nothing vanishes).

### Correct day rollover

All date logic lives in `domain/dates.ts` as **pure functions** operating on the user's **local timezone**, with Vitest coverage for edge cases including the "completed tasks at 11:58pm" rollover. Streak is never stored as a mutable counter — it is **recomputed from history** (the single source of truth) on every read, which makes freezes, demo seeding, and time-travel all trivially correct.

### Rendering

The sky is drawn on a **DPR-aware Canvas 2D** surface with a `requestAnimationFrame` loop: navy-to-black radial gradient, subtle film grain, soft-bloom stars with parallax twinkle, plus stage-gated layers (nebula via screen blend, log-spiral galaxy, aurora ribbons, phased moon, connection lines, shooting stars/comets). Comfortably handles a few hundred stars. Motion uses spring physics (Framer Motion), and everything **respects `prefers-reduced-motion`** — the ritual offers an instant-ignite path when reduce-motion is on.

### Swappable backends (adapter pattern)

Lumen is **local-first**, but the UI never talks to `localStorage` or a concrete data source directly — it goes through interfaces:

- **`StorageAdapter`** — `load() / save() / clear()`. Shipped implementation: `LocalStorageAdapter` (document-level persistence under `lumen.state.v1`, plus `export`/`import` JSON helpers).
- **`AsyncSocialAdapter`** — the async interface every social screen consumes (leaderboard, friend skies, comets, auth). Two implementations ship:
  - `MockSocialAdapter` (wrapped to async) — **6 fictional friends** whose skies and streaks **evolve deterministically day by day**, fully demoable offline. This is the default when no backend is configured.
  - `RemoteSocialAdapter` — the **real Supabase backend** (below). Selected automatically when env vars are present, and **lazy-loaded** so `supabase-js` stays out of the bundle for offline users.

`createSocial.ts` picks between them; `store.tsx` starts on the mock and upgrades to remote once it loads. No component imports a concrete adapter, so switching backends touches zero UI.

### Real friends backend (Supabase)

The mock is deterministic fiction. **Real friends require a hosted backend + accounts** — you can't have real cross-device social from a purely local app. Lumen ships the full client code for this; you supply the project and deploy.

**Setup (~5 minutes):**

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL editor, run **`supabase/schema.sql`** (creates `profiles`, `snapshots`, `friendships`, `comets`, all row-level-security policies, and the `add_friend()` RPC).
3. Copy `.env.example` → `.env` and paste your **Project URL** and **anon key** (Supabase → Project Settings → API):
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
4. `npm run dev` (or deploy — see below). The Friends tab now shows an email **magic-link sign-in**. Once signed in you get a 6-character **friend code**; share it, and friends add each other by code.

**How it works:** on sign-in, your sky is published to `snapshots` (history JSON + precomputed streak/stars/week-rate) so friends can render it read-only. The leaderboard reads your friends' snapshots; "send a comet" inserts a rate-limited row. RLS ensures you can only read **yourself and your friends** — never strangers.

**Deploy:** it's a static Vite build — host `npm run build`'s `dist/` on Vercel, Netlify, or Cloudflare Pages. Set the two `VITE_SUPABASE_*` vars in the host's environment, and add your deployed origin to Supabase → Authentication → URL Configuration (redirect URLs) so magic links return to your site.

---

## Audio

Chime and comet sounds are **synthesised procedurally** with the Web Audio API (oscillators, gain envelopes, filters) — no asset files. A single shared, lazily-created `AudioContext` is gated by a global mute toggle wired to Settings.

---

## Testing

```bash
npm test
```

Vitest covers the pure domain layer — date math, streak derivation, the lifecycle (`lightToday`, `openApp` rollover, `freezeDay`, `addTask`), the 11:58pm milestone edge case, and the Shortcuts import parser. **53 tests** pass.

---

## Data & privacy

All data is stored locally in your browser. Use **Settings → Export** to download a JSON backup and **Import** to restore it. **Reset** clears everything.

---

## Screenshots

_Add screenshots here:_

- **Today** — full-bleed constellation, tasks, and the Light the Star ritual.
- **Sky Atlas** — zoomable sky, stage ladder, history calendar.
- **Friends** — leaderboard and a friend's read-only sky.
- **Settings** — golden hour, toggles, export/import, demo mode.
