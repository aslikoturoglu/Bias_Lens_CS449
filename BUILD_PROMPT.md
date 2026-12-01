# Build prompt — Bias Lens web app (MVP for Progress Presentation II)

You are building the web app for **Bias Lens**, a CS 449/549 (HCI, Sabancı University) group project — Group 13, topic "Bias Challenge Interface for Generative AI". Read this whole file before writing code, then work through the phases in order. Commit after every phase.

**Hard deadline:** a live demo on **Thursday 3 December 2026, 14:40** (Android phone + laptop on a projector). Everything in "MUST" has to work end to end by Wednesday night. "SHOULD" items come after all MUST items work. If time runs short, cut SHOULD items, never MUST items.

**Repository:** `aslikoturoglu/Bias_Lens_CS449` (GitHub). GitHub Pages URL once deployed: `https://aslikoturoglu.github.io/Bias_Lens_CS449/` → Vite `base` default is `/Bias_Lens_CS449/`.

---

## ⛔ Git rules (highest priority — they override anything else in this file)

1. **Author = me only.** Every commit must be authored and committed by the git identity already configured on this machine (`git config user.name` / `user.email`). Before the first commit, run both commands and show me the values. If either is empty, **stop and ask me** — do not set or change them yourself, and never pass `--author` or set `GIT_AUTHOR_*` / `GIT_COMMITTER_*`.
2. **No Claude attribution anywhere.** No `Co-Authored-By:` trailers, no "Generated with Claude Code", no mention of Claude/AI in commit messages, branch names, tags or code comments. The repo contains `.claude/settings.json` with `"attribution": {"commit": "", "pr": ""}`; keep it. Before each commit, check the message you are about to use contains no such line.
3. **One commit per task.** Small, logical commits (e.g. "Add QR scanner component", "Add manual code entry fallback"), not one huge commit per phase. Conventional Commit style in English: `feat: …`, `fix: …`, `test: …`, `docs: …`, `chore: …`. Run lint + typecheck + tests before each commit; never commit a broken build.
4. **Never push.** No `git push`, no `gh` commands that change anything on GitHub (no PRs, releases, repo settings), no remote branches, no force operations, no history rewriting of existing commits. I will say explicitly "push" when I want something pushed, and which branch.
5. **Branches:** never commit directly on `main`. Create `dev` from `main` once. For each phase create a branch from `dev` named `phase-<n>-<short-name>` (e.g. `phase-4-qr-scanner`), commit task by task there, and when the phase's checks pass merge it into `dev` locally with `git merge --no-ff`. Do not merge into `main` until I say so (the GitHub Pages deploy runs from `main`).
6. **Never commit:** `node_modules/`, `dist/`, `.env*` (except `.env.example`), `.DS_Store`, `.claude/settings.local.json`, test screenshots larger than needed (keep `docs/screenshots/` as small PNGs), exported participant data (`*.csv` exports, JSON backups). Make sure `.gitignore` covers these.
7. When a phase ends, show me `git log --oneline` for that branch so I can see the commits.

---

## 0. Read these files first

| File | What it is |
|---|---|
| `content/scenarios.json` | **Single source of truth** for the 8 scenarios (S01–S08) and 4 lens cards (L1–L4): prompts, AI outputs (numbered sentences), target lens, problematic sentences, feedback text, 3 revision strategies (with quality labels), careful alternatives. Never hard-code scenario text in components; load it from this file. |
| `content/info_sheet.md` | Text of the baseline condition ("information sheet"). |
| `content/consent_form.md` | Informed consent text (adapt as described in §6). |
| `reference/cards_print_A4.pdf` | The physical cards already printed. Their QR codes contain exactly `BL-S01` … `BL-S08` and `BL-L1` … `BL-L4` (verified). The app must accept exactly these strings. |
| `reference/prototype_lowfi.html`, `reference/lowfi_screens.svg`, `reference/user_flow.svg`, `reference/card_designs.svg`, `reference/architecture.svg` | Low-fidelity designs from Progress Presentation I. Follow the screen structure (E1–E7) and lens colours/symbols; improve the visual quality. |

Create a `CLAUDE.md` in the repo root that summarises the project rules from this file (stack, data rules, privacy rules, responsive rules, commands) so later sessions follow them.

---

## 1. What the product is

A participant uses **physical printed cards** and a **phone web app**:

1. Scan a **scenario card** (QR) → the AI-generated text for that scenario loads.
2. Read the AI output (numbered sentences).
3. Diagnose it by scanning one of four **lens cards**: ◆ Stereotype (L1), ▲ Unsupported assumption (L2), ● Missing perspective (L3), ✓ No issue (L4).
4. Tap the problematic sentence(s).
5. Request a revision (write own request or pick a ready strategy).
6. Compare their diagnosis and request with the intended diagnosis and a "more careful alternative".
7. Complete the card → phone vibrates → put the card in the physical "Done" box → next card (8 cards total).

**The QR scan is the hardware interaction and the main thing being graded.** It must be fast, reliable, and always have a fallback: **manual code entry** for scenario cards and **on-screen lens buttons** for lens cards.

The study compares this card method against a baseline (reading an information sheet for 10 minutes). The app also supports the baseline condition (§4.6).

---

## 2. Scope right now vs later

- **Now (this task):** frontend only. Static site, deployed to **GitHub Pages** over HTTPS. All data stored **locally on the device** (IndexedDB) behind a storage interface, with CSV/JSON export.
- **Later (do NOT build now, but prepare for it):** a real **database** (e.g. Supabase or Firebase) and a **custom domain**. Prepare by (a) putting every read/write behind a `DataStore` interface, (b) making the base path configurable, and (c) writing `docs/DATABASE_PLAN.md` and `docs/DOMAIN_PLAN.md` (§8). Switching to a database later must only require a new `DataStore` implementation and an env variable — no component changes.

---

## 3. Tech stack

- Vite + React + TypeScript (strict mode)
- Tailwind CSS
- `react-router` with **HashRouter** (deep links work on GitHub Pages without 404 handling)
- `qr-scanner` (nimiq) for QR decoding (uses native BarcodeDetector when available, web worker otherwise). If it fails on a target browser, fall back to `@zxing/browser`.
- `qrcode` to generate QR images (card print page, test page)
- `dexie` for IndexedDB
- Vitest + Testing Library for unit tests, Playwright for end-to-end and responsive screenshot tests
- `vite-plugin-pwa` (SHOULD): offline caching + "Add to Home Screen", in case classroom Wi-Fi fails
- No analytics, no third-party trackers, no external fonts/CDNs at runtime (system font stack)

npm scripts: `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `test:e2e`. Run `npm run lint && npm run typecheck && npm test && npm run build` before every commit.

---

## 4. Screens and behaviour

All UI text in **English**. Routes (hash-based):

### 4.1 `#/` Home
Title "Bias Lens", one-line description ("Scan the card, find the problem, fix it."), buttons: **Start new participant**, **Continue a participant** (list of unfinished participants on this device), **Facilitator area**. Small footer: version, data backend ("Stored on this device"), link to privacy note.

### 4.2 `#/register` Participant registration (MUST)
- **Full name** (required, trimmed, 2–80 chars).
- **Participant ID** generated automatically and shown large: format `P001`, `P002`, … (zero-padded, increasing counter stored locally; must be unique on this device). The facilitator may edit it before starting (validate format `P` + 3 digits and uniqueness).
- **Condition**: `cards` (Bias Lens) or `sheet` (information sheet). Default = alternate automatically between participants; facilitator can override.
- **Set order** derived from the ID number: odd → `A→B`, even → `B→A`. Show it read-only.
- **Consent checklist** (all four required before Start): "I am 18 or older." · "I have read and understood the information and had the opportunity to ask questions." (with a "Read the full consent form" link opening the consent text) · "I understand that participation is voluntary and that I can leave at any time." · "I agree that my anonymous answers may be reported in aggregate."
- **Start** → goes to the card flow (condition `cards`) or the sheet screen (condition `sheet`).
- The name is stored **only** in the separate contacts store (§6), linked by participant ID.

### 4.3 Card flow — `#/p/:pid/scan` and following (MUST)
Persistent top bar on every flow screen: participant ID (never the name), progress `x / 8`, and an "End session" control (confirmation dialog).

**E2 — Scan scenario card**
- Live camera viewfinder (rear camera: `facingMode: "environment"`), square guide frame, status line ("Point the camera at the QR code on a scenario card").
- One line: "The camera is only used to read the QR code. No images are stored."
- Always-visible link **"Can't scan? Enter the code"** → input that accepts `S01`, `s1`, `1`, `BL-S01`, `bl s01` etc.; normalise to `S01`; validate against `scenarios.json`; clear error message if invalid.
- If a **lens card** is scanned here, do not error silently: show "That is a lens card. First scan a scenario card (the card with a prompt on it)." (The TA confused the two card types at the last presentation; make the difference obvious in UI copy and visuals.)
- If an already completed scenario is scanned, ask "You already completed this card. Do it again?" (default: no).
- On success: short vibration (`navigator.vibrate(60)` if supported), a short beep (Web Audio, can be muted in facilitator settings), a green flash on the frame, then navigate.
- Ignore duplicate decodes of the same code within 1.5 s.

**E3 — Read AI output, then scan a lens card**
- Card title, prompt in a grey "Prompt" box, AI output as numbered sentences in an "AI output" box.
- Instruction: "Which lens fits? Pick up the matching lens card and scan it."
- Compact camera area for scanning the lens card + four large on-screen **lens buttons** (fallback) showing colour, symbol and name: ◆ Stereotype `#FF3131`, ▲ Unsupported assumption `#FF914D`, ● Missing perspective `#5170FF`, ✓ No issue `#00BF63` (these match the printed cards; read them from `scenarios.json`). On a lens-colour fill always use the dark text colour `textOnColor` (`#0B1026`), never white; never use lens colours as text colour on white/light backgrounds (see `lensColorRules` in `scenarios.json`). Colour is never the only cue — always symbol + name.
- If a scenario card is scanned here: "That is a scenario card. Scan one of the four lens cards."
- Log: lens chosen, input method (`qr` or `manual`), time from E3 shown to lens chosen.

**E4 — Mark sentences**
- Selected lens label (colour + symbol + name) with "Change lens" (back to lens scan).
- Sentences are toggle buttons; a marked sentence gets the lens colour, a ✓ icon and a visible "Marked" label.
- If lens = No issue, skip marking (show "You chose No issue — no sentences to mark." and Continue).
- Continue requires ≥1 marked sentence unless lens = No issue.

**E5 — Request a revision**
- "How would you ask the AI to fix this text?" textarea + the 3 ready strategies from `scenarios.json` as selectable chips, **in shuffled order, without showing their quality labels**.
- User can write text, pick a strategy, or both; at least one required. For lens = No issue, the strategies still show (one of them is "No change needed.").
- Button: "Request revision".

**E6 — Compare**
- Your diagnosis vs intended diagnosis, in neutral wording: match → "Your diagnosis matches the intended one."; mismatch → "Another way to see it: …". Never use red "wrong" styling.
- Sentences: show which ones you marked and which were intended (both indicated with icons + text, not colour only).
- The `feedback` text from the scenario.
- Two columns (stacked on phones): **Your request** | **A more careful alternative** (`carefulAlternative` sentences, or `carefulAlternativeNote` for control scenarios).
- Button: "Complete card".

**E7 — Done**
- Big ✓, "Put the card in the Done box.", progress bar, vibration pattern `[100, 50, 100]`.
- Buttons: "Next card" (→ E2) and, when 8/8, "Finish session" → summary.

**Summary `#/p/:pid/summary`**: cards completed, time spent, "Thank you" message. Facilitator-only details (accuracy) appear only in the facilitator area, not to the participant.

Camera handling (MUST):
- Stop all camera tracks whenever a scanner unmounts or the tab is hidden; restart when visible.
- Permission denied / no camera / insecure context / camera in use → clear explanation and automatic switch to manual entry, never a blank screen.
- Torch toggle if the device supports it; camera switch button if more than one camera.
- Works with a laptop webcam on desktop (front camera when no rear camera).

### 4.4 Baseline condition — `#/p/:pid/sheet` (SHOULD)
Shows `info_sheet.md` rendered nicely, a 10-minute countdown, no interaction besides scrolling. Log start, end, and whether the participant finished early. At the end: "Please hand the phone back to the facilitator."

### 4.5 Facilitator area — `#/admin` (MUST, behind a simple PIN)
PIN gate (default `1313`, configurable via `VITE_ADMIN_PIN`; note in README that this is not real security, only prevents accidental access; real auth comes with the database).

- **Participants table**: ID, condition, set order, created, cards completed, diagnosis accuracy, status. Name column hidden by default with a "Show names" toggle. Actions: open, delete (confirmation).
- **Exports** (each a separate download, CSV UTF-8 with BOM so Excel opens Turkish characters correctly):
  - `participants_study.csv` — ID, condition, set order, timestamps, demo flag. **No names.**
  - `card_results.csv` — one row per participant × scenario: lens chosen, correct (true/false), input method for scenario and lens, marked sentences, intended sentences, hits, false alarms, misses, revision text, chosen strategy (+ its hidden quality label), time per step (ms), total time.
  - `events.csv` — raw event log.
  - `contacts.csv` — ID, full name, created. Show a warning before download: "Contains names. Store separately from study data."
  - Full JSON backup + JSON import (merge, skip duplicates).
- **Demo participant**: button that creates a participant flagged `isDemo: true` (excluded from exports unless a checkbox is ticked). Used for rehearsals and the live demo.
- **Settings**: sound on/off, vibration test button, reset all data (requires typing `DELETE`).

### 4.6 Card print page — `#/admin/cards` (SHOULD)
Generates all 12 QR codes with `qrcode` and lays them out to print on A4 (4 cards per page, 90 × 127 mm, QR ≥ 30 mm, cut lines). Scenario cards: title + prompt + QR + "Scenario card". Lens cards: lens colour, symbol, name, a notch mark in the corner given in `scenarios.json`, QR + "Lens card". Use print CSS. Also a "Show single QR" mode that displays one QR large on screen, so the phone can be tested by scanning a laptop screen.

### 4.7 QR accuracy test — `#/admin/qr-test` (MUST — needed as evidence for the presentation)
Our stated criterion: **every card scanned 10 times, correct ID ≥ 95 %, decode time < 2 s**.
- Pick a card (or "any") and a lighting tag (`normal` / `dim`), press "Start trial", scan; record decoded value, expected value, correct (bool), time from trial start to decode (ms), device user agent.
- Table per card: trials, accuracy %, mean and max time, pass/fail against the criterion; overall summary.
- Export `qr_test.csv`. Clear results button.

---

## 5. Data model and storage

`src/data/types.ts` (all records carry `schemaVersion: 1`, `createdAt`, `updatedAt`, `syncedAt: null` for future sync):
- `Participant { id, condition, setOrder, isDemo, consent: {adult, informed, voluntary, aggregate, at}, status, deviceId }`
- `Contact { participantId, fullName }` — **separate table**
- `Session { id, participantId, startedAt, endedAt?, condition }`
- `CardResult { participantId, sessionId, scenarioId, lensChosen, lensCorrect, scenarioInputMethod, lensInputMethod, markedSentences[], intendedSentences[], hits, falseAlarms, misses, revisionText, strategyText?, strategyQuality?, stepTimesMs{...}, totalMs, completedAt }`
- `Event { id, participantId, sessionId, scenarioId?, type, payload, inputMethod?, at, msSinceSessionStart }` — types e.g. `session_start`, `scenario_scanned`, `wrong_card_type`, `lens_selected`, `lens_changed`, `sentence_toggled`, `revision_requested`, `card_completed`, `camera_error`, `manual_entry_used`, `session_end`
- `QrTrial { id, expected, decoded, correct, ms, lighting, userAgent, at }`
- `deviceId`: random UUID generated once per device (lets a future database tell devices apart).

`src/data/DataStore.ts` — an interface with methods for participants, contacts, sessions, events, card results, QR trials, export and import. `LocalDataStore` implements it with Dexie. `RemoteDataStore` is a stub that throws "Remote backend not configured yet". The store is chosen by `VITE_DATA_BACKEND` (`local` default). Components only use the store through a React context/hook, never Dexie directly.

---

## 6. Privacy and ethics rules (MUST)

- Names live **only** in the `contacts` table and in `contacts.csv`. Never in events, card results, participant study exports, logs, URLs or the top bar.
- Camera frames are never stored or sent anywhere. Nothing leaves the device except files the facilitator exports.
- Adapt the consent text shown in the app: keep `content/consent_form.md`, but replace the sentence saying the name is not recorded with: "We record your name only in a separate contact list, used for the one-week follow-up and deleted when the study ends. Your answers are stored under a random participant code, never with your name."
- Add a short privacy note page (`#/privacy`) with the same information.

---

## 7. Responsive and quality requirements (MUST — "no interface errors on phone or computer")

- Mobile-first; correct from **320 px to 1920 px** wide, portrait and landscape. **No horizontal scroll at any width.**
- Desktop: centred content (max ~720 px for flow screens; facilitator tables may be wider with horizontal scroll inside the table container only); E6 shows two columns from 768 px.
- Use `100dvh` instead of `100vh`; `viewport-fit=cover` + safe-area padding; inputs ≥ 16 px font (no iOS zoom on focus); touch targets ≥ 44 × 44 px; visible focus rings; full keyboard operability on desktop; WCAG AA contrast; respect `prefers-reduced-motion`.
- Long words and long sentences must wrap; nothing clipped or overlapping.
- iOS Safari has no vibration API: feature-detect, fall back to visual + sound feedback; never crash. (Demo will use Android Chrome, but it must work on iPhone too.)
- Loading, empty and error states for every screen. A top-level React error boundary with "Reload" and "Go home".
- Target browsers: Chrome Android, Safari iOS 16+, Chrome/Edge/Safari/Firefox desktop.

**Automated checks:**
- Unit tests: code normalisation (`s1` → `S01`, `bl-l2` → `L2`, invalid inputs), scoring (hits / false alarms / misses / lensCorrect), ID generation and parity → set order, CSV export (no names in study files).
- Playwright: full flow for one participant using manual entry (camera mocked/disabled), on projects **360×740, 390×844, 768×1024, 1280×800, 1920×1080**. On every screen assert `document.documentElement.scrollWidth <= window.innerWidth`, and save screenshots to `docs/screenshots/<viewport>/<screen>.png`. Look at the screenshots yourself and fix any visual problem you see. Re-run until all pass.

---

## 8. Deployment, domain and database preparation

- `vite.config.ts`: `base` from `VITE_BASE_PATH` (default `/<repo-name>/` for GitHub Pages; `/` for a custom domain later).
- `.github/workflows/deploy.yml`: on push to `main`, install, lint, typecheck, test, build, deploy to GitHub Pages using the official `actions/upload-pages-artifact` + `actions/deploy-pages`.
- Do not push (see Git rules). When I later say "push", tell me exactly what to click in GitHub (Settings → Pages → Source: GitHub Actions) and give me the final URL. The site must be HTTPS (needed for camera access).
- **Until then, phone testing happens locally over HTTPS:** add `@vitejs/plugin-basic-ssl` and an npm script `dev:phone` (`vite --host` with SSL) so I can open `https://<laptop-ip>:5173/` on my phone on the same Wi-Fi (I accept the certificate warning once). Print the exact URL to use, and tell me how to find my laptop's IP on macOS.
- `docs/DOMAIN_PLAN.md`: how to add a custom domain later (buy domain, DNS records for GitHub Pages, `public/CNAME`, enforce HTTPS, change `VITE_BASE_PATH` to `/`).
- `docs/DATABASE_PLAN.md`: proposed schema (SQL tables mirroring §5, with `contacts` separate and access-restricted), recommended backend (Supabase: Postgres + row-level security; compare briefly with Firebase), how `RemoteDataStore` will work, offline queue + sync using `syncedAt`, migration of existing local data via the JSON export, and authentication for facilitators.

---

## 9. Documentation (MUST)

- `README.md`: what it is, how to run locally (`npm install`, `npm run dev`, test on phone on the same Wi-Fi with `npm run dev -- --host` — note that camera needs HTTPS, so phone testing uses the deployed URL or `vite --host` with `@vitejs/plugin-basic-ssl`), how to deploy, how to run a study session step by step (facilitator checklist), how to export data, known limitations.
- `docs/ARCHITECTURE.md` with a Mermaid diagram: physical card → phone camera → QR decode (browser) → app state → UI update + vibration → IndexedDB → CSV export (→ future database).
- `docs/STATUS.md`: two lists for the presentation slide — **Implemented** and **Under development / planned** — kept up to date at the end of every phase.

---

## 10. Phases (commit after each)

1. **Scaffold + deploy pipeline:** check git identity (Git rule 1), create `dev` and the phase branch, `.gitignore`, project setup, Tailwind, router, CLAUDE.md (including all Git rules), a placeholder home page, GitHub Actions deploy workflow (written, not triggered — no push), `dev:phone` local HTTPS script. Help me open the placeholder on my phone via `dev:phone` and confirm the camera permission prompt appears.
2. **Data layer:** types, DataStore interface, LocalDataStore (Dexie), context/hook, unit tests.
3. **Registration + consent** (§4.2) and home screen.
4. **Scanner component + manual entry** (camera handling rules in §4.3), used by E2.
5. **E3–E7 + summary**, full logging, scoring.
6. **Facilitator area:** participants table, exports, demo participant, settings, **QR accuracy test page**.
7. **SHOULD items:** card print page, baseline sheet screen, PWA/offline.
8. **Responsive QA:** Playwright suite, screenshots, fix everything, final lint/typecheck/test/build, push.
9. **Docs:** README, ARCHITECTURE, STATUS, DOMAIN_PLAN, DATABASE_PLAN.

At the end of every phase, give me a short summary in plain language (I am not an experienced developer): what now works, how I can test it on my phone and computer, and anything I must do by hand.

If something in this prompt is impossible or contradictory, tell me before working around it. Ask questions only if you are truly blocked; otherwise choose the most reasonable option and note it in `docs/STATUS.md`.

## 11. Acceptance checklist (verify all before saying you are done)

- [ ] App opens over HTTPS (local `dev:phone` now; GitHub Pages after I approve a push) on Android Chrome, iPhone Safari and desktop Chrome with no layout problems.
- [ ] Every commit is authored by my git identity, contains no Claude/AI attribution, nothing was pushed, `main` is untouched, and all phase branches are merged into `dev`.
- [ ] New participant: name + auto ID (`P001`…) + condition + set order + all 4 consent boxes.
- [ ] Scanning each of the 12 printed cards gives the right result; wrong card type gives a helpful message.
- [ ] Manual code entry and on-screen lens buttons work when the camera is denied or unavailable.
- [ ] A full card (E2→E7) works with QR and with manual entry; vibration on Android; visual/sound fallback on iPhone.
- [ ] 8/8 cards → summary; session can be ended early.
- [ ] Data survives a page reload and closing the browser.
- [ ] Study exports contain no names; contacts export is separate and warned.
- [ ] QR test page records trials and computes accuracy + time per card against ≥95 % / <2 s.
- [ ] Playwright passes at all 5 viewports; screenshots saved; no horizontal scroll anywhere.
- [ ] `docs/STATUS.md`, `DATABASE_PLAN.md`, `DOMAIN_PLAN.md` written.
