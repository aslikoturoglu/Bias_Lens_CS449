# Status

Last updated: 2026-12-23 (card finish, reading clock and in-app test fixes). Kept up to date at the end of every phase — see `BUILD_PROMPT.md` §10 for the full phase plan.

## Implemented

**Phase 1 — Scaffold + deploy pipeline**
- Vite + React 19 + TypeScript (strict) + Tailwind CSS v4 project, HashRouter.
- `.github/workflows/deploy.yml` written (lint → typecheck → test → build → deploy to GitHub Pages); it runs on every push to `main`. GitHub Pages must be enabled once in the repository settings (Source: GitHub Actions).
- `npm run dev:phone` (HTTPS + `--host`) confirmed working for on-device testing over Wi-Fi.
- `CLAUDE.md` with the project's stack, data, privacy and Git rules.

**Phase 2 — Data layer**
- Full data model (`Participant`, `Contact`, `Session`, `CardResult`, `Event`, `QrTrial`) behind a `DataStore` interface.
- `LocalDataStore` (Dexie/IndexedDB) implementing CRUD, cascading delete, demo-participant filtering, CSV (UTF-8 BOM) and full JSON backup/restore with merge-skip-duplicates.
- `RemoteDataStore` stub (replaced by `SyncedDataStore`, see "Live study").
- `DataStoreProvider` React context/hook — components never touch Dexie directly.
- 20 unit tests, including the explicit guarantee that study exports never contain a participant's name.

**Phase 3 — Registration + consent + home**
- Home screen: start/continue/facilitator entry points, privacy link, footer.
- Registration screen: auto-generated participant ID, facilitator-editable, format + uniqueness validated; set order derived from ID parity; condition auto-alternates between participants; full 4-item consent checklist with an in-app "Read the full consent form" dialog using an adapted version of `content/consent_form.md` (the sentence about names was rewritten per §6 — see `content/consent_form_app.md`).
- Privacy note page, top-level error boundary, 404 page.
- Placeholder routes existed for the card/sheet/admin flow at this point; replaced in later phases at the same URLs.

**Phase 4 — Scanner component + manual entry**
- `QrScannerView`: live camera viewfinder, permission/no-camera/in-use/insecure-context handling with automatic fallback to manual entry, torch + camera-switch when supported, stops camera on tab-hidden/unmount, de-dupes repeat decodes within 1.5 s, falls back to `@zxing/browser` (lazy-loaded) if the primary engine fails for a non-permission reason.
- E2 (scan scenario card) fully implemented: manual code entry with fuzzy normalisation (`bl s1` → `S01`), wrong-card-type detection, success feedback (vibration/beep/green flash).

**Phase 5 — E3–E7 + summary, logging, scoring**
- Full per-card flow: read AI output + scan/pick a lens (E3), mark sentences (E4, with the "No issue → skip marking" case), request a revision from free text and/or a shuffled strategy list with quality hidden (E5), neutral-wording comparison against the intended diagnosis (E6), completion screen with progress bar and vibration pattern (E7).
- Scoring (`hits`/`falseAlarms`/`misses`/`lensCorrect`) and full event logging (`session_start`, `lens_selected`, `lens_changed`, `sentence_toggled`, `revision_requested`, `card_completed`, `session_end`, plus `wrong_card_type`/`camera_error`/`manual_entry_used` carried over from Phase 4).
- Summary screen: cards completed + time spent + thank-you message, deliberately no accuracy shown to the participant.

**Phase 6 — Facilitator area**
- PIN-gated `#/admin` (default `1313`, `VITE_ADMIN_PIN` to override).
- Participants table (names hidden by default), per-row Open/Delete.
- Exports: `participants_study.csv`, `card_results.csv`, `events.csv`, `contacts.csv` (behind a names warning), full JSON backup + import.
- Demo participant creation, sound on/off + vibration test + "type DELETE" full reset.
- QR accuracy test page (`#/admin/qr-test`) with per-card pass/fail against the ≥95% / <2 s criterion.

**Lens card challenges + dual progress counters** (feature branch, after Phase 6)
- `content/lens_challenges.json` (one challenge per lens L1–L4, four options each) loaded through a typed `src/content/lensChallenges.ts`, same pattern as `scenarios.ts`.
- E2 now accepts both card types ("Scan a scenario card or a lens card"). A scenario card behaves as before; a lens card (QR `BL-L1`…`BL-L4`, manual code `L1`…`L4`, or an on-screen lens button) opens a new Lens Challenge screen for that lens. The old "that is a lens card" message on E2 is gone. E3's behaviour is unchanged: there, a lens card is still the diagnosis step for the open scenario.
- Lens Challenge screen (`#/p/:pid/lens/:lensId`): lens-coloured header with symbol/name/definition, the question, four shuffled tappable options (A–D, order logged per participant). After "Check": correct answers get "Yes — …", incorrect answers get neutral "Another way to see it: …" plus the participant's own explanation — never red/"wrong" wording — then all four options are revealed with symbol + name (colour is never the only cue). Only the first attempt is scored; scanning an already-completed lens again asks "You already completed this lens. Do it again?" and logs a non-scoring repeat. "Complete lens" vibrates and shows "Put the lens card back on the table — you will use it again for the scenario cards." (lens cards are never put in the Done box).
- New `LensChallengeResult` record (Dexie schema v2, migration preserves existing v1 data) and matching CSV export (`lens_results.csv`, no names), facilitator participants table column ("x/4 completed, y/4 correct"), and participant detail view section.
- `FlowTopBar` shows two always-visible counters, "Scenarios: x/8" and "Bias lenses: y/4" (aria-labelled, text-based, wraps without overflowing on narrow phones), mirrored by a second progress strip of the 4 lens symbols next to the existing 8-scenario strip. "Finish" requires 8/8 scenarios and 4/4 lenses; a facilitator can still end a session early.
- Unit tests for scoring, shuffle/order logging, and counters (repeats excluded); a Playwright flow (manual code `L1` → answer → complete) verified at all 5 target viewports with no horizontal overflow.

**Phase 7 — SHOULD items**
- Baseline information-sheet screen (`#/p/:pid/sheet`): renders `content/info_sheet.md`, a 10-minute countdown clock, and a manual "Submit" button with a confirmation, a Home button that leaves the sheet open; logs `sheet_started`/`sheet_ended` (with `finishedEarly` and elapsed time) and marks the participant `completed` either way; ends with "Please hand the phone back to the facilitator."
- Card print page (`#/admin/cards`): all 12 QR codes laid out 4-per-A4-page at 90×127 mm with dashed cut lines and print CSS (`@page { size: A4; margin: 10mm }`), matching `reference/cards_print_A4.pdf`'s layout; lens cards are clipped at their printed notch corner (diagonal or round, from `scenarios.json`); a "Show single QR" mode displays one QR large on screen for testing a scan against a laptop screen without a printed card.
- PWA/offline support: `vite-plugin-pwa` (`autoUpdate`, `generateSW`) precaches the whole build output plus a generated manifest/app icon, so the app keeps working and can be "Added to Home Screen" if classroom Wi-Fi drops mid-session. Verified: a full offline reload after the first visit still loads the app.

**Home screen resume status** (feature branch, after Phase 7)
- The sheet's done screen ("Please hand the phone back to the facilitator") now has a Home button — previously a dead end.
- Home's "Continue a participant" list now also includes `completed` participants (not just `registered`/`in_progress`), excluding only `ended_early`, each with a status label: "Scenarios: x/8" for the cards condition; "Information sheet: done" / "N min left" / "not started" for the sheet condition (minutes left computed from the open session's `startedAt`, no new storage needed).

**Phase 8 — Responsive QA**
- Playwright suite across all 5 target viewports (360×740, 390×844, 768×1024, 1280×800, 1920×1080): a full single-card flow (register → E2 → E3 lens → E4 mark → E5 revise → E6 compare → E7 done) and, once on desktop, a complete run through all 8 scenario cards plus all 4 lens challenges to Finish → Summary. Every screen asserts `document.documentElement.scrollWidth <= window.innerWidth`; screenshots saved and reviewed under `docs/screenshots/<viewport>/`.
- Found and fixed one real bug this way: `ScanScenarioPage`, `ScenarioFlowPage`, `LensChallengePage` and `SheetPage` each pair a sticky top bar and sticky bottom bar with a document-scrolling `<main>`; on tall content (e.g. E6 at 360px) the sticky bottom bar permanently covered the last part of that content with no way to scroll past it. Fixed by making each page exactly viewport height and letting only `<main>` scroll internally.
- A shared e2e helper (`e2e/helpers.ts`) works around a manual-entry UI race: in a browser with no camera, the "camera failed" auto-expand of the manual-entry form can fire at the same moment a test clicks the manual-entry toggle itself, detaching it mid-click.

**Phase 9 — Documentation**
- `README.md`: what the project is, how to run it locally and on a phone over the same Wi-Fi, how it deploys, a facilitator step-by-step for running a session, how to export data, and known limitations.
- `docs/ARCHITECTURE.md`: a Mermaid diagram of the main loop (physical card → camera → QR decode → app state → UI update/vibration → IndexedDB → CSV/JSON export → future database), plus a layer-by-layer breakdown (content-as-data, routing, scanning, the `DataStore` abstraction, export, offline/PWA, the privacy boundary).
- `docs/DOMAIN_PLAN.md`: steps for a custom domain later (DNS, `public/CNAME`, enforce HTTPS, `VITE_BASE_PATH` → `/`) — explicitly not to be actioned without being asked.
- `docs/DATABASE_PLAN.md`: proposed Postgres schema mirroring the current data model, Supabase over Firebase (row-level security fits the `contacts`-separation rule naturally), how `RemoteDataStore` plugs into the existing `DataStore` interface, an offline queue/sync design built on the already-reserved `syncedAt` field, reusing the existing JSON-backup format for migration, and a facilitator-auth plan that keeps today's PIN gate for fully-offline use.

**Study materials** (after Phase 9)
- `docs/study/`: the paper/online-form parts of the study that the app does not cover — parallel test sets A, B and C (8 texts each: 2 × L1, 2 × L2, 1 × L3, 3 clean), the facilitator answer key with d′ (log-linear correction) and revision-quality rubric scoring, the counterbalancing table, the participant information form, SUS and raw NASA-TLX, the session procedure and the analysis plan.
- Consent texts (`content/consent_form.md`, `content/consent_form_app.md`) now state the real durations of the protocol: about 35 minutes for the session and about 8 minutes for the day-7 form.

**Live study** (branch `feature-live-study`)
- The cards can be finished from every card screen once all 8 scenarios and 4 lenses are done, in any order. Before 2026-12-23 the Finish button appeared only after a scenario card, so participants whose last card was a lens had to use "End session" and are stored as `ended_early` although they did everything: judge those by their card results, not by status.
- A repeated card no longer counts twice in the 8/8 and 4/4 counters.
- The 10-minute reading clock runs from the saved start time, also after leaving the sheet.
- With `VITE_IN_APP_TESTS=1`, participants who did the activity before the tests were in the app cannot start the first test ("Activity only, no tests"), and demo participants never get the tests.
- Sign-up leads straight to the learning activity, as before; tests and questionnaires are on paper. After sign-up the facilitator sees the assigned ID, condition and set order for the paper forms.
- Optional, off by default (`VITE_IN_APP_TESTS=1`): the whole session in the app (`#/p/:pid/study`): about you, first test, learning activity, second test, SUS, NASA-TLX, day-7 link. The step is worked out from what is saved, so a reload continues in place. Participants never see whether an answer was right.
- Online database on Supabase with background sync, database-assigned IDs and balanced blocks of four; details in `docs/DATABASE_PLAN.md`.
- Fixed a confound: condition used to alternate 1-2-1-2 while set order followed odd/even IDs, so every cards participant would have had A→B and every sheet participant B→A.
- With in-app tests: day-7 test on any phone through a personal link (`#/day7/:token`), open from day 6.
- Remote participation (`#/join`) with on-screen cards; closed by default.
- Team data panel in the facilitator area: progress, CSV downloads, deletion on withdrawal. With in-app tests also day-7 links and scoring (d′, diagnosis, sentence marking, SUS, raw TLX).
- With in-app tests the card and sheet screens are closed outside the learning step, so the material cannot be reopened during the second test.

## Under development / planned

- Test sets in `docs/study/` must be reviewed by two team members before the pilot (provenance line in `ANSWER_KEY.md`).
- Pilot with 2–3 people outside the team, then the main study (n = 24).

- Remote participation stays closed until the instructor confirms that digital consent is enough.
- The paper consent form must name Supabase and Vercel as external services.
- All MUST and SHOULD items from `BUILD_PROMPT.md` are implemented.
- `dev` is pushed to GitHub. `main` is updated from `dev` by a fast-forward merge when the team decides to deploy; every push to `main` triggers the Pages deploy.
- Before the first deploy, set the repository secret `VITE_ADMIN_PIN` so the deployed facilitator area does not use the default PIN.

## Notable decisions (spec was open to interpretation)

- **TypeScript version**: pinned to the latest stable 6.x rather than the new TS 7 (Go-ported) compiler, because `typescript-eslint` doesn't support TS7 yet.
- **Participant ID reuse** (local mode only; the online database never reuses a number): IDs are generated as one past the highest existing participant number on the device. If a participant is deleted, that number can be reused by a later registration — acceptable since deletion already removes all of that participant's data.
- **Per-card flow routing**: E3 through E7 are one route (`#/p/:pid/scenario/:sid`) with the sub-step held in component state, rather than a separate URL per sub-step — there's no need to deep-link into, say, the marking step specifically.
- **Scenario input method on reload**: whether a scenario was scanned via QR or typed manually is passed between E2 and E3–E7 via in-memory router state. If the page is reloaded mid-card, this is lost and defaults to "manual" — a cosmetic gap in one CSV column for an interrupted session, not a functional one.
- **QR accuracy test, "any card" mode**: trials run with "Any card" selected are excluded from the per-card pass/fail table (there's no specific expected value to compare against) but are still recorded in the raw export.
- **QR accuracy test, pass/fail timing criterion**: interpreted "decode time < 2 s" as the *mean* decode time per card, not every individual trial or the max — the max is still shown in the table for transparency.
- **QR scanner fallback scope**: the `@zxing/browser` fallback (used only if the primary `qr-scanner` engine fails for a reason other than a camera/permission error) provides decoding only — no torch or camera-switch controls, since those aren't expected to be exercised on the target demo devices.
- **Card print page, notch corner**: `reference/cards_print_A4.pdf` (the already-printed cards) shows L3/L4 notched at the bottom corners, but `content/scenarios.json` — the declared single source of truth for lens content — gives L3/L4 the same top corners as L1/L2. The print page follows `scenarios.json`, not the PDF; if a reprinted card needs to match the physical deck exactly, check the real cards' corners first.
- **Card print page, lens-card text colour**: the reference PDF uses white text/symbol on the lens-colour fill. The app's own on-screen lens UI (buttons, Lens Challenge header) must never do this — always the dark `textOnColor` — per the explicit contrast rule in `CLAUDE.md`/`BUILD_PROMPT.md` §4.3. The print page follows that same dark-text rule for consistency rather than matching the PDF's white text.
- **Card print page, lens question wording**: the reference PDF prints a short self-check question per lens (e.g. "Does this text squeeze a group into a single mould?") that only exists as unstructured prose in `info_sheet.md`, not as a per-lens field in `scenarios.json`. The print page shows `lens.definition` instead, to keep all card text sourced from the one JSON file rather than hard-coding a lens→sentence mapping.
