# Architecture

## The main loop

```mermaid
flowchart LR
    A["Physical card\n(printed QR code)"] --> B["Phone camera\n(QrScannerView)"]
    B --> C["QR decode\nqr-scanner, @zxing/browser fallback"]
    C --> D["App state\nReact page/step state"]
    D --> E["UI update\n+ vibration / beep feedback"]
    D --> F[("IndexedDB\nvia Dexie, LocalDataStore")]
    F --> G["CSV / JSON export\n(facilitator area)"]
    F --> H[("Shared database, Supabase\nSyncedDataStore, background copy")]
    H --> I["Team data panel\nscores and CSV export"]
```

Manual code entry (typed, or an on-screen lens button) feeds into the
same app-state step as a camera decode — everything downstream of "QR
decode" treats a manual entry and a camera scan identically, just
tagging the record with `inputMethod: "qr" | "manual"`.

## Layers

**Content (data, not code)** — `content/scenarios.json`,
`content/lens_challenges.json`, `content/info_sheet.md`,
`content/consent_form.md` are the single source of truth for all
scenario/lens/sheet/consent text. Typed loaders in `src/content/*.ts`
(`scenarios.ts`, `lensChallenges.ts`, `infoSheet.ts`, `consentText.ts`)
import them (JSON directly, Markdown via Vite's `?raw` import) and
export typed accessors (`getScenario`, `getLens`, `getLensChallenge`,
…). Components never hard-code this text.

**Routing** — `react-router`'s `HashRouter` (`src/App.tsx`), so every
route (`#/register`, `#/p/:pid/scan`, `#/p/:pid/scenario/:sid`,
`#/p/:pid/lens/:lensId`, `#/p/:pid/sheet`, `#/admin`, …) is a real,
deep-linkable URL on GitHub Pages without needing server-side rewrite
rules (Pages has no server to rewrite on).

**Pages and components** (`src/pages/`, `src/components/`) — one page
per route; the multi-step scenario flow (E3–E7: lens → mark → revise →
compare → done) is one route (`ScenarioFlowPage`) with the sub-step held
in component state, composed from step components under
`src/pages/scenario-flow/`. Shared chrome (`FlowTopBar`,
`ProgressStrips`) is pinned top/bottom of the viewport; the page's own
`<main>` scrolls internally so neither bar ever covers content.

**Scanning** — `QrScannerView` wraps the `qr-scanner` (nimiq) library,
which uses the native `BarcodeDetector` API when available and a web
worker otherwise. If it fails for a reason other than a camera/
permission problem, it lazy-loads `@zxing/browser` as a fallback decoder.
A horizontally-mirrored copy of every frame is also tried, so a
front-camera's mirrored preview still decodes. Camera permission/
not-found/in-use/insecure-context states all fall back to manual code
entry (`src/lib/codes.ts` normalises typed input like `bl s1` → `S01`).
Camera frames are never stored or sent anywhere.

**Data layer** — every read/write goes through the `DataStore` interface
(`src/data/DataStore.ts`), reached by components only via a React
context/hook (`src/data/context.tsx`), never directly. `LocalDataStore`
(`src/data/LocalDataStore.ts`) keeps everything in IndexedDB via Dexie.
`SyncedDataStore` extends it for the live site
(`VITE_DATA_BACKEND=remote`): same local writes, plus a background copy to
the shared database (see `docs/DATABASE_PLAN.md`).
All records carry `schemaVersion`, `createdAt`, `updatedAt`, and
`syncedAt` (null until the database has the record). Dexie schema changes are
additive, versioned migrations (`.version(1)` → `.version(2)` to add the
lens-challenge-results table) that preserve existing local data.

**Export** — the facilitator area builds one Excel workbook from the same
per-participant summary as its list (`src/lib/participantSummary.ts`,
`participantExport.ts`, `xlsx.ts`). With the tests in the app, the team panel
adds the scored test files as UTF-8-BOM CSVs (`src/lib/teamExports.ts`).

**Offline (PWA)** — `vite-plugin-pwa` (`generateSW`, `autoUpdate`)
precaches the built app so it keeps working if the venue's Wi-Fi drops
mid-session, and can be "Added to Home Screen."

## Privacy boundary

Participant names live **only** in the `contacts` table — never in events,
card results or lens results. The facilitator list and its Excel export add
them by ID while "Show names" is ticked; unticking it leaves them out of both. The flow screens' top bar shows the participant ID, never the
name. See `CLAUDE.md` and `BUILD_PROMPT.md` §6 for the full privacy and
consent rules this enforces.
