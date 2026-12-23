# Bias Lens

CS 449/549 (HCI, Sabancı University) group project, Group 13 — "Bias
Challenge Interface for Generative AI". A phone web app used with physical
printed QR cards: a participant scans a scenario card, reads the
AI-generated text, scans a lens card to diagnose it (stereotype /
unsupported assumption / missing perspective / no issue), marks the
problem sentences, requests a revision, and compares their diagnosis to
the intended one. This "Bias Lens" cards condition is compared against a
baseline condition where the participant just reads an information sheet.
The app covers consent, registration and the learning activity. The tests and
questionnaires are on paper (`docs/study/`). Records are saved on the phone
first and copied to a shared online database — see `docs/DATABASE_PLAN.md`.

A site built with `VITE_IN_APP_TESTS=1` also runs the background questions, the
tests, SUS, NASA-TLX and the day-7 test inside the app. It is off by default.

Full product spec: `BUILD_PROMPT.md`. Current progress: `docs/STATUS.md`.
Project and Git rules: `CLAUDE.md`.

## Running it locally

```
npm install
npm run dev
```

Opens at `http://localhost:5173/`. The camera needs a secure context
(HTTPS), so plain `npm run dev` is enough for everything except actually
scanning a QR code with a camera — use manual code entry for that on
desktop, or the phone setup below.

### Testing on a phone (same Wi-Fi)

```
npm run dev:phone
```

This runs Vite with `--host` and a local HTTPS certificate and prints a
URL like `https://<your-mac's-ip>:5173/`. Open that on a phone connected
to the **same Wi-Fi network** and accept the one-time certificate
warning (it's a self-signed cert for local testing only). To find your
Mac's IP: **System Settings → Wi-Fi → Details → IP Address**, or run
`ipconfig getifaddr en0` in Terminal.

Note: some networks (e.g. university eduroam/guest Wi-Fi) isolate
devices from each other and will block this even though both devices
show the same Wi-Fi name — use a phone hotspot or a home network if that
happens.

### Other scripts

`npm run build` (also used by CI), `npm run preview` (serve the
production build locally), `npm run lint`, `npm run typecheck`,
`npm test` (Vitest unit/component tests), `npm run test:e2e` (Playwright,
starts its own dev server). Always run
`npm run lint && npm run typecheck && npm test && npm run build` before
committing.

## Deploying

### Live site: Vercel + Supabase

1. Set up the database once (`docs/DATABASE_PLAN.md` → "Setting it up").
2. In the Vercel project, set `VITE_BASE_PATH=/`, `VITE_DATA_BACKEND=remote`,
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_ADMIN_PIN`.
   The build stops with a clear message if one is missing.
3. `npx vercel deploy --prod` from this folder.

### GitHub Pages (local data only)

`.github/workflows/deploy.yml` builds and deploys to GitHub Pages on
every push to `main` (lint → typecheck → test → build → deploy). Per
this project's Git rules, nothing has been pushed yet — `main` stays
untouched until explicitly told to push. Once it's time to go live:

1. Push `main` to GitHub (only when told to).
2. In the repo: **Settings → Pages → Source: GitHub Actions**.
3. The site will be served at `https://<github-username>.github.io/Bias_Lens_CS449/`
   (must be HTTPS for camera access — GitHub Pages gives you that for free).
4. Optional: set a repository secret `VITE_ADMIN_PIN` (**Settings → Secrets
   and variables → Actions**) to use a facilitator PIN other than the
   default `1313` on the deployed site.

See `docs/DOMAIN_PLAN.md` for moving this to a custom domain later.

## Running a study session (facilitator checklist)

1. **Prepare the cards.** The physical cards are already printed
   (`reference/cards_print_A4.pdf`); `#/admin/cards` in the facilitator
   area can regenerate or reprint them, or show one QR large on screen to
   test scanning without a printed card.
2. **Open the facilitator area** (`#/admin`, PIN `1313` by default) once
   to check the device: demo participant button, QR accuracy test page.
   The registration code is asked for on the "Start new participant" screen
   and remembered on that phone.
3. **Register the participant**: `#/register` — full name (stays on this
   phone) and consent (all four boxes). The database assigns the ID, the
   condition and the set order, balanced in blocks of four. Leave the
   condition on "Automatic" for real participants.
4. **Give the paper forms.** The next screen shows the ID and the set order.
   Write the ID on the paper forms and give the first test, then open the
   activity and hand over the phone:
   - **Cards condition**: the participant scans (or manually enters) a
     scenario card, reads the AI text, scans/picks a lens card to
     diagnose it, marks the problem sentence(s), requests a revision,
     compares to the intended diagnosis, then puts the card in the
     **Done box**. Lens cards stay on the table the whole session — they
     are reused for every scenario card's diagnosis, so they never go in
     the Done box. A participant can also scan a lens card on its own
     (not during a scenario card) for a short standalone lens challenge.
     The top bar always shows two counters, "Scenarios: x/8" and "Bias
     lenses: y/4"; "Finish session" appears once both reach their target,
     but a facilitator can end a session early at any time.
   - **Information sheet condition**: the participant reads the sheet for
     up to 10 minutes (a countdown is shown) or taps "Submit"
     to finish early.
5. **Take the phone back** and give the second test and the two questionnaires
   on paper.
6. **Check "Saved"** on the Home screen. "x waiting to sync" means records are
   still only on this phone; keep the page open with internet.
7. **Between participants**, the Home screen's "Continue a participant"
   list shows the card participants on this device with their progress, in
   case a session needs to be resumed. An information-sheet session is resumed
   from the participant's **Details** in the facilitator area. The bin button
   takes someone off this list on that phone only; no answers are deleted.

Remote participants use `#/join`. They cannot fill in paper forms, so this needs
`VITE_IN_APP_TESTS=1`. It is closed until `remote_open` is set in the database, asks for no name and shows the cards on screen.

## Study materials

The pre-/post-/day-7 test sets, the answer key and scoring, the SUS and NASA-TLX forms
and the session procedure are in [`docs/study/`](docs/study/README.md). The app shows the
same texts: `scripts/build-study-content.mjs` builds `content/test_sets.json` from them.
The answer key is stored only in the database and is never part of the website.

## Exporting data

Facilitator area → **Export all (Excel)** downloads one workbook with every
participant in the list, whatever filter is on (demo participants only when
"Show demo" is ticked):

- **Participants**: the same columns as the list: ID, name, condition, set
  order, status, scenarios, accuracy, lens challenges.
- **Details**: every answer (chosen and correct lens, marked sentences,
  revision request, time) and the reading time of the information-sheet group.

Sign in with the team account first to get every phone; otherwise the file
holds this phone only. The file contains names. **Untick "Show names" before
exporting a file that leaves the team** (or before showing the list to others):
the name column is then left out.

The **Details** button on the page shows the answers only. Times are in the Excel
file; how each card was opened (scanned or typed) is in the `records` table of
the study database.

Scenarios, accuracy and lens challenges count each card once, by its first
answer. "Completed" also covers sessions that were ended early.

With `VITE_IN_APP_TESTS=1` the team panel also offers the test files
(`test_scores.csv`, `test_answers.csv`, `revisions_for_rating.csv`, …), which
never contain names.

Deleting a participant removes their data for the whole team when signed in.
**Settings** has a full reset of this phone that requires typing `DELETE`.

## Known limitations

- Registration needs an internet connection; everything after it works
  offline and is sent later.
- The facilitator PIN only prevents accidental access to the data on this
  phone. The shared data is protected by the team account.
- Supabase pauses a free project after one week without use.
- Camera scanning needs HTTPS; use `npm run dev:phone` or the deployed
  site for phone testing, not plain `npm run dev` over the LAN.
- If a scenario card's page is reloaded mid-card, whether it was scanned
  by QR or entered manually is lost for that one CSV column (defaults to
  "manual") — a cosmetic gap, not a functional one.
- See `docs/STATUS.md` → "Notable decisions" for the smaller interpretation
  calls made where the spec was open-ended.
