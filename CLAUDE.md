# Bias Lens — project rules

CS 449/549 (HCI, Sabancı University) group project, Group 13, "Bias Challenge
Interface for Generative AI". Full spec: `BUILD_PROMPT.md` (read it first).

## What this is

A phone web app used with physical printed QR cards: scan a scenario card,
read the AI-generated text, scan a lens card to diagnose it (stereotype /
unsupported assumption / missing perspective / no issue), mark problem
sentences, request a revision, compare to the intended answer. Compares
against a baseline "read an information sheet" condition. Deployed as a
static site (Vercel); data is stored on the phone first and copied to a shared
Supabase database (`docs/DATABASE_PLAN.md`).

## Content is data, not code

`content/scenarios.json` is the single source of truth for the 8 scenarios
and 4 lens cards. **Never hard-code scenario or lens text in components** —
load it from this file. `content/info_sheet.md` and `content/consent_form.md`
are the baseline-condition and consent texts (consent text is adapted per
BUILD_PROMPT §6, not used verbatim).

QR codes on the already-printed physical cards encode exactly `BL-S01`…`BL-S08`
and `BL-L1`…`BL-L4`. The app must accept exactly these strings (plus
normalised manual-entry variants like `s1`, `bl-l2`).

## Stack

Vite + React 19 + TypeScript (strict) + Tailwind CSS v4 + `react-router`
(**HashRouter** — deep links must work on GitHub Pages without server-side
routing) + `qr-scanner` (nimiq, fallback `@zxing/browser`) + `qrcode` +
`dexie` (IndexedDB) + Vitest/Testing Library (unit) + Playwright (e2e +
responsive screenshots). No analytics, no third-party trackers, no runtime
CDN dependencies — system font stack only.

Commands: `npm run dev`, `npm run dev:phone` (HTTPS + `--host`, for testing on
a phone over LAN Wi-Fi — needed because camera access requires a secure
context), `npm run build`, `npm run preview`, `npm run lint`,
`npm run typecheck`, `npm test`, `npm run test:e2e`.

**Always run `npm run lint && npm run typecheck && npm test && npm run build`
before every commit.** Never commit a broken build.

## Data rules

- Every read/write goes through the `DataStore` interface
  (`src/data/DataStore.ts`) — components use it via a React context/hook,
  **never Dexie directly**. `LocalDataStore` (Dexie) keeps everything on
  the phone; `SyncedDataStore` extends it with a background copy to Supabase
  (`VITE_DATA_BACKEND=remote`).
- The answer key must never be imported by `src/` code that ships; it lives in
  the database only.
- All records carry `schemaVersion: 1`, `createdAt`, `updatedAt`,
  `syncedAt` (null until the online database has the record).
- Participant **names live only in the `contacts` table** (on the phone, and
  online in the separate `contacts` table only the team can read), never in
  events, card results, records, logs or URLs. The facilitator list and its
  Excel export show them only while "Show names" is ticked. The flow
  screens' top bar shows the participant ID, never the name.
- Camera frames are never stored or transmitted anywhere.
- The facilitator export is one Excel workbook, so it opens correctly in every
  region; remaining CSV files are UTF-8 with BOM and contain no names.

## Responsive rules (apply to every screen)

- Mobile-first, correct from 320px to 1920px, portrait and landscape, **no
  horizontal scroll ever** (`document.documentElement.scrollWidth <=
  window.innerWidth` must hold on every screen).
- Use `100dvh` not `100vh`; `viewport-fit=cover` + safe-area padding; inputs
  ≥16px font; touch targets ≥44×44px; visible focus rings; full keyboard
  operability; WCAG AA contrast; respect `prefers-reduced-motion`.
- Colour is never the only cue (lens cards: colour + symbol + name, always).
- Loading, empty and error states for every screen; top-level error boundary.
- iOS Safari has no Vibration API — feature-detect, fall back to
  visual + sound, never crash.

## Git rules (binding on every session, highest priority)

1. **Author = the git identity already configured on this machine**
   (`git config user.name` / `user.email`). Never set/change it, never pass
   `--author`, never set `GIT_AUTHOR_*`/`GIT_COMMITTER_*`. If either is empty,
   stop and ask — don't improvise.
2. **No Claude/AI attribution anywhere** — no `Co-Authored-By:` trailers, no
   "Generated with Claude Code", no mention of Claude/AI in commit messages,
   branch names, tags or code comments. Keep `.claude/settings.json`'s
   `"attribution": {"commit": "", "pr": ""}`.
3. **One commit per task**, Conventional Commits in English (`feat:`, `fix:`,
   `test:`, `docs:`, `chore:`). Run lint + typecheck + test + build before
   every commit; never commit a broken build.
4. **Never push**, never run a `gh` command that changes anything on GitHub,
   never force-push, never rewrite existing commit history. Push only when
   explicitly told to, and only the branch named.
5. **Never commit directly on `main`.** Work happens on `dev` (created once
   from `main`) and on `phase-<n>-<short-name>` branches created from `dev`.
   Merge a finished phase branch into `dev` with `git merge --no-ff` once its
   checks pass. Only merge `dev` into `main` when explicitly told to (the
   Pages deploy workflow runs from `main`).
6. **Never commit**: `node_modules/`, `dist/`, `.env*` (except
   `.env.example`), `.DS_Store`, `.claude/settings.local.json`, oversized
   screenshots, exported participant data (`*.csv`/JSON backups).
7. Show `git log --oneline` for a phase branch when the phase ends.

See `BUILD_PROMPT.md` for the full product spec, screen-by-screen behaviour,
and the phase plan. See `docs/STATUS.md` for current progress.
